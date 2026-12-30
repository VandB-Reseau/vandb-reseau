-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — la concurrence ouverte au franchisé (Joseph, 30/12/2026 : « il faut que le franchisé puisse avoir
-- accès à la partie concurrence […] et même il pourrait avoir accès à tous les relevés de prix qui sont faits dans la
-- même région, ou en France entière, sur les enseignes connues »). Réexécutable. Suppose 0004 (acces_franchises),
-- 0005 (suivi_magasins), 0038 (rubrique « concurrence »), 0044 (json_sur) et 0069 (regler_process, pages cachées).
--
-- 1. concurrence_franchise() : le franchisé lit l'analyse de la concurrence de ses magasins (rubrique « concurrence »)
--    et les repères du réseau (clé concurrence_reperes : panier de référence, enseignes et leur CA moyen, CA par salarié).
--    Jamais l'analyse d'un autre magasin.
-- 2. ecrire_concurrence() : il la tient sur ses magasins (objet entier réécrit, 300 concurrents au plus) ; toujours
--    aucun accès direct à la table.
-- 3. releves_enseignes() : tout compte ouvert (équipe, Direction, contrôle de gestion, franchisé) lit les relevés de
--    prix des 12 derniers mois faits chez une enseigne connue (cave ou bar en réseau), partout dans le réseau, sans
--    rien qui désigne un magasin V and B : ni son nom, ni le prix V and B relevé, ni l'auteur, ni le nom ou l'adresse
--    du concurrent. Seulement l'enseigne, sa famille, le département du point de vente relevé, le produit, le prix TTC,
--    la promotion et la date. Les caves indépendantes, la grande distribution et les bars sans enseigne restent au
--    magasin.
-- 4. regler_process accepte de cacher la page Concurrence au franchisé (0069 la réservait à l'équipe). Rien d'autre
--    ne change. Rejouer 0069 seule retire seulement ce réglage ; rejouer une migration plus ancienne ne retire pas
--    ces fonctions, qui ne renvoient que les magasins du franchisé ou des relevés sans magasin.
-- ════════════════════════════════════════════════════════════════

-- ── 1) Ce que le franchisé lit : l'analyse de ses magasins et les repères du réseau ─
CREATE OR REPLACE FUNCTION public.concurrence_franchise() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mag text[];
BEGIN
  IF public.mon_role() IS DISTINCT FROM 'franchise' THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  SELECT a.magasins INTO v_mag FROM public.acces_franchises a WHERE a.user_id = auth.uid();
  RETURN jsonb_build_object(
    'analyses', (SELECT coalesce(jsonb_object_agg(s.store_name, s.valeur), '{}'::jsonb) FROM public.suivi_magasins s
      WHERE s.cle = 'concurrence' AND s.store_name = ANY(coalesce(v_mag, '{}'))),
    'reperes', (SELECT public.json_sur(c.value) FROM public.app_config c WHERE c.key = 'concurrence_reperes'));
END $$;

-- ── 2) Le franchisé tient l'analyse de ses magasins (objet entier réécrit) ─
CREATE OR REPLACE FUNCTION public.ecrire_concurrence(p_store text, p_analyse jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mag text[]; v_liste jsonb;
BEGIN
  IF public.mon_role() IS DISTINCT FROM 'franchise' THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  SELECT a.magasins INTO v_mag FROM public.acces_franchises a WHERE a.user_id = auth.uid();
  IF p_store IS NULL OR NOT (p_store = ANY(coalesce(v_mag, '{}'))) THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF jsonb_typeof(p_analyse) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'format'; END IF;
  v_liste := coalesce(p_analyse->'concurrents', '[]'::jsonb);
  IF jsonb_typeof(v_liste) <> 'array' OR jsonb_array_length(v_liste) > 300
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_liste) e WHERE jsonb_typeof(e) <> 'object'
      OR jsonb_typeof(coalesce(e->'releves', '[]'::jsonb)) <> 'array') THEN RAISE EXCEPTION 'format'; END IF;
  IF length(p_analyse::text) > 300000 THEN RAISE EXCEPTION 'format'; END IF;
  IF jsonb_array_length(v_liste) = 0 THEN
    DELETE FROM public.suivi_magasins s WHERE s.store_name = p_store AND s.cle = 'concurrence';
    RETURN;
  END IF;
  INSERT INTO public.suivi_magasins AS s (store_name, cle, valeur) VALUES (p_store, 'concurrence', p_analyse)
  ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur, maj_le = now();
END $$;

-- ── 3) Relevés de prix des enseignes connues, dans tout le réseau, sans rien qui désigne un magasin ─
-- Département : celui du code postal de l'adresse relevée, sinon celui du magasin V and B qui a fait le relevé.
CREATE OR REPLACE FUNCTION public.releves_enseignes() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_depuis text := to_char(current_date - 365, 'YYYY-MM-DD');
BEGIN
  IF coalesce(public.mon_role(), '') NOT IN ('directeur', 'direction', 'rr', 'coach', 'franchise', 'controle_gestion') THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'enseigne', c->>'enseigne',
      'famille', c->>'famille',
      'dep', x.dep,
      'ref', coalesce(r->>'ref', ''),
      'produit', left(coalesce(r->>'produit', ''), 120),
      'prix', r->'prix',
      'promo', coalesce(r->'promo' = 'true'::jsonb, false),
      'le', r->>'le') ORDER BY r->>'le' DESC)
    FROM public.suivi_magasins s
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(s.valeur->'concurrents') = 'array' THEN s.valeur->'concurrents' ELSE '[]'::jsonb END) c
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(c->'releves') = 'array' THEN c->'releves' ELSE '[]'::jsonb END) r
    CROSS JOIN LATERAL (SELECT coalesce(
        (SELECT CASE WHEN m[1] LIKE '97%' THEN left(m[1], 3) ELSE left(m[1], 2) END FROM regexp_match(coalesce(c->>'adresse', ''), '(?:^|\D)(\d{5})(?:\D|$)') m),
        (SELECT nullif(trim(o.dept), '') FROM public.store_overrides o WHERE o.store_name = s.store_name)) AS dep) x
    WHERE s.cle = 'concurrence' AND jsonb_typeof(s.valeur) = 'object' AND jsonb_typeof(c) = 'object' AND jsonb_typeof(r) = 'object'
      AND coalesce(trim(c->>'enseigne'), '') <> '' AND jsonb_typeof(r->'prix') = 'number'
      AND coalesce(r->>'le', '') ~ '^\d{4}-\d{2}-\d{2}$' AND r->>'le' >= v_depuis), '[]'::jsonb);
END $$;

-- ── 4) Pages cachées : Concurrence aussi pour le franchisé ─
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
  -- Pages du menu qui se cachent, et pour qui (0069 ; 0070 : Concurrence aussi pour le franchisé)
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
      '/marche-exterieur', v_tous, '/concurrence', v_tous, '/infos', v_tous, '/demandes', v_tous);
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

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['concurrence_franchise()', 'ecrire_concurrence(text, jsonb)', 'releves_enseignes()', 'regler_process(text, jsonb)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0070', 'concurrence_franchise')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
