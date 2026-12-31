-- Vérifie les règles d'accès après les migrations, avec des données fictives.
-- Chaque contrôle qui échoue arrête le script avec un message clair.
\set ON_ERROR_STOP 1

-- ── Comptes et périmètre fictifs
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000d', 'directeur@exemple.fr', '{"role":"directeur"}'),
  ('00000000-0000-0000-0000-00000000000c', 'coach@exemple.fr',     '{"role":"coach","coach":"Coach Nord"}'),
  ('00000000-0000-0000-0000-00000000000f', 'franchise@exemple.fr', '{"role":"franchise"}'),
  ('00000000-0000-0000-0000-000000000000', 'sansrole@exemple.fr',  '{}')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.acces_franchises (user_id, email, franchise, magasins)
VALUES ('00000000-0000-0000-0000-00000000000f', 'franchise@exemple.fr', 'Franchisé Test', '{Lille}') ON CONFLICT DO NOTHING;
INSERT INTO public.perimetre_equipe (store_name, coach, rrs) VALUES ('Lille', 'Coach Nord', '{}'), ('Nice', 'Coach Sud', '{}') ON CONFLICT DO NOTHING;
INSERT INTO public.visits (store, visit_date) VALUES ('Lille', '2026-10-01'), ('Nice', '2026-10-02');
-- Chiffres saisis fermés depuis 0041 : rouverts le temps des contrôles qui en ont besoin (refermés à la fin)
ALTER TABLE public.store_finance DISABLE TRIGGER store_finance_fermee;
INSERT INTO public.store_finance (store_name, month, ca_cave) VALUES ('Lille', '2026-09-01', 1), ('Nice', '2026-09-01', 1) ON CONFLICT DO NOTHING;
INSERT INTO public.app_config (key, value) VALUES ('params', '{}') ON CONFLICT DO NOTHING;
INSERT INTO public.app_config (key, value) VALUES ('bonnes_pratiques', '[{"id":"bp_t","titre":"Dégustation","magasin":"Lille"}]') ON CONFLICT DO NOTHING;
INSERT INTO storage.objects (bucket_id, name) VALUES ('photos', 'audit/Nice/1.jpg');
INSERT INTO public.store_overrides (store_name, resp) VALUES ('Lille', 'Paul LILLE'), ('Nice', 'Nina NICE');
INSERT INTO public.fiches_personnes (cle, fiche) VALUES ('directeur', '{}'), ('coach:Coach Nord', '{}'), ('coach:Coach Sud', '{}'), ('rr:rr1', '{}'),
  ('franchise:Paul LILLE', '{"telephone":"0600000000"}'), ('franchise:Franchisé Test', '{}'), ('franchise:Nina NICE', '{"naissance":"1980-01-01"}') ON CONFLICT DO NOTHING;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'actions',
  '[{"id":"l_a","action":"Refaire la vitrine"},{"id":"l_e","action":"Préparer le point marge","fil":"equipe","pieces":[{"chemin":"00000000-0000-0000-0000-00000000000c/marge.pdf"}]}]')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
INSERT INTO public.communications (titre, auteur_nom, auteur_role) VALUES ('Annonce réseau', 'Directeur', 'directeur') RETURNING id AS annonce \gset
CREATE OR REPLACE FUNCTION pg_temp.refuse(appel text) RETURNS bigint LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE appel; RETURN 0;
EXCEPTION WHEN others THEN RETURN 1;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.refuse(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION pg_temp.attendre(libelle text, obtenu bigint, attendu bigint) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF obtenu IS DISTINCT FROM attendu THEN RAISE EXCEPTION 'ÉCHEC : % (obtenu %, attendu %)', libelle, obtenu, attendu; END IF;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.attendre(text, bigint, bigint) TO authenticated, service_role;

-- ── Directeur : voit tout
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Directeur : toutes les visites', (SELECT count(*) FROM public.visits), 2);
SELECT pg_temp.attendre('Directeur : tous les chiffres', (SELECT count(*) FROM public.store_finance), 2);
SELECT pg_temp.attendre('Directeur : toutes les fiches des personnes', (SELECT count(*) FROM public.fiches_personnes), 7);

-- ── Coach : seulement ses magasins ; lit les référentiels sans les modifier
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : visites de ses magasins seulement', (SELECT count(*) FROM public.visits), 1);
SELECT pg_temp.attendre('Coach : chiffres de ses magasins seulement', (SELECT count(*) FROM public.store_finance), 1);
SELECT pg_temp.attendre('Coach : fiches de l''équipe et des franchisés de ses magasins', (SELECT count(*) FROM public.fiches_personnes), 6);
SELECT pg_temp.attendre('Coach : pas la fiche d''un franchisé d''un autre magasin', (SELECT count(*) FROM public.fiches_personnes WHERE cle = 'franchise:Nina NICE'), 0);
WITH m AS (UPDATE public.fiches_personnes SET fiche = '{}' WHERE cle = 'franchise:Paul LILLE' RETURNING 1)
SELECT pg_temp.attendre('Coach : ne modifie pas une fiche', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Coach : n''ajoute pas de fiche', pg_temp.refuse('INSERT INTO public.fiches_personnes (cle) VALUES (''coach:Intrus'')'), 1);
SELECT pg_temp.attendre('Coach : plus de fiches dans app_config', (SELECT count(*) FROM public.app_config WHERE key = 'fiches_personnes'), 0);
SELECT pg_temp.attendre('Coach : écrit au franchisé', pg_temp.refuse('SELECT public.envoyer_a(''franchise:Franchisé Test'', ''Bonjour'', ''{}'')'), 0);
SELECT pg_temp.attendre('Coach : aucun accès direct aux appareils', pg_temp.refuse('SELECT count(*) FROM public.abonnements_push'), 1);
SELECT pg_temp.attendre('Coach : lit les réglages', (SELECT count(*) FROM public.app_config WHERE key = 'params'), 1);
WITH m AS (UPDATE public.app_config SET value = '{"x":1}' WHERE key = 'params' RETURNING 1)
SELECT pg_temp.attendre('Coach : ne modifie pas les réglages', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Coach : ne voit pas qui a lu les communications', pg_temp.refuse('SELECT public.lectures_communications()'), 1);
SELECT pg_temp.attendre('Coach : ne voit pas qui a vu les bonnes pratiques', pg_temp.refuse('SELECT public.lectures_pratiques()'), 1);
SELECT pg_temp.attendre('Coach : ne met pas une communication à la une', pg_temp.refuse('SELECT public.mettre_a_la_une(' || :annonce || ', current_date)'), 1);
SELECT pg_temp.attendre('Coach : lit le fichier d''une tâche de l''équipe seule',
  (SELECT count(*) FROM (SELECT public.piece_visible('00000000-0000-0000-0000-00000000000c/marge.pdf') AS v) x WHERE v), 1);
INSERT INTO public.preferences (valeur) VALUES ('{"suivis":{"favoris":["Lille"]}}');
SELECT pg_temp.attendre('Coach : ses préférences', (SELECT count(*) FROM public.preferences), 1);
SELECT pg_temp.attendre('Coach : pas de préférences au nom d''un autre', pg_temp.refuse('INSERT INTO public.preferences (user_id) VALUES (''00000000-0000-0000-0000-00000000000d'')'), 1);
SELECT pg_temp.attendre('Coach : repères du réseau par reperes_equipe()', pg_temp.refuse('SELECT public.reperes_equipe(''{Lille}'')'), 0);
SELECT pg_temp.attendre('Coach : pas d''appel direct à reperes_reseau()', pg_temp.refuse('SELECT public.reperes_reseau(''{Nice}'')'), 1);
SELECT pg_temp.attendre('Coach : aucun accès direct aux messages', (SELECT count(*) FROM information_schema.table_privileges
  WHERE table_schema = 'public' AND table_name = 'messages' AND grantee = 'authenticated'), 0);

-- ── Franchisé : aucune table, mais son espace par la fonction
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT public.abonner_appareil('https://push.exemple.test/franchise', 'cle', 'secret');
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux appareils', pg_temp.refuse('SELECT count(*) FROM public.abonnements_push'), 1);
SELECT pg_temp.attendre('Franchisé : aucune clé d''envoi', pg_temp.refuse('SELECT count(*) FROM public.cles_push'), 1);
SELECT pg_temp.attendre('Franchisé : ne liste pas les notifications à envoyer', pg_temp.refuse('SELECT public.notifications_a_envoyer(''message'', ''{1}'', auth.uid())'), 1);
SELECT pg_temp.attendre('Franchisé : aucune visite en direct', (SELECT count(*) FROM public.visits), 0);
SELECT pg_temp.attendre('Franchisé : aucun chiffre en direct', (SELECT count(*) FROM public.store_finance), 0);
SELECT pg_temp.attendre('Franchisé : aucun réglage en direct', (SELECT count(*) FROM public.app_config), 0);
SELECT pg_temp.attendre('Franchisé : aucune photo d''un autre magasin', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'photos'), 0);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux comptes franchisés', (SELECT count(*) FROM public.acces_franchises), 0);
SELECT pg_temp.attendre('Franchisé : aucun accès direct au périmètre', (SELECT count(*) FROM public.perimetre_equipe), 0);
SELECT pg_temp.attendre('Franchisé : aucun accès direct au suivi', (SELECT count(*) FROM public.suivi_magasins), 0);
SELECT pg_temp.attendre('Franchisé : aucune fiche des personnes', (SELECT count(*) FROM public.fiches_personnes), 0);
SELECT pg_temp.attendre('Franchisé : aucun accès au journal des migrations', (SELECT count(*) FROM public.journal_migrations), 0);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux lectures', (SELECT count(*) FROM information_schema.table_privileges
  WHERE table_schema = 'public' AND table_name = 'communications_lectures' AND grantee = 'authenticated'), 0);
SELECT pg_temp.attendre('Franchisé : ne met pas une communication à la une', pg_temp.refuse('SELECT public.mettre_a_la_une(' || :annonce || ', current_date)'), 1);
SELECT pg_temp.attendre('Franchisé : ne voit pas qui a lu les communications', pg_temp.refuse('SELECT public.lectures_communications()'), 1);
SELECT public.lire_communications(ARRAY[:annonce]::bigint[]);
SELECT pg_temp.attendre('Franchisé : ne voit pas qui a vu les bonnes pratiques', pg_temp.refuse('SELECT public.lectures_pratiques()'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux vues des bonnes pratiques', (SELECT count(*) FROM information_schema.table_privileges
  WHERE table_schema = 'public' AND table_name = 'pratiques_lectures' AND grantee = 'authenticated'), 0);
SELECT pg_temp.attendre('Franchisé : pas d''appel direct à pratiques_existantes()', pg_temp.refuse('SELECT public.pratiques_existantes()'), 1);
SELECT public.lire_pratiques(ARRAY['bp_t', 'inconnue']);
SELECT pg_temp.attendre('Franchisé : aucune préférence en base', pg_temp.refuse('INSERT INTO public.preferences (valeur) VALUES (''{}'')'), 1);
SELECT pg_temp.attendre('Franchisé : ne lit pas les préférences', (SELECT count(*) FROM public.preferences), 0);
SELECT pg_temp.attendre('Franchisé : pas d''appel direct à reperes_reseau()', pg_temp.refuse('SELECT public.reperes_reseau(''{Nice}'')'), 1);
SELECT pg_temp.attendre('Franchisé : pas de repères de l''équipe', pg_temp.refuse('SELECT public.reperes_equipe(''{Nice}'')'), 1);
SELECT pg_temp.attendre('Franchisé : ses visites par espace_franchise()', (SELECT jsonb_array_length(public.espace_franchise()->'visits')), 1);
SELECT pg_temp.attendre('Franchisé : ses tâches, sans celles de l''équipe seule', (SELECT jsonb_array_length(e->'value'->'Lille')
  FROM jsonb_array_elements(public.espace_franchise()->'app_config') e WHERE e->>'key' = 'actions'), 1);
SELECT pg_temp.attendre('Franchisé : ne coche pas une tâche de l''équipe seule', pg_temp.refuse('SELECT public.marquer_action_franchise(''Lille'', true, ''l_e'')'), 1);
SELECT pg_temp.attendre('Franchisé : coche une tâche partagée', pg_temp.refuse('SELECT public.marquer_action_franchise(''Lille'', true, ''l_a'')'), 0);
SELECT pg_temp.attendre('Franchisé : ne lit pas le fichier d''une tâche de l''équipe seule',
  (SELECT count(*) FROM (SELECT public.piece_visible('00000000-0000-0000-0000-00000000000c/marge.pdf') AS v) x WHERE v), 0);

-- ── Directeur : voit la lecture du franchisé, met à la une
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.mettre_a_la_une(:annonce, current_date + 7);
SELECT pg_temp.attendre('Directeur : ne lit pas les préférences du Coach', (SELECT count(*) FROM public.preferences), 0);
SELECT pg_temp.attendre('Directeur : la communication est à la une', (SELECT jsonb_array_length(public.a_la_une())), 1);
SELECT pg_temp.attendre('Directeur : la communication est lue par le franchisé',
  (SELECT jsonb_array_length(e->'lus') FROM jsonb_array_elements(public.lectures_communications()) e LIMIT 1), 1);
SELECT pg_temp.attendre('Directeur : la bonne pratique est vue par le franchisé',
  (SELECT jsonb_array_length(e->'lus') FROM jsonb_array_elements(public.lectures_pratiques()) e WHERE e->>'id' = 'bp_t'), 1);

-- ── Compte sans rôle : rien
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Sans rôle : aucune visite', (SELECT count(*) FROM public.visits), 0);
SELECT pg_temp.attendre('Sans rôle : aucun réglage', (SELECT count(*) FROM public.app_config), 0);
SELECT pg_temp.attendre('Sans rôle : aucune fiche des personnes', (SELECT count(*) FROM public.fiches_personnes), 0);

RESET ROLE;
SELECT pg_temp.attendre('Une pratique inconnue n''est pas notée vue', (SELECT count(*) FROM public.pratiques_lectures WHERE pratique = 'inconnue'), 0);
SELECT pg_temp.attendre('Aucune règle « tout compte connecté »', (SELECT count(*) FROM pg_policies
  WHERE schemaname IN ('public', 'storage') AND (coalesce(qual, '') = 'true' OR coalesce(with_check, '') = 'true')), 0);
SELECT pg_temp.attendre('Journal : 0001 à 0016 notées', (SELECT count(*) FROM public.journal_migrations WHERE numero <= '0016'), 16);

-- Notifications sur le téléphone : la fonction d'envoi (service_role) trouve l'appareil du franchisé
SELECT pg_temp.attendre('Appareil du franchisé enregistré', (SELECT count(*) FROM public.abonnements_push WHERE user_id = '00000000-0000-0000-0000-00000000000f'), 1);
INSERT INTO public.visits (store, visit_date, type) VALUES ('Lille', current_date, 'terrain') RETURNING id AS visite \gset
INSERT INTO public.visits (store, visit_date, type) VALUES ('Lille', current_date + 3, 'terrain') RETURNING id AS prevue \gset
SET ROLE service_role;
SELECT pg_temp.attendre('Message du Coach : une notification pour le franchisé',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('message', (SELECT array_agg(id) FROM public.messages WHERE destinataire = 'franchise:Franchisé Test'), '00000000-0000-0000-0000-00000000000c'))), 1);
SELECT pg_temp.attendre('Message : rien si l''auteur annoncé n''est pas le bon',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('message', (SELECT array_agg(id) FROM public.messages WHERE destinataire = 'franchise:Franchisé Test'), '00000000-0000-0000-0000-00000000000d'))), 0);
SELECT pg_temp.attendre('Compte rendu : une notification pour le franchisé du magasin',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('visite', ARRAY[:visite]::bigint[], '00000000-0000-0000-0000-00000000000c'))), 1);
SELECT pg_temp.attendre('Visite seulement planifiée : rien',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('visite', ARRAY[:prevue]::bigint[], '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('Compte rendu : rien si l''auteur est un franchisé',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('visite', ARRAY[:visite]::bigint[], '00000000-0000-0000-0000-00000000000f'))), 0);
RESET ROLE;

-- Fiches encore rangées dans app_config (base pas encore passée en 0015) : reprises, la clé disparaît,
-- une fiche déjà dans la table n'est pas écrasée
INSERT INTO public.app_config (key, value) VALUES ('fiches_personnes', '{"coach:Lou NOUVEAU":{"prenom":"Lou"},"franchise:Paul LILLE":{"telephone":"autre"},"intrus":{}}');
\ir ../migrations/0015_fiches_personnes.sql
SELECT pg_temp.attendre('Reprise : fiche ajoutée depuis app_config', (SELECT count(*) FROM public.fiches_personnes WHERE cle = 'coach:Lou NOUVEAU' AND fiche->>'prenom' = 'Lou'), 1);
SELECT pg_temp.attendre('Reprise : fiche existante conservée', (SELECT count(*) FROM public.fiches_personnes WHERE cle = 'franchise:Paul LILLE' AND fiche->>'telephone' = '0600000000'), 1);
SELECT pg_temp.attendre('Reprise : clé inconnue ignorée', (SELECT count(*) FROM public.fiches_personnes WHERE cle = 'intrus'), 0);
SELECT pg_temp.attendre('Reprise : clé retirée d''app_config', (SELECT count(*) FROM public.app_config WHERE key = 'fiches_personnes'), 0);

-- Visite prévue (0017) : à la reprise, une visite à venir sans compte rendu est planifiée ; une visite passée reste faite
SELECT pg_temp.attendre('Journal : 0017 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0017'), 1);
UPDATE public.visits SET prevue = false;
INSERT INTO public.visits (store, visit_date, type, notes) VALUES ('Nice', current_date + 5, 'terrain', 'Compte rendu déjà écrit') RETURNING id AS ecrite \gset
\ir ../migrations/0017_visites_prevues.sql
SELECT pg_temp.attendre('Reprise : visite à venir sans compte rendu = prévue', (SELECT count(*) FROM public.visits WHERE id = :prevue AND prevue), 1);
SELECT pg_temp.attendre('Reprise : visite passée = faite', (SELECT count(*) FROM public.visits WHERE visit_date <= current_date AND prevue), 0);
SELECT pg_temp.attendre('Reprise : visite à venir avec compte rendu = faite', (SELECT count(*) FROM public.visits WHERE id = :ecrite AND prevue), 0);

-- Échanges en groupe (0018) : deux fils par magasin, groupes libres (rejouée ici : la suite a fini dans l'ordre inverse)
\ir ../migrations/0018_echanges_groupes.sql
SELECT pg_temp.attendre('Journal : 0018 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0018'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : écrit dans le groupe de son magasin', pg_temp.refuse('SELECT public.envoyer_fil(''magasin:Lille'', ''Bonjour à tous'')'), 0);
SELECT pg_temp.attendre('Coach : écrit dans « Équipe seule » de son magasin', pg_temp.refuse('SELECT public.envoyer_fil(''equipe:Lille'', ''Entre nous'', ''{franchise:Franchisé Test}'')'), 0);
SELECT pg_temp.attendre('Coach : pas dans le groupe d''un autre magasin', pg_temp.refuse('SELECT public.envoyer_fil(''magasin:Nice'', ''Intrus'')'), 1);
SELECT pg_temp.attendre('Coach : ne crée pas de groupe libre', pg_temp.refuse('SELECT public.creer_groupe(''Coachs'', ''{}'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.creer_groupe('Équipe Nord', ARRAY['coach:Coach Nord']) AS groupe \gset
SELECT pg_temp.attendre('Directeur : écrit dans son groupe', pg_temp.refuse('SELECT public.envoyer_fil(''groupe:' || :groupe || ''', ''Réunion lundi'')'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : lit le groupe dont il est membre',
  (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE (e->>'groupe')::bigint = :groupe), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : n''écrit pas dans « Équipe seule »', pg_temp.refuse('SELECT public.envoyer_fil(''equipe:Lille'', ''Coucou'')'), 1);
SELECT pg_temp.attendre('Franchisé : ne lit pas « Équipe seule »',
  (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE (e->>'equipe')::boolean), 0);
SELECT pg_temp.attendre('Franchisé : ne lit pas un groupe dont il n''est pas membre',
  (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE e->>'groupe' IS NOT NULL), 0);
SELECT pg_temp.attendre('Franchisé : lit le groupe de son magasin',
  (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE e->>'store' = 'Lille' AND NOT (e->>'equipe')::boolean), 1);
SELECT pg_temp.attendre('Franchisé : n''écrit pas dans un groupe libre', pg_temp.refuse('SELECT public.envoyer_fil(''groupe:' || :groupe || ''', ''Intrus'')'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux groupes', pg_temp.refuse('SELECT count(*) FROM public.groupes'), 1);
RESET ROLE;
SELECT pg_temp.attendre('« Équipe seule » : le franchisé cité est retiré', (SELECT count(*) FROM public.messages WHERE equipe AND 'franchise:Franchisé Test' = ANY(mentions)), 0);
SET ROLE service_role;
SELECT pg_temp.attendre('Groupe du magasin : notification au franchisé',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('message', (SELECT array_agg(id) FROM public.messages WHERE store = 'Lille' AND NOT equipe AND texte = 'Bonjour à tous'), '00000000-0000-0000-0000-00000000000c'))), 1);
SELECT pg_temp.attendre('« Équipe seule » : rien pour le franchisé',
  (SELECT jsonb_array_length(public.notifications_a_envoyer('message', (SELECT array_agg(id) FROM public.messages WHERE equipe), '00000000-0000-0000-0000-00000000000c'))), 0);
RESET ROLE;
-- Rejouée après 0018, l'ancienne messagerie (0006) ne montre pas les messages d'un groupe libre au Directeur
\ir ../migrations/0006_messagerie.sql
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('0006 rejouée : le message de groupe reste caché',
  (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE e->>'texte' = 'Réunion lundi'), 0);
RESET ROLE;
\ir ../migrations/0018_echanges_groupes.sql

-- J'aime et commentaires sur les comptes rendus (0022) : chacun sur les visites qu'il voit
SELECT pg_temp.attendre('Journal : 0022 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0022'), 1);
SELECT id AS nice FROM public.visits WHERE store = 'Nice' ORDER BY id LIMIT 1 \gset
INSERT INTO public.visits (store, visit_date, type) VALUES ('Lille', current_date, 'appel') RETURNING id AS appel \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : aime le compte rendu de son magasin', pg_temp.refuse('SELECT public.basculer_pouce_visite(' || :visite || ')'), 0);
SELECT pg_temp.attendre('Franchisé : commente le compte rendu de son magasin', pg_temp.refuse('SELECT public.commenter_visite(' || :visite || ', ''Merci pour la visite'')'), 0);
SELECT pg_temp.attendre('Franchisé : pas de réaction sur un autre magasin', pg_temp.refuse('SELECT public.commenter_visite(' || :nice || ', ''Intrus'')'), 1);
SELECT pg_temp.attendre('Franchisé : pas de réaction sur un appel', pg_temp.refuse('SELECT public.basculer_pouce_visite(' || :appel || ')'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux commentaires', pg_temp.refuse('SELECT count(*) FROM public.visites_commentaires'), 1);
RESET ROLE;
SELECT id AS commentaire FROM public.visites_commentaires WHERE visite = :visite \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : lit le commentaire du franchisé',
  (SELECT jsonb_array_length(public.reactions_visites()->'commentaires'->(:visite)::text)), 1);
SELECT pg_temp.attendre('Coach : pas de réaction sur un magasin d''un autre Coach', pg_temp.refuse('SELECT public.basculer_pouce_visite(' || :nice || ')'), 1);
SELECT public.supprimer_commentaire_visite(:commentaire);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.commenter_visite(:nice, 'Bien vu');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : ne lit pas les réactions d''un autre magasin',
  (SELECT count(*) FROM jsonb_object_keys(public.reactions_visites()->'commentaires') k WHERE k = (:nice)::text), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Sans rôle : aucune réaction', pg_temp.refuse('SELECT public.reactions_visites()'), 1);
RESET ROLE;
SELECT pg_temp.attendre('Commentaire du franchisé toujours là', (SELECT count(*) FROM public.visites_commentaires WHERE visite = :visite), 1);

-- Notifications d'une tâche confiée et d'une communication à la une (0024) : fonction d'envoi seule
SELECT pg_temp.attendre('Journal : 0024 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0024'), 1);
UPDATE public.suivi_magasins SET valeur = valeur || jsonb_build_array(
  jsonb_build_object('id', 'l_n', 'action', 'Commander les coffrets', 'porteur', 'Franchisé Test', 'creeLe', current_date::text),
  jsonb_build_object('id', 'l_q', 'action', 'Point marge', 'fil', 'equipe', 'creeLe', current_date::text),
  jsonb_build_object('id', 'l_v', 'action', 'Ancienne', 'creeLe', (current_date - 5)::text))
WHERE store_name = 'Lille' AND cle = 'actions';
UPDATE public.communications SET a_la_une = current_date + 3 WHERE id = :annonce;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne lit pas les notifications d''une tâche', pg_temp.refuse('SELECT public.notifications_tache(''Lille'', ''l_n'', ''{franchise:Franchisé Test}'', auth.uid())'), 1);
SELECT pg_temp.attendre('Coach : ne lit pas les notifications à la une', pg_temp.refuse('SELECT public.notifications_une(ARRAY[' || :annonce || ']::bigint[], auth.uid())'), 1);
RESET ROLE;
SET ROLE service_role;
SELECT pg_temp.attendre('Tâche confiée au franchisé : une notification',
  (SELECT jsonb_array_length(public.notifications_tache('Lille', 'l_n', '{franchise:Franchisé Test}', '00000000-0000-0000-0000-00000000000c'))), 1);
SELECT pg_temp.attendre('Tâche « Équipe seule » : rien pour le franchisé',
  (SELECT jsonb_array_length(public.notifications_tache('Lille', 'l_q', '{franchise:Franchisé Test}', '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('Tâche ancienne : rien',
  (SELECT jsonb_array_length(public.notifications_tache('Lille', 'l_v', '{franchise:Franchisé Test}', '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('Tâche : rien si l''auteur ne voit pas le magasin',
  (SELECT jsonb_array_length(public.notifications_tache('Lille', 'l_n', '{franchise:Franchisé Test}', '00000000-0000-0000-0000-000000000000'))), 0);
SELECT pg_temp.attendre('Tâche inconnue : rien',
  (SELECT jsonb_array_length(public.notifications_tache('Lille', 'inconnue', '{franchise:Franchisé Test}', '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('À la une par le Directeur : une notification pour le franchisé',
  (SELECT jsonb_array_length(public.notifications_une(ARRAY[:annonce]::bigint[], '00000000-0000-0000-0000-00000000000d'))), 1);
SELECT pg_temp.attendre('À la une : rien si l''auteur annoncé est un Coach',
  (SELECT jsonb_array_length(public.notifications_une(ARRAY[:annonce]::bigint[], '00000000-0000-0000-0000-00000000000c'))), 0);
RESET ROLE;
UPDATE public.communications SET a_la_une = NULL WHERE id = :annonce;
SET ROLE service_role;
SELECT pg_temp.attendre('Plus à la une : rien',
  (SELECT jsonb_array_length(public.notifications_une(ARRAY[:annonce]::bigint[], '00000000-0000-0000-0000-00000000000d'))), 0);
RESET ROLE;

-- Réunions et formations (0025) : invités posés par le Directeur ou un RR, réponse du franchisé, pointage par l'équipe
SELECT pg_temp.attendre('Journal : 0025 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0025'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : n''invite pas de magasins', pg_temp.refuse('INSERT INTO public.events (title, start_date, invites) VALUES (''Intrus'', current_date, ''{Lille}'')'), 1);
SELECT pg_temp.attendre('Coach : ajoute un événement sans invités', pg_temp.refuse('INSERT INTO public.events (title, start_date) VALUES (''Point Coachs'', current_date)'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
INSERT INTO public.events (title, start_date, invites) VALUES ('Réunion régionale', current_date + 3, '{Lille,Nice}') RETURNING id AS reunion \gset
INSERT INTO public.events (title, start_date, invites) VALUES ('Formation vente', current_date - 2, '{Lille,Nice}') RETURNING id AS formation \gset
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne change pas les invités', pg_temp.refuse('UPDATE public.events SET invites = ''{Lille}'' WHERE id = ' || :reunion), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : voit les deux réunions de son magasin', (SELECT jsonb_array_length(public.reunions_franchise())), 2);
SELECT pg_temp.attendre('Franchisé : ne voit que son magasin parmi les invités',
  (SELECT count(*) FROM jsonb_array_elements(public.reunions_franchise()) e, jsonb_array_elements_text(e->'magasins') m WHERE m = 'Nice'), 0);
SELECT pg_temp.attendre('Franchisé : répond à une réunion à venir', pg_temp.refuse('SELECT public.repondre_reunion(' || :reunion || ', ''present'')'), 0);
SELECT pg_temp.attendre('Franchisé : ne répond plus après la date', pg_temp.refuse('SELECT public.repondre_reunion(' || :formation || ', ''absent'')'), 1);
SELECT pg_temp.attendre('Franchisé : ne pointe pas', pg_temp.refuse('SELECT public.pointer_presence(' || :formation || ', ''Lille'', true)'), 1);
SELECT pg_temp.attendre('Franchisé : ne lit pas les présences de l''équipe', pg_temp.refuse('SELECT public.presences_reunions()'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux présences', pg_temp.refuse('SELECT count(*) FROM public.reunions_presences'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : pointe son magasin après la date', pg_temp.refuse('SELECT public.pointer_presence(' || :formation || ', ''Lille'', true)'), 0);
SELECT pg_temp.attendre('Coach : ne pointe pas un autre magasin', pg_temp.refuse('SELECT public.pointer_presence(' || :formation || ', ''Nice'', true)'), 1);
SELECT pg_temp.attendre('Coach : ne pointe pas avant la date', pg_temp.refuse('SELECT public.pointer_presence(' || :reunion || ', ''Lille'', true)'), 1);
SELECT pg_temp.attendre('Coach : lit réponse et présence de son magasin', (SELECT jsonb_array_length(public.presences_reunions())), 2);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.pointer_presence(:formation, 'Nice', false);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne lit pas les présences d''un autre magasin',
  (SELECT count(*) FROM jsonb_array_elements(public.presences_reunions()) e WHERE e->>'magasin' = 'Nice'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : voit qu''il a été pointé présent',
  (SELECT count(*) FROM jsonb_array_elements(public.reunions_franchise()) e WHERE (e->>'id')::bigint = :formation AND (e->>'present')::boolean), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Sans rôle : aucune réunion', pg_temp.refuse('SELECT public.reunions_franchise()'), 1);
RESET ROLE;

-- Questions éclair (0026) : posées par le Directeur ou un RR (ses magasins), une réponse par franchisé, anonymat en base
SELECT pg_temp.attendre('Journal : 0026 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0026'), 1);
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ('00000000-0000-0000-0000-00000000000e', 'rr@exemple.fr', '{"role":"rr","rr":"rr1"}') ON CONFLICT (id) DO NOTHING;
UPDATE public.perimetre_equipe SET rrs = '{rr1}' WHERE store_name = 'Lille';
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne pose pas de question', pg_temp.refuse('SELECT public.publier_question(''Satisfait ?'', ''oui_non'', ''{}'', false, NULL, current_date + 7)'), 1);
SELECT pg_temp.attendre('Coach : ne lit pas les résultats', pg_temp.refuse('SELECT public.resultats_questions()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.publier_question('Êtes-vous satisfait de l''accompagnement ?', 'oui_non', '{}', true, NULL, current_date + 7) AS q_anonyme \gset
SELECT public.publier_question('Note la formation', 'note', '{}', false, '{Nice}', current_date + 7) AS q_nice \gset
SELECT pg_temp.attendre('Directeur : pas de question déjà close', pg_temp.refuse('SELECT public.publier_question(''Hier'', ''oui_non'', ''{}'', false, NULL, current_date - 1)'), 1);
SELECT pg_temp.attendre('Directeur : un choix demande deux options', pg_temp.refuse('SELECT public.publier_question(''Date ?'', ''choix'', ''{Lundi}'', false, NULL, current_date + 3)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT public.publier_question('Quelle date pour la réunion ?', 'choix', '{Lundi,Mardi}', false, NULL, current_date + 3) AS q_rr \gset
SELECT pg_temp.attendre('RR : sa question vise ses seuls magasins', (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :q_rr AND e->'magasins' = '["Lille"]'::jsonb), 1);
SELECT pg_temp.attendre('RR : n''interroge pas un magasin d''une autre région', pg_temp.refuse('SELECT public.publier_question(''Intrus'', ''oui_non'', ''{}'', false, ''{Nice}'', current_date + 3)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : voit les questions de ses magasins', (SELECT jsonb_array_length(public.questions_franchise())), 2);
SELECT pg_temp.attendre('Franchisé : répond', pg_temp.refuse('SELECT public.repondre_question(' || :q_anonyme || ', ''oui'')'), 0);
SELECT pg_temp.attendre('Franchisé : une seule réponse', pg_temp.refuse('SELECT public.repondre_question(' || :q_anonyme || ', ''non'')'), 1);
SELECT pg_temp.attendre('Franchisé : réponse hors des choix refusée', pg_temp.refuse('SELECT public.repondre_question(' || :q_rr || ', ''Jeudi'')'), 1);
SELECT pg_temp.attendre('Franchisé : répond à un choix', pg_temp.refuse('SELECT public.repondre_question(' || :q_rr || ', ''Mardi'')'), 0);
SELECT pg_temp.attendre('Franchisé : pas de réponse à une question d''un autre magasin', pg_temp.refuse('SELECT public.repondre_question(' || :q_nice || ', ''5'')'), 1);
SELECT pg_temp.attendre('Franchisé : sait qu''il a répondu', (SELECT count(*) FROM jsonb_array_elements(public.questions_franchise()) e WHERE (e->>'repondu')::boolean), 2);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux réponses', pg_temp.refuse('SELECT count(*) FROM public.questions_reponses'), 1);
SELECT pg_temp.attendre('Franchisé : ne lit pas les résultats', pg_temp.refuse('SELECT public.resultats_questions()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Directeur : la réponse anonyme est comptée sans nom',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e, jsonb_array_elements(e->'reponses') r
   WHERE (e->>'id')::bigint = :q_anonyme AND r->>'valeur' = 'oui' AND r->'franchise' = 'null'::jsonb AND r->'magasins' = '[]'::jsonb), 1);
SELECT pg_temp.attendre('Directeur : la réponse nominative porte le nom',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e, jsonb_array_elements(e->'reponses') r
   WHERE (e->>'id')::bigint = :q_rr AND r->>'franchise' = 'Franchisé Test'), 1);
SELECT pg_temp.attendre('Directeur : le franchisé qui a répondu n''est pas à relancer',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :q_anonyme AND e->'sans_reponse' ? 'Franchisé Test'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('RR : lit la réponse de sa région', (SELECT jsonb_array_length(e->'reponses') FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :q_anonyme), 1);
SELECT pg_temp.attendre('RR : ne voit pas la question d''un autre magasin', (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :q_nice), 0);
SELECT pg_temp.attendre('RR : ne supprime pas la question du Directeur', (SELECT count(*) FROM (SELECT public.supprimer_question(:q_anonyme)) x), 1);
RESET ROLE;
SELECT pg_temp.attendre('Question du Directeur toujours là', (SELECT count(*) FROM public.questions_eclair WHERE id = :q_anonyme), 1);
SELECT pg_temp.attendre('Anonymat en base : ni nom ni magasin', (SELECT count(*) FROM public.questions_reponses WHERE question = :q_anonyme AND (franchise IS NOT NULL OR magasins <> '{}')), 0);

-- Sondages (0029) : 1 à 5 questions, pour les franchisés, l'équipe ou les deux ; l'ordre inverse a remis 0026 en dernier
\ir ../migrations/0029_sondages.sql
SELECT pg_temp.attendre('Journal : 0029 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0029'), 1);
SELECT pg_temp.attendre('Questions éclair d''avant : un sondage d''une question', (SELECT count(*) FROM public.questions_eclair WHERE jsonb_array_length(questions) <> 1), 0);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.publier_sondage('Point formation', '[{"titre":"Utile ?","genre":"oui_non"},{"titre":"Note","genre":"note"},{"titre":"Format","genre":"choix","choix":["Salle","Visio"]}]',
  'equipe', false, '{Lille}', current_date + 7) AS s_equipe \gset
SELECT public.publier_sondage('Ressenti', '[{"titre":"Charge de travail","genre":"note"}]', 'equipe', true, NULL, current_date + 7) AS s_anonyme \gset
SELECT pg_temp.attendre('Directeur : six questions refusées', pg_temp.refuse('SELECT public.publier_sondage(''Trop'', ''[{"titre":"1","genre":"note"},{"titre":"2","genre":"note"},{"titre":"3","genre":"note"},{"titre":"4","genre":"note"},{"titre":"5","genre":"note"},{"titre":"6","genre":"note"}]'', ''tous'', false, NULL, current_date + 3)'), 1);
SELECT pg_temp.attendre('Directeur : destinataires inconnus refusés', pg_temp.refuse('SELECT public.publier_sondage(''X'', ''[{"titre":"1","genre":"note"}]'', ''partout'', false, NULL, current_date + 3)'), 1);
SELECT pg_temp.attendre('Directeur : ne répond pas à son propre sondage', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{oui,4,Salle}'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : voit les sondages de l''équipe', (SELECT count(*) FROM jsonb_array_elements(public.questions_equipe()) e WHERE (e->>'id')::bigint IN (:s_equipe, :s_anonyme)), 2);
SELECT pg_temp.attendre('Coach : ne voit pas les questions des franchisés', (SELECT count(*) FROM jsonb_array_elements(public.questions_equipe()) e WHERE (e->>'id')::bigint = :q_anonyme), 0);
SELECT pg_temp.attendre('Coach : une réponse par question', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{oui,4}'')'), 1);
SELECT pg_temp.attendre('Coach : réponse hors des choix refusée', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{oui,4,Bureau}'')'), 1);
SELECT pg_temp.attendre('Coach : répond au sondage', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{oui,4,Salle}'')'), 0);
SELECT pg_temp.attendre('Coach : une seule fois', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{non,2,Visio}'')'), 1);
SELECT pg_temp.attendre('Coach : répond au sondage anonyme', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_anonyme || ', ''{3}'')'), 0);
SELECT pg_temp.attendre('Coach : ne pose pas de sondage', pg_temp.refuse('SELECT public.publier_sondage(''X'', ''[{"titre":"1","genre":"note"}]'', ''tous'', false, NULL, current_date + 3)'), 1);
SELECT pg_temp.attendre('Coach : ne lit pas les résultats', pg_temp.refuse('SELECT public.resultats_questions()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('RR : voit le sondage d''équipe du Directeur', (SELECT count(*) FROM jsonb_array_elements(public.questions_equipe()) e WHERE (e->>'id')::bigint = :s_equipe), 1);
SELECT public.publier_sondage('Vitrines', '[{"titre":"Vitrine refaite ?","genre":"oui_non"}]', 'tous', false, NULL, current_date + 7) AS s_rr \gset
SELECT pg_temp.attendre('RR : ne répond pas à son propre sondage', (SELECT count(*) FROM jsonb_array_elements(public.questions_equipe()) e WHERE (e->>'id')::bigint = :s_rr), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : ne voit pas un sondage de l''équipe', (SELECT count(*) FROM jsonb_array_elements(public.questions_franchise()) e WHERE (e->>'id')::bigint IN (:s_equipe, :s_anonyme)), 0);
SELECT pg_temp.attendre('Franchisé : voit un sondage pour tous', (SELECT count(*) FROM jsonb_array_elements(public.questions_franchise()) e WHERE (e->>'id')::bigint = :s_rr), 1);
SELECT pg_temp.attendre('Franchisé : ne répond pas à un sondage de l''équipe', pg_temp.refuse('SELECT public.repondre_sondage(' || :s_equipe || ', ''{oui,4,Salle}'')'), 1);
SELECT pg_temp.attendre('Franchisé : ne lit pas les sondages de l''équipe', pg_temp.refuse('SELECT public.questions_equipe()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : voit le sondage pour tous du RR', (SELECT count(*) FROM jsonb_array_elements(public.questions_equipe()) e WHERE (e->>'id')::bigint = :s_rr), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Directeur : la réponse du Coach porte son nom et ses trois valeurs',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e, jsonb_array_elements(e->'reponses') r
   WHERE (e->>'id')::bigint = :s_equipe AND r->>'franchise' = 'Coach Nord' AND r->>'role' = 'coach' AND r->'valeurs' = '["oui","4","Salle"]'::jsonb), 1);
SELECT pg_temp.attendre('Directeur : Coach et RR sont destinataires', (SELECT (e->>'concernes')::bigint FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :s_equipe), 2);
SELECT pg_temp.attendre('Directeur : le RR est à relancer, pas le Coach',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e WHERE (e->>'id')::bigint = :s_equipe AND e->'sans_reponse' = '["rr1"]'::jsonb), 1);
SELECT pg_temp.attendre('Directeur : la réponse anonyme du Coach est sans nom',
  (SELECT count(*) FROM jsonb_array_elements(public.resultats_questions()) e, jsonb_array_elements(e->'reponses') r
   WHERE (e->>'id')::bigint = :s_anonyme AND r->'franchise' = 'null'::jsonb), 1);
RESET ROLE;
SELECT pg_temp.attendre('Sondages : fonctions internes fermées', (SELECT count(*) FROM information_schema.routine_privileges
  WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC')
    AND routine_name IN ('nom_rr', 'destinataire_sondage', 'question_valable', 'reponse_valable', 'sondages_pour_moi', 'destinataires_sondage')), 0);

-- Bonnes pratiques proposées par les franchisés (0027) : proposées par fonction, relues par l'équipe du magasin
SELECT pg_temp.attendre('Journal : 0027 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0027'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT public.proposer_pratique('Lille', 'Dégustation du samedi', 'Trois vins ouverts chaque samedi.') AS proposition \gset
SELECT pg_temp.attendre('Franchisé : ne propose pas pour un autre magasin', pg_temp.refuse('SELECT public.proposer_pratique(''Nice'', ''Intrus'', '''')'), 1);
SELECT pg_temp.attendre('Franchisé : suit sa proposition', (SELECT count(*) FROM jsonb_array_elements(public.mes_propositions()) e WHERE e->>'statut' = 'proposee'), 1);
SELECT pg_temp.attendre('Franchisé : ne relit pas', pg_temp.refuse('SELECT public.propositions_pratiques()'), 1);
SELECT pg_temp.attendre('Franchisé : ne publie pas lui-même', pg_temp.refuse('SELECT public.traiter_proposition(' || :proposition || ', ''publiee'', ''bp_x'')'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux propositions', pg_temp.refuse('SELECT count(*) FROM public.pratiques_proposees'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : voit la proposition de son magasin', (SELECT jsonb_array_length(public.propositions_pratiques())), 1);
SELECT pg_temp.attendre('Coach : publier demande la bonne pratique', pg_temp.refuse('SELECT public.traiter_proposition(' || :proposition || ', ''publiee'')'), 1);
SELECT pg_temp.attendre('Coach : la note publiée', pg_temp.refuse('SELECT public.traiter_proposition(' || :proposition || ', ''publiee'', ''bp_samedi'')'), 0);
SELECT pg_temp.attendre('Coach : déjà traitée', pg_temp.refuse('SELECT public.traiter_proposition(' || :proposition || ', ''refusee'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : voit sa proposition publiée', (SELECT count(*) FROM jsonb_array_elements(public.mes_propositions()) e WHERE e->>'statut' = 'publiee' AND e->>'pratique' = 'bp_samedi'), 1);
RESET ROLE;
INSERT INTO public.pratiques_proposees (franchise, magasin, titre) VALUES ('Nina NICE', 'Nice', 'Vitrine') RETURNING id AS nice_prop \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne voit pas la proposition d''un autre magasin', (SELECT jsonb_array_length(public.propositions_pratiques())), 0);
SELECT pg_temp.attendre('Coach : ne traite pas la proposition d''un autre magasin', pg_temp.refuse('SELECT public.traiter_proposition(' || :nice_prop || ', ''refusee'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Directeur : voit toutes les propositions', (SELECT jsonb_array_length(public.propositions_pratiques())), 1);
RESET ROLE;

-- Challenge du mois (0028) : classement calculé par la base ; l'équipe voit les chiffres de ses magasins seulement,
-- le franchisé son rang et le podium, sans chiffre
SELECT pg_temp.attendre('Journal : 0028 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0028'), 1);
SELECT (date_trunc('month', current_date) - interval '1 month')::date AS mois_ch \gset
INSERT INTO public.store_finance (store_name, month, ca_cave, pm_bar) VALUES
  ('Lille', :'mois_ch', 120, 10), ('Lille', (:'mois_ch'::date - interval '1 year')::date, 100, 10),
  ('Nice', :'mois_ch', 110, 10), ('Nice', (:'mois_ch'::date - interval '1 year')::date, 100, 10)
ON CONFLICT (store_name, month) DO UPDATE SET ca_cave = excluded.ca_cave, pm_bar = excluded.pm_bar;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne crée pas de challenge', pg_temp.refuse('SELECT public.creer_challenge(''CA'', ''ca'', ''' || :'mois_ch' || ''', ''{Lille,Nice}'', true)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.creer_challenge('Challenge CA', 'ca', :'mois_ch', '{Lille,Nice}', true) AS ch \gset
SELECT public.creer_challenge('Challenge caché', 'pm_bar', :'mois_ch', '{Lille,Nice}', false) AS ch_cache \gset
SELECT pg_temp.attendre('Directeur : un challenge demande deux magasins', pg_temp.refuse('SELECT public.creer_challenge(''Seul'', ''ca'', ''' || :'mois_ch' || ''', ''{Lille}'', true)'), 1);
SELECT pg_temp.attendre('Directeur : Lille premier, avec sa progression',
  (SELECT count(*) FROM jsonb_array_elements(public.challenges_equipe()) e, jsonb_array_elements(e->'classement') k
   WHERE (e->>'id')::bigint = :ch AND k->>'magasin' = 'Lille' AND (k->>'rang')::int = 1 AND (k->>'valeur')::numeric = 20), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('RR : ne lance pas un challenge hors de ses magasins', pg_temp.refuse('SELECT public.creer_challenge(''Nice'', ''ca'', ''' || :'mois_ch' || ''', ''{Nice,Lille}'', true)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : voit le rang de Nice sans son chiffre',
  (SELECT count(*) FROM jsonb_array_elements(public.challenges_equipe()) e, jsonb_array_elements(e->'classement') k
   WHERE (e->>'id')::bigint = :ch AND k->>'magasin' = 'Nice' AND (k->>'rang')::int = 2 AND k->'valeur' = 'null'::jsonb), 1);
SELECT pg_temp.attendre('Coach : voit le chiffre de son magasin',
  (SELECT count(*) FROM jsonb_array_elements(public.challenges_equipe()) e, jsonb_array_elements(e->'classement') k
   WHERE (e->>'id')::bigint = :ch AND k->>'magasin' = 'Lille' AND k->'valeur' <> 'null'::jsonb), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : voit son rang', (SELECT count(*) FROM jsonb_array_elements(public.challenges_franchise()) e, jsonb_array_elements(e->'mes_rangs') k
   WHERE (e->>'id')::bigint = :ch AND k->>'magasin' = 'Lille' AND (k->>'rang')::int = 1), 1);
SELECT pg_temp.attendre('Franchisé : aucun chiffre', (SELECT count(*) FROM jsonb_array_elements(public.challenges_franchise()) e WHERE e::text LIKE '%valeur%'), 0);
SELECT pg_temp.attendre('Franchisé : pas de challenge fermé aux franchisés', (SELECT count(*) FROM jsonb_array_elements(public.challenges_franchise()) e WHERE (e->>'id')::bigint = :ch_cache), 0);
SELECT pg_temp.attendre('Franchisé : ne lit pas le classement de l''équipe', pg_temp.refuse('SELECT public.challenges_equipe()'), 1);
SELECT pg_temp.attendre('Franchisé : n''appelle pas le calcul du classement', pg_temp.refuse('SELECT count(*) FROM public.classement_challenge(' || :ch || ')'), 1);
SELECT pg_temp.attendre('Franchisé : aucun accès direct aux challenges', pg_temp.refuse('SELECT count(*) FROM public.challenges'), 1);
RESET ROLE;

-- Animation du réseau (0030) : formation avec heure et contenu ; un nouveau contenu notifié une seule fois,
-- aux personnes concernées, jamais à son auteur, par la fonction d'envoi seule. L'ordre inverse a remis 0025 en dernier.
\ir ../migrations/0030_animation_reseau.sql
SELECT pg_temp.attendre('Journal : 0030 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0030'), 1);
INSERT INTO public.abonnements_push (endpoint, user_id, p256dh, auth) VALUES
  ('https://push.exemple.fr/coach', '00000000-0000-0000-0000-00000000000c', 'k', 'a'),
  ('https://push.exemple.fr/directeur', '00000000-0000-0000-0000-00000000000d', 'k', 'a'),
  ('https://push.exemple.fr/rr', '00000000-0000-0000-0000-00000000000e', 'k', 'a')
ON CONFLICT (endpoint) DO NOTHING;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Événement : heure mal écrite refusée', pg_temp.refuse('INSERT INTO public.events (title, start_date, heure) VALUES (''Tard'', current_date, ''25:00'')'), 1);
INSERT INTO public.events (title, type, start_date, heure, html, invites) VALUES ('Formation accords mets et vins', 'formation', current_date + 5, '14:30', '<p>Programme</p>', '{Lille,Nice}') RETURNING id AS f30 \gset
INSERT INTO public.communications (titre, auteur, auteur_nom, auteur_role) VALUES ('Nouvelle gamme', '00000000-0000-0000-0000-00000000000d', 'Directeur', 'directeur') RETURNING id AS c30 \gset
UPDATE public.app_config SET value = '[{"id":"bp_t","titre":"Dégustation","magasin":"Lille"},{"id":"bp_30","titre":"Vitrine de Noël","magasin":"Lille"}]' WHERE key = 'bonnes_pratiques';
INSERT INTO public.campagnes_regions (id, rr, valeur) VALUES ('c30', 'rr1', jsonb_build_object('nom', 'Noël', 'debut', current_date::text, 'fin', (current_date + 10)::text, 'rr', 'rr1')) ON CONFLICT (id) DO NOTHING;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Franchisé : reçoit l''heure et le contenu de la formation',
  (SELECT count(*) FROM jsonb_array_elements(public.reunions_franchise()) e WHERE (e->>'id')::bigint = :f30 AND e->>'type' = 'formation' AND e->>'heure' = '14:30' AND e->>'html' = '<p>Programme</p>'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.publier_sondage('Besoin de formation', '[{"titre":"Utile ?","genre":"oui_non"}]', 'tous', false, NULL, current_date + 7) AS s30 \gset
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Coach : ne lit pas les notifications d''un contenu', pg_temp.refuse('SELECT public.notifications_animation(''communication'', ''' || :c30 || ''', NULL, auth.uid())'), 1);
SELECT pg_temp.attendre('Coach : aucun accès direct aux contenus notifiés', pg_temp.refuse('SELECT count(*) FROM public.notifications_envoyees'), 1);
RESET ROLE;
SET ROLE service_role;
SELECT pg_temp.attendre('Contenu d''avant 0030 : déjà noté comme envoyé',
  (SELECT jsonb_array_length(public.notifications_animation('evenement', :'reunion', NULL, '00000000-0000-0000-0000-00000000000d'))), 0);
SELECT pg_temp.attendre('Formation : un Coach ne l''annonce pas',
  (SELECT jsonb_array_length(public.notifications_animation('evenement', :'f30', NULL, '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('Formation par le RR : franchisé et Coach de Lille seulement',
  (SELECT jsonb_array_length(public.notifications_animation('evenement', :'f30', NULL, '00000000-0000-0000-0000-00000000000e'))), 2);
SELECT pg_temp.attendre('Formation : une seule fois',
  (SELECT jsonb_array_length(public.notifications_animation('evenement', :'f30', NULL, '00000000-0000-0000-0000-00000000000d'))), 0);
SELECT pg_temp.attendre('Communication : rien si l''auteur annoncé n''est pas le sien',
  (SELECT jsonb_array_length(public.notifications_animation('communication', :'c30', NULL, '00000000-0000-0000-0000-00000000000e'))), 0);
SELECT pg_temp.attendre('Communication du Directeur : franchisé, Coach et RR',
  (SELECT jsonb_array_length(public.notifications_animation('communication', :'c30', NULL, '00000000-0000-0000-0000-00000000000d'))), 3);
SELECT pg_temp.attendre('Bonne pratique du Coach : tout le réseau sauf lui',
  (SELECT jsonb_array_length(public.notifications_animation('pratique', 'bp_30', NULL, '00000000-0000-0000-0000-00000000000c'))), 3);
SELECT pg_temp.attendre('Bonne pratique inconnue : rien',
  (SELECT jsonb_array_length(public.notifications_animation('pratique', 'bp_inconnue', NULL, '00000000-0000-0000-0000-00000000000c'))), 0);
SELECT pg_temp.attendre('Sondage : rien si l''auteur annoncé n''est pas le sien',
  (SELECT jsonb_array_length(public.notifications_animation('sondage', :'s30', NULL, '00000000-0000-0000-0000-00000000000e'))), 0);
SELECT pg_temp.attendre('Sondage pour tous : franchisé, Coach et RR',
  (SELECT jsonb_array_length(public.notifications_animation('sondage', :'s30', NULL, '00000000-0000-0000-0000-00000000000d'))), 3);
SELECT pg_temp.attendre('Campagne du RR : ses magasins seulement (Lille), sans lui',
  (SELECT jsonb_array_length(public.notifications_animation('campagne', 'c30', '{Lille,Nice}', '00000000-0000-0000-0000-00000000000e'))), 3);
SELECT pg_temp.attendre('Campagne : notée comme envoyée',
  (SELECT count(*) FROM public.notifications_envoyees WHERE genre = 'campagne' AND cle = 'c30'), 1);
RESET ROLE;
SELECT pg_temp.attendre('Animation : fonctions d''envoi fermées aux comptes', (SELECT count(*) FROM information_schema.routine_privileges
  WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC') AND routine_name IN ('comptes_concernes', 'notifications_animation')), 0);

-- ── 0033 : situation des magasins (une colonne de store_overrides, règles inchangées)
SELECT pg_temp.attendre('Journal : 0033 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0033'), 1);
SELECT pg_temp.attendre('Situations : colonne jsonb ajoutée', (SELECT count(*) FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'store_overrides' AND column_name = 'situations' AND data_type = 'jsonb'), 1);
SELECT pg_temp.attendre('Situations : une liste seulement', (SELECT count(*) FROM pg_constraint WHERE conname = 'store_overrides_situations'), 1);

-- ── 0034 : agenda dans Google Agenda (lien secret par compte de l'équipe, lu par la fonction « agenda » seule)
SELECT pg_temp.attendre('Journal : 0034 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0034'), 1);
INSERT INTO public.visits (store, visit_date, visitor, prevue) VALUES
  ('Lille', current_date + 2, 'Coach Nord', true), ('Nice', current_date + 3, 'Coach Nord', true), ('Lille', current_date + 4, 'Autre COACH', true);
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'preparation', '{"heure":"09:30","notes":""}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
INSERT INTO public.events (title, start_date) VALUES ('Séminaire 0034', current_date + 5);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT public.mon_agenda('Coach Nord') AS jeton_coach \gset
SELECT pg_temp.attendre('Agenda : même lien au second appel', (SELECT count(*) FROM (SELECT public.mon_agenda('Coach Nord') AS j) x WHERE j = :'jeton_coach'), 1);
SELECT pg_temp.attendre('Agenda : lien de 64 caractères', length(:'jeton_coach'), 64);
SELECT pg_temp.attendre('Agenda : aucun accès direct aux liens', pg_temp.refuse('SELECT count(*) FROM public.agenda_jetons'), 1);
SELECT pg_temp.attendre('Agenda : un compte ne lit pas l''agenda d''un lien', pg_temp.refuse('SELECT public.agenda_du_jeton(''' || :'jeton_coach' || ''')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Agenda : refusé au franchisé', pg_temp.refuse('SELECT public.mon_agenda(''Franchisé'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Agenda : refusé au compte sans rôle', pg_temp.refuse('SELECT public.mon_agenda(''Personne'')'), 1);
RESET ROLE;
SET ROLE anon;
SELECT pg_temp.attendre('Agenda : rien sans compte', pg_temp.refuse('SELECT public.agenda_du_jeton(''' || :'jeton_coach' || ''')'), 1);
RESET ROLE;
SET ROLE service_role;
SELECT pg_temp.attendre('Agenda du Coach : ses visites, sur ses magasins seulement',
  (SELECT jsonb_array_length(public.agenda_du_jeton(:'jeton_coach')->'visites')), 1);
SELECT pg_temp.attendre('Agenda du Coach : l''heure préparée de la visite prévue',
  (SELECT count(*) FROM jsonb_array_elements(public.agenda_du_jeton(:'jeton_coach')->'visites') v WHERE v->>'heure' = '09:30'), 1);
SELECT pg_temp.attendre('Agenda : les événements du réseau',
  (SELECT count(*) FROM jsonb_array_elements(public.agenda_du_jeton(:'jeton_coach')->'evenements') e WHERE e->>'titre' = 'Séminaire 0034'), 1);
SELECT pg_temp.attendre('Agenda : lien inconnu, rien', (SELECT count(*) FROM (SELECT public.agenda_du_jeton(repeat('0', 64)) AS a) x WHERE a IS NULL), 1);
RESET ROLE;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Agenda : un nouveau lien remplace l''ancien', (SELECT count(*) FROM (SELECT public.mon_agenda('Coach Nord', true) AS j) x WHERE j <> :'jeton_coach'), 1);
RESET ROLE;
SET ROLE service_role;
SELECT pg_temp.attendre('Agenda : l''ancien lien ne marche plus', (SELECT count(*) FROM (SELECT public.agenda_du_jeton(:'jeton_coach') AS a) x WHERE a IS NULL), 1);
RESET ROLE;
SELECT pg_temp.attendre('Agenda : fonction de lecture fermée aux comptes', (SELECT count(*) FROM information_schema.routine_privileges
  WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC') AND routine_name = 'agenda_du_jeton'), 0);

-- ── 0035 : ouvertures par étapes, rubrique « ouverture » de suivi_magasins (rejouée ici : l'ordre inverse a remis 0011 en dernier)
\ir ../migrations/0035_ouvertures_etapes.sql
SELECT pg_temp.attendre('Journal : 0035 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0035'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Ouverture : le Coach écrit les étapes de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''ouverture'', ''{"etapes":{}}'')'), 0);
SELECT pg_temp.attendre('Ouverture : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''ouverture'', ''{"etapes":{}}'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Ouverture : rien pour le franchisé', (SELECT count(*) FROM public.suivi_magasins), 0);
RESET ROLE;
SELECT pg_temp.attendre('Ouverture : rubrique inconnue refusée',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''inconnue'', ''{}'')'), 1);

-- ── 0036 : historique des modifications, lu et remis par le Directeur seul
SELECT pg_temp.attendre('Journal : 0036 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0036'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT min(id) AS visite_0036 FROM public.visits WHERE store = 'Lille' \gset
UPDATE public.visits SET notes = 'Note du Coach 0036' WHERE id = :visite_0036;
UPDATE public.visits SET notes = 'Note du Coach 0036' WHERE id = :visite_0036;
DELETE FROM public.visits WHERE id = :visite_0036;
SELECT pg_temp.attendre('Historique : aucun accès direct pour l''équipe', pg_temp.refuse('SELECT count(*) FROM public.historique_modifications'), 1);
SELECT pg_temp.attendre('Historique : lecture refusée au Coach', pg_temp.refuse('SELECT public.historique_modifications()'), 1);
SELECT pg_temp.attendre('Historique : le Coach ne remet rien', pg_temp.refuse('SELECT public.remettre_modification(1)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Historique : lecture refusée au franchisé', pg_temp.refuse('SELECT public.historique_modifications()'), 1);
SELECT pg_temp.attendre('Historique : aucun accès direct pour le franchisé', pg_temp.refuse('SELECT count(*) FROM public.historique_modifications'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Historique : le changement du Coach, noté une seule fois avec son nom',
  (SELECT count(*) FROM jsonb_array_elements(public.historique_modifications()) h
   WHERE h->>'table_nom' = 'visits' AND h->>'operation' = 'changement' AND h->>'auteur' = 'Coach Nord' AND h->>'magasin' = 'Lille' AND h->'apres'->>'notes' = 'Note du Coach 0036'), 1);
SELECT pg_temp.attendre('Historique : l''identifiant du compte n''est pas renvoyé',
  (SELECT count(*) FROM jsonb_array_elements(public.historique_modifications()) h WHERE h ? 'user_id'), 0);
SELECT h->>'id' AS suppression FROM jsonb_array_elements(public.historique_modifications()) h
WHERE h->>'table_nom' = 'visits' AND h->>'operation' = 'suppression' AND h->>'magasin' = 'Lille' LIMIT 1 \gset
SELECT pg_temp.attendre('Historique : le Directeur remet la visite supprimée', (SELECT count(*) FROM (SELECT public.remettre_modification(:suppression) AS r) x WHERE r), 1);
SELECT pg_temp.attendre('Historique : la visite est revenue', (SELECT count(*) FROM public.visits WHERE store = 'Lille' AND notes = 'Note du Coach 0036'), 1);
SELECT pg_temp.attendre('Historique : remise une seule fois', (SELECT count(*) FROM (SELECT public.remettre_modification(:suppression) AS r) x WHERE NOT r), 1);
RESET ROLE;
SELECT pg_temp.attendre('Historique : la rubrique « preparation » n''est pas notée', (SELECT count(*) FROM public.historique_modifications WHERE rubrique = 'preparation'), 0);
SELECT pg_temp.attendre('Historique : table fermée aux comptes', (SELECT count(*) FROM information_schema.table_privileges
  WHERE table_schema = 'public' AND table_name = 'historique_modifications' AND grantee IN ('anon', 'authenticated', 'PUBLIC')), 0);

-- ── 0037 : exploitation des magasins (colonnes de store_overrides, règles inchangées)
SELECT pg_temp.attendre('Journal : 0037 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0037'), 1);
SELECT pg_temp.attendre('Exploitation : six colonnes ajoutées', (SELECT count(*) FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'store_overrides' AND column_name IN ('implantation', 'typologie', 'zone_chalandise', 'licence', 'horaires', 'instagram')), 6);
SELECT pg_temp.attendre('Exploitation : valeurs contrôlées', (SELECT count(*) FROM pg_constraint WHERE conname IN
  ('store_overrides_implantation', 'store_overrides_typologie', 'store_overrides_zone_chalandise', 'store_overrides_licence', 'store_overrides_horaires')), 5);
UPDATE public.store_overrides SET typologie = 'T2', licence = '4', zone_chalandise = 'plus_100000', horaires = '{"lundi":"14:00-20:00"}' WHERE store_name = 'Lille';
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
UPDATE public.store_overrides SET licence = '3' WHERE store_name = 'Lille';
RESET ROLE;
SELECT pg_temp.attendre('Exploitation : le Coach ne change pas la fiche', (SELECT count(*) FROM public.store_overrides WHERE store_name = 'Lille' AND licence = '4'), 1);

-- ── 0038 : concurrents (équipe) et mot du franchisé (par sa fonction seulement), rejouée ici après l'ordre inverse
\ir ../migrations/0038_concurrents_mot_franchise.sql
SELECT pg_temp.attendre('Journal : 0038 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0038'), 1);
INSERT INTO public.visits (store, visit_date) VALUES ('Lille', (now() AT TIME ZONE 'Europe/Paris')::date + 7) RETURNING id AS visite_a_venir \gset
INSERT INTO public.visits (store, visit_date) VALUES ('Lille', '2026-01-05') RETURNING id AS visite_passee \gset
INSERT INTO public.visits (store, visit_date) VALUES ('Nice', (now() AT TIME ZONE 'Europe/Paris')::date + 7) RETURNING id AS visite_nice \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Concurrence : le Coach note les concurrents de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''concurrence'', ''{"ajoutes":[]}'')'), 0);
SELECT pg_temp.attendre('Concurrence : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''concurrence'', ''{"ajoutes":[]}'')'), 1);
SELECT pg_temp.attendre('Mot du franchisé : le Coach ne l''écrit pas à sa place',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''mot_franchise'', ''[]'')'), 1);
SELECT pg_temp.attendre('Mot du franchisé : le Coach n''appelle pas la fonction du franchisé',
  pg_temp.refuse(format('SELECT public.ecrire_mot_franchise(%L, %s, %L)', 'Lille', :visite_a_venir, 'Faux mot')), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Mot du franchisé : écrit avant une visite à venir de son magasin',
  pg_temp.refuse(format('SELECT public.ecrire_mot_franchise(%L, %s, %L, %L, %L)', 'Lille', :visite_a_venir, 'Le bar', 'Les livraisons', 'Une formation')), 0);
SELECT pg_temp.attendre('Mot du franchisé : pas sur une visite passée',
  pg_temp.refuse(format('SELECT public.ecrire_mot_franchise(%L, %s, %L)', 'Lille', :visite_passee, 'Trop tard')), 1);
SELECT pg_temp.attendre('Mot du franchisé : pas sur le magasin d''un autre',
  pg_temp.refuse(format('SELECT public.ecrire_mot_franchise(%L, %s, %L)', 'Nice', :visite_nice, 'Intrus')), 1);
SELECT pg_temp.attendre('Mot du franchisé : pas de visite d''un autre magasin sous le sien',
  pg_temp.refuse(format('SELECT public.ecrire_mot_franchise(%L, %s, %L)', 'Lille', :visite_nice, 'Intrus')), 1);
SELECT pg_temp.attendre('Mot du franchisé : relu dans son espace, avec son nom posé par la base',
  (SELECT count(*) FROM jsonb_array_elements(public.espace_franchise()->'app_config') c, jsonb_array_elements(c->'value'->'Lille') m
   WHERE c->>'key' = 'mots_franchise' AND m->>'marche' = 'Le bar' AND m->>'par' = 'Franchisé Test'), 1);
SELECT pg_temp.attendre('Concurrence : jamais renvoyée au franchisé',
  (SELECT count(*) FROM jsonb_array_elements(public.espace_franchise()->'app_config') c WHERE c->>'key' = 'concurrence' OR c->>'key' = 'concurrents_magasins'), 0);
SELECT pg_temp.attendre('Mot du franchisé : toujours aucun accès direct au suivi', (SELECT count(*) FROM public.suivi_magasins), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Mot du franchisé : lu par le Coach du magasin', (SELECT count(*) FROM public.suivi_magasins WHERE store_name = 'Lille' AND cle = 'mot_franchise'), 1);
SELECT pg_temp.attendre('Mot du franchisé : le Coach ne le modifie pas',
  pg_temp.refuse('UPDATE public.suivi_magasins SET valeur = ''[]'' WHERE store_name = ''Lille'' AND cle = ''mot_franchise'''), 1);
SELECT pg_temp.attendre('Mot du franchisé : le Coach ne l''efface pas',
  pg_temp.refuse('DELETE FROM public.suivi_magasins WHERE store_name = ''Lille'' AND cle = ''mot_franchise'''), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Mot du franchisé : le Directeur garde la main',
  pg_temp.refuse('UPDATE public.suivi_magasins SET maj_le = now() WHERE store_name = ''Lille'' AND cle = ''mot_franchise'''), 0);
RESET ROLE;
SELECT pg_temp.attendre('Mot du franchisé : garde fermée aux comptes', (SELECT count(*) FROM information_schema.routine_privileges
  WHERE routine_schema = 'public' AND grantee IN ('anon', 'authenticated', 'PUBLIC') AND routine_name = 'garde_mot_franchise'), 0);

-- Chiffres de la caisse (0039). Les migrations viennent d'être rejouées dans l'ordre inverse : on repasse 0039 pour
-- tester ses versions de reperes_reseau, classement_challenge et espace_franchise.
\ir ../migrations/0039_fusion_caisse_budgets.sql
SELECT pg_temp.attendre('Journal : 0039 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0039'), 1);
SELECT count(*) AS nb_saisis FROM public.store_finance \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Chiffres sans le schéma pilotage : ceux saisis, tous pour le Directeur', (SELECT count(*) FROM public.chiffres_mensuels() WHERE source = 'saisie'), :nb_saisis);
SELECT pg_temp.attendre('Chiffres : aucun appel direct à la fonction interne', pg_temp.refuse('SELECT * FROM public.chiffres_mensuels_internes(NULL)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Chiffres : le Coach ne lit que ses magasins', (SELECT count(*) FROM public.chiffres_mensuels() WHERE store_name <> 'Lille'), 0);
SELECT pg_temp.attendre('Chiffres : le Coach lit ceux de Lille', (SELECT least(count(*), 1) FROM public.chiffres_mensuels() WHERE store_name = 'Lille'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Chiffres : rien en direct pour le franchisé', (SELECT count(*) FROM public.chiffres_mensuels()), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Chiffres : rien pour un compte sans rôle', (SELECT count(*) FROM public.chiffres_mensuels()), 0);
RESET ROLE;

-- Schéma pilotage fictif (tables du dépôt vandb-pilotage, colonnes utiles seulement) : la caisse passe devant la saisie
CREATE SCHEMA IF NOT EXISTS pilotage;
CREATE TABLE IF NOT EXISTS pilotage.reel_mensuel (store_name text, mois date, univers text, famille text, ca_ht numeric, marge_ht numeric,
  tickets integer, importe_le timestamptz DEFAULT now(), PRIMARY KEY (store_name, mois, univers, famille));
CREATE TABLE IF NOT EXISTS pilotage.reel_tickets (store_name text, mois date, univers text, tickets integer, importe_le timestamptz DEFAULT now(),
  PRIMARY KEY (store_name, mois, univers));
-- Lille, mois du challenge : cave 150 (marge 60) + 50 (marge 15), bar 30 (marge 21), extérieur 20, 10 tickets cave, 6 bar
INSERT INTO pilotage.reel_mensuel (store_name, mois, univers, famille, ca_ht, marge_ht) VALUES
  ('Lille', :'mois_ch', 'cave', 'vins', 150, 60), ('Lille', :'mois_ch', 'cave', 'bieres', 50, 15),
  ('Lille', :'mois_ch', 'bar', 'bar', 30, 21), ('Lille', :'mois_ch', 'exterieur', 'marche', 20, NULL),
  ('Rodez', :'mois_ch', 'cave', 'vins', 80, 30);
INSERT INTO pilotage.reel_tickets (store_name, mois, univers, tickets) VALUES ('Lille', :'mois_ch', 'cave', 10), ('Lille', :'mois_ch', 'bar', 6);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
-- Vérifié à la main : CA cave 200, bar 30, extérieur 20 ; panier cave 200/10 = 20, bar 30/6 = 5 ; tickets 16 ;
-- panier 230/16 = 14,38 ; marge (60+15+21)/(150+50+30) = 96/230 = 41,7 %
SELECT pg_temp.attendre('Caisse : le mois de Lille vient de la caisse, calculs vérifiés',
  (SELECT count(*) FROM public.chiffres_mensuels() WHERE store_name = 'Lille' AND month = :'mois_ch' AND source = 'caisse'
     AND ca_cave = 200 AND ca_bar = 30 AND ca_ext = 20 AND pm_cave = 20 AND pm_bar = 5 AND freq = 16 AND panier = 14.38 AND marge = 41.7), 1);
SELECT pg_temp.attendre('Caisse : un mois sans caisse garde la saisie',
  (SELECT count(*) FROM public.chiffres_mensuels() WHERE store_name = 'Lille' AND month = (:'mois_ch'::date - interval '1 year')::date AND source = 'saisie' AND ca_cave = 100), 1);
SELECT pg_temp.attendre('Caisse : un magasin connu de la seule caisse apparaît', (SELECT count(*) FROM public.chiffres_mensuels() WHERE store_name = 'Rodez' AND source = 'caisse'), 1);
SELECT pg_temp.attendre('Caisse : une seule ligne par magasin et par mois', (SELECT count(*) FROM (SELECT store_name, month FROM public.chiffres_mensuels() GROUP BY 1, 2 HAVING count(*) > 1) d), 0);
-- Challenge CA : Lille 250 (caisse) face à 100 un an plus tôt = +150 % ; Nice +10 % : Lille reste premier
SELECT pg_temp.attendre('Caisse : le challenge se classe sur la caisse',
  (SELECT count(*) FROM jsonb_array_elements(public.challenges_equipe()) e, jsonb_array_elements(e->'classement') k
   WHERE (e->>'id')::bigint = :ch AND k->>'magasin' = 'Lille' AND (k->>'rang')::int = 1 AND (k->>'valeur')::numeric = 150), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Caisse : le Coach ne voit pas un magasin hors de son périmètre', (SELECT count(*) FROM public.chiffres_mensuels() WHERE store_name = 'Rodez'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Caisse : le franchisé reçoit le mois de la caisse dans son espace',
  (SELECT count(*) FROM jsonb_array_elements(public.espace_franchise()->'store_finance') f WHERE f->>'store_name' = 'Lille' AND f->>'source' = 'caisse' AND (f->>'ca_cave')::numeric = 200), 1);
SELECT pg_temp.attendre('Caisse : rien d''un autre magasin dans son espace',
  (SELECT count(*) FROM jsonb_array_elements(public.espace_franchise()->'store_finance') f WHERE f->>'store_name' <> 'Lille'), 0);
SELECT pg_temp.attendre('Caisse : toujours aucun accès direct aux tables du pilotage', pg_temp.refuse('SELECT count(*) FROM pilotage.reel_mensuel'), 1);
RESET ROLE;

-- Commentaires de budget (0039) : notification vers les comptes du magasin, jamais vers l'auteur ni hors du magasin
CREATE TABLE IF NOT EXISTS pilotage.echanges_budget (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, store_name text, annee integer,
  texte text, auteur uuid, auteur_role text, auteur_nom text, cree_le timestamptz NOT NULL DEFAULT now());
INSERT INTO pilotage.echanges_budget (store_name, annee, texte, auteur, auteur_nom) VALUES
  ('Lille', 2027, 'Panier bar trop haut ?', '00000000-0000-0000-0000-00000000000c', 'Coach Nord') RETURNING id AS com \gset
INSERT INTO pilotage.echanges_budget (store_name, annee, texte, auteur, auteur_nom, cree_le) VALUES
  ('Lille', 2027, 'Ancien', '00000000-0000-0000-0000-00000000000c', 'Coach Nord', now() - interval '3 days') RETURNING id AS com_ancien \gset
INSERT INTO pilotage.echanges_budget (store_name, annee, texte, auteur, auteur_nom) VALUES
  ('Nice', 2027, 'Hors périmètre', '00000000-0000-0000-0000-00000000000c', 'Coach Nord') RETURNING id AS com_nice \gset
SELECT pg_temp.attendre('Budget : le commentaire du Coach part vers les autres comptes de Lille (franchisé, RR, Directeur)',
  (SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com]::bigint[], '00000000-0000-0000-0000-00000000000c')) n
   WHERE n->>'titre' = 'Budget · Lille' AND n->>'lien' = '#/magasins/Lille?vue=budget'),
  (SELECT count(*) FROM public.abonnements_push a WHERE a.user_id <> '00000000-0000-0000-0000-00000000000c' AND public.compte_lit_magasin(a.user_id, 'Lille', false)));
SELECT pg_temp.attendre('Budget : le Directeur en fait partie',
  (SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com]::bigint[], '00000000-0000-0000-0000-00000000000c')) n
   WHERE n->>'endpoint' = 'https://push.exemple.fr/directeur'), 1);
SELECT pg_temp.attendre('Budget : aucune notification vers l''auteur',
  (SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com]::bigint[], '00000000-0000-0000-0000-00000000000c')) n
   WHERE n->>'endpoint' IN (SELECT endpoint FROM public.abonnements_push WHERE user_id = '00000000-0000-0000-0000-00000000000c')), 0);
SELECT pg_temp.attendre('Budget : rien pour un commentaire de plus d''un jour', jsonb_array_length(public.notifications_budget(ARRAY[:com_ancien]::bigint[], '00000000-0000-0000-0000-00000000000c')), 0);
SELECT pg_temp.attendre('Budget : rien si l''auteur demandé n''est pas l''auteur', jsonb_array_length(public.notifications_budget(ARRAY[:com]::bigint[], '00000000-0000-0000-0000-00000000000d')), 0);
SELECT pg_temp.attendre('Budget : rien pour un magasin hors du périmètre de l''auteur', jsonb_array_length(public.notifications_budget(ARRAY[:com_nice]::bigint[], '00000000-0000-0000-0000-00000000000c')), 0);
-- Carnet du magasin (0053) : les notes en off restent dans la rubrique « notes », jamais renvoyées au franchisé
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'notes', '[{"id":"n1","date":"2026-11-24","texte":"Note en off du Coach","par":"Coach Nord","ton":"alerte","reponses":[{"id":"r1","quand":"2026-11-24T18:00:00Z","texte":"Réponse du RR","par":"RR"}]}]')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = EXCLUDED.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Carnet : le franchisé ne lit pas la rubrique des notes', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'notes'), 0);
SELECT pg_temp.attendre('Carnet : ni par son espace', position('Note en off' IN public.espace_franchise()::text) + position('Réponse du RR' IN public.espace_franchise()::text), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Carnet : le Coach lit les notes de son magasin', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'notes' AND store_name = 'Lille'), 1);
RESET ROLE;
-- Commentaire « équipe seule » (pilotage 0037, réseau 0053) : jamais vers le téléphone d'un franchisé
SELECT pg_temp.attendre('Budget : un franchisé de Lille est bien abonné (sinon le contrôle suivant ne prouve rien)',
  ((SELECT count(*) FROM public.abonnements_push a JOIN public.acces_franchises f ON f.user_id = a.user_id WHERE public.compte_lit_magasin(a.user_id, 'Lille', false)) > 0)::int, 1);
ALTER TABLE pilotage.echanges_budget ADD COLUMN IF NOT EXISTS equipe boolean NOT NULL DEFAULT false;
\ir ../migrations/0053_notes_equipe.sql
INSERT INTO pilotage.echanges_budget (store_name, annee, texte, auteur, auteur_nom, equipe) VALUES
  ('Lille', 2027, 'Masse salariale : on en parle entre nous', '00000000-0000-0000-0000-00000000000c', 'Coach Nord', true) RETURNING id AS com_equipe \gset
SELECT pg_temp.attendre('Budget : le commentaire de l''équipe seule ne part vers aucun franchisé',
  (SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com_equipe]::bigint[], '00000000-0000-0000-0000-00000000000c')) n
   WHERE n->>'endpoint' IN (SELECT a.endpoint FROM public.abonnements_push a JOIN public.acces_franchises f ON f.user_id = a.user_id)), 0);
SELECT pg_temp.attendre('Budget : il part vers le reste de l''équipe de Lille',
  (SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com_equipe]::bigint[], '00000000-0000-0000-0000-00000000000c'))),
  (SELECT count(*) FROM public.abonnements_push a WHERE a.user_id <> '00000000-0000-0000-0000-00000000000c' AND public.compte_lit_magasin(a.user_id, 'Lille', false)
     AND NOT EXISTS (SELECT 1 FROM public.acces_franchises f WHERE f.user_id = a.user_id)));
SELECT pg_temp.attendre('Budget : un commentaire ordinaire part toujours vers le franchisé',
  ((SELECT count(*) FROM jsonb_array_elements(public.notifications_budget(ARRAY[:com]::bigint[], '00000000-0000-0000-0000-00000000000c')) n
   WHERE n->>'endpoint' IN (SELECT a.endpoint FROM public.abonnements_push a JOIN public.acces_franchises f ON f.user_id = a.user_id)) > 0)::int, 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Budget : un compte n''appelle pas l''envoi des notifications', pg_temp.refuse('SELECT public.notifications_budget(ARRAY[1]::bigint[], ''00000000-0000-0000-0000-00000000000c'')'), 1);
RESET ROLE;

-- Une seule liste de tâches (0039) : les actions du budget sont reprises en tâches du réseau avec leur mesure, une seule fois
CREATE TABLE IF NOT EXISTS pilotage.actions (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, store_name text NOT NULL, type_alerte text NOT NULL,
  intitule text NOT NULL, responsable text NOT NULL, echeance date, statut text NOT NULL DEFAULT 'a_faire', annee integer NOT NULL, depart numeric,
  mois_depart integer, cree_par uuid, cree_par_role text, cree_par_nom text, cree_le timestamptz NOT NULL DEFAULT now(),
  maj_le timestamptz NOT NULL DEFAULT now(), faite_le timestamptz);
GRANT SELECT, INSERT, UPDATE, DELETE ON pilotage.actions TO authenticated;
INSERT INTO public.reassigns (store, cs, date) VALUES ('Lille', 'Ancien Coach', '2025-01-01'), ('Lille', 'Coach Nord', '2026-01-01'), ('Lille', 'Futur Coach', '2099-01-01');
INSERT INTO public.app_config (key, value) VALUES ('drs_data', '{"directeur":{"name":"Diane DIRECTRICE"},"drs":[{"id":"rr1","name":"Rémi RR"}],"cs_dr":{"Coach Nord":"rr1"}}')
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
INSERT INTO pilotage.actions (store_name, type_alerte, intitule, responsable, echeance, statut, annee, depart, mois_depart, cree_par_role, cree_par_nom, faite_le) VALUES
  ('Lille', 'ca', 'Relancer la vente additionnelle', 'franchise', '2026-11-30', 'a_faire', 2026, -6.5, 9, 'coach', 'Coach Nord', NULL),
  ('Lille', 'marge', 'Revoir les prix bar', 'coach', NULL, 'abandonnee', 2026, 1.2, 8, 'directeur', 'Diane DIRECTRICE', NULL),
  ('Lille', 'autre', 'Point stock', 'rr', NULL, 'faite', 2026, NULL, NULL, 'rr', 'Rémi RR', '2026-10-15 10:00+02'),
  ('Rodez', 'tresorerie', 'Étaler les achats de Noël', 'directeur', NULL, 'a_faire', 2026, -1200, 10, 'directeur', 'Diane DIRECTRICE', NULL);
SELECT count(*) AS taches_avant FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->'budget' IS NULL \gset
\ir ../migrations/0039_fusion_caisse_budgets.sql
\ir ../migrations/0039_fusion_caisse_budgets.sql
CREATE OR REPLACE FUNCTION pg_temp.tache(p_store text, p_intitule text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT e FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = p_store AND s.cle = 'actions' AND e->>'action' = p_intitule
$$;
SELECT pg_temp.attendre('Tâches : chaque action du budget reprise une seule fois, même rejouée',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.cle = 'actions' AND e ? 'budget'), 4);
SELECT pg_temp.attendre('Tâches : les tâches déjà là sont gardées',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->'budget' IS NULL), :taches_avant);
SELECT pg_temp.attendre('Tâches : franchisé porteur, échéance, mesure de départ et auteur gardés',
  (SELECT count(*) FROM pg_temp.tache('Lille', 'Relancer la vente additionnelle') t WHERE t->>'porteur' = 'Paul LILLE' AND t->>'echeance' = '2026-11-30'
     AND t->>'auteur' = 'Coach Nord' AND t->'budget'->>'type' = 'ca' AND (t->'budget'->'depart'->>'valeur')::numeric = -6.5 AND t->'budget'->'depart'->>'mois' = '9'
     AND t->'budget'->>'responsable' = 'franchise' AND t->'budget'->>'role' = 'coach' AND NOT t ? 'faite' AND t->>'id' LIKE 'b\_%'), 1);
SELECT pg_temp.attendre('Tâches : le Coach du jour porte la sienne, abandonnée = fermée avec la mention',
  (SELECT count(*) FROM pg_temp.tache('Lille', 'Revoir les prix bar') t WHERE t->>'porteur' = 'Coach Nord' AND t ? 'faite' AND t->'budget'->>'abandonnee' = 'true'), 1);
SELECT pg_temp.attendre('Tâches : le RR de ce Coach, faite à sa date',
  (SELECT count(*) FROM pg_temp.tache('Lille', 'Point stock') t WHERE t->>'porteur' = 'Rémi RR' AND t->>'faite' = '2026-10-15' AND NOT t->'budget' ? 'depart'), 1);
SELECT pg_temp.attendre('Tâches : le Directeur, sur un magasin sans tâche jusque-là',
  (SELECT count(*) FROM pg_temp.tache('Rodez', 'Étaler les achats de Noël') t WHERE t->>'porteur' = 'Diane DIRECTRICE'), 1);
SELECT pg_temp.tache('Lille', 'Relancer la vente additionnelle')->>'id' AS tache_ca \gset
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Tâches : l''ancienne liste du budget n''est plus écrite',
  pg_temp.refuse('INSERT INTO pilotage.actions (store_name, type_alerte, intitule, responsable, annee) VALUES (''Lille'', ''ca'', ''x'', ''coach'', 2026)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Tâches : le franchisé retrouve la tâche du budget dans son espace',
  (SELECT count(*) FROM jsonb_array_elements(public.json_sur((SELECT c->>'value' FROM jsonb_array_elements(public.espace_franchise()->'app_config') c WHERE c->>'key' = 'actions'))->'Lille') e
   WHERE e->'budget'->>'type' = 'ca'), 1);
SELECT pg_temp.attendre('Tâches : il la coche faite, la mesure reste',
  pg_temp.refuse(format('SELECT public.marquer_action_franchise(%L, true, %L)', 'Lille', :'tache_ca')), 0);
RESET ROLE;
SELECT pg_temp.attendre('Tâches : faite par le franchisé, mesure gardée',
  (SELECT count(*) FROM pg_temp.tache('Lille', 'Relancer la vente additionnelle') t WHERE t ? 'faite' AND t->'budget'->>'type' = 'ca'), 1);

-- Archive des chiffres saisis (0040) : copie complète, aucun accès depuis l'app, bilan pour le Directeur seul
RESET request.jwt.claim.sub;
\ir ../migrations/0040_archive_store_finance.sql
SELECT pg_temp.attendre('Archive : chaque ligne saisie est copiée', (SELECT count(*) FROM public.archive_store_finance), (SELECT count(*) FROM public.store_finance));
SELECT pg_temp.attendre('Archive : la ligne entière est gardée',
  (SELECT count(*) FROM public.archive_store_finance a JOIN public.store_finance f USING (store_name, month) WHERE a.ligne = to_jsonb(f)), (SELECT count(*) FROM public.store_finance));
SELECT pg_temp.attendre('Archive : rien n''est supprimé de store_finance', (SELECT count(*) FROM public.store_finance WHERE store_name IN ('Lille', 'Nice') AND month = '2026-09-01'), 2);
SELECT pg_temp.attendre('Bilan : un mois couvert par la caisse est compté couvert',
  (SELECT count(*) FROM public.couverture_caisse() b WHERE b.store_name = 'Lille' AND b.mois_couverts >= 1), 1);
SELECT pg_temp.attendre('Bilan : septembre 2026 de Nice n''a pas de caisse',
  (SELECT count(*) FROM public.couverture_caisse() b WHERE b.store_name = 'Nice' AND '2026-09' = ANY(b.mois_sans_caisse)), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Bilan : le Directeur le lit', pg_temp.refuse('SELECT count(*) FROM public.couverture_caisse()'), 0);
SELECT pg_temp.attendre('Archive : le Directeur ne lit pas la table depuis l''app', pg_temp.refuse('SELECT count(*) FROM public.archive_store_finance'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Bilan : le Coach ne le lit pas', pg_temp.refuse('SELECT count(*) FROM public.couverture_caisse()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Bilan : le franchisé ne le lit pas', pg_temp.refuse('SELECT count(*) FROM public.couverture_caisse()'), 1);
RESET ROLE;

-- Suppression des chiffres saisis (0041) : seulement si l'archive est complète ; table vidée puis fermée
INSERT INTO public.store_finance (store_name, month, ca_cave) VALUES ('Lille', '2020-01-01', 5);
SELECT pg_temp.attendre('Suppression : une ligne pas archivée bloque le script', public.lignes_hors_archive(), 1);
RESET request.jwt.claim.sub;
\ir ../migrations/0040_archive_store_finance.sql
SELECT pg_temp.attendre('Suppression : archive complète après 0040', public.lignes_hors_archive(), 0);
SELECT count(*) AS archivees_avant FROM public.archive_store_finance \gset
\ir ../migrations/0041_suppression_store_finance.sql
\ir ../migrations/0041_suppression_store_finance.sql
SELECT pg_temp.attendre('Suppression : store_finance vide', (SELECT count(*) FROM public.store_finance), 0);
SELECT pg_temp.attendre('Suppression : archive intacte', (SELECT count(*) FROM public.archive_store_finance), :archivees_avant);
SELECT pg_temp.attendre('Suppression : aucune ligne notée dans l''historique',
  (SELECT count(*) FROM public.historique_modifications WHERE table_nom = 'store_finance' AND operation = 'suppression'), 0);
SELECT pg_temp.attendre('Suppression : plus aucune écriture, même pour le Directeur',
  pg_temp.refuse('INSERT INTO public.store_finance (store_name, month, ca_cave) VALUES (''Lille'', ''2026-10-01'', 1)'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Suppression : l''app sait que la saisie est fermée', (SELECT public.saisie_chiffres_fermee())::int, 1);
SELECT pg_temp.attendre('Suppression : le Directeur ne lance pas le contrôle d''archive', pg_temp.refuse('SELECT public.lignes_hors_archive()'), 1);
SELECT pg_temp.attendre('Suppression : un renommage passe toujours (aucune ligne)', pg_temp.refuse('UPDATE public.store_finance SET store_name = ''X'' WHERE store_name = ''Lille'''), 0);
SELECT pg_temp.attendre('Suppression : le CA de la caisse reste lu', ((SELECT count(*) FROM public.chiffres_mensuels() WHERE source = 'caisse') > 0)::int, 1);
RESET ROLE;

-- ── 0042 : objectifs chiffrés par magasin, même cloisonnement que le reste du suivi ; jamais renvoyés au franchisé
\ir ../migrations/0042_objectifs_magasins.sql
SELECT pg_temp.attendre('Journal : 0042 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0042'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Objectifs : le Coach fixe ceux de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''objectifs'', ''[{"id":"o1","indicateur":"pmCave","cible":26,"echeance":"2027-01"}]'')'), 0);
SELECT pg_temp.attendre('Objectifs : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''objectifs'', ''[]'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Objectifs : le franchisé ne les lit pas directement', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'objectifs'), 0);
SELECT pg_temp.attendre('Objectifs : jamais renvoyés au franchisé',
  (SELECT count(*) FROM jsonb_array_elements(public.espace_franchise()->'app_config') c WHERE c->>'key' IN ('objectifs', 'objectifs_magasins')), 0);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0043 : animation du réseau, vague 4 (plan d'action, statut des tâches, entretiens RR–Coach, remontées, demandes)
\ir ../migrations/0043_animation_vague4.sql
SELECT pg_temp.attendre('Journal : 0043 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0043'), 1);
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000e', 'rr@exemple.fr', '{"role":"rr","rr":"rr1"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'coach2@exemple.fr', '{"role":"coach","coach":"Coach Sud"}')
ON CONFLICT (id) DO NOTHING;
UPDATE public.perimetre_equipe SET rrs = '{rr1}' WHERE store_name = 'Lille';
SET ROLE authenticated;
-- Plan d'action : le Coach écrit celui de son magasin ; le franchisé lit titres et statuts, jamais l'objectif
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Plan : le Coach pose le plan de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''plan'', ''[{"id":"p1","titre":"Relancer la Cave","objectif":"o1","statut":"active"}]'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 0);
SELECT pg_temp.attendre('Plan : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''plan'', ''[]'')'), 1);
SELECT pg_temp.attendre('Plan : plans_franchise refusé à l''équipe', pg_temp.refuse('SELECT public.plans_franchise()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Plan : le franchisé lit le titre de sa priorité',
  (SELECT count(*) FROM jsonb_array_elements(public.plans_franchise()->'Lille') e WHERE e->>'titre' = 'Relancer la Cave'), 1);
SELECT pg_temp.attendre('Plan : jamais l''objectif chiffré',
  (SELECT count(*) FROM jsonb_array_elements(public.plans_franchise()->'Lille') e WHERE e ? 'objectif'), 0);
SELECT pg_temp.attendre('Plan : le franchisé ne lit pas la rubrique directement', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'plan'), 0);
-- Statut d'une tâche : le franchisé la met en cours ou bloquée sur son magasin, pas une tâche « Équipe seule »
SELECT pg_temp.attendre('Statut : le franchisé bloque une tâche de son magasin',
  pg_temp.refuse('SELECT public.statut_action_franchise(''Lille'', ''bloquee'', ''Attente PLV'', ''l_a'')'), 0);
SELECT pg_temp.attendre('Statut : pas une tâche de l''équipe seule',
  pg_temp.refuse('SELECT public.statut_action_franchise(''Lille'', ''en_cours'', '''', ''l_e'')'), 1);
SELECT pg_temp.attendre('Statut : pas un statut inconnu',
  pg_temp.refuse('SELECT public.statut_action_franchise(''Lille'', ''perdue'', '''', ''l_a'')'), 1);
SELECT pg_temp.attendre('Statut : pas sur un autre magasin',
  pg_temp.refuse('SELECT public.statut_action_franchise(''Nice'', ''en_cours'', '''', ''l_a'')'), 1);
RESET ROLE;
SELECT pg_temp.attendre('Statut : bloquée avec sa raison',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->>'id' = 'l_a' AND e->>'statut' = 'bloquee' AND e->>'raison' = 'Attente PLV'), 1);
SET ROLE authenticated;
-- Entretiens : le RR avec les Coachs de ses magasins ; le Coach lit les siens et ajoute ses remarques
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('Entretien : le RR prépare celui d''un de ses Coachs',
  pg_temp.refuse('INSERT INTO public.entretiens (coach, mois, notes) VALUES (''Coach Nord'', ''2026-11'', ''Point visites'')'), 0);
SELECT pg_temp.attendre('Entretien : pas avec un Coach d''une autre région',
  pg_temp.refuse('INSERT INTO public.entretiens (coach, mois) VALUES (''Coach Sud'', ''2026-11'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
INSERT INTO public.entretiens (coach, mois) VALUES ('Coach Sud', '2026-11');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Entretien : le Coach lit les siens seulement', (SELECT count(*) FROM public.entretiens), 1);
WITH m AS (UPDATE public.entretiens SET notes = 'Réécrit' RETURNING 1)
SELECT pg_temp.attendre('Entretien : le Coach ne réécrit pas les notes', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Entretien : le Coach ajoute ses remarques',
  pg_temp.refuse('SELECT public.remarque_entretien((SELECT id FROM public.entretiens WHERE coach = ''Coach Nord''), ''D''''accord'')'), 0);
SELECT pg_temp.attendre('Entretien : pas sur l''entretien d''un autre Coach',
  pg_temp.refuse('SELECT public.remarque_entretien((SELECT max(id) FROM public.entretiens) + 1, ''Intrus'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Entretien : le franchisé n''en lit aucun', (SELECT count(*) FROM public.entretiens), 0);
-- Remontées : une question « chiffre » ou « texte » dans un sondage
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.publier_sondage('Stock Beaujolais', '[{"titre":"Bouteilles en stock","genre":"chiffre"},{"titre":"Remarque","genre":"texte"}]', 'franchises', false, NULL, current_date + 7) AS remontee \gset
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Remontée : un texte à la place d''un chiffre refusé', pg_temp.refuse('SELECT public.repondre_sondage(' || :remontee || ', ''{beaucoup,ok}'')'), 1);
SELECT pg_temp.attendre('Remontée : le franchisé répond', pg_temp.refuse('SELECT public.repondre_sondage(' || :remontee || ', ''{120,"Livraison jeudi"}'')'), 0);
-- Demandes : le franchisé crée sur son magasin ; l'équipe lit celles de ses magasins et répond
SELECT public.creer_demande('Lille', 'marketing', 'PLV Beaujolais pas reçue', 'Rien reçu au 10/11') AS demande \gset
SELECT pg_temp.attendre('Demande : pas sur un autre magasin', pg_temp.refuse('SELECT public.creer_demande(''Nice'', ''autre'', ''Intrus'', '''')'), 1);
SELECT pg_temp.attendre('Demande : thème inconnu refusé', pg_temp.refuse('SELECT public.creer_demande(''Lille'', ''cuisine'', ''X'', '''')'), 1);
SELECT pg_temp.attendre('Demande : le franchisé ne lit pas la table', (SELECT count(*) FROM public.demandes), 0);
SELECT pg_temp.attendre('Demande : il retrouve la sienne', (SELECT jsonb_array_length(public.mes_demandes())), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
SELECT pg_temp.attendre('Demande : un Coach d''un autre magasin ne la voit pas', (SELECT count(*) FROM public.demandes), 0);
SELECT pg_temp.attendre('Demande : ni ne répond', pg_temp.refuse('SELECT public.repondre_demande(' || :demande || ', ''Intrus'', ''resolue'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Demande : le Coach du magasin la voit', (SELECT count(*) FROM public.demandes), 1);
SELECT pg_temp.attendre('Demande : aucune écriture directe', pg_temp.refuse('UPDATE public.demandes SET statut = ''resolue'''), 1);
SELECT pg_temp.attendre('Demande : le Coach répond', pg_temp.refuse('SELECT public.repondre_demande(' || :demande || ', ''Relancé le service marketing'', ''en_cours'')'), 0);
SELECT pg_temp.attendre('Demande : date de première réponse posée', (SELECT count(*) FROM public.demandes WHERE premiere_reponse_le IS NOT NULL), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Demande : le franchisé la complète', pg_temp.refuse('SELECT public.completer_demande(' || :demande || ', ''Merci'')'), 0);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0044 : actualités, vague 5 (prise de connaissance, temps forts, parcours d'intégration)
\ir ../migrations/0044_actualites_vague5.sql
SELECT pg_temp.attendre('Journal : 0044 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0044'), 1);
INSERT INTO public.communications (titre, auteur, auteur_nom, auteur_role) VALUES ('Loi Évin : affichage', '00000000-0000-0000-0000-00000000000d', 'Directeur', 'directeur') RETURNING id AS evin \gset
INSERT INTO public.communications (titre, auteur, auteur_nom, auteur_role) VALUES ('Simple info', '00000000-0000-0000-0000-00000000000d', 'Directeur', 'directeur') RETURNING id AS info \gset
INSERT INTO public.app_config (key, value) VALUES ('temps_forts', '[{"id":"tf1","nom":"Noël","debut":"2026-12-01","fin":"2026-12-31"}]') ON CONFLICT (key) DO UPDATE SET value = excluded.value;
SET ROLE authenticated;
-- Prise de connaissance : demandée par le Directeur, pas par un Coach
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Connaissance : un Coach ne la demande pas', pg_temp.refuse('SELECT public.demander_connaissance(' || :evin || ', true)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Connaissance : le Directeur la demande', pg_temp.refuse('SELECT public.demander_connaissance(' || :evin || ', true)'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Connaissance : pas sur une communication qui ne la demande pas', pg_temp.refuse('SELECT public.prendre_connaissance(' || :info || ')'), 1);
SELECT pg_temp.attendre('Connaissance : le franchisé la donne', pg_temp.refuse('SELECT public.prendre_connaissance(' || :evin || ')'), 0);
SELECT pg_temp.attendre('Connaissance : deux fois sans erreur', pg_temp.refuse('SELECT public.prendre_connaissance(' || :evin || ')'), 0);
SELECT pg_temp.attendre('Connaissance : le franchisé lit sa date', (SELECT count(*) FROM jsonb_array_elements(public.connaissances()) e WHERE (e->>'id')::bigint = :evin AND e->>'moi' IS NOT NULL), 1);
SELECT pg_temp.attendre('Connaissance : jamais la liste des autres', (SELECT count(*) FROM jsonb_array_elements(public.connaissances()) e WHERE jsonb_array_length(e->'pris') + jsonb_array_length(e->'manquants') > 0), 0);
SELECT pg_temp.attendre('Connaissance : table fermée', pg_temp.refuse('SELECT count(*) FROM public.communications_connaissances'), 1);
SELECT pg_temp.attendre('Connaissance : vaut lecture', (SELECT count(*) FROM jsonb_array_elements(public.communications()->'liste') e WHERE (e->>'id')::bigint = :evin), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Connaissance : le Coach du magasin voit qui l''a donnée',
  (SELECT count(*) FROM jsonb_array_elements(public.connaissances()) e, jsonb_array_elements(e->'pris') p WHERE (e->>'id')::bigint = :evin AND p->>'franchise' = 'Franchisé Test'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
SELECT pg_temp.attendre('Connaissance : un Coach d''autres magasins ne voit pas ce franchisé',
  (SELECT count(*) FROM jsonb_array_elements(public.connaissances()) e, jsonb_array_elements(e->'pris') p WHERE p->>'franchise' = 'Franchisé Test'), 0);
-- Parcours d'intégration : le Coach suit son magasin ; le franchisé lit le sien par animation_franchise()
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Intégration : le Coach suit le parcours de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''integration'', ''{"etapes":{"v7":{"faite":"2026-11-10"}}}'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 0);
SELECT pg_temp.attendre('Intégration : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''integration'', ''{}'')'), 1);
SELECT pg_temp.attendre('Intégration : animation_franchise refusée à l''équipe', pg_temp.refuse('SELECT public.animation_franchise()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Intégration : le franchisé lit le suivi de son magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'integration') k WHERE k = 'Lille'), 1);
SELECT pg_temp.attendre('Temps forts : le franchisé les lit', (SELECT jsonb_array_length(public.animation_franchise()->'temps_forts')), 1);
SELECT pg_temp.attendre('Intégration : pas de lecture directe', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'integration'), 0);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0045 : messagerie, vague 6 (réponses, réactions, modification, épingle, demande née d'un message, envoi à plusieurs magasins)
\ir ../migrations/0045_messagerie_vague6.sql
SELECT pg_temp.attendre('Journal : 0045 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0045'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT (public.envoyer_fil('magasin:Lille', 'Le livreur Bar n''est pas passé')->>'id')::bigint AS m_fr \gset
SELECT pg_temp.attendre('Vague 6 : la messagerie passe en version 5', (public.messagerie()->>'version')::bigint, 5);
SELECT pg_temp.attendre('Vague 6 : réactions fermées', pg_temp.refuse('SELECT count(*) FROM public.messages_reactions'), 1);
SELECT pg_temp.attendre('Vague 6 : le franchisé réagit à un message de son magasin', pg_temp.refuse('SELECT public.reagir_message(' || :m_fr || ', ''vu'')'), 0);
SELECT pg_temp.attendre('Vague 6 : réaction inconnue refusée', pg_temp.refuse('SELECT public.reagir_message(' || :m_fr || ', ''bravo'')'), 1);
SELECT pg_temp.attendre('Vague 6 : le franchisé modifie son message', pg_temp.refuse('SELECT public.modifier_message(' || :m_fr || ', ''Le livreur Bar n''''est toujours pas passé'')'), 0);
SELECT pg_temp.attendre('Vague 6 : le franchisé ne crée pas de demande depuis un message', pg_temp.refuse('SELECT public.demande_depuis_message(' || :m_fr || ', ''achats'', ''Livraison Bar'')'), 1);
SELECT pg_temp.attendre('Vague 6 : le franchisé n''écrit pas à plusieurs magasins', pg_temp.refuse('SELECT public.ecrire_magasins(''{Lille}'', ''Bonjour'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT (public.envoyer_fil('equipe:Lille', 'Marge Bar en baisse')->>'id')::bigint AS m_eq \gset
SELECT pg_temp.attendre('Vague 6 : le Coach ne modifie pas le message d''un autre', pg_temp.refuse('SELECT public.modifier_message(' || :m_fr || ', ''x'')'), 1);
SELECT (public.ecrire_fil('magasin:Lille', 'Je regarde', '{}', '[]', :m_fr)->>'id')::bigint AS m_rep \gset
SELECT (public.ecrire_fil('equipe:Lille', 'Vu', '{}', '[]', :m_fr)->>'id')::bigint AS m_autre \gset
SELECT pg_temp.attendre('Vague 6 : la citation est posée', (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE (e->>'id')::bigint = :m_rep AND (e->>'repond_a')::bigint = :m_fr), 1);
SELECT pg_temp.attendre('Vague 6 : pas de citation d''un autre fil', (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e WHERE (e->>'id')::bigint = :m_autre AND e->>'repond_a' IS NOT NULL), 0);
SELECT pg_temp.attendre('Vague 6 : le Coach épingle', pg_temp.refuse('SELECT public.epingler_message(' || :m_fr || ', true)'), 0);
SELECT pg_temp.attendre('Vague 6 : demande née d''un message', pg_temp.refuse('SELECT public.demande_depuis_message(' || :m_fr || ', ''achats'', ''Livraison Bar'')'), 0);
SELECT pg_temp.attendre('Vague 6 : la demande est au nom du franchisé', (SELECT count(*) FROM public.demandes WHERE titre = 'Livraison Bar' AND franchise = 'Franchisé Test' AND magasin = 'Lille'), 1);
SELECT pg_temp.attendre('Vague 6 : pas de demande depuis « Équipe seule »', pg_temp.refuse('SELECT public.demande_depuis_message(' || :m_eq || ', ''achats'', ''Interne'')'), 1);
SELECT pg_temp.attendre('Vague 6 : le Coach écrit à ses magasins', pg_temp.refuse('SELECT public.ecrire_magasins(''{Lille}'', ''Bonjour {prénom}, pensez à la clôture.'')'), 0);
SELECT pg_temp.attendre('Vague 6 : le prénom du franchisé est posé', (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e
  WHERE e->>'texte' = 'Bonjour Franchisé, pensez à la clôture.' AND e->>'lot' IS NOT NULL), 1);
SELECT pg_temp.attendre('Vague 6 : pas à un magasin d''un autre Coach', pg_temp.refuse('SELECT public.ecrire_magasins(''{Lille,Nice}'', ''Bonjour'')'), 1);
SELECT pg_temp.attendre('Vague 6 : prénom du franchisé non appelable', pg_temp.refuse('SELECT public.prenom_franchise(''Lille'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
SELECT pg_temp.attendre('Vague 6 : un Coach d''autres magasins ne réagit pas', pg_temp.refuse('SELECT public.reagir_message(' || :m_fr || ', ''vu'')'), 1);
SELECT pg_temp.attendre('Vague 6 : ni n''épingle', pg_temp.refuse('SELECT public.epingler_message(' || :m_fr || ', false)'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Vague 6 : le franchisé ne réagit pas dans « Équipe seule »', pg_temp.refuse('SELECT public.reagir_message(' || :m_eq || ', ''vu'')'), 1);
SELECT pg_temp.attendre('Vague 6 : le franchisé lit sa réaction', (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e, jsonb_array_elements(e->'reactions') r
  WHERE (e->>'id')::bigint = :m_fr AND (r->>'moi')::boolean), 1);
SELECT pg_temp.attendre('Vague 6 : le franchisé voit le lien vers la demande', (SELECT count(*) FROM jsonb_array_elements(public.messagerie()->'messages') e
  WHERE (e->>'id')::bigint = :m_fr AND e->>'demande' IS NOT NULL), 1);
RESET ROLE;
-- Modification refusée au-delà de 15 minutes
UPDATE public.messages SET cree_le = now() - interval '1 hour' WHERE id = :m_fr;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Vague 6 : plus de modification après 15 minutes', pg_temp.refuse('SELECT public.modifier_message(' || :m_fr || ', ''Trop tard'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0046 : équipements du magasin (rubrique « equipements »), lus par le franchisé par animation_franchise()
\ir ../migrations/0046_equipements_magasins.sql
\ir ../migrations/0046_equipements_magasins.sql
SELECT pg_temp.attendre('Journal : 0046 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0046'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Équipements : le Coach les saisit sur son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''equipements'', ''[{"id":"e1","categorie":"tireuse","quantite":3}]'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 0);
SELECT pg_temp.attendre('Équipements : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''equipements'', ''[]'')'), 1);
RESET ROLE;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Nice', 'equipements', '[{"id":"e2","categorie":"barnum","quantite":1}]')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Équipements : le franchisé lit ceux de son magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'equipements') k WHERE k = 'Lille'), 1);
SELECT pg_temp.attendre('Équipements : jamais ceux d''un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'equipements') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Équipements : pas de lecture directe', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'equipements'), 0);
SELECT pg_temp.attendre('Équipements : pas d''écriture directe par le franchisé',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''equipements'', ''[]'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 1);
SELECT pg_temp.attendre('Équipements : le franchisé modifie ceux de son magasin',
  pg_temp.refuse('SELECT public.ecrire_equipements(''Lille'', ''[{"id":"e1","categorie":"tireuse","quantite":5}]'')'), 0);
SELECT pg_temp.attendre('Équipements : la modification du franchisé est lue', (SELECT (public.animation_franchise()->'equipements'->'Lille'->0->>'quantite')::int), 5);
SELECT pg_temp.attendre('Équipements : jamais sur un autre magasin', pg_temp.refuse('SELECT public.ecrire_equipements(''Nice'', ''[]'')'), 1);
SELECT pg_temp.attendre('Équipements : liste mal formée refusée', pg_temp.refuse('SELECT public.ecrire_equipements(''Lille'', ''{"a":1}'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Équipements : ecrire_equipements refusée à l''équipe', pg_temp.refuse('SELECT public.ecrire_equipements(''Lille'', ''[]'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0047 : opérations commerciales (rubrique « operations ») et mesure en caisse des priorités (184, 185)
\ir ../migrations/0047_operations_mesure_priorites.sql
\ir ../migrations/0047_operations_mesure_priorites.sql
SELECT pg_temp.attendre('Journal : 0047 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0047'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Opérations : le Coach les saisit sur son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''operations'', ''[{"id":"o1","type":"degustation","titre":"Vins de Loire"}]'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 0);
SELECT pg_temp.attendre('Opérations : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''operations'', ''[]'')'), 1);
SELECT pg_temp.attendre('Mesure : le Coach pose une priorité mesurée',
  pg_temp.refuse('UPDATE public.suivi_magasins SET valeur = ''[{"id":"p1","titre":"Relancer la Cave","objectif":"o1","statut":"active","mesure":{"indicateur":"pmCave","attendu":0.42,"depuis":"2026-12","source":"Vente additionnelle"}}]'' WHERE store_name = ''Lille'' AND cle = ''plan'''), 0);
RESET ROLE;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Nice', 'operations', '[{"id":"o2","type":"soiree","titre":"Soirée bière"}]')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Mesure : le franchisé lit la mesure de sa priorité',
  (SELECT count(*) FROM jsonb_array_elements(public.plans_franchise()->'Lille') e WHERE e->'mesure'->>'indicateur' = 'pmCave'), 1);
SELECT pg_temp.attendre('Mesure : toujours sans l''objectif chiffré',
  (SELECT count(*) FROM jsonb_array_elements(public.plans_franchise()->'Lille') e WHERE e ? 'objectif'), 0);
SELECT pg_temp.attendre('Opérations : le franchisé lit celles de son magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'operations') k WHERE k = 'Lille'), 1);
SELECT pg_temp.attendre('Opérations : jamais celles d''un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'operations') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Opérations : pas de lecture directe', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'operations'), 0);
SELECT pg_temp.attendre('Opérations : pas d''écriture directe par le franchisé',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''operations'', ''[]'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 1);
SELECT pg_temp.attendre('Opérations : le franchisé tient celles de son magasin',
  pg_temp.refuse('SELECT public.ecrire_operations(''Lille'', ''[{"id":"o1","type":"promotion","titre":"Foire aux vins"}]'')'), 0);
SELECT pg_temp.attendre('Opérations : la saisie du franchisé est lue', (SELECT count(*) FROM jsonb_array_elements(public.animation_franchise()->'operations'->'Lille') e WHERE e->>'type' = 'promotion'), 1);
SELECT pg_temp.attendre('Opérations : jamais sur un autre magasin', pg_temp.refuse('SELECT public.ecrire_operations(''Nice'', ''[]'')'), 1);
SELECT pg_temp.attendre('Opérations : liste mal formée refusée', pg_temp.refuse('SELECT public.ecrire_operations(''Lille'', ''{"a":1}'')'), 1);
SELECT pg_temp.attendre('Équipements : toujours lus après 0047', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'equipements') k WHERE k = 'Lille'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Opérations : ecrire_operations refusée à l''équipe', pg_temp.refuse('SELECT public.ecrire_operations(''Lille'', ''[]'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0048 : plan d'action « Marché extérieur » (rubrique « exterieur »)
\ir ../migrations/0048_marche_exterieur.sql
\ir ../migrations/0048_marche_exterieur.sql
SELECT pg_temp.attendre('Journal : 0048 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0048'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Extérieur : le Coach tient le plan de son magasin',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''exterieur'', ''{"cibles":[{"id":"c1","nom":"Club de rugby"}]}'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 0);
SELECT pg_temp.attendre('Extérieur : pas sur un magasin d''un autre Coach',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''exterieur'', ''{}'')'), 1);
RESET ROLE;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Nice', 'exterieur', '{"cibles":[{"id":"c2","nom":"Traiteur"}]}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Extérieur : le franchisé lit le plan de son magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'exterieur') k WHERE k = 'Lille'), 1);
SELECT pg_temp.attendre('Extérieur : jamais celui d''un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'exterieur') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Extérieur : pas de lecture directe', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'exterieur'), 0);
SELECT pg_temp.attendre('Extérieur : pas d''écriture directe par le franchisé',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''exterieur'', ''{}'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 1);
SELECT pg_temp.attendre('Extérieur : le franchisé tient le plan de son magasin',
  pg_temp.refuse('SELECT public.ecrire_exterieur(''Lille'', ''{"cibles":[{"id":"c3","nom":"Comité des fêtes"}]}'')'), 0);
SELECT pg_temp.attendre('Extérieur : la saisie du franchisé est lue', (SELECT count(*) FROM jsonb_array_elements(public.animation_franchise()->'exterieur'->'Lille'->'cibles') e WHERE e->>'id' = 'c3'), 1);
SELECT pg_temp.attendre('Extérieur : jamais sur un autre magasin', pg_temp.refuse('SELECT public.ecrire_exterieur(''Nice'', ''{}'')'), 1);
SELECT pg_temp.attendre('Extérieur : plan mal formé refusé', pg_temp.refuse('SELECT public.ecrire_exterieur(''Lille'', ''[1]'')'), 1);
SELECT pg_temp.attendre('Opérations : toujours lues après 0048', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'operations') k WHERE k = 'Lille'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Extérieur : ecrire_exterieur refusée à l''équipe', pg_temp.refuse('SELECT public.ecrire_exterieur(''Lille'', ''{}'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0049 : actions du plan extérieur = tâches du magasin ; reprise des actions déjà saisies
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'exterieur',
  '{"cibles":[{"id":"c4","nom":"Traiteur ancien","action":"Dégustation","qui":"Franchisé","echeance":"2026-12-01","statut":"en_cours"},{"id":"c5","nom":"Club abandonné","action":"Buvette","statut":"abandon"}]}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
\ir ../migrations/0049_taches_exterieur.sql
\ir ../migrations/0049_taches_exterieur.sql
SELECT pg_temp.attendre('Journal : 0049 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0049'), 1);
SELECT pg_temp.attendre('Reprise : l''action saisie devient une tâche, une seule fois',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->>'id' = 'l_ext_c4' AND e->>'statut' = 'en_cours' AND e->'exterieur'->>'cible' = 'c4'), 1);
SELECT pg_temp.attendre('Reprise : une action abandonnée n''est pas reprise',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->>'id' = 'l_ext_c5'), 0);
SELECT pg_temp.attendre('Reprise : l''action est retirée du plan, la cible reste',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur->'cibles') c WHERE s.store_name = 'Lille' AND s.cle = 'exterieur' AND c ? 'action'), 0);
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'actions', '[{"id":"l_autre","action":"Tâche du Coach","porteur":"","echeance":"","creeLe":"2026-10-01"}]'::jsonb)
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = public.suivi_magasins.valeur || excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
CREATE TEMP TABLE IF NOT EXISTS id_ext (id text);
GRANT ALL ON id_ext TO authenticated;
INSERT INTO id_ext SELECT public.tache_exterieur_franchise('Lille', '', 'c3', 'Comité des fêtes', 'Appeler le président', 'Franchisé Test', '2026-12-15');
RESET ROLE;
SELECT pg_temp.attendre('Tâches extérieur : le franchisé crée une tâche de son plan',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->>'id' = (SELECT id FROM id_ext) AND e->'exterieur'->>'cible' = 'c3' AND e->>'auteur' = 'Franchisé Test'), 1);
SET ROLE authenticated;
SELECT pg_temp.attendre('Tâches extérieur : il la modifie',
  pg_temp.refuse(format('SELECT public.tache_exterieur_franchise(''Lille'', %L, ''c3'', ''Comité des fêtes'', ''Rappeler le président'')', (SELECT id FROM id_ext))), 0);
SELECT pg_temp.attendre('Tâches extérieur : jamais une tâche hors du plan',
  pg_temp.refuse('SELECT public.tache_exterieur_franchise(''Lille'', ''l_autre'', ''c3'', ''Comité'', ''Texte changé'')'), 1);
SELECT pg_temp.attendre('Tâches extérieur : ni la supprimer',
  pg_temp.refuse('SELECT public.tache_exterieur_franchise(''Lille'', ''l_autre'', '''', '''', '''', '''', '''', true)'), 1);
SELECT pg_temp.attendre('Tâches extérieur : jamais sur un autre magasin',
  pg_temp.refuse('SELECT public.tache_exterieur_franchise(''Nice'', '''', ''c2'', ''Traiteur'', ''Appeler'')'), 1);
SELECT pg_temp.attendre('Tâches extérieur : il supprime une tâche de son plan',
  pg_temp.refuse(format('SELECT public.tache_exterieur_franchise(''Lille'', %L, '''', '''', '''', '''', '''', true)', (SELECT id FROM id_ext))), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Tâches extérieur : fonction refusée à l''équipe', pg_temp.refuse('SELECT public.tache_exterieur_franchise(''Lille'', '''', ''c3'', ''Comité'', ''Appeler'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Tâches extérieur : la tâche du Coach est intacte',
  (SELECT count(*) FROM public.suivi_magasins s, jsonb_array_elements(s.valeur) e WHERE s.store_name = 'Lille' AND s.cle = 'actions' AND e->>'id' = 'l_autre' AND e->>'action' = 'Tâche du Coach'), 1);

-- ── 0050 : rapports de l'onglet Pilotage (définitions seules, table fermée)
SELECT pg_temp.attendre('Journal : 0050 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0050'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.enregistrer_rapport(NULL, 'Modèle du siège', '{"indicateurs":["ca"]}', true, false) AS r_modele \gset
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT public.enregistrer_rapport(NULL, 'Mon point du lundi', '{"indicateurs":["ca"]}') AS r_coach \gset
SELECT public.enregistrer_rapport(NULL, 'Partagé à l''équipe', '{"indicateurs":["visites"]}', false, true) AS r_partage \gset
SELECT pg_temp.attendre('Rapports : le Coach ne publie pas de modèle', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''Faux modèle'', ''{}'', true, false)'), 1);
SELECT pg_temp.attendre('Rapports : titre vide refusé', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, '' '', ''{}'')'), 1);
SELECT pg_temp.attendre('Rapports : définition mal formée refusée', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''Titre'', ''[1]'')'), 1);
SELECT pg_temp.attendre('Rapports : pas de lecture directe', pg_temp.refuse('SELECT count(*) FROM public.rapports'), 1);
SELECT pg_temp.attendre('Rapports : pas d''écriture directe', pg_temp.refuse('INSERT INTO public.rapports (auteur, titre, definition) VALUES (auth.uid(), ''x'', ''{}'')'), 1);
SELECT pg_temp.attendre('Rapports : le Coach lit les siens et le modèle', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint IN (:r_modele, :r_coach, :r_partage)), 3);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Rapports : le franchisé lit le modèle du siège', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint = :r_modele), 1);
SELECT pg_temp.attendre('Rapports : jamais un rapport de l''équipe, même partagé', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint IN (:r_coach, :r_partage)), 0);
SELECT pg_temp.attendre('Rapports : le franchisé enregistre le sien', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''Mon magasin'', ''{"indicateurs":["ca"]}'')'), 0);
SELECT pg_temp.attendre('Rapports : le franchisé ne partage pas à l''équipe', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''Partage'', ''{}'', false, true)'), 1);
SELECT pg_temp.attendre('Rapports : ni modifier celui d''un autre', pg_temp.refuse(format('SELECT public.enregistrer_rapport(%s, ''Changé'', ''{}'')', :r_coach)), 1);
SELECT pg_temp.attendre('Rapports : ni le supprimer', pg_temp.refuse(format('SELECT public.supprimer_rapport(%s)', :r_modele)), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-000000000000';
SELECT pg_temp.attendre('Rapports : refusés à un compte sans rôle', pg_temp.refuse('SELECT public.rapports_du_compte()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Rapports : le Coach modifie le sien', pg_temp.refuse(format('SELECT public.enregistrer_rapport(%s, ''Mon point du mardi'', ''{}'')', :r_coach)), 0);
SELECT pg_temp.attendre('Rapports : le Coach supprime le sien', pg_temp.refuse(format('SELECT public.supprimer_rapport(%s)', :r_coach)), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Rapports : le Directeur retire un modèle', pg_temp.refuse(format('SELECT public.supprimer_rapport(%s)', :r_modele)), 0);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0050 (suite) : public des rapports proposés par le siège
SELECT pg_temp.attendre('Rapports : une seule fonction d''enregistrement', (SELECT count(*) FROM pg_proc WHERE proname = 'enregistrer_rapport' AND pronamespace = 'public'::regnamespace), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.enregistrer_rapport(NULL, 'Pour les Coachs', '{"indicateurs":["visites"]}', true, false, ARRAY['coach']) AS r_coachs \gset
SELECT public.enregistrer_rapport(NULL, 'Pour les franchisés', '{"indicateurs":["ca"]}', true, false, ARRAY['franchise']) AS r_franchises \gset
SELECT pg_temp.attendre('Rapports : public inconnu refusé', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''x'', ''{}'', true, false, ARRAY[''anon''])'), 1);
SELECT pg_temp.attendre('Rapports : public vide refusé', pg_temp.refuse('SELECT public.enregistrer_rapport(NULL, ''x'', ''{}'', true, false, ARRAY[]::text[])'), 1);
SELECT pg_temp.attendre('Rapports : le Directeur voit tous ses modèles', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint IN (:r_coachs, :r_franchises)), 2);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Rapports : le Coach lit le modèle des Coachs', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint = :r_coachs), 1);
SELECT pg_temp.attendre('Rapports : pas celui des franchisés', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint = :r_franchises), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('Rapports : le RR ne lit aucun des deux', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint IN (:r_coachs, :r_franchises)), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Rapports : le franchisé lit le modèle des franchisés', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint = :r_franchises), 1);
SELECT pg_temp.attendre('Rapports : pas celui des Coachs', (SELECT count(*) FROM jsonb_array_elements(public.rapports_du_compte()) e WHERE (e->>'id')::bigint = :r_coachs), 0);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0051 : points des campagnes = tâches du magasin ; le franchisé marque un point fait depuis sa tâche
SELECT pg_temp.attendre('Journal : 0051 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0051'), 1);
INSERT INTO public.app_config (key, value) VALUES ('campagnes', '{"liste":[{"id":"cp51","nom":"Beaujolais","debut":"2026-11-01","fin":"2026-11-30","perimetre":"tous","magasins":[],"points":[{"id":"p1","libelle":"Vitrine posée"},{"id":"p2","libelle":"Affiches"}]}]}')
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES ('Lille', 'constats', '{"cp51":{"p2":{"fait":true,"date":"2026-11-05","par":"Coach Nord"}}}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Campagnes : le franchisé marque un point fait', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Lille'', ''cp51'', ''p1'', true)'), 0);
RESET ROLE;
SELECT pg_temp.attendre('Campagnes : constat rangé à son nom, celui du Coach intact',
  (SELECT count(*) FROM public.suivi_magasins WHERE store_name = 'Lille' AND cle = 'constats' AND valeur->'cp51'->'p1'->>'par' = 'Franchisé Test' AND valeur->'cp51'->'p2'->>'par' = 'Coach Nord'), 1);
SET ROLE authenticated;
SELECT pg_temp.attendre('Campagnes : il ne rouvre pas le constat de son Coach', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Lille'', ''cp51'', ''p2'', false)'), 1);
SELECT pg_temp.attendre('Campagnes : jamais un point inconnu', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Lille'', ''cp51'', ''p9'', true)'), 1);
SELECT pg_temp.attendre('Campagnes : jamais sur un autre magasin', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Nice'', ''cp51'', ''p1'', true)'), 1);
SELECT pg_temp.attendre('Campagnes : il rouvre le sien', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Lille'', ''cp51'', ''p1'', false)'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Campagnes : fonction refusée à l''équipe', pg_temp.refuse('SELECT public.constat_campagne_franchise(''Lille'', ''cp51'', ''p1'', true)'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Campagnes : le point rouvert redevient à constater',
  (SELECT count(*) FROM public.suivi_magasins WHERE store_name = 'Lille' AND cle = 'constats' AND valeur->'cp51' ? 'p1'), 0);

-- ── 0052 : ajout d'un Coach sur la base héritée (id de l'ancienne app sans valeur par défaut)
SELECT pg_temp.attendre('Journal : 0052 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0052'), 1);
ALTER TABLE public.cs_overrides ALTER COLUMN id DROP IDENTITY IF EXISTS;
ALTER TABLE public.cs_overrides ALTER COLUMN id SET NOT NULL;
ALTER TABLE public.cs_overrides ADD COLUMN IF NOT EXISTS ancienne_colonne text NOT NULL DEFAULT 'x';
ALTER TABLE public.cs_overrides ALTER COLUMN ancienne_colonne DROP DEFAULT;
\ir ../migrations/0052_ajout_coach.sql
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
INSERT INTO public.cs_overrides (cs_name, tel, email, ville, fictif) VALUES ('Coach 0052', '', '', 'Lyon', false);
INSERT INTO public.cs_overrides (cs_name, ville) VALUES ('Coach 0052 bis', 'Lyon');
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Coach : ajout accepté avec un numéro distinct',
  (SELECT count(DISTINCT id) FROM public.cs_overrides WHERE cs_name LIKE 'Coach 0052%' AND id IS NOT NULL), 2);
DELETE FROM public.cs_overrides WHERE cs_name LIKE 'Coach 0052%';
ALTER TABLE public.cs_overrides DROP COLUMN ancienne_colonne;

-- ── Accès « Direction » en lecture (0054) : lit tout le réseau, n'écrit que dans le carnet
RESET ROLE;
RESET request.jwt.claim.sub;
\ir ../migrations/0054_acces_direction.sql
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'direction@exemple.fr', '{"role":"direction","direction":"Dora GENERALE"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'futur-dg@exemple.fr', '{}')
ON CONFLICT (id) DO NOTHING;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.attendre('Direction : son rôle et son nom', (public.mon_acces()->>'role' = 'direction' AND public.mon_acces()->>'direction' = 'Dora GENERALE')::int, 1);

SELECT pg_temp.attendre('Direction : visites des deux magasins', (SELECT count(DISTINCT store) FROM public.visits WHERE store IN ('Lille', 'Nice')), 2);
SELECT pg_temp.attendre('Direction : le carnet de tous les magasins', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'notes' AND store_name = 'Lille'), 1);
SELECT pg_temp.attendre('Direction : les fiches et les réglages', ((SELECT count(*) FROM public.fiches_personnes) > 0 AND (SELECT count(*) FROM public.app_config) > 0)::int, 1);
SELECT pg_temp.attendre('Direction : le périmètre de l''équipe', (SELECT count(*) FROM public.perimetre_equipe WHERE store_name IN ('Lille', 'Nice')), 2);
SELECT pg_temp.attendre('Direction : les fonctions de lecture de l''équipe', pg_temp.refuse('SELECT public.reperes_equipe(ARRAY[''Lille''])') + pg_temp.refuse('SELECT public.questions_equipe()') + pg_temp.refuse('SELECT public.historique_modifications(now() - interval ''1 day'', 10)'), 0);
SELECT pg_temp.attendre('Direction : pas les accès des franchisés', (SELECT count(*) FROM public.acces_franchises), 0);
SELECT pg_temp.attendre('Direction : pas les appareils abonnés', pg_temp.refuse('SELECT count(*) FROM public.abonnements_push'), 1);
SELECT pg_temp.attendre('Direction : pas la messagerie privée', pg_temp.refuse('SELECT count(*) FROM public.messages'), 1);
SELECT pg_temp.attendre('Direction : n''ajoute pas de visite', pg_temp.refuse('INSERT INTO public.visits (store, visit_date) VALUES (''Lille'', ''2026-11-25'')'), 1);
WITH m AS (UPDATE public.store_overrides SET resp = 'Intrus' WHERE store_name = 'Lille' RETURNING 1)
SELECT pg_temp.attendre('Direction : ne modifie pas un magasin', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Direction : n''écrit pas une tâche', pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''actions'', ''[]'')'), 1);
WITH m AS (UPDATE public.suivi_magasins SET valeur = '[]' WHERE store_name = 'Lille' AND cle = 'actions' RETURNING 1)
SELECT pg_temp.attendre('Direction : ne vide pas les tâches', (SELECT count(*) FROM m), 0);
SELECT pg_temp.attendre('Direction : écrit une note dans le carnet', pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Nice'', ''notes'', ''[{"id":"nd","texte":"Note de la Direction"}]'')'), 0);
WITH m AS (UPDATE public.suivi_magasins SET valeur = valeur || '[{"id":"nd2","texte":"Réponse de la Direction"}]' WHERE store_name = 'Lille' AND cle = 'notes' RETURNING 1)
SELECT pg_temp.attendre('Direction : répond dans le carnet', (SELECT count(*) FROM m), 1);
SELECT pg_temp.attendre('Direction : n''ouvre pas d''accès', pg_temp.refuse('SELECT public.ouvrir_acces_direction(''futur-dg@exemple.fr'', ''Intrus'')'), 1);
SELECT pg_temp.attendre('Direction : ne tient pas le périmètre', pg_temp.refuse('SELECT public.maj_perimetre_equipe(''[]'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Direction : le franchisé ne lit toujours pas le carnet', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'notes'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Direction : un Coach n''ouvre pas d''accès Direction', pg_temp.refuse('SELECT public.ouvrir_acces_direction(''futur-dg@exemple.fr'', ''Intrus'')'), 1);
SELECT pg_temp.attendre('Direction : un Coach ne lit pas la liste', (public.liste_acces_direction() IS NULL)::int, 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.ouvrir_acces_direction('futur-dg@exemple.fr', 'Futur DG');
SELECT pg_temp.attendre('Direction : ouverte par le Directeur', jsonb_array_length(public.liste_acces_direction()), 2);
SELECT pg_temp.attendre('Direction : pas sur un compte de franchisé', pg_temp.refuse('SELECT public.ouvrir_acces_direction(''franchise@exemple.fr'', ''X'')'), 1);
SELECT pg_temp.attendre('Direction : pas sur un compte de Coach', pg_temp.refuse('SELECT public.ouvrir_acces_direction(''coach@exemple.fr'', ''X'')'), 1);
SELECT public.couper_acces_direction('00000000-0000-0000-0000-0000000000a2');
SELECT pg_temp.attendre('Direction : coupée par le Directeur', jsonb_array_length(public.liste_acces_direction()), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a2';
SELECT pg_temp.attendre('Direction : un accès coupé ne lit plus rien', (SELECT count(*) FROM public.visits) + (SELECT count(*) FROM public.suivi_magasins), 0);
RESET ROLE;
RESET request.jwt.claim.sub;
DELETE FROM public.suivi_magasins WHERE store_name = 'Nice' AND cle = 'notes';

-- Comptes rendus d'échange lus par le franchisé (0055, Joseph 25/11/2026) : ses appels et points, jamais ceux d'un
-- autre magasin ; toujours ni réaction ni carnet
\ir ../migrations/0055_echanges_franchise.sql
SELECT pg_temp.attendre('Journal : 0055 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0055'), 1);
INSERT INTO public.visits (store, visit_date, type, notes) VALUES ('Nice', current_date, 'appel', 'Appel Nice confidentiel');
UPDATE public.visits SET notes = 'Appel de Lille partagé' WHERE id = :appel;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Échange : le franchisé lit l''appel de son magasin', (position('Appel de Lille partagé' IN public.espace_franchise()::text) > 0)::int, 1);
SELECT pg_temp.attendre('Échange : jamais l''appel d''un autre magasin', position('Appel Nice confidentiel' IN public.espace_franchise()::text), 0);
SELECT pg_temp.attendre('Échange : toujours pas de réaction sur un appel', pg_temp.refuse('SELECT public.basculer_pouce_visite(' || :appel || ')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;
DELETE FROM public.visits WHERE notes = 'Appel Nice confidentiel';

-- Déploiements partagés avec le franchisé (0057, Joseph 07/12/2026) : seulement les chantiers partagés qui concernent
-- son magasin, sans la liste des autres magasins, et l'avancement de son magasin seulement
\ir ../migrations/0057_deploiements_chantiers.sql
\ir ../migrations/0057_deploiements_chantiers.sql
SELECT pg_temp.attendre('Journal : 0057 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0057'), 1);
INSERT INTO public.app_config (key, value) VALUES ('deploiements', '{"thematiques":[{"id":"c20","libelle":"Concept 2.0","franchise":true,"magasins":["Lille","Nice"],"options":[]},{"id":"secret","libelle":"Chantier interne","options":[]},{"id":"sud","libelle":"Corner sud","franchise":true,"magasins":["Nice"],"options":[]}]}')
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES
  ('Lille', 'deploiements', '{"valeurs":{"c20":"En cours","secret":"Oui"},"etapes":{"c20":{"e1":{"prevu":"2026-12-01"}},"secret":{"e1":{"prevu":"2026-12-02"}}},"porteurs":{"c20":"Coach Lille"}}'),
  ('Nice', 'deploiements', '{"valeurs":{"c20":"Fait"},"etapes":{"c20":{"e1":{"fait":"2026-11-01"}}}}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Déploiements : le franchisé lit le chantier partagé de son magasin', jsonb_array_length(public.animation_franchise()->'deploiements'->'chantiers'), 1);
SELECT pg_temp.attendre('Déploiements : jamais la liste des magasins concernés', (public.animation_franchise()->'deploiements'->'chantiers'->0 ? 'magasins')::int, 0);
SELECT pg_temp.attendre('Déploiements : il lit les étapes de son magasin', (public.animation_franchise()->'deploiements'->'magasins'->'Lille'->'etapes' ? 'c20')::int, 1);
SELECT pg_temp.attendre('Déploiements : jamais un chantier non partagé', position('secret' IN (public.animation_franchise()->'deploiements')::text), 0);
SELECT pg_temp.attendre('Déploiements : jamais un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'deploiements'->'magasins') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Déploiements : pas d''écriture directe par le franchisé',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''deploiements'', ''{}'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Déploiements : l''équipe n''appelle pas animation_franchise', pg_temp.refuse('SELECT public.animation_franchise()'), 1);
SELECT pg_temp.attendre('Déploiements : le Coach date une étape sur son magasin',
  pg_temp.refuse('UPDATE public.suivi_magasins SET valeur = valeur || ''{"porteurs":{"c20":"Moi"}}'' WHERE store_name = ''Lille'' AND cle = ''deploiements'''), 0);
UPDATE public.app_config SET value = '{}' WHERE key = 'deploiements';
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Déploiements : le Coach ne modifie pas les chantiers', jsonb_array_length(public.json_sur((SELECT value FROM public.app_config WHERE key = 'deploiements'))->'thematiques'), 3);
DELETE FROM public.suivi_magasins WHERE cle = 'deploiements' AND store_name IN ('Lille', 'Nice');

-- Étapes d'ouverture dans les tâches (0058, Joseph 09/12/2026) : le franchisé lit les étapes d'ouverture de ses magasins,
-- jamais la reprise ; il ne date que l'étape qui lui revient
\ir ../migrations/0058_etapes_ouverture_taches.sql
\ir ../migrations/0058_etapes_ouverture_taches.sql
SELECT pg_temp.attendre('Journal : 0058 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0058'), 1);
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES
  ('Lille', 'ouverture', '{"etapes":{"travaux":{"prevu":"2026-11-01","fait":""},"local":{"prevu":"","fait":"","qui":"franchise"}},"reprise":{"date":"2027-01-10","repreneur":"Repreneur secret","etapes":{}},"par":"","maj":""}'),
  ('Nice', 'ouverture', '{"etapes":{"recrutement":{"prevu":"2026-12-01","fait":""}},"par":"","maj":""}')
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Ouverture : le franchisé lit les étapes de son magasin', (public.animation_franchise()->'ouvertures'->'Lille'->'etapes' ? 'travaux')::int, 1);
SELECT pg_temp.attendre('Ouverture : jamais la reprise ni son repreneur', position('Repreneur secret' IN (public.animation_franchise()->'ouvertures')::text), 0);
SELECT pg_temp.attendre('Ouverture : jamais un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.animation_franchise()->'ouvertures') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Ouverture : le franchisé date le recrutement (modèle par défaut)', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''recrutement'', ''2026-10-20'')'), 0);
SELECT pg_temp.attendre('Ouverture : et une étape que le magasin lui a confiée', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''local'', ''2026-10-21'')'), 0);
SELECT pg_temp.attendre('Ouverture : la date est lue', ((public.animation_franchise()->'ouvertures'->'Lille'->'etapes'->'recrutement'->>'fait') = '2026-10-20')::int, 1);
SELECT pg_temp.attendre('Ouverture : pas une étape de l''équipe', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''travaux'', ''2026-10-20'')'), 1);
SELECT pg_temp.attendre('Ouverture : pas un autre magasin', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Nice'', ''recrutement'', ''2026-10-20'')'), 1);
SELECT pg_temp.attendre('Ouverture : pas une date mal formée', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''recrutement'', ''demain'')'), 1);
SELECT pg_temp.attendre('Ouverture : il rouvre son étape', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''recrutement'', NULL)'), 0);
SELECT pg_temp.attendre('Ouverture : pas d''écriture directe', pg_temp.refuse('UPDATE public.suivi_magasins SET valeur = ''{}'' WHERE store_name = ''Lille'' AND cle = ''ouverture'''), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Ouverture : refusé à l''équipe', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''recrutement'', ''2026-10-20'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Ouverture : le franchisé n''a touché ni la reprise ni les dates prévues',
  (SELECT ((valeur->'reprise'->>'repreneur') || '|' || (valeur->'etapes'->'travaux'->>'prevu') || '|' || (valeur->'etapes'->'recrutement'->>'fait') = 'Repreneur secret|2026-11-01|')::int FROM public.suivi_magasins WHERE store_name = 'Lille' AND cle = 'ouverture'), 1);
INSERT INTO public.app_config (key, value) VALUES ('parcours_ouverture', '[{"id":"recrutement","libelle":"Recrutement","avant":45,"responsable":"coach"}]')
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Ouverture : le modèle du Directeur décide (recrutement confié au Coach)', pg_temp.refuse('SELECT public.etape_ouverture_franchise(''Lille'', ''recrutement'', ''2026-10-20'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;
DELETE FROM public.app_config WHERE key = 'parcours_ouverture';
DELETE FROM public.suivi_magasins WHERE cle = 'ouverture' AND store_name IN ('Lille', 'Nice');

-- ── Utilisateurs et droits gérés dans l'app (0059) : rôles, coupure, réouverture, fin d'accès, journal, interrupteurs
RESET ROLE;
RESET request.jwt.claim.sub;
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000d2', 'dga@exemple.fr', '{}'),
  ('00000000-0000-0000-0000-0000000000a1', 'nouveau@exemple.fr', '{}')
ON CONFLICT (id) DO UPDATE SET raw_app_meta_data = excluded.raw_app_meta_data;
DELETE FROM public.acces_temporaires;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Utilisateurs : refusés au Coach', pg_temp.refuse('SELECT public.liste_utilisateurs()'), 1);
SELECT pg_temp.attendre('Utilisateurs : le Coach ne change aucun rôle', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-0000000000a1'', ''directeur'', ''Moi'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : le Coach ne règle aucun droit', pg_temp.refuse('SELECT public.regler_droit(''coach_valide_budget'', true)'), 1);
SELECT pg_temp.attendre('Utilisateurs : le Coach ne lit pas le journal', (SELECT count(*) FROM public.acces_journal), 0);
SELECT pg_temp.attendre('Utilisateurs : pas d''écriture directe des fins d''accès', pg_temp.refuse('INSERT INTO public.acces_temporaires (user_id, fin) VALUES (''00000000-0000-0000-0000-00000000000c'', ''2099-01-01'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : pas d''écriture directe du journal', pg_temp.refuse('INSERT INTO public.acces_journal (action) VALUES (''x'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Utilisateurs : refusés au franchisé', pg_temp.refuse('SELECT public.liste_utilisateurs()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Utilisateurs : le Directeur voit tous les comptes', (SELECT (jsonb_array_length(public.liste_utilisateurs()) >= 6)::int), 1);
SELECT pg_temp.attendre('Utilisateurs : jamais son propre rôle', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-00000000000d'', ''coach'', ''Moi'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : jamais couper son compte', pg_temp.refuse('SELECT public.couper_acces(''00000000-0000-0000-0000-00000000000d'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : un franchisé ne devient pas collaborateur', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-00000000000f'', ''coach'', ''Coach Sud'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : rôle inconnu refusé', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-0000000000a1'', ''franchise'', ''X'')'), 1);
-- Un second Directeur (un DGA), puis le Coach qui devient RR et revient Coach, sans recréer son compte
SELECT public.definir_role('00000000-0000-0000-0000-0000000000d2', 'directeur', 'Dan ADJOINT');
SELECT public.definir_role('00000000-0000-0000-0000-00000000000c', 'rr', 'rr1');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Utilisateurs : le Coach devenu RR l''est en base', (public.mon_acces()->>'role' = 'rr' AND public.mon_acces()->>'rr' = 'rr1')::int, 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
SELECT pg_temp.attendre('Utilisateurs : le second Directeur voit tout', (SELECT count(DISTINCT store) FROM public.visits WHERE store IN ('Lille', 'Nice')), 2);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_role('00000000-0000-0000-0000-00000000000c', 'coach', 'Coach Nord');
-- Jamais zéro Directeur permanent
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000d2', '2099-12-31');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
SELECT pg_temp.attendre('Utilisateurs : le dernier Directeur permanent n''est pas coupé', pg_temp.refuse('SELECT public.couper_acces(''00000000-0000-0000-0000-00000000000d'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : ni rétrogradé', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-00000000000d'', ''direction'', ''Joseph'')'), 1);
SELECT pg_temp.attendre('Utilisateurs : ni rendu temporaire', pg_temp.refuse('SELECT public.definir_fin_acces(''00000000-0000-0000-0000-00000000000d'', ''2099-01-01'')'), 1);
-- Accès temporaire arrivé à sa fin : plus rien, sans attendre personne ; rouvrir retire la fin passée
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_role('00000000-0000-0000-0000-0000000000a1', 'direction', 'Audit EXTERNE');
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000a1', public.aujourdhui_paris());
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
SELECT pg_temp.attendre('Fin d''accès : le dernier jour compte', (SELECT count(DISTINCT store) FROM public.visits WHERE store IN ('Lille', 'Nice')), 2);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000a1', public.aujourdhui_paris() - 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
SELECT pg_temp.attendre('Fin d''accès : le lendemain, plus rien', (SELECT count(*) FROM public.visits), 0);
SELECT pg_temp.attendre('Fin d''accès : son rôle est « expire »', (public.mon_acces()->>'role' = 'expire')::int, 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.rouvrir_acces('00000000-0000-0000-0000-0000000000a1');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
SELECT pg_temp.attendre('Fin d''accès : rouvert, il relit', (SELECT count(DISTINCT store) FROM public.visits WHERE store IN ('Lille', 'Nice')), 2);
-- Couper puis rouvrir un franchisé : ses magasins reviennent
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.couper_acces('00000000-0000-0000-0000-00000000000f');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Couper : le franchisé ne voit plus ses magasins', coalesce(array_length(public.mes_magasins(), 1), 0), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Couper : la personne reste dans la liste, rôle d''avant gardé',
  (SELECT count(*) FROM jsonb_array_elements(public.liste_utilisateurs()) x WHERE x->>'email' = 'franchise@exemple.fr' AND x->>'role' = 'sans_acces' AND x->>'role_avant' = 'franchise'), 1);
SELECT public.rouvrir_acces('00000000-0000-0000-0000-00000000000f');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Rouvrir : le franchisé retrouve ses magasins', (public.mes_magasins() = '{Lille}')::int, 1);
-- Couper puis rouvrir un Coach
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.couper_acces('00000000-0000-0000-0000-00000000000c');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Couper : le Coach ne lit plus rien', (SELECT count(*) FROM public.visits), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.rouvrir_acces('00000000-0000-0000-0000-00000000000c');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Rouvrir : le Coach relit ses magasins', (SELECT count(DISTINCT store) FROM public.visits), 1);
-- Journal et interrupteurs
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.regler_droit('coach_valide_budget', true);
SELECT pg_temp.attendre('Interrupteur : lu par tous', (public.droits_du_reseau()->>'coach_valide_budget')::boolean::int, 1);
SELECT public.regler_droit('coach_valide_budget', false);
SELECT pg_temp.attendre('Interrupteur : clé inconnue refusée', pg_temp.refuse('SELECT public.regler_droit(''tout_ouvrir'', true)'), 1);
SELECT pg_temp.attendre('Journal : rôles, coupures, fins d''accès et droits notés par qui',
  (SELECT count(DISTINCT action) FROM public.acces_journal WHERE par_email = 'directeur@exemple.fr'
     AND action IN ('Rôle changé', 'Accès coupé', 'Fin d''accès', 'Accès franchisé ouvert', 'Droit du réseau')), 5);
RESET ROLE;
RESET request.jwt.claim.sub;
UPDATE auth.users SET raw_app_meta_data = '{}' WHERE id IN ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a1');
DELETE FROM public.acces_temporaires;
-- ── Administrateur et process (0060) ; 0054, rejouée plus haut, a remis son mon_acces : on repasse 0060
\ir ../migrations/0060_administrateur_process.sql
\ir ../migrations/0061_process_notifications.sql
\ir ../migrations/0063_notifications_administrateur.sql
\ir ../migrations/0064_notifications_visite_franchise.sql
\ir ../migrations/0069_pages_cachees.sql
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000ad', 'assistante@exemple.fr', '{}'),
  ('00000000-0000-0000-0000-0000000000a2', 'admin2@exemple.fr', '{}')
ON CONFLICT (id) DO UPDATE SET raw_app_meta_data = excluded.raw_app_meta_data;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_role('00000000-0000-0000-0000-0000000000ad', 'direction', 'Anne ASSISTANTE');
SELECT public.definir_role('00000000-0000-0000-0000-0000000000a2', 'direction', 'Alex SECOND');
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
SELECT pg_temp.attendre('Administrateur : pas encore désigné, rien à gérer', pg_temp.refuse('SELECT public.liste_utilisateurs()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Administrateur : jamais un franchisé', pg_temp.refuse('SELECT public.designer_administrateur(''00000000-0000-0000-0000-00000000000f'', true)'), 1);
SELECT public.designer_administrateur('00000000-0000-0000-0000-0000000000ad', true);
SELECT public.designer_administrateur('00000000-0000-0000-0000-0000000000a2', true);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Administrateur : le Coach n''en désigne pas', pg_temp.refuse('SELECT public.designer_administrateur(''00000000-0000-0000-0000-00000000000c'', true)'), 1);
SELECT pg_temp.attendre('Process : refusé au Coach', pg_temp.refuse('SELECT public.regler_process(''ouvertures'', ''{"prevenus":["coach"]}'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
SELECT pg_temp.attendre('Administrateur : le sait par mon_acces', (public.mon_acces()->>'administrateur')::boolean::int, 1);
SELECT pg_temp.attendre('Administrateur : voit tous les comptes', (SELECT (jsonb_array_length(public.liste_utilisateurs()) >= 6)::int), 1);
SELECT pg_temp.attendre('Administrateur : lit le journal', (SELECT (count(*) > 0)::int FROM public.acces_journal), 1);
SELECT pg_temp.attendre('Administrateur : lit les accès des franchisés', (SELECT count(*) FROM public.acces_franchises), 1);
SELECT pg_temp.attendre('Administrateur : change le rôle d''un Coach', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-00000000000c'', ''coach'', ''Coach Nord'')'), 0);
SELECT pg_temp.attendre('Administrateur : coupe et rouvre un franchisé', pg_temp.refuse('SELECT public.couper_acces(''00000000-0000-0000-0000-00000000000f''); SELECT public.rouvrir_acces(''00000000-0000-0000-0000-00000000000f'')'), 0);
SELECT pg_temp.attendre('Administrateur : règle un droit du réseau', pg_temp.refuse('SELECT public.regler_droit(''controle_gestion_parametres'', true)'), 0);
SELECT pg_temp.attendre('Administrateur : ne nomme pas de Directeur', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-0000000000a1'', ''directeur'', ''X'')'), 1);
SELECT pg_temp.attendre('Administrateur : ne touche pas au compte d''un Directeur', pg_temp.refuse('SELECT public.definir_fin_acces(''00000000-0000-0000-0000-00000000000d'', ''2099-01-01'')'), 1);
SELECT pg_temp.attendre('Administrateur : ne coupe pas un Directeur', pg_temp.refuse('SELECT public.couper_acces(''00000000-0000-0000-0000-00000000000d'')'), 1);
SELECT pg_temp.attendre('Administrateur : ne touche pas à un autre Administrateur', pg_temp.refuse('SELECT public.couper_acces(''00000000-0000-0000-0000-0000000000a2'')'), 1);
SELECT pg_temp.attendre('Administrateur : ni à son propre compte', pg_temp.refuse('SELECT public.definir_role(''00000000-0000-0000-0000-0000000000ad'', ''rr'', ''rr1'')'), 1);
SELECT pg_temp.attendre('Administrateur : ne désigne pas d''Administrateur', pg_temp.refuse('SELECT public.designer_administrateur(''00000000-0000-0000-0000-00000000000c'', true)'), 1);
SELECT pg_temp.attendre('Administrateur : n''écrit pas les réglages directement', pg_temp.refuse('INSERT INTO public.app_config (key, value) VALUES (''process'', ''{}'')'), 1);
SELECT public.regler_process('deploiements', '{"porteur":"rr","prevenus":["directeur","directeur"]}');
SELECT pg_temp.attendre('Process : réglage rangé et nettoyé',
  (SELECT (public.json_sur(value)->'deploiements' = '{"porteur":"rr","prevenus":["directeur"]}'::jsonb)::int FROM public.app_config WHERE key = 'process'), 1);
SELECT pg_temp.attendre('Process : rôle inconnu refusé', pg_temp.refuse('SELECT public.regler_process(''ouvertures'', ''{"prevenus":["franchise"]}'')'), 1);
SELECT pg_temp.attendre('Process : process inconnu refusé', pg_temp.refuse('SELECT public.regler_process(''budget'', ''{"prevenus":[]}'')'), 1);
SELECT pg_temp.attendre('Process : porteur inconnu refusé', pg_temp.refuse('SELECT public.regler_process(''deploiements'', ''{"porteur":"directeur"}'')'), 1);
-- Notifications (0061) : une ligne par événement, rôles permis seulement ; le franchisé lit ses réglages, sans les écrire
SELECT public.regler_process('notifications', '{"alerteBudget":["rr","franchise","rr"],"tacheRetard":["porteur"]}');
SELECT pg_temp.attendre('Notifications : réglage rangé et nettoyé',
  (SELECT (public.json_sur(value)->'notifications' = '{"alerteBudget":["franchise","rr"],"tacheRetard":["porteur"]}'::jsonb)::int FROM public.app_config WHERE key = 'process'), 1);
SELECT pg_temp.attendre('Notifications : carnet jamais au franchisé', pg_temp.refuse('SELECT public.regler_process(''notifications'', ''{"alerteCarnet":["franchise"]}'')'), 1);
-- 0063 : l'Administrateur se coche pour les événements de l'équipe, pas pour la clôture du mois
SELECT pg_temp.attendre('Notifications : Administrateur accepté', (SELECT count(*) FROM (SELECT public.regler_process('notifications', '{"alerteBudget":["rr","franchise"],"tacheRetard":["porteur"],"nineBox":["administrateur"]}')) x), 1);
-- 0064 : le compte rendu de visite officiel est lu par le franchisé, il peut en être prévenu ; le carnet toujours pas
SELECT pg_temp.attendre('Notifications : compte rendu de visite au franchisé', (SELECT count(*) FROM (SELECT public.regler_process('notifications', '{"alerteBudget":["rr","franchise"],"tacheRetard":["porteur"],"nineBox":["administrateur"],"compteRenduVisite":["coach","franchise"]}')) x), 1);
SELECT pg_temp.attendre('Notifications : nine box jamais au franchisé', pg_temp.refuse('SELECT public.regler_process(''notifications'', ''{"nineBox":["franchise"]}'')'), 1);
SELECT pg_temp.attendre('Notifications : Administrateur jamais à la clôture', pg_temp.refuse('SELECT public.regler_process(''notifications'', ''{"clotureMois":["administrateur"]}'')'), 1);
SELECT pg_temp.attendre('Notifications : événement inconnu refusé', pg_temp.refuse('SELECT public.regler_process(''notifications'', ''{"medianes":["rr"]}'')'), 1);
SELECT pg_temp.attendre('Notifications : les autres process restent', (SELECT (public.json_sur(value) ? 'deploiements')::int FROM public.app_config WHERE key = 'process'), 1);
-- 0069 : pages du menu cachées par rôle ; le franchisé seulement pour les pages de son espace
SELECT public.regler_process('menus', '{"/gamme":["franchise","coach","coach"],"/carnet":[]}');
SELECT pg_temp.attendre('Pages cachées : réglage rangé et nettoyé',
  (SELECT (public.json_sur(value)->'menus' = '{"/gamme":["coach","franchise"],"/carnet":[]}'::jsonb)::int FROM public.app_config WHERE key = 'process'), 1);
SELECT pg_temp.attendre('Pages cachées : page inconnue refusée', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/parametres/utilisateurs":["rr"]}'')'), 1);
SELECT pg_temp.attendre('Pages cachées : Accueil jamais caché', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/":["coach"]}'')'), 1);
SELECT pg_temp.attendre('Pages cachées : franchisé seulement pour son espace', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/carnet":["franchise"]}'')'), 1);
SELECT pg_temp.attendre('Pages cachées : les notifications restent', (SELECT (public.json_sur(value) ? 'notifications')::int FROM public.app_config WHERE key = 'process'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Notifications : le franchisé lit ses réglages', (public.notifications_franchise() ? 'alerteBudget')::int, 1);
SELECT pg_temp.attendre('Notifications : le franchisé ne les règle pas', pg_temp.refuse('SELECT public.regler_process(''notifications'', ''{"alerteBudget":[]}'')'), 1);
SELECT pg_temp.attendre('Pages cachées : le franchisé les lit', (public.menus_caches() ? '/gamme')::int, 1);
SELECT pg_temp.attendre('Pages cachées : le franchisé ne les règle pas', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/gamme":[]}'')'), 1);
SELECT pg_temp.attendre('Pages cachées : rien d''autre que les pages', (SELECT (public.menus_caches() ? 'notifications')::int), 0);
SELECT pg_temp.attendre('Notifications : le franchisé ne lit toujours pas app_config', (SELECT count(*) FROM public.app_config WHERE key = 'process'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
-- Coupé ou arrivé à sa fin d'accès : il ne gère plus rien
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000ad', public.aujourdhui_paris() - 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
SELECT pg_temp.attendre('Administrateur : fin d''accès passée, plus rien à gérer', pg_temp.refuse('SELECT public.liste_utilisateurs()'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT public.definir_fin_acces('00000000-0000-0000-0000-0000000000ad', NULL);
SELECT public.definir_role('00000000-0000-0000-0000-0000000000ad', 'controle_gestion', 'Anne ASSISTANTE');
SELECT pg_temp.attendre('Administrateur : retiré quand le rôle ne le permet plus',
  (SELECT count(*) FROM jsonb_array_elements(public.liste_utilisateurs()) x WHERE x->>'email' = 'assistante@exemple.fr' AND (x->>'administrateur')::boolean), 0);
SELECT pg_temp.attendre('Journal : désignations et process notés',
  (SELECT count(DISTINCT action) FROM public.acces_journal WHERE action IN ('Administrateur', 'Process')), 2);
RESET ROLE;
RESET request.jwt.claim.sub;
DELETE FROM public.administrateurs;
UPDATE auth.users SET raw_app_meta_data = '{}' WHERE id IN ('00000000-0000-0000-0000-0000000000ad', '00000000-0000-0000-0000-0000000000a2');

-- ── 0070 : la concurrence ouverte au franchisé ; relevés des enseignes connues partagés sans magasin
\ir ../migrations/0070_concurrence_franchise.sql
\ir ../migrations/0070_concurrence_franchise.sql
SELECT pg_temp.attendre('Journal : 0070 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0070'), 1);
INSERT INTO public.store_overrides (store_name, dept) VALUES ('Nice', '06') ON CONFLICT (store_name) DO UPDATE SET dept = excluded.dept;
INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES
  ('Lille', 'concurrence', ('{"rayon":5,"concurrents":[{"id":"k1","nom":"Nicolas Lille Fictif","famille":"reseau","enseigne":"Nicolas","adresse":"1 rue Fictive 59000 Lille","releves":[{"id":"r1","ref":"champagne","produit":"Champagne","prix":36,"prixVandB":40,"le":"' || to_char(current_date - 10, 'YYYY-MM-DD') || '","par":"Coach Nord"}]}]}')::jsonb),
  ('Nice', 'concurrence', ('{"rayon":5,"concurrents":[{"id":"k2","nom":"Nicolas Nice Fictif","famille":"reseau","enseigne":"Nicolas","adresse":"","releves":[{"id":"r2","ref":"champagne","produit":"Champagne","prix":38,"prixVandB":41,"le":"' || to_char(current_date - 20, 'YYYY-MM-DD') || '","par":"Coach Sud"},{"id":"r3","ref":"gin","produit":"Gin","prix":25,"le":"2020-01-01"}]},{"id":"k3","nom":"Cave Indépendante Fictive","famille":"independante","enseigne":"","releves":[{"id":"r4","ref":"gin","produit":"Gin","prix":22,"le":"' || to_char(current_date - 5, 'YYYY-MM-DD') || '"}]}]}')::jsonb)
ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur;
INSERT INTO public.app_config (key, value) VALUES ('concurrence_reperes', '{"panier":[{"id":"champagne","libelle":"Champagne","univers":"cave"}]}')
ON CONFLICT (key) DO UPDATE SET value = excluded.value;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Concurrence : le franchisé lit l''analyse de son magasin', (SELECT count(*) FROM jsonb_object_keys(public.concurrence_franchise()->'analyses') k WHERE k = 'Lille'), 1);
SELECT pg_temp.attendre('Concurrence : jamais celle d''un autre magasin', (SELECT count(*) FROM jsonb_object_keys(public.concurrence_franchise()->'analyses') k WHERE k = 'Nice'), 0);
SELECT pg_temp.attendre('Concurrence : le franchisé lit les repères du réseau', jsonb_array_length(public.concurrence_franchise()->'reperes'->'panier'), 1);
SELECT pg_temp.attendre('Concurrence : toujours pas de lecture directe', (SELECT count(*) FROM public.suivi_magasins WHERE cle = 'concurrence'), 0);
SELECT pg_temp.attendre('Concurrence : pas d''écriture directe par le franchisé',
  pg_temp.refuse('INSERT INTO public.suivi_magasins (store_name, cle, valeur) VALUES (''Lille'', ''concurrence'', ''{}'') ON CONFLICT (store_name, cle) DO UPDATE SET valeur = excluded.valeur'), 1);
SELECT pg_temp.attendre('Relevés des enseignes : lus par le franchisé, autres magasins compris', jsonb_array_length(public.releves_enseignes()), 2);
SELECT pg_temp.attendre('Relevés des enseignes : ni magasin, ni prix V and B, ni auteur, ni nom du concurrent',
  (SELECT count(*) FROM jsonb_array_elements(public.releves_enseignes()) x, jsonb_object_keys(x) k WHERE k IN ('store_name', 'magasin', 'prixVandB', 'par', 'nom', 'adresse', 'id')), 0);
SELECT pg_temp.attendre('Relevés des enseignes : département du magasin à défaut d''adresse', (SELECT count(*) FROM jsonb_array_elements(public.releves_enseignes()) x WHERE x->>'dep' = '06' AND (x->>'prix')::numeric = 38), 1);
SELECT pg_temp.attendre('Relevés des enseignes : département de l''adresse relevée', (SELECT count(*) FROM jsonb_array_elements(public.releves_enseignes()) x WHERE x->>'dep' = '59'), 1);
SELECT pg_temp.attendre('Relevés des enseignes : ni cave indépendante, ni relevé de plus d''un an', (SELECT count(*) FROM jsonb_array_elements(public.releves_enseignes()) x WHERE x->>'ref' = 'gin'), 0);
SELECT pg_temp.attendre('Concurrence : le franchisé tient l''analyse de son magasin',
  pg_temp.refuse('SELECT public.ecrire_concurrence(''Lille'', ''{"rayon":2,"concurrents":[{"id":"k9","nom":"Bar Fictif","famille":"bar","releves":[]}]}'')'), 0);
SELECT pg_temp.attendre('Concurrence : sa saisie est lue', (SELECT (public.concurrence_franchise()->'analyses'->'Lille'->>'rayon')::int), 2);
SELECT pg_temp.attendre('Concurrence : jamais sur un autre magasin', pg_temp.refuse('SELECT public.ecrire_concurrence(''Nice'', ''{"concurrents":[]}'')'), 1);
SELECT pg_temp.attendre('Concurrence : analyse mal formée refusée', pg_temp.refuse('SELECT public.ecrire_concurrence(''Lille'', ''{"concurrents":[1]}'')'), 1);
SELECT pg_temp.attendre('Concurrence : ecrire_concurrence vide retire la ligne', pg_temp.refuse('SELECT public.ecrire_concurrence(''Lille'', ''{"rayon":5,"concurrents":[]}'')'), 0);
SELECT pg_temp.attendre('Concurrence : plus rien pour son magasin', (SELECT count(*) FROM jsonb_object_keys(public.concurrence_franchise()->'analyses')), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Concurrence : ecrire_concurrence refusée à l''équipe', pg_temp.refuse('SELECT public.ecrire_concurrence(''Lille'', ''{}'')'), 1);
SELECT pg_temp.attendre('Concurrence : concurrence_franchise refusée à l''équipe', pg_temp.refuse('SELECT public.concurrence_franchise()'), 1);
SELECT pg_temp.attendre('Relevés des enseignes : le Coach lit aussi ceux des magasins d''un autre Coach', (SELECT count(*) FROM jsonb_array_elements(public.releves_enseignes()) x WHERE x->>'dep' = '06'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Pages cachées : Concurrence se cache aussi au franchisé', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/concurrence":["franchise"]}'')'), 0);
SELECT pg_temp.attendre('Pages cachées : toujours rien sur le Carnet pour le franchisé', pg_temp.refuse('SELECT public.regler_process(''menus'', ''{"/carnet":["franchise"]}'')'), 1);
RESET ROLE;
RESET request.jwt.claim.sub;

-- ── 0071 : Mon journal du Directeur, lu par son seul auteur
\ir ../migrations/0071_journal_perso.sql
\ir ../migrations/0071_journal_perso.sql
SELECT pg_temp.attendre('Journal : 0071 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0071'), 1);
INSERT INTO auth.users (id, email, raw_app_meta_data) VALUES ('00000000-0000-0000-0000-0000000000d2', 'directeur2@exemple.fr', '{"role":"directeur"}') ON CONFLICT (id) DO NOTHING;
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
INSERT INTO public.journal_perso (store_name, vu_le, commentaire) VALUES ('Lille', '2026-09-12', 'Belle équipe');
SELECT pg_temp.attendre('Mon journal : le Directeur lit son passage', (SELECT count(*) FROM public.journal_perso), 1);
WITH m AS (UPDATE public.journal_perso SET commentaire = 'Belle équipe, vitrine à revoir' RETURNING 1)
SELECT pg_temp.attendre('Mon journal : le Directeur modifie son passage', (SELECT count(*) FROM m), 1);
SELECT pg_temp.attendre('Mon journal : jamais au nom d''un autre compte',
  pg_temp.refuse('INSERT INTO public.journal_perso (user_id, store_name) VALUES (''00000000-0000-0000-0000-0000000000d2'', ''Nice'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
SELECT pg_temp.attendre('Mon journal : un second Directeur ne lit pas celui du premier', (SELECT count(*) FROM public.journal_perso), 0);
WITH m AS (DELETE FROM public.journal_perso RETURNING 1)
SELECT pg_temp.attendre('Mon journal : ni ne le supprime', (SELECT count(*) FROM m), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.attendre('Mon journal : la Direction n''en lit rien', (SELECT count(*) FROM public.journal_perso), 0);
SELECT pg_temp.attendre('Mon journal : ni n''écrit le sien', pg_temp.refuse('INSERT INTO public.journal_perso (store_name) VALUES (''Lille'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('Mon journal : le RR n''en lit rien', (SELECT count(*) FROM public.journal_perso), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Mon journal : le Coach n''en lit rien', (SELECT count(*) FROM public.journal_perso), 0);
SELECT pg_temp.attendre('Mon journal : ni n''écrit', pg_temp.refuse('INSERT INTO public.journal_perso (store_name) VALUES (''Lille'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Mon journal : le franchisé n''en lit rien', (SELECT count(*) FROM public.journal_perso), 0);
RESET ROLE;
RESET request.jwt.claim.sub;
SET ROLE anon;
SELECT pg_temp.attendre('Mon journal : fermé sans connexion', pg_temp.refuse('SELECT count(*) FROM public.journal_perso'), 1);
RESET ROLE;
SELECT pg_temp.attendre('Mon journal : passage du Directeur intact', (SELECT count(*) FROM public.journal_perso WHERE commentaire = 'Belle équipe, vitrine à revoir'), 1);

-- ── 0072 : photos de Mon journal, seau « journal » lu par son seul auteur Directeur
\ir ../migrations/0072_journal_photos.sql
\ir ../migrations/0072_journal_photos.sql
SELECT pg_temp.attendre('Journal photos : 0072 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0072'), 1);
SELECT pg_temp.attendre('Journal photos : seau privé', (SELECT count(*) FROM storage.buckets WHERE id = 'journal' AND NOT public), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
WITH m AS (UPDATE public.journal_perso SET photos = '[{"chemin":"00000000-0000-0000-0000-00000000000d/2026-12/a.jpg","taille":1000}]' RETURNING 1)
SELECT pg_temp.attendre('Journal photos : le Directeur joint une photo à son passage', (SELECT count(*) FROM m), 1);
SELECT pg_temp.attendre('Journal photos : 12 photos au plus',
  pg_temp.refuse('UPDATE public.journal_perso SET photos = (SELECT jsonb_agg(jsonb_build_object(''chemin'', g::text)) FROM generate_series(1, 13) g)'), 1);
INSERT INTO storage.objects (bucket_id, name) VALUES ('journal', '00000000-0000-0000-0000-00000000000d/2026-12/a.jpg');
SELECT pg_temp.attendre('Journal photos : le Directeur lit sa photo', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 1);
SELECT pg_temp.attendre('Journal photos : jamais sous le dossier d''un autre compte',
  pg_temp.refuse('INSERT INTO storage.objects (bucket_id, name) VALUES (''journal'', ''00000000-0000-0000-0000-0000000000d2/x.jpg'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
SELECT pg_temp.attendre('Journal photos : un second Directeur ne la lit pas', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 0);
WITH m AS (DELETE FROM storage.objects WHERE bucket_id = 'journal' RETURNING 1)
SELECT pg_temp.attendre('Journal photos : ni ne la supprime', (SELECT count(*) FROM m), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.attendre('Journal photos : la Direction ne la lit pas', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT pg_temp.attendre('Journal photos : le Coach ne la lit pas', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 0);
SELECT pg_temp.attendre('Journal photos : ni n''en dépose',
  pg_temp.refuse('INSERT INTO storage.objects (bucket_id, name) VALUES (''journal'', ''00000000-0000-0000-0000-00000000000c/x.jpg'')'), 1);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT pg_temp.attendre('Journal photos : le franchisé ne la lit pas', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 0);
RESET ROLE;
RESET request.jwt.claim.sub;
SELECT pg_temp.attendre('Journal photos : photo du Directeur intacte', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'journal'), 1);

-- ── 0073 : mesure de l'usage, chaque compte note le sien, le Directeur seul lit
\ir ../migrations/0073_mesure_usage.sql
\ir ../migrations/0073_mesure_usage.sql
SELECT pg_temp.attendre('Usage : 0073 notée', (SELECT count(*) FROM public.journal_migrations WHERE numero = '0073'), 1);
SET ROLE authenticated;
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
SELECT public.noter_usage('budgets', 120, 1);
SELECT public.noter_usage('budgets', 60, 0);
SELECT public.noter_usage('accueil', 5000, 1);
SELECT public.noter_usage('Pas une rubrique !', 30, 1);
SELECT pg_temp.attendre('Usage : le franchisé ne lit pas la table', pg_temp.refuse('SELECT count(*) FROM public.usage_jour'), 1);
SELECT pg_temp.attendre('Usage : ni n''y écrit directement',
  pg_temp.refuse('INSERT INTO public.usage_jour (user_id, jour, rubrique) VALUES (''00000000-0000-0000-0000-00000000000c'', current_date, ''accueil'')'), 1);
SELECT pg_temp.attendre('Usage : ni ne lit les cumuls', (SELECT count(*) FROM public.usage_comptes('2000-01-01')), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
SELECT public.noter_usage('visites', 45, 2);
SELECT pg_temp.attendre('Usage : le Coach ne lit pas les cumuls', (SELECT count(*) FROM public.usage_comptes('2000-01-01')), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
SELECT pg_temp.attendre('Usage : le RR non plus', (SELECT count(*) FROM public.usage_comptes('2000-01-01')), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
SELECT pg_temp.attendre('Usage : la Direction non plus', (SELECT count(*) FROM public.usage_comptes('2000-01-01')), 0);
SET request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
SELECT pg_temp.attendre('Usage : le Directeur lit les cumuls de chacun', (SELECT count(*) FROM public.usage_comptes('2000-01-01')), 3);
SELECT pg_temp.attendre('Usage : les envois du jour s''additionnent', (SELECT sum(secondes) FROM public.usage_comptes('2000-01-01') WHERE rubrique = 'budgets'), 180);
SELECT pg_temp.attendre('Usage : 900 s au plus par envoi', (SELECT sum(secondes) FROM public.usage_comptes('2000-01-01') WHERE rubrique = 'accueil'), 900);
RESET ROLE;
RESET request.jwt.claim.sub;
SET ROLE anon;
SELECT pg_temp.attendre('Usage : fermé sans connexion', pg_temp.refuse('SELECT public.noter_usage(''accueil'', 10, 1)'), 1);
RESET ROLE;
