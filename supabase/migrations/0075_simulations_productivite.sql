-- ════════════════════════════════════════════════════════════════
-- V and B — simulateur « Productivité et frais de personnel » (Joseph, 01/01/2027). Réexécutable.
-- Schéma : pilotage
-- Le simulateur se garde comme les autres : type `productivite`. Seule la liste des types permis change ; aucun accès ne
-- change (règles de pilotage 0031 inchangées). Avant ce script, le simulateur calcule mais ne s'enregistre pas.
-- ════════════════════════════════════════════════════════════════

DO $migration$
BEGIN
  IF to_regclass('pilotage.simulations') IS NULL THEN RETURN; END IF;
  ALTER TABLE pilotage.simulations DROP CONSTRAINT IF EXISTS simulations_type_check;
  ALTER TABLE pilotage.simulations ADD CONSTRAINT simulations_type_check CHECK (type IN (
    'embauche', 'prix', 'tresorerie', 'vente_additionnelle', 'reste_a_faire', 'soiree', 'achat', 'investissement',
    'exterieur', 'tireuses', 'pression', 'calculette', 'ouverture', 'remises_b2b', 'remuneration', 'loyer', 'mix', 'formation',
    'prix_fut', 'productivite'));
END $migration$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0075', 'simulations_productivite')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
