-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — photos dans Mon journal du Directeur (Joseph, 31/12/2026 : « sur le journal perso, possible
-- d'ajouter des photos »).
-- Réexécutable. Suppose 0071 (journal_perso) et 0005 (est_directeur).
--
-- 1) Colonne photos de journal_perso : liste [{chemin, taille}], 12 photos au plus par passage.
-- 2) Seau privé « journal » (JPEG réduits par l'app, 5 Mo au plus), à part du seau « photos » que toute l'équipe lit.
--    Chaque compte range ses photos sous son identifiant : « <uid>/… ». Seul ce compte les lit, les ajoute ou les
--    supprime, et seulement s'il est Directeur : ni la Direction, ni un Administrateur, ni un second Directeur.
--    Rejouée seule, elle ne rouvre aucun accès.
-- ════════════════════════════════════════════════════════════════

ALTER TABLE public.journal_perso ADD COLUMN IF NOT EXISTS photos jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.journal_perso DROP CONSTRAINT IF EXISTS journal_perso_photos;
ALTER TABLE public.journal_perso ADD CONSTRAINT journal_perso_photos
  CHECK (jsonb_typeof(photos) = 'array' AND jsonb_array_length(photos) <= 12);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('journal', 'journal', false, 5242880, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

DROP POLICY IF EXISTS "journal_lecture" ON storage.objects;
DROP POLICY IF EXISTS "journal_ajout" ON storage.objects;
DROP POLICY IF EXISTS "journal_suppression" ON storage.objects;
CREATE POLICY "journal_lecture" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'journal' AND split_part(name, '/', 1) = (SELECT auth.uid())::text AND (SELECT public.est_directeur()));
CREATE POLICY "journal_ajout" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'journal' AND split_part(name, '/', 1) = (SELECT auth.uid())::text AND (SELECT public.est_directeur()));
CREATE POLICY "journal_suppression" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'journal' AND split_part(name, '/', 1) = (SELECT auth.uid())::text AND (SELECT public.est_directeur()));

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0072', 'journal_photos')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
