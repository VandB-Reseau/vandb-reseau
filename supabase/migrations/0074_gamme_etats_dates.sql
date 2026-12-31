-- ════════════════════════════════════════════════════════════════
-- V and B — Gamme : plusieurs états datés par magasin (Joseph, 31/12/2026). Réexécutable.
-- Schéma : pilotage
-- « Un état à l'instant t, mais qu'on puisse modifier ou en faire un autre à une autre date sur le même magasin. »
-- pilotage.gammes passe d'une ligne par magasin à une ligne par magasin et par date (etat_le) : ses fichiers, sa place et
-- ses choix. Une seule par jour et par magasin. Rien n'est effacé : le travail déjà enregistré devient le premier état du
-- magasin, daté de son dernier fichier. Les accès de 0065 ne changent pas ; la date s'écrit par ceux qui écrivent la ligne.
-- L'app d'avant et celle d'après marchent toutes les deux, que ce script soit passé ou non.
-- ════════════════════════════════════════════════════════════════

DO $migration$
DECLARE cle text;
BEGIN
  IF to_regclass('pilotage.gammes') IS NULL THEN RETURN; END IF;

  ALTER TABLE pilotage.gammes ADD COLUMN IF NOT EXISTS etat_le date;
  -- Sans toucher à la version, à la date ni à l'auteur du dernier enregistrement
  IF EXISTS (SELECT 1 FROM pilotage.gammes WHERE etat_le IS NULL) THEN
    ALTER TABLE pilotage.gammes DISABLE TRIGGER gammes_trace;
    UPDATE pilotage.gammes g SET etat_le = COALESCE(
      (SELECT max((f ->> 'le')::date) FROM jsonb_each(g.exports) z(zone, l), LATERAL jsonb_array_elements(CASE jsonb_typeof(z.l) WHEN 'array' THEN z.l ELSE '[]'::jsonb END) f WHERE f ->> 'le' ~ '^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$'),
      (g.maj_le AT TIME ZONE 'Europe/Paris')::date) WHERE etat_le IS NULL;
    ALTER TABLE pilotage.gammes ENABLE TRIGGER gammes_trace;
  END IF;
  ALTER TABLE pilotage.gammes ALTER COLUMN etat_le SET DEFAULT (now() AT TIME ZONE 'Europe/Paris')::date;
  ALTER TABLE pilotage.gammes ALTER COLUMN etat_le SET NOT NULL;

  SELECT string_agg(a.attname, ',' ORDER BY k.n) INTO cle FROM pg_constraint c, LATERAL unnest(c.conkey) WITH ORDINALITY k(num, n) JOIN pg_attribute a ON a.attnum = k.num
    WHERE c.conrelid = 'pilotage.gammes'::regclass AND c.contype = 'p' AND a.attrelid = c.conrelid;
  IF cle IS DISTINCT FROM 'store_name,etat_le' THEN
    ALTER TABLE pilotage.gammes DROP CONSTRAINT IF EXISTS gammes_pkey;
    ALTER TABLE pilotage.gammes ADD CONSTRAINT gammes_pkey PRIMARY KEY (store_name, etat_le);
  END IF;

  GRANT INSERT (etat_le), UPDATE (etat_le) ON pilotage.gammes TO authenticated;
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0074', 'gamme_etats_dates')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
