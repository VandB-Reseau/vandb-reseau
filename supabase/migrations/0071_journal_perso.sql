-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — journal personnel du Directeur (Joseph, 30/12/2026 : « un suivi des magasins vus, date et
-- commentaire général, juste pour le souvenir, accessible qu'à moi » ; « ça me permet de me souvenir lesquels je
-- n'ai pas vus »).
-- Réexécutable. Suppose 0021 (est_equipe) et 0005 (est_directeur).
--
-- Table journal_perso : une ligne par passage dans un magasin (magasin, date, commentaire). Chaque ligne appartient au
-- compte qui l'a écrite : seul ce compte la lit, la modifie ou la supprime, et seulement s'il est Directeur. Personne
-- d'autre, ni la Direction, ni un Administrateur, ni un second Directeur, ne voit le journal d'un autre. Rien n'en
-- sort ailleurs (ni notification, ni fil, ni espace du franchisé). Rejouée seule, elle ne rouvre aucun accès.
-- ════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.journal_perso (
  id          bigserial PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  store_name  text NOT NULL CHECK (length(btrim(store_name)) BETWEEN 1 AND 200),
  vu_le       date NOT NULL DEFAULT current_date,
  commentaire text NOT NULL DEFAULT '' CHECK (length(commentaire) <= 5000),
  cree_le     timestamptz NOT NULL DEFAULT now(),
  maj_le      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS journal_perso_compte ON public.journal_perso (user_id, vu_le DESC);

ALTER TABLE public.journal_perso ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'journal_perso' LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.journal_perso', p.policyname);
  END LOOP;
END $$;
CREATE POLICY "lecture" ON public.journal_perso FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.est_directeur()));
CREATE POLICY "ajout" ON public.journal_perso FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.est_directeur()));
CREATE POLICY "modification" ON public.journal_perso FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.est_directeur()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT public.est_directeur()));
CREATE POLICY "suppression" ON public.journal_perso FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.est_directeur()));
REVOKE ALL ON public.journal_perso FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_perso TO authenticated;
REVOKE ALL ON SEQUENCE public.journal_perso_id_seq FROM PUBLIC, anon;
GRANT USAGE ON SEQUENCE public.journal_perso_id_seq TO authenticated;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0071', 'journal_perso')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
