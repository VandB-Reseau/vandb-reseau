-- Utilisateurs et droits (0059) dans la base complète (app et pilotage) : le Coach valide un budget seulement si
-- l'interrupteur est ouvert ; le contrôle de gestion arrivé à sa fin d'accès ne lit plus rien. Données fictives.
\set ON_ERROR_STOP 1
CREATE OR REPLACE FUNCTION pg_temp.refuse(appel text) RETURNS bigint LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE appel; RETURN 0;
EXCEPTION WHEN others THEN RETURN 1;
END $$;
CREATE OR REPLACE FUNCTION pg_temp.attendre(libelle text, obtenu bigint, attendu bigint) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF obtenu IS DISTINCT FROM attendu THEN RAISE EXCEPTION 'ÉCHEC : % (obtenu %, attendu %)', libelle, obtenu, attendu; END IF;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.refuse(text), pg_temp.attendre(text, bigint, bigint) TO authenticated;

INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000d', 'directeur@exemple.fr', '{"role":"directeur"}'),
  ('00000000-0000-0000-0000-00000000000c', 'coach@exemple.fr', '{"role":"coach","coach":"Coach Nord"}'),
  ('00000000-0000-0000-0000-0000000000cc', 'controle@exemple.fr', '{}')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.perimetre_equipe (store_name, coach, rrs) VALUES ('Lille', 'Coach Nord', '{}') ON CONFLICT DO NOTHING;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
INSERT INTO pilotage.budgets (store_name, annee, proposition, hypotheses) VALUES ('Lille', 2027, '{}', '{}') ON CONFLICT DO NOTHING;

SET ROLE authenticated;
SELECT public.definir_role('00000000-0000-0000-0000-0000000000cc', 'controle_gestion', 'Camille CONTROLE');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
WITH m AS (UPDATE pilotage.budgets SET statut = 'valide' WHERE store_name = 'Lille' RETURNING 1)
SELECT pg_temp.attendre('Coach : ne valide pas un budget (interrupteur fermé)', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Coach : ses droits le disent', (pilotage.mes_droits()->>'valider_budget')::boolean::int, 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.regler_droit('coach_valide_budget', true);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ses droits le disent (interrupteur ouvert)', (pilotage.mes_droits()->>'valider_budget')::boolean::int, 1);
SELECT pg_temp.attendre('Coach : ne touche pas au contenu du budget', pg_temp.refuse('UPDATE pilotage.budgets SET hypotheses = ''{"x":1}'' WHERE store_name = ''Lille'''), 1);
WITH m AS (UPDATE pilotage.budgets SET statut = 'valide' WHERE store_name = 'Lille' RETURNING 1)
SELECT pg_temp.attendre('Coach : valide le budget de son magasin (interrupteur ouvert)', (SELECT count(*) FROM m), 1);
-- Contrôle de gestion : désigné depuis la page Utilisateurs, coupé par sa fin d'accès et par l'interrupteur
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000cc';
SELECT pg_temp.attendre('Contrôle de gestion : lit les budgets', (SELECT count(*) FROM pilotage.budgets WHERE store_name = 'Lille'), 1);
SELECT pg_temp.attendre('Contrôle de gestion : modifie les paramètres', pilotage.peut_parametrer()::int, 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.regler_droit('controle_gestion_parametres', false);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000cc';
SELECT pg_temp.attendre('Contrôle de gestion : plus de paramètres (interrupteur fermé)', pilotage.peut_parametrer()::int, 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000cc', public.aujourdhui_paris() - 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000cc';
SELECT pg_temp.attendre('Contrôle de gestion : fin d''accès passée, plus aucun budget', (SELECT count(*) FROM pilotage.budgets), 0);
SELECT pg_temp.attendre('Contrôle de gestion : ni ses droits', (pilotage.mes_droits()->>'controle_gestion')::boolean::int, 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.couper_acces('00000000-0000-0000-0000-0000000000cc');
SELECT pg_temp.attendre('Couper : le contrôle de gestion n''est plus désigné', (SELECT count(*) FROM pilotage.controle_gestion WHERE user_id = '00000000-0000-0000-0000-0000000000cc'), 0);
SELECT public.rouvrir_acces('00000000-0000-0000-0000-0000000000cc');
SELECT pg_temp.attendre('Rouvrir : le contrôle de gestion est de nouveau désigné', (SELECT count(*) FROM pilotage.controle_gestion WHERE user_id = '00000000-0000-0000-0000-0000000000cc'), 1);
RESET ROLE;
