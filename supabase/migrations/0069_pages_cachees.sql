-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — pages du menu cachées par rôle (Joseph, 30/12/2026 : « retirer la partie gamme, ou en tout cas,
-- dans les droits, pouvoir cacher ou non un onglet, sur les franchisés, les collaborateurs, n'importe qui »).
-- Réexécutable. Suppose 0059, 0060, 0061, 0063 et 0064.
--
-- 1. regler_process accepte un nouveau process « menus » : pour chaque page du menu, les rôles qui ne la voient pas.
--    Pages et rôles permis listés ici (le franchisé seulement pour les pages de son espace). Accueil, Magasins et
--    Réglages ne se cachent jamais. Rien d'autre ne change (mêmes listes que 0064 pour les autres process).
-- 2. menus_caches() : tout compte ouvert lit ce seul réglage (le franchisé ne lit pas app_config). Elle ne renvoie
--    que des chemins de pages et des rôles, aucune donnée du réseau.
-- Cacher une page la retire du menu, de la barre du bas, de la recherche et ferme son adresse ; les données et les
-- droits en base restent les mêmes. Rejouer seule 0064 retire seulement la possibilité de régler les pages : aucun
-- accès n'est rouvert.
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.regler_process(p_process text, p_reglage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_permis text[]; v_prevenus text[]; v_porteur text; v_propre jsonb; v_actuel jsonb; v_detail text;
  v_evenements jsonb := jsonb_build_object(
    'tacheRetard',        jsonb_build_array('porteur', 'directeur', 'direction', 'rr', 'coach', 'administrateur'),
    'compteRenduVisite',  jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur', 'franchise'),
    'compteRenduEchange', jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur', 'franchise'),
    'visiteRetard',       jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur'),
    'nineBox',            jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur'),
    'alerteBudget',       jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur', 'franchise'),
    'alerteCarnet',       jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur'),
    'commentaireBudget',  jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur', 'franchise'),
    'rapportMois',        jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'administrateur'),
    'clotureMois',        jsonb_build_array('franchise', 'coach', 'rr'));
  -- Pages du menu qui se cachent, et pour qui (0069)
  v_equipe jsonb := jsonb_build_array('directeur', 'direction', 'rr', 'coach');
  v_tous jsonb := jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'franchise');
  v_pages jsonb;
  k text; v jsonb;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_process NOT IN ('ouvertures', 'deploiements', 'notifications', 'menus') OR jsonb_typeof(p_reglage) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'format'; END IF;

  IF p_process = 'menus' THEN
    v_pages := jsonb_build_object(
      '/taches', v_tous, '/plus/agenda', v_equipe, '/plus/sante', v_equipe, '/visites', v_equipe, '/carnet', v_equipe,
      '/performance', v_equipe, '/pilotage', v_tous, '/budgets', v_tous, '/simulateurs', v_tous, '/gamme', v_tous,
      '/marche-exterieur', v_tous, '/concurrence', v_equipe, '/infos', v_tous, '/demandes', v_tous);
    v_propre := '{}'::jsonb;
    FOR k, v IN SELECT * FROM jsonb_each(p_reglage) LOOP
      IF NOT v_pages ? k OR jsonb_typeof(v) <> 'array' THEN RAISE EXCEPTION 'format'; END IF;
      v_prevenus := ARRAY(SELECT DISTINCT x FROM jsonb_array_elements_text(v) x ORDER BY x);
      IF NOT v_prevenus <@ ARRAY(SELECT jsonb_array_elements_text(v_pages->k)) THEN RAISE EXCEPTION 'format'; END IF;
      v_propre := v_propre || jsonb_build_object(k, to_jsonb(v_prevenus));
    END LOOP;
    v_detail := 'Pages cachées · ' || coalesce(nullif(array_to_string(ARRAY(
      SELECT x.key || ' (' || jsonb_array_length(x.value) || ' rôle' || CASE WHEN jsonb_array_length(x.value) > 1 THEN 's' ELSE '' END || ')'
      FROM jsonb_each(v_propre) x WHERE jsonb_array_length(x.value) > 0 ORDER BY x.key), ', '), ''), 'aucune');
  ELSIF p_process = 'notifications' THEN
    v_propre := '{}'::jsonb;
    FOR k, v IN SELECT * FROM jsonb_each(p_reglage) LOOP
      IF NOT v_evenements ? k OR jsonb_typeof(v) <> 'array' THEN RAISE EXCEPTION 'format'; END IF;
      v_prevenus := ARRAY(SELECT DISTINCT x FROM jsonb_array_elements_text(v) x ORDER BY x);
      IF NOT v_prevenus <@ ARRAY(SELECT jsonb_array_elements_text(v_evenements->k)) THEN RAISE EXCEPTION 'format'; END IF;
      v_propre := v_propre || jsonb_build_object(k, to_jsonb(v_prevenus));
    END LOOP;
    v_detail := 'Notifications · ' || (SELECT count(*) FROM jsonb_object_keys(v_propre)) || ' événement(s) réglé(s)';
  ELSE
    IF jsonb_typeof(coalesce(p_reglage->'prevenus', '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'format'; END IF;
    v_permis := CASE p_process WHEN 'ouvertures' THEN ARRAY['directeur', 'rr', 'coach'] ELSE ARRAY['rr', 'directeur'] END;
    v_prevenus := ARRAY(SELECT DISTINCT x FROM jsonb_array_elements_text(coalesce(p_reglage->'prevenus', '[]'::jsonb)) x ORDER BY x);
    IF NOT v_prevenus <@ v_permis THEN RAISE EXCEPTION 'format'; END IF;
    v_propre := jsonb_build_object('prevenus', to_jsonb(v_prevenus));
    IF p_process = 'deploiements' THEN
      v_porteur := coalesce(p_reglage->>'porteur', 'coach');
      IF v_porteur NOT IN ('coach', 'rr') THEN RAISE EXCEPTION 'format'; END IF;
      v_propre := v_propre || jsonb_build_object('porteur', v_porteur);
    END IF;
    v_detail := CASE p_process WHEN 'ouvertures' THEN 'Ouvertures et reprises' ELSE 'Déploiements' END
      || CASE WHEN v_porteur IS NOT NULL THEN ' · porteur : ' || CASE v_porteur WHEN 'rr' THEN 'Responsable Régional' ELSE 'Coach' END ELSE '' END
      || ' · prévenus d''un retard : ' || coalesce(nullif(array_to_string(ARRAY(
           SELECT CASE x WHEN 'directeur' THEN 'Directeur' WHEN 'rr' THEN 'Responsable Régional' ELSE 'Coach' END FROM unnest(v_prevenus) x), ', '), ''),
           CASE p_process WHEN 'deploiements' THEN 'le porteur seul' ELSE 'personne' END);
  END IF;

  SELECT public.json_sur(c.value) INTO v_actuel FROM public.app_config c WHERE c.key = 'process';
  IF jsonb_typeof(v_actuel) IS DISTINCT FROM 'object' THEN v_actuel := '{}'::jsonb; END IF;
  IF v_actuel->p_process = v_propre THEN RETURN; END IF;
  INSERT INTO public.app_config (key, value) VALUES ('process', (v_actuel || jsonb_build_object(p_process, v_propre))::text)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
  PERFORM public.noter_acces(NULL, 'Process', v_detail);
END $$;

-- ── 2) Lecture des pages cachées par tout compte ouvert (le franchisé ne lit pas app_config). NULL = jamais réglé :
-- l'app garde alors ses réglages par défaut.
CREATE OR REPLACE FUNCTION public.menus_caches() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  IF coalesce(public.mon_role(), '') NOT IN ('directeur', 'direction', 'rr', 'coach', 'franchise', 'controle_gestion') THEN RETURN NULL; END IF;
  SELECT public.json_sur(c.value)->'menus' INTO v FROM public.app_config c WHERE c.key = 'process';
  RETURN CASE WHEN jsonb_typeof(v) = 'object' THEN v ELSE NULL END;
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['regler_process(text, jsonb)', 'menus_caches()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0069', 'pages_cachees')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
