-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — étapes d'ouverture dans les tâches, lues et cochées par le franchisé (Joseph, 09/12/2026). Réexécutable.
-- Suppose 0007 (franchise_du_magasin), 0044 (json_sur) et 0057 (animation_franchise).
--
-- Les étapes d'ouverture et de reprise restent dans la rubrique « ouverture » de suivi_magasins (écrite par l'équipe) et
-- dans les clés parcours_ouverture / parcours_reprise d'app_config (Directeur). L'application en fait des tâches, sans
-- rien recopier. Aucune table, aucune règle d'accès ne change.
-- 1. animation_franchise() renvoie en plus au franchisé, pour ses magasins, les étapes d'ouverture (clé « ouvertures »,
--    jamais la reprise ni son repreneur) et le modèle des étapes d'une ouverture (clé « parcours_ouverture »). Le reste
--    est identique à 0057 ; rejouer 0057 seule ne fait que lui retirer cette lecture.
-- 2. etape_ouverture_franchise() : le franchisé date (« Fait ») ou rouvre une étape d'ouverture de ses magasins, et
--    seulement une étape qui lui revient (responsable « franchise » : choix du magasin, sinon modèle du Directeur, sinon
--    modèle par défaut, où seul le recrutement de l'équipe lui revient). Il ne touche ni aux dates prévues, ni au
--    responsable, ni au commentaire, ni à la reprise.
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.animation_franchise() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_mag text[]; v_chantiers jsonb; v_ids text[];
BEGIN
  IF public.mon_role() IS DISTINCT FROM 'franchise' THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  SELECT a.magasins INTO v_mag FROM public.acces_franchises a WHERE a.user_id = auth.uid();
  v_mag := coalesce(v_mag, '{}');
  -- Chantiers partagés qui concernent l'un de ses magasins (sans « magasins » : tous les magasins sont concernés)
  SELECT coalesce(jsonb_agg(t - 'magasins'), '[]'::jsonb) INTO v_chantiers
  FROM public.app_config c,
       jsonb_array_elements(CASE WHEN jsonb_typeof(public.json_sur(c.value)->'thematiques') = 'array' THEN public.json_sur(c.value)->'thematiques' ELSE '[]'::jsonb END) t
  WHERE c.key = 'deploiements' AND jsonb_typeof(t) = 'object' AND t->>'franchise' = 'true'
    AND (jsonb_typeof(t->'magasins') IS DISTINCT FROM 'array' OR t->'magasins' ?| v_mag);
  SELECT coalesce(array_agg(x->>'id'), '{}') INTO v_ids FROM jsonb_array_elements(v_chantiers) x;
  RETURN jsonb_build_object(
    'temps_forts', coalesce((SELECT public.json_sur(c.value) FROM public.app_config c WHERE c.key = 'temps_forts'), '[]'::jsonb),
    'parcours_integration', (SELECT public.json_sur(c.value) FROM public.app_config c WHERE c.key = 'parcours_integration'),
    'integration', (SELECT coalesce(jsonb_object_agg(s.store_name, s.valeur), '{}'::jsonb) FROM public.suivi_magasins s
      WHERE s.cle = 'integration' AND s.store_name = ANY(v_mag)),
    'equipements', (SELECT coalesce(jsonb_object_agg(s.store_name, s.valeur), '{}'::jsonb) FROM public.suivi_magasins s
      WHERE s.cle = 'equipements' AND s.store_name = ANY(v_mag)),
    'operations', (SELECT coalesce(jsonb_object_agg(s.store_name, s.valeur), '{}'::jsonb) FROM public.suivi_magasins s
      WHERE s.cle = 'operations' AND s.store_name = ANY(v_mag)),
    'exterieur', (SELECT coalesce(jsonb_object_agg(s.store_name, s.valeur), '{}'::jsonb) FROM public.suivi_magasins s
      WHERE s.cle = 'exterieur' AND s.store_name = ANY(v_mag)),
    -- 0057 : chantiers partagés et, pour ses magasins, l'état, les étapes et le porteur de ces chantiers seulement
    'deploiements', jsonb_build_object(
      'chantiers', v_chantiers,
      'magasins', (SELECT coalesce(jsonb_object_agg(s.store_name, jsonb_build_object(
          'valeurs', (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(CASE WHEN jsonb_typeof(s.valeur->'valeurs') = 'object' THEN s.valeur->'valeurs' ELSE '{}'::jsonb END) e(k, v) WHERE k = ANY(v_ids)),
          'etapes', (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(CASE WHEN jsonb_typeof(s.valeur->'etapes') = 'object' THEN s.valeur->'etapes' ELSE '{}'::jsonb END) e(k, v) WHERE k = ANY(v_ids)),
          'porteurs', (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(CASE WHEN jsonb_typeof(s.valeur->'porteurs') = 'object' THEN s.valeur->'porteurs' ELSE '{}'::jsonb END) e(k, v) WHERE k = ANY(v_ids))
        )), '{}'::jsonb) FROM public.suivi_magasins s WHERE s.cle = 'deploiements' AND s.store_name = ANY(v_mag) AND jsonb_typeof(s.valeur) = 'object')),
    -- 0058 : étapes d'ouverture de ses magasins (jamais la reprise) et modèle des étapes d'une ouverture
    'parcours_ouverture', (SELECT public.json_sur(c.value) FROM public.app_config c WHERE c.key = 'parcours_ouverture'),
    'ouvertures', (SELECT coalesce(jsonb_object_agg(s.store_name, jsonb_build_object('etapes', CASE WHEN jsonb_typeof(s.valeur->'etapes') = 'object' THEN s.valeur->'etapes' ELSE '{}'::jsonb END)), '{}'::jsonb)
      FROM public.suivi_magasins s WHERE s.cle = 'ouverture' AND s.store_name = ANY(v_mag) AND jsonb_typeof(s.valeur) = 'object'));
END $$;
REVOKE ALL ON FUNCTION public.animation_franchise() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.animation_franchise() TO authenticated;

CREATE OR REPLACE FUNCTION public.etape_ouverture_franchise(p_store text, p_etape text, p_fait text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_fr text := public.franchise_du_magasin(p_store);
  v_s jsonb;
  v_e jsonb;
  v_qui text;
  v_modele jsonb;
BEGIN
  IF coalesce(p_etape, '') = '' OR length(p_etape) > 60 THEN RAISE EXCEPTION 'action_introuvable'; END IF;
  IF p_fait IS NOT NULL AND p_fait !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'action_introuvable'; END IF;

  SELECT s.valeur INTO v_s FROM public.suivi_magasins s WHERE s.store_name = p_store AND s.cle = 'ouverture' FOR UPDATE;
  IF jsonb_typeof(v_s) IS DISTINCT FROM 'object' THEN v_s := '{}'::jsonb; END IF;
  IF jsonb_typeof(v_s->'etapes') IS DISTINCT FROM 'object' THEN v_s := v_s || '{"etapes": {}}'::jsonb; END IF;
  v_e := CASE WHEN jsonb_typeof(v_s->'etapes'->p_etape) = 'object' THEN v_s->'etapes'->p_etape ELSE '{"prevu": "", "fait": ""}'::jsonb END;

  -- Qui porte l'étape : le choix du magasin, sinon le modèle du Directeur, sinon le modèle par défaut
  v_qui := v_e->>'qui';
  IF v_qui IS NULL THEN
    SELECT public.json_sur(c.value) INTO v_modele FROM public.app_config c WHERE c.key = 'parcours_ouverture';
    IF jsonb_typeof(v_modele) = 'array' THEN
      SELECT x->>'responsable' INTO v_qui FROM jsonb_array_elements(v_modele) x WHERE jsonb_typeof(x) = 'object' AND x->>'id' = p_etape LIMIT 1;
    ELSIF p_etape = 'recrutement' THEN
      v_qui := 'franchise';
    END IF;
  END IF;
  IF v_qui IS DISTINCT FROM 'franchise' THEN RAISE EXCEPTION 'action_introuvable'; END IF;

  v_e := v_e || jsonb_build_object('fait', coalesce(p_fait, ''));
  v_s := jsonb_set(v_s, ARRAY['etapes', p_etape], v_e) || jsonb_build_object('par', v_fr, 'maj', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));

  INSERT INTO public.suivi_magasins AS s (store_name, cle, valeur) VALUES (p_store, 'ouverture', v_s)
  ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur, maj_le = now();
END $$;
REVOKE ALL ON FUNCTION public.etape_ouverture_franchise(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.etape_ouverture_franchise(text, text, text) TO authenticated;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0058', 'etapes_ouverture_taches')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
