-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — le franchisé prévenu d'un compte rendu de visite (Joseph, 18/12/2026 : « le compte rendu de visite,
-- normalement, le franchisé il a accès »). Réexécutable. Suppose 0059, 0060, 0061 et 0063.
--
-- Le compte rendu de visite officiel (et son PDF) est lu par le franchisé de ses magasins depuis toujours
-- (espace_franchise, liste « visits ») ; seuls le carnet et les notes de l'équipe lui restent cachés. regler_process
-- accepte donc « franchise » pour compteRenduVisite. Rien d'autre ne change : aucune lecture nouvelle n'est ouverte,
-- le carnet, la nine box, le rythme des visites et le rapport du mois restent refusés au franchisé.
-- Rejouer seule 0063 ne fait que refuser à nouveau « franchise » pour cet événement ; aucun accès n'est rouvert.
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

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.regler_process(text, jsonb) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.regler_process(text, jsonb) TO authenticated;
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0064', 'notifications_visite_franchise')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
