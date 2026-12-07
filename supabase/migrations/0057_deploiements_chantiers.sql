-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — suivi des déploiements (concept 2.0, corners…) lu par le franchisé (Joseph, 07/12/2026). Réexécutable.
--
-- Les déploiements deviennent des chantiers : magasins concernés, étapes datées (prévu, fait), porteur par magasin.
-- Tout reste dans la clé « deploiements » d'app_config (chantiers, écrits par le Directeur) et dans la rubrique
-- « deploiements » de suivi_magasins (état, étapes et porteur de chaque magasin, écrits par l'équipe) : aucune table,
-- aucune règle d'accès ne change.
-- Seule nouveauté : animation_franchise() renvoie au franchisé, sous la clé « deploiements », les chantiers que le
-- Directeur a partagés (champ « franchise » à vrai) et qui concernent l'un de ses magasins, sans la liste des autres
-- magasins concernés, avec l'avancement de ses magasins seulement. Le reste de la fonction est identique à 0048.
-- Rejouer 0048 seule ne fait que lui retirer cette lecture.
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
        )), '{}'::jsonb) FROM public.suivi_magasins s WHERE s.cle = 'deploiements' AND s.store_name = ANY(v_mag) AND jsonb_typeof(s.valeur) = 'object')));
END $$;
REVOKE ALL ON FUNCTION public.animation_franchise() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.animation_franchise() TO authenticated;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0057', 'deploiements_chantiers')
ON CONFLICT (numero) DO UPDATE SET passee_le = now();
