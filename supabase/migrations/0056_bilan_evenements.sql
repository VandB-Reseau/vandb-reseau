-- ════════════════════════════════════════════════════════════════
-- V and B — Bilan des événements (Joseph, 29/11/2026). Réexécutable.
-- Schéma : pilotage
-- Une simulation gardée d'un événement (soirée, contrat extérieur, gros marché, dimanche ou jour férié) reçoit, après
-- l'événement, son réalisé (CA HT, taux de marge, coûts HT, ce qu'on retient), pour le comparer au prévu ; et le nom de
-- l'événement avec l'année de l'édition, pour la comparer à l'édition de l'an passé.
-- Jusqu'ici une simulation gardée ne se modifiait jamais : seules ces trois colonnes s'écrivent après coup (droit de mise à
-- jour limité aux colonnes), par les mêmes personnes que « Garder » (Directeur, RR, Coach, franchisé, sur leurs magasins).
-- Qui a saisi le réalisé et quand : posés par la base. Le reste de la simulation ne change pas.
-- Suppose les migrations du schéma pilotage 0031 à 0038. Sans schéma pilotage (base de l'app seule), ne fait rien.
-- ════════════════════════════════════════════════════════════════

DO $migration$
BEGIN
  IF to_regclass('pilotage.simulations') IS NULL THEN RETURN; END IF;

  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS evenement text;
  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS edition integer;
  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS realise jsonb;
  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS realise_le timestamptz;
  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS realise_nom text;
  ALTER TABLE pilotage.simulations ADD COLUMN IF NOT EXISTS realise_role text;
  ALTER TABLE pilotage.simulations DROP CONSTRAINT IF EXISTS simulations_evenement_check;
  ALTER TABLE pilotage.simulations ADD CONSTRAINT simulations_evenement_check CHECK (evenement IS NULL OR (btrim(evenement) <> '' AND length(evenement) <= 80));
  ALTER TABLE pilotage.simulations DROP CONSTRAINT IF EXISTS simulations_edition_check;
  ALTER TABLE pilotage.simulations ADD CONSTRAINT simulations_edition_check CHECK (edition IS NULL OR edition BETWEEN 2000 AND 2100);
  ALTER TABLE pilotage.simulations DROP CONSTRAINT IF EXISTS simulations_realise_check;
  ALTER TABLE pilotage.simulations ADD CONSTRAINT simulations_realise_check CHECK (realise IS NULL OR (jsonb_typeof(realise) = 'object' AND length(realise::text) <= 2000));
  CREATE INDEX IF NOT EXISTS simulations_evenement ON pilotage.simulations (store_name, edition) WHERE evenement IS NOT NULL;

  -- Mise à jour : seulement ces trois colonnes, sur ses magasins (comme « Garder » : ni Direction, ni contrôle de gestion)
  DROP POLICY IF EXISTS "perimetre_realise" ON pilotage.simulations;
  CREATE POLICY "perimetre_realise" ON pilotage.simulations FOR UPDATE TO authenticated
    USING ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]))
    WITH CHECK ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]));
  REVOKE UPDATE ON pilotage.simulations FROM PUBLIC, anon, authenticated;
  GRANT UPDATE (evenement, edition, realise) ON pilotage.simulations TO authenticated;

  -- Qui a saisi le réalisé, posé par la base ; à la création, rien n'est encore réalisé par personne
  CREATE OR REPLACE FUNCTION pilotage.simulations_realise() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $f$
  BEGIN
    IF TG_OP = 'INSERT' OR NEW.realise IS DISTINCT FROM OLD.realise THEN
      IF NEW.realise IS NULL THEN
        NEW.realise_le := NULL; NEW.realise_nom := NULL; NEW.realise_role := NULL;
      ELSE
        NEW.realise_le := now(); NEW.realise_nom := pilotage.mon_nom(); NEW.realise_role := public.mon_role();
      END IF;
    ELSE
      NEW.realise_le := OLD.realise_le; NEW.realise_nom := OLD.realise_nom; NEW.realise_role := OLD.realise_role;
    END IF;
    RETURN NEW;
  END $f$;
  DROP TRIGGER IF EXISTS simulations_realise ON pilotage.simulations;
  CREATE TRIGGER simulations_realise BEFORE INSERT OR UPDATE ON pilotage.simulations FOR EACH ROW EXECUTE FUNCTION pilotage.simulations_realise();
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0056', 'bilan_evenements')
ON CONFLICT (numero) DO UPDATE SET passee_le = now();
