-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — toutes les notifications de la cloche dans les process (Joseph, 11/12/2026 : « dans la partie
-- utilisateurs, process, il manque les notifications des actions, des alertes, des nine box à jour… » ; « des visites
-- en retard, des nouveaux comptes rendus sortis »). Réexécutable. Suppose 0059 et 0060.
--
-- 1. regler_process accepte un troisième process, « notifications » : pour chaque événement, les rôles prévenus.
--    Rôles proposés par événement (mêmes listes que src/data/process.ts) ; le franchisé seulement pour ce qui lui est
--    déjà montré (comptes rendus d'échange, alertes et commentaires de son budget, clôture du mois), jamais le carnet,
--    la nine box, le rythme de visite ni le rapport du mois. « porteur » : la personne qui porte la tâche.
--    Un événement absent garde son réglage par défaut (celui de l'app avant ce réglage).
-- 2. notifications_franchise() : le franchisé ne lit pas app_config ; elle lui renvoie les seuls réglages des
--    notifications (aucune donnée de magasin). Un compte sans accès ouvert ou arrivé à sa fin n'a rien.
-- Rejouer seule 0060 ne fait que refuser à nouveau le réglage des notifications ; aucun accès n'est rouvert.
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.regler_process(p_process text, p_reglage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_permis text[]; v_prevenus text[]; v_porteur text; v_propre jsonb; v_actuel jsonb; v_detail text;
  v_evenements jsonb := jsonb_build_object(
    'tacheRetard',        jsonb_build_array('porteur', 'directeur', 'direction', 'rr', 'coach'),
    'compteRenduVisite',  jsonb_build_array('directeur', 'direction', 'rr', 'coach'),
    'compteRenduEchange', jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'franchise'),
    'visiteRetard',       jsonb_build_array('directeur', 'direction', 'rr', 'coach'),
    'nineBox',            jsonb_build_array('directeur', 'direction', 'rr', 'coach'),
    'alerteBudget',       jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'franchise'),
    'alerteCarnet',       jsonb_build_array('directeur', 'direction', 'rr', 'coach'),
    'commentaireBudget',  jsonb_build_array('directeur', 'direction', 'rr', 'coach', 'franchise'),
    'rapportMois',        jsonb_build_array('directeur', 'direction', 'rr', 'coach'),
    'clotureMois',        jsonb_build_array('franchise', 'coach', 'rr'));
  k text; v jsonb;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_process NOT IN ('ouvertures', 'deploiements', 'notifications') OR jsonb_typeof(p_reglage) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'format'; END IF;

  IF p_process = 'notifications' THEN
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

-- ── 2) Lecture des réglages des notifications par tout compte ouvert (le franchisé ne lit pas app_config)
CREATE OR REPLACE FUNCTION public.notifications_franchise() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  IF coalesce(public.mon_role(), '') NOT IN ('directeur', 'direction', 'rr', 'coach', 'franchise', 'controle_gestion') THEN RETURN '{}'::jsonb; END IF;
  SELECT public.json_sur(c.value)->'notifications' INTO v FROM public.app_config c WHERE c.key = 'process';
  RETURN CASE WHEN jsonb_typeof(v) = 'object' THEN v ELSE '{}'::jsonb END;
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['regler_process(text, jsonb)', 'notifications_franchise()'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0061', 'process_notifications')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
