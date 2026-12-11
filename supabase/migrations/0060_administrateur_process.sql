-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — rôle Administrateur et « qui fait quoi » des process (Joseph, 11/12/2026 : « ajouter des nouveaux
-- profils comme un administrateur… gérer les RACI de process dans l'outil » ; « faire au plus simple »). Réexécutable.
-- Suppose 0004, 0054, 0059.
--
-- 1. Administrateur : une désignation posée par le Directeur sur un collaborateur (RR, Coach ou Direction), comme le
--    contrôle de gestion. Il lit le réseau selon son rôle, rien de plus, et gère les utilisateurs comme le Directeur :
--    comptes des collaborateurs et des franchisés, fins d'accès, droits du réseau, process, journal. Garde-fous : il ne
--    nomme pas de Directeur, ne touche ni au compte d'un Directeur ni à celui d'un autre Administrateur, ni au sien ;
--    seul le Directeur désigne ou retire un Administrateur. Un accès coupé ou arrivé à sa fin ne gère plus rien.
-- 2. Process (clé process d'app_config, écrite seulement par regler_process) : qui est prévenu d'une étape d'ouverture
--    ou de reprise en retard ; porteur par défaut d'un déploiement et qui est prévenu d'un retard. Le budget garde sa
--    validation (Directeur, RR, et le Coach si l'interrupteur coach_valide_budget est ouvert, 0059).
-- 3. Chaque désignation et chaque réglage d'un process est noté dans le journal des accès.
-- Rejouer seule une migration plus ancienne ne fait que retirer ces droits à l'Administrateur ; aucune règle existante
-- n'est rouverte à un autre compte.
-- ════════════════════════════════════════════════════════════════

-- ── 1) Désignation
CREATE TABLE IF NOT EXISTS public.administrateurs (
  user_id uuid PRIMARY KEY,
  maj_par uuid,
  maj_le  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.administrateurs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.administrateurs FROM PUBLIC, anon, authenticated;

-- Administrateur en cours : désigné, et compte d'un collaborateur ni coupé ni arrivé à sa fin d'accès
CREATE OR REPLACE FUNCTION public.est_administrateur() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.mon_role() IN ('rr', 'coach', 'direction') AND EXISTS (SELECT 1 FROM public.administrateurs a WHERE a.user_id = auth.uid())
$$;
-- Gère les utilisateurs : le Directeur, ou un Administrateur
CREATE OR REPLACE FUNCTION public.gere_utilisateurs() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.est_directeur() OR public.est_administrateur()
$$;

-- Ce qu'un Administrateur ne touche pas : le compte d'un Directeur (même coupé) et celui d'un autre Administrateur
CREATE OR REPLACE FUNCTION public.garde_administrateur(p_user uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.est_directeur() THEN RETURN; END IF;
  IF NOT public.est_administrateur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user
      AND 'directeur' IN (coalesce(u.raw_app_meta_data->>'role', ''), coalesce(u.raw_app_meta_data->>'role_avant', ''))) THEN
    RAISE EXCEPTION 'compte_reserve';
  END IF;
  IF EXISTS (SELECT 1 FROM public.administrateurs a WHERE a.user_id = p_user) THEN RAISE EXCEPTION 'compte_reserve'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.garde_administrateur(uuid) FROM PUBLIC, anon, authenticated;

-- Désigner ou retirer un Administrateur : le Directeur seul
CREATE OR REPLACE FUNCTION public.designer_administrateur(p_user uuid, p_oui boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_oui IS NULL THEN RAISE EXCEPTION 'format'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user) THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  IF NOT p_oui THEN DELETE FROM public.administrateurs WHERE user_id = p_user; RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user AND u.raw_app_meta_data->>'role' IN ('rr', 'coach', 'direction')) THEN
    RAISE EXCEPTION 'administrateur_role';
  END IF;
  INSERT INTO public.administrateurs (user_id, maj_par) VALUES (p_user, auth.uid()) ON CONFLICT (user_id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.journal_administrateur() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN PERFORM public.noter_acces(NEW.user_id, 'Administrateur', 'désigné');
  ELSE PERFORM public.noter_acces(OLD.user_id, 'Administrateur', 'retiré'); END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS journal_administrateur ON public.administrateurs;
CREATE TRIGGER journal_administrateur AFTER INSERT OR DELETE ON public.administrateurs
  FOR EACH ROW EXECUTE FUNCTION public.journal_administrateur();

-- Le compte connecté sait s'il est Administrateur (menu Utilisateurs)
CREATE OR REPLACE FUNCTION public.mon_acces() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'role', public.mon_role(),
    'coach', (SELECT u.raw_app_meta_data->>'coach' FROM auth.users u WHERE u.id = auth.uid()),
    'rr', (SELECT u.raw_app_meta_data->>'rr' FROM auth.users u WHERE u.id = auth.uid()),
    'direction', (SELECT u.raw_app_meta_data->>'direction' FROM auth.users u WHERE u.id = auth.uid() AND public.mon_role() = 'direction'),
    'directeur', (SELECT u.raw_app_meta_data->>'directeur' FROM auth.users u WHERE u.id = auth.uid() AND public.mon_role() = 'directeur'),
    'franchise', (SELECT a.franchise FROM public.acces_franchises a WHERE a.user_id = auth.uid() AND public.mon_role() = 'franchise'),
    'magasins', to_jsonb(public.mes_magasins()),
    'fin_acces', (SELECT t.fin FROM public.acces_temporaires t WHERE t.user_id = auth.uid()),
    'administrateur', public.est_administrateur()
  )
$$;

-- ── 2) Les fonctions de 0059, ouvertes à l'Administrateur avec ses garde-fous
CREATE OR REPLACE FUNCTION public.definir_role(p_user uuid, p_role text, p_nom text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_meta jsonb; v_role text; v_nom text := left(trim(coalesce(p_nom, '')), 80);
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_role NOT IN ('directeur', 'rr', 'coach', 'direction', 'controle_gestion') OR v_nom = '' THEN RAISE EXCEPTION 'format'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  IF p_role = 'directeur' AND NOT public.est_directeur() THEN RAISE EXCEPTION 'directeur_reserve'; END IF;
  PERFORM public.garde_administrateur(p_user);
  SELECT coalesce(u.raw_app_meta_data, '{}'::jsonb) INTO v_meta FROM auth.users u WHERE u.id = p_user;
  IF v_meta IS NULL THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  v_role := coalesce(v_meta->>'role', '');
  IF v_role = 'franchise' OR EXISTS (SELECT 1 FROM public.acces_franchises a WHERE a.user_id = p_user) THEN RAISE EXCEPTION 'compte_franchise'; END IF;
  IF v_role = 'directeur' AND p_role <> 'directeur' AND public.autres_directeurs(p_user) = 0 THEN RAISE EXCEPTION 'dernier_directeur'; END IF;
  -- Une personne = un compte : l'ancien compte du même Coach ou du même RR est coupé (jamais celui d'un Directeur)
  IF p_role IN ('coach', 'rr') THEN
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || jsonb_build_object('role', 'sans_acces', 'role_avant', p_role)
    WHERE id <> p_user AND raw_app_meta_data->>'role' = p_role AND raw_app_meta_data->>p_role = v_nom;
  END IF;
  UPDATE auth.users SET raw_app_meta_data = (v_meta - 'coach' - 'rr' - 'direction' - 'directeur' - 'controle_gestion' - 'franchise' - 'role_avant' - 'magasins_avant')
    || jsonb_build_object('role', p_role, p_role, v_nom)
  WHERE id = p_user;
  PERFORM public.designer_controle_gestion(p_user, p_role = 'controle_gestion'
    OR (public.est_designe_controle_gestion(p_user) AND v_role NOT IN ('', 'sans_acces', 'controle_gestion')));
  -- Administrateur : seulement un RR, un Coach ou la Direction (un Directeur l'est déjà)
  IF p_role NOT IN ('rr', 'coach', 'direction') THEN DELETE FROM public.administrateurs WHERE user_id = p_user; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.couper_acces(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_meta jsonb; v_role text; v_fr record;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  PERFORM public.garde_administrateur(p_user);
  SELECT coalesce(u.raw_app_meta_data, '{}'::jsonb) INTO v_meta FROM auth.users u WHERE u.id = p_user;
  IF v_meta IS NULL THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  v_role := coalesce(v_meta->>'role', '');
  IF v_role = 'sans_acces' THEN RETURN; END IF;
  IF v_role = 'directeur' AND public.autres_directeurs(p_user) = 0 THEN RAISE EXCEPTION 'dernier_directeur'; END IF;
  IF v_role = '' AND public.est_designe_controle_gestion(p_user) THEN v_role := 'controle_gestion'; END IF;
  SELECT a.franchise, a.magasins INTO v_fr FROM public.acces_franchises a WHERE a.user_id = p_user;
  IF v_fr.franchise IS NOT NULL THEN
    v_role := 'franchise';
    v_meta := v_meta || jsonb_build_object('franchise', v_fr.franchise, 'magasins_avant', to_jsonb(v_fr.magasins));
    DELETE FROM public.acces_franchises WHERE user_id = p_user;
  END IF;
  PERFORM public.designer_controle_gestion(p_user, false);
  UPDATE auth.users SET raw_app_meta_data = v_meta || jsonb_build_object('role', 'sans_acces', 'role_avant', nullif(v_role, ''))
  WHERE id = p_user;
END $$;

CREATE OR REPLACE FUNCTION public.rouvrir_acces(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_meta jsonb; v_avant text; v_nom text; v_email text;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  PERFORM public.garde_administrateur(p_user);
  SELECT coalesce(u.raw_app_meta_data, '{}'::jsonb), u.email INTO v_meta, v_email FROM auth.users u WHERE u.id = p_user;
  IF v_meta IS NULL THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  DELETE FROM public.acces_temporaires WHERE user_id = p_user AND fin < public.aujourdhui_paris();
  IF v_meta->>'role' <> 'sans_acces' THEN RETURN; END IF;
  v_avant := coalesce(v_meta->>'role_avant', '');
  v_nom := v_meta->>v_avant;
  IF v_avant NOT IN ('directeur', 'rr', 'coach', 'direction', 'controle_gestion', 'franchise') THEN RAISE EXCEPTION 'rien_a_rouvrir'; END IF;
  IF v_avant = 'franchise' THEN
    IF coalesce(v_nom, '') = '' THEN RAISE EXCEPTION 'rien_a_rouvrir'; END IF;
    INSERT INTO public.acces_franchises (user_id, email, franchise, magasins)
    VALUES (p_user, v_email, v_nom, coalesce(ARRAY(SELECT jsonb_array_elements_text(v_meta->'magasins_avant')), '{}'))
    ON CONFLICT (user_id) DO UPDATE SET franchise = excluded.franchise, magasins = excluded.magasins, maj_le = now();
  ELSIF v_avant IN ('coach', 'rr') THEN
    IF coalesce(v_nom, '') = '' THEN RAISE EXCEPTION 'rien_a_rouvrir'; END IF;
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || jsonb_build_object('role', 'sans_acces', 'role_avant', v_avant)
    WHERE id <> p_user AND raw_app_meta_data->>'role' = v_avant AND raw_app_meta_data->>v_avant = v_nom;
  ELSIF v_avant = 'controle_gestion' THEN
    PERFORM public.designer_controle_gestion(p_user, true);
  END IF;
  UPDATE auth.users SET raw_app_meta_data = (v_meta - 'role_avant' - 'magasins_avant') || jsonb_build_object('role', v_avant)
  WHERE id = p_user;
END $$;

CREATE OR REPLACE FUNCTION public.definir_fin_acces(p_user uuid, p_fin date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user) THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  PERFORM public.garde_administrateur(p_user);
  IF p_fin IS NULL THEN DELETE FROM public.acces_temporaires WHERE user_id = p_user; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user AND u.raw_app_meta_data->>'role' = 'directeur') AND public.autres_directeurs(p_user) = 0 THEN
    RAISE EXCEPTION 'dernier_directeur';
  END IF;
  INSERT INTO public.acces_temporaires (user_id, fin, maj_par) VALUES (p_user, p_fin, auth.uid())
  ON CONFLICT (user_id) DO UPDATE SET fin = excluded.fin, maj_par = excluded.maj_par, maj_le = now();
END $$;

CREATE OR REPLACE FUNCTION public.liste_utilisateurs() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'user_id', u.id, 'email', u.email,
    'role', coalesce(u.raw_app_meta_data->>'role', ''),
    'nom', u.raw_app_meta_data->>(u.raw_app_meta_data->>'role'),
    'role_avant', u.raw_app_meta_data->>'role_avant',
    'nom_avant', u.raw_app_meta_data->>(u.raw_app_meta_data->>'role_avant'),
    'franchise', coalesce(a.franchise, u.raw_app_meta_data->>'franchise'),
    'magasins', to_jsonb(coalesce(a.magasins, '{}'::text[])),
    'controle_gestion', public.est_designe_controle_gestion(u.id),
    'administrateur', EXISTS (SELECT 1 FROM public.administrateurs x WHERE x.user_id = u.id),
    'fin', t.fin,
    'derniere_connexion', u.last_sign_in_at,
    'cree_le', u.created_at,
    'moi', u.id = auth.uid()) ORDER BY lower(u.email)), '[]'::jsonb) INTO v
  FROM auth.users u
  LEFT JOIN public.acces_franchises a ON a.user_id = u.id
  LEFT JOIN public.acces_temporaires t ON t.user_id = u.id;
  RETURN v;
END $$;

CREATE OR REPLACE FUNCTION public.regler_droit(p_cle text, p_actif boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_cle NOT IN ('coach_valide_budget', 'controle_gestion_parametres') OR p_actif IS NULL THEN RAISE EXCEPTION 'format'; END IF;
  INSERT INTO public.droits_reglages (cle, actif, maj_par) VALUES (p_cle, p_actif, auth.uid())
  ON CONFLICT (cle) DO UPDATE SET actif = excluded.actif, maj_par = excluded.maj_par, maj_le = now();
END $$;

-- Journal des accès : lu aussi par l'Administrateur
DROP POLICY IF EXISTS "administrateur_lecture" ON public.acces_journal;
CREATE POLICY "administrateur_lecture" ON public.acces_journal FOR SELECT TO authenticated USING ((SELECT public.est_administrateur()));

-- Accès des franchisés (0004) : ouverts, changés, coupés et listés aussi par l'Administrateur. Réécriture en place
-- (même méthode que 0054) : seule la vérification du Directeur change ; rejouée, la migration ne change plus rien.
DO $$
DECLARE f text; d text; n text;
BEGIN
  FOREACH f IN ARRAY ARRAY['ouvrir_acces_franchise', 'maj_acces_franchise', 'couper_acces_franchise', 'liste_acces_franchises'] LOOP
    FOR d IN SELECT pg_get_functiondef(p.oid) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname = f LOOP
      n := replace(d, 'public.est_directeur()', 'public.gere_utilisateurs()');
      IF n <> d THEN EXECUTE n; END IF;
    END LOOP;
  END LOOP;
END $$;
DROP POLICY IF EXISTS "administrateur_lecture" ON public.acces_franchises;
CREATE POLICY "administrateur_lecture" ON public.acces_franchises FOR SELECT TO authenticated USING ((SELECT public.est_administrateur()));

-- ── 3) Process : « qui fait, qui est prévenu » (clé process d'app_config, lue avec les autres réglages par l'équipe)
--   ouvertures   : { prevenus: [directeur | rr | coach] }   étape d'ouverture ou de reprise en retard (défaut : rr, directeur)
--   deploiements : { porteur: coach | rr, prevenus: [rr | directeur] }   le porteur est toujours prévenu (défaut : coach, [])
CREATE OR REPLACE FUNCTION public.regler_process(p_process text, p_reglage jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_permis text[]; v_prevenus text[]; v_porteur text; v_propre jsonb; v_actuel jsonb; v_detail text;
BEGIN
  IF NOT public.gere_utilisateurs() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_process NOT IN ('ouvertures', 'deploiements') OR jsonb_typeof(p_reglage) IS DISTINCT FROM 'object'
     OR jsonb_typeof(coalesce(p_reglage->'prevenus', '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'format'; END IF;
  v_permis := CASE p_process WHEN 'ouvertures' THEN ARRAY['directeur', 'rr', 'coach'] ELSE ARRAY['rr', 'directeur'] END;
  v_prevenus := ARRAY(SELECT DISTINCT x FROM jsonb_array_elements_text(coalesce(p_reglage->'prevenus', '[]'::jsonb)) x ORDER BY x);
  IF NOT v_prevenus <@ v_permis THEN RAISE EXCEPTION 'format'; END IF;
  v_propre := jsonb_build_object('prevenus', to_jsonb(v_prevenus));
  IF p_process = 'deploiements' THEN
    v_porteur := coalesce(p_reglage->>'porteur', 'coach');
    IF v_porteur NOT IN ('coach', 'rr') THEN RAISE EXCEPTION 'format'; END IF;
    v_propre := v_propre || jsonb_build_object('porteur', v_porteur);
  END IF;
  SELECT public.json_sur(c.value) INTO v_actuel FROM public.app_config c WHERE c.key = 'process';
  IF jsonb_typeof(v_actuel) IS DISTINCT FROM 'object' THEN v_actuel := '{}'::jsonb; END IF;
  IF v_actuel->p_process = v_propre THEN RETURN; END IF;
  INSERT INTO public.app_config (key, value) VALUES ('process', (v_actuel || jsonb_build_object(p_process, v_propre))::text)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
  v_detail := CASE p_process WHEN 'ouvertures' THEN 'Ouvertures et reprises' ELSE 'Déploiements' END
    || CASE WHEN v_porteur IS NOT NULL THEN ' · porteur : ' || CASE v_porteur WHEN 'rr' THEN 'Responsable Régional' ELSE 'Coach' END ELSE '' END
    || ' · prévenus d''un retard : ' || coalesce(nullif(array_to_string(ARRAY(
         SELECT CASE x WHEN 'directeur' THEN 'Directeur' WHEN 'rr' THEN 'Responsable Régional' ELSE 'Coach' END FROM unnest(v_prevenus) x), ', '), ''),
         CASE p_process WHEN 'deploiements' THEN 'le porteur seul' ELSE 'personne' END);
  PERFORM public.noter_acces(NULL, 'Process', v_detail);
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['est_administrateur()', 'gere_utilisateurs()', 'designer_administrateur(uuid, boolean)', 'regler_process(text, jsonb)',
    'mon_acces()', 'definir_role(uuid, text, text)', 'couper_acces(uuid)', 'rouvrir_acces(uuid)', 'definir_fin_acces(uuid, date)',
    'liste_utilisateurs()', 'regler_droit(text, boolean)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0060', 'administrateur_process')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
