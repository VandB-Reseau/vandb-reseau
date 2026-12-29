-- ════════════════════════════════════════════════════════════════
-- V and B — Réglages de « Gamme et commande » centralisés (Joseph, 29/12/2026). Réexécutable.
-- Schéma : pilotage
-- Les réglages (franco, délai, stock minimum par rayon, saisonnalité…) quittent chaque magasin pour les Réglages de l'app :
-- une seule version pour tout le réseau, dans gamme_referentiel, clé « reglages ». Les règles d'accès de 0065 ne
-- changent pas : lue par les comptes qui ont un rôle, écrite par le Directeur seul.
-- Sans la table de 0065, ne fait rien.
-- ════════════════════════════════════════════════════════════════

DO $migration$
BEGIN
  IF to_regclass('pilotage.gamme_referentiel') IS NULL THEN RETURN; END IF;
  ALTER TABLE pilotage.gamme_referentiel DROP CONSTRAINT IF EXISTS gamme_referentiel_cle_check;
  ALTER TABLE pilotage.gamme_referentiel ADD CONSTRAINT gamme_referentiel_cle_check CHECK (cle IN ('classement', 'coeur', 'exemple', 'reglages'));
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0067', 'gamme_reglages_reseau')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
