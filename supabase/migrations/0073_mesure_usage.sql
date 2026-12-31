-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — mesure simple de l'usage de l'app (Joseph, 31/12/2026 : « combien de temps ils passent par jour
-- ou par semaine sur l'outil et quels sont les onglets qu'ils utilisent le plus. Un truc très simple, pas les
-- espionner » ; pistes retenues : temps actif, rubriques ouvertes, page Usage du Directeur, équipe comprise).
-- Réexécutable. Suppose 0005 (est_directeur).
--
-- Table usage_jour : un cumul par compte, par jour (Paris) et par rubrique de l'app : secondes actives (onglet au
-- premier plan et un geste dans les 2 dernières minutes) et nombre d'ouvertures. Ni ce qui est saisi, ni l'heure, ni
-- l'ordre des pages. Personne ne lit ni n'écrit la table directement :
--   - noter_usage() ajoute au cumul du compte connecté, et à lui seul (900 s au plus par envoi, 24 h par jour) ;
--   - usage_comptes() rend les cumuls de tous les comptes au Directeur, et à personne d'autre.
-- Rejouée seule, elle ne rouvre aucun accès.
-- ════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.usage_jour (
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  jour       date NOT NULL,
  rubrique   text NOT NULL CHECK (rubrique ~ '^[a-z0-9-]{1,40}$'),
  secondes   integer NOT NULL DEFAULT 0 CHECK (secondes BETWEEN 0 AND 86400),
  ouvertures integer NOT NULL DEFAULT 0 CHECK (ouvertures >= 0),
  PRIMARY KEY (user_id, jour, rubrique)
);
CREATE INDEX IF NOT EXISTS usage_jour_jour ON public.usage_jour (jour);

ALTER TABLE public.usage_jour ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'usage_jour' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.usage_jour', p.policyname);
  END LOOP;
END $$;
REVOKE ALL ON public.usage_jour FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.noter_usage(p_rubrique text, p_secondes integer, p_ouvertures integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR p_rubrique IS NULL OR p_rubrique !~ '^[a-z0-9-]{1,40}$' THEN RETURN; END IF;
  INSERT INTO public.usage_jour AS u (user_id, jour, rubrique, secondes, ouvertures)
  VALUES (auth.uid(), (now() AT TIME ZONE 'Europe/Paris')::date, p_rubrique,
          least(greatest(coalesce(p_secondes, 0), 0), 900), least(greatest(coalesce(p_ouvertures, 0), 0), 100))
  ON CONFLICT (user_id, jour, rubrique) DO UPDATE
    SET secondes = least(u.secondes + excluded.secondes, 86400), ouvertures = u.ouvertures + excluded.ouvertures;
END $$;
REVOKE ALL ON FUNCTION public.noter_usage(text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.noter_usage(text, integer, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.usage_comptes(p_depuis date)
RETURNS TABLE (user_id uuid, jour date, rubrique text, secondes integer, ouvertures integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.user_id, u.jour, u.rubrique, u.secondes, u.ouvertures
  FROM public.usage_jour u
  WHERE public.est_directeur() AND u.jour >= p_depuis
  ORDER BY u.jour, u.user_id, u.rubrique
$$;
REVOKE ALL ON FUNCTION public.usage_comptes(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.usage_comptes(date) TO authenticated;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0073', 'mesure_usage')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
