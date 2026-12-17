-- ════════════════════════════════════════════════════════════════
-- V and B — Réenregistrer une simulation rouverte (Joseph, 17/12/2026 : « quand je rouvre une simulation, je ne peux
-- pas réenregistrer les mises à jour, je suis obligé de recréer un nouveau nom et supprimer l'ancienne »). Réexécutable.
-- Schéma : pilotage
-- Une simulation gardée, rouverte dans son simulateur, s'enregistre par-dessus elle-même : son nom, ses saisies
-- (`donnees`) et sa phrase de résultat (`resume`) changent. Seuls son auteur (sur ses magasins) et le Directeur le
-- peuvent, comme pour la retirer ; les autres en gardent une copie à leur nom. `modifie_le` est posé par la base.
-- Les colonnes du bilan (0056 : événement, édition, réalisé) restent modifiables par toute l'équipe du magasin.
-- Suppose 0056_bilan_evenements.sql. Sans schéma pilotage (base de l'app seule), ne fait rien.
-- ════════════════════════════════════════════════════════════════

DO $migration$
BEGIN
  IF to_regclass('pilotage.simulations') IS NULL THEN RETURN; END IF;

  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS modifie_le timestamptz;

  -- Droit de mise à jour : les colonnes du bilan (0056), plus le nom, les saisies et la phrase de résultat.
  -- La règle `perimetre_realise` (0056) borne toujours aux magasins de chacun ; le déclencheur ci-dessous à l'auteur.
  REVOKE UPDATE ON pilotage.simulations FROM PUBLIC, anon, authenticated;
  GRANT UPDATE (evenement, edition, realise, nom, donnees, resume) ON pilotage.simulations TO authenticated;

  CREATE OR REPLACE FUNCTION pilotage.simulations_reenregistrer() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $f$
  BEGIN
    IF (NEW.nom, NEW.donnees, NEW.resume) IS DISTINCT FROM (OLD.nom, OLD.donnees, OLD.resume) THEN
      IF NOT (public.est_directeur() OR OLD.auteur = auth.uid()) THEN
        RAISE EXCEPTION 'Seul son auteur ou le Directeur réenregistre une simulation' USING ERRCODE = '42501';
      END IF;
      NEW.modifie_le := now();
    ELSE
      NEW.modifie_le := OLD.modifie_le;
    END IF;
    RETURN NEW;
  END $f$;
  DROP TRIGGER IF EXISTS simulations_reenregistrer ON pilotage.simulations;
  CREATE TRIGGER simulations_reenregistrer BEFORE UPDATE ON pilotage.simulations FOR EACH ROW EXECUTE FUNCTION pilotage.simulations_reenregistrer();
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0062', 'simulations_reenregistrer')
ON CONFLICT (numero) DO UPDATE SET passee_le = now();
