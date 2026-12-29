-- ════════════════════════════════════════════════════════════════
-- V and B — Gamme et commande (Joseph, 29/12/2026). Réexécutable.
-- Schéma : pilotage
-- L'outil « Gamme et commande » entre dans l'app. Deux tables :
-- 1. gammes : une ligne par magasin, ses exports de caisse (stock, ventes de la cave et du bar) et son suivi (réglages,
--    choix, commandes passées, remplacements, déstockage). Table à part de suivi_magasins : une ligne pèse plusieurs
--    centaines de ko, elle se lit magasin par magasin, seulement quand l'outil s'ouvre.
--    Lue par l'équipe (son périmètre), la Direction et le franchisé (ses magasins) ; écrite par les mêmes, sauf la
--    Direction. Le contrôle de gestion n'y a pas accès. Le numéro de version, posé par la base, évite qu'un écran resté
--    ouvert écrase le travail d'un autre.
-- 2. gamme_referentiel : classement des produits par unité de besoin, cœur de gamme et magasin d'exemple (sans nom).
--    Lu par les comptes qui ont un rôle, écrit par le Directeur seul. Le dépôt est public : ces données n'y sont jamais.
-- Sans schéma pilotage (base de l'app seule), ne fait rien.
-- ════════════════════════════════════════════════════════════════

DO $migration$
DECLARE p record;
BEGIN
  IF to_regnamespace('pilotage') IS NULL OR to_regprocedure('pilotage.mes_magasins()') IS NULL THEN RETURN; END IF;

  CREATE TABLE IF NOT EXISTS pilotage.gammes (
    store_name text PRIMARY KEY CHECK (store_name <> ''),
    exports    jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(exports) = 'object' AND length(exports::text) <= 4000000),
    suivi      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(suivi) = 'object' AND length(suivi::text) <= 4000000),
    version    integer NOT NULL DEFAULT 1,
    maj_le     timestamptz NOT NULL DEFAULT now(),
    maj_nom    text,
    maj_role   text
  );
  CREATE TABLE IF NOT EXISTS pilotage.gamme_referentiel (
    cle    text PRIMARY KEY CHECK (cle IN ('classement', 'coeur', 'exemple')),
    valeur jsonb NOT NULL CHECK (jsonb_typeof(valeur) = 'object' AND length(valeur::text) <= 4000000),
    maj_le timestamptz NOT NULL DEFAULT now()
  );

  -- Règles d'accès : on repart de zéro à chaque passage
  ALTER TABLE pilotage.gammes ENABLE ROW LEVEL SECURITY;
  ALTER TABLE pilotage.gamme_referentiel ENABLE ROW LEVEL SECURITY;
  FOR p IN SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'pilotage' AND tablename IN ('gammes', 'gamme_referentiel') LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON pilotage.%I', p.policyname, p.tablename);
  END LOOP;
  REVOKE ALL ON pilotage.gammes, pilotage.gamme_referentiel FROM PUBLIC, anon, authenticated;

  CREATE POLICY "perimetre_lecture" ON pilotage.gammes FOR SELECT TO authenticated
    USING ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('direction', 'rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]));
  CREATE POLICY "perimetre_ajout" ON pilotage.gammes FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]));
  CREATE POLICY "perimetre_maj" ON pilotage.gammes FOR UPDATE TO authenticated
    USING ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]))
    WITH CHECK ((SELECT public.est_directeur())
      OR ((SELECT public.mon_role()) IN ('rr', 'coach', 'franchise') AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]));
  GRANT SELECT, INSERT (store_name, exports, suivi), UPDATE (exports, suivi) ON pilotage.gammes TO authenticated;

  CREATE POLICY "roles_lecture" ON pilotage.gamme_referentiel FOR SELECT TO authenticated
    USING ((SELECT public.mon_role()) IN ('directeur', 'direction', 'rr', 'coach', 'franchise'));
  CREATE POLICY "directeur_ajout" ON pilotage.gamme_referentiel FOR INSERT TO authenticated WITH CHECK ((SELECT public.est_directeur()));
  CREATE POLICY "directeur_maj" ON pilotage.gamme_referentiel FOR UPDATE TO authenticated
    USING ((SELECT public.est_directeur())) WITH CHECK ((SELECT public.est_directeur()));
  GRANT SELECT, INSERT (cle, valeur), UPDATE (cle, valeur) ON pilotage.gamme_referentiel TO authenticated;

  -- Version, date et auteur posés par la base, jamais par l'écran
  CREATE OR REPLACE FUNCTION pilotage.gammes_trace() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $f$
  BEGIN
    NEW.version := CASE WHEN TG_OP = 'INSERT' THEN 1 ELSE OLD.version + 1 END;
    NEW.maj_le := now(); NEW.maj_nom := pilotage.mon_nom(); NEW.maj_role := public.mon_role();
    RETURN NEW;
  END $f$;
  DROP TRIGGER IF EXISTS gammes_trace ON pilotage.gammes;
  CREATE TRIGGER gammes_trace BEFORE INSERT OR UPDATE ON pilotage.gammes FOR EACH ROW EXECUTE FUNCTION pilotage.gammes_trace();

  CREATE OR REPLACE FUNCTION pilotage.gamme_referentiel_trace() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $f$
  BEGIN NEW.maj_le := now(); RETURN NEW; END $f$;
  DROP TRIGGER IF EXISTS gamme_referentiel_trace ON pilotage.gamme_referentiel;
  CREATE TRIGGER gamme_referentiel_trace BEFORE INSERT OR UPDATE ON pilotage.gamme_referentiel FOR EACH ROW EXECUTE FUNCTION pilotage.gamme_referentiel_trace();
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0065', 'gamme_commande')
ON CONFLICT (numero) DO UPDATE SET passee_le = now();
