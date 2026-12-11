-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — utilisateurs et droits gérés dans l'app (Joseph, 11/12/2026). Réexécutable.
-- Joseph : « toute la gestion des droits (de modif, de visibilité etc) et utilisateurs doit être gérée dans l'outil ».
-- Suppose 0004, 0005, 0054 ; le schéma pilotage (contrôle de gestion, budgets) est traité seulement s'il existe.
--
-- 1. Rôles des collaborateurs posés depuis l'app par le Directeur : Directeur de réseau (un second Directeur, par exemple
--    un DGA), Responsable Régional, Coach, Direction, contrôle de gestion (definir_role). Un changement de rôle garde le
--    compte. Jamais sur son propre compte ; jamais zéro Directeur permanent.
-- 2. Couper puis rouvrir n'importe quel accès (couper_acces, rouvrir_acces) : le rôle d'avant est gardé dans le compte.
-- 3. Accès temporaire : une date de fin par compte (acces_temporaires). Le lendemain de cette date, mon_role() renvoie
--    « expire » : le compte ne lit plus rien, sans attendre personne. Le contrôle de gestion suit la même règle.
-- 4. Interrupteurs généraux (droits_reglages, Directeur seul) : « le Coach valide les budgets de ses magasins » (non par
--    défaut), « le contrôle de gestion modifie les paramètres des budgets » (oui par défaut).
-- 5. Journal des accès (acces_journal, lu par le Directeur seul) : rôles, magasins, fins d'accès, contrôle de gestion,
--    interrupteurs, écrits par des déclencheurs ; la fonction « comptes » y ajoute créations, mots de passe, suppressions.
-- 6. liste_utilisateurs() : tous les comptes, pour la page Utilisateurs (Directeur seul).
-- Rejouer seule une migration plus ancienne (0004 : mon_role) ne fait que retirer la fin d'accès ; aucune règle d'accès
-- existante n'est rouverte ici.
-- ════════════════════════════════════════════════════════════════

-- ── 1) Fin d'accès et rôle du compte connecté
CREATE TABLE IF NOT EXISTS public.acces_temporaires (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  fin     date NOT NULL,
  maj_par uuid,
  maj_le  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.acces_temporaires ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.acces_temporaires FROM PUBLIC, anon, authenticated;

-- Jour de Paris : la fin d'accès est le dernier jour inclus
CREATE OR REPLACE FUNCTION public.aujourdhui_paris() RETURNS date
LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT (now() AT TIME ZONE 'Europe/Paris')::date $$;

CREATE OR REPLACE FUNCTION public.mon_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.acces_temporaires t WHERE t.user_id = auth.uid() AND t.fin < public.aujourdhui_paris()) THEN 'expire'
    ELSE coalesce((SELECT u.raw_app_meta_data->>'role' FROM auth.users u WHERE u.id = auth.uid()), '') END
$$;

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
    'fin_acces', (SELECT t.fin FROM public.acces_temporaires t WHERE t.user_id = auth.uid())
  )
$$;

-- ── 2) Interrupteurs généraux
CREATE TABLE IF NOT EXISTS public.droits_reglages (
  cle     text PRIMARY KEY CHECK (cle IN ('coach_valide_budget', 'controle_gestion_parametres')),
  actif   boolean NOT NULL,
  maj_par uuid,
  maj_le  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.droits_reglages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.droits_reglages FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.droit_actif(p_cle text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((SELECT r.actif FROM public.droits_reglages r WHERE r.cle = p_cle),
    CASE p_cle WHEN 'controle_gestion_parametres' THEN true ELSE false END)
$$;

CREATE OR REPLACE FUNCTION public.droits_du_reseau() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'coach_valide_budget', public.droit_actif('coach_valide_budget'),
    'controle_gestion_parametres', public.droit_actif('controle_gestion_parametres'))
$$;

CREATE OR REPLACE FUNCTION public.regler_droit(p_cle text, p_actif boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_cle NOT IN ('coach_valide_budget', 'controle_gestion_parametres') OR p_actif IS NULL THEN RAISE EXCEPTION 'format'; END IF;
  INSERT INTO public.droits_reglages (cle, actif, maj_par) VALUES (p_cle, p_actif, auth.uid())
  ON CONFLICT (cle) DO UPDATE SET actif = excluded.actif, maj_par = excluded.maj_par, maj_le = now();
END $$;

-- ── 3) Journal des accès
CREATE TABLE IF NOT EXISTS public.acces_journal (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  le          timestamptz NOT NULL DEFAULT now(),
  par         uuid,
  par_email   text,
  cible       uuid,
  cible_email text,
  action      text NOT NULL,
  detail      text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS acces_journal_le ON public.acces_journal (le DESC);
ALTER TABLE public.acces_journal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.acces_journal FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.acces_journal TO authenticated;
GRANT INSERT ON public.acces_journal TO service_role;
DROP POLICY IF EXISTS "directeur_lecture" ON public.acces_journal;
CREATE POLICY "directeur_lecture" ON public.acces_journal FOR SELECT TO authenticated USING ((SELECT public.est_directeur()));

-- Écrit par les déclencheurs ci-dessous et par la fonction « comptes » (clé de service) ; jamais par un compte
CREATE OR REPLACE FUNCTION public.noter_acces(p_cible uuid, p_action text, p_detail text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.acces_journal (par, par_email, cible, cible_email, action, detail)
  SELECT auth.uid(), (SELECT u.email FROM auth.users u WHERE u.id = auth.uid()), p_cible,
    (SELECT u.email FROM auth.users u WHERE u.id = p_cible), p_action, left(coalesce(p_detail, ''), 300)
$$;
REVOKE ALL ON FUNCTION public.noter_acces(uuid, text, text) FROM PUBLIC, anon, authenticated;

-- Nom de la personne rangé sous la clé de son rôle (coach, rr, direction, directeur, controle_gestion, franchise)
CREATE OR REPLACE FUNCTION public.libelle_acces(m jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE coalesce(m->>'role', '')
    WHEN 'directeur' THEN 'Directeur de réseau' WHEN 'rr' THEN 'Responsable Régional' WHEN 'coach' THEN 'Coach'
    WHEN 'direction' THEN 'Direction' WHEN 'controle_gestion' THEN 'Contrôle de gestion' WHEN 'franchise' THEN 'Franchisé'
    WHEN '' THEN 'Sans rôle' ELSE 'Accès coupé' END
    || coalesce(' (' || nullif(m->>(m->>'role'), '') || ')', '')
$$;

CREATE OR REPLACE FUNCTION public.journal_role_compte() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.libelle_acces(coalesce(OLD.raw_app_meta_data, '{}')) IS DISTINCT FROM public.libelle_acces(coalesce(NEW.raw_app_meta_data, '{}')) THEN
    PERFORM public.noter_acces(NEW.id, CASE WHEN NEW.raw_app_meta_data->>'role' = 'sans_acces' THEN 'Accès coupé' ELSE 'Rôle changé' END,
      public.libelle_acces(coalesce(OLD.raw_app_meta_data, '{}')) || ' → ' || public.libelle_acces(coalesce(NEW.raw_app_meta_data, '{}')));
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS journal_role_compte ON auth.users;
CREATE TRIGGER journal_role_compte AFTER UPDATE OF raw_app_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.journal_role_compte();

CREATE OR REPLACE FUNCTION public.journal_acces_franchise() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.noter_acces(NEW.user_id, 'Accès franchisé ouvert', NEW.franchise || ' : ' || array_to_string(NEW.magasins, ', '));
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.noter_acces(OLD.user_id, 'Accès franchisé retiré', OLD.franchise);
  ELSIF NEW.magasins IS DISTINCT FROM OLD.magasins OR NEW.franchise IS DISTINCT FROM OLD.franchise THEN
    PERFORM public.noter_acces(NEW.user_id, 'Magasins rattachés', NEW.franchise || ' : ' || coalesce(nullif(array_to_string(NEW.magasins, ', '), ''), 'aucun'));
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS journal_acces_franchise ON public.acces_franchises;
CREATE TRIGGER journal_acces_franchise AFTER INSERT OR UPDATE OR DELETE ON public.acces_franchises
  FOR EACH ROW EXECUTE FUNCTION public.journal_acces_franchise();

CREATE OR REPLACE FUNCTION public.journal_fin_acces() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN PERFORM public.noter_acces(OLD.user_id, 'Fin d''accès retirée', to_char(OLD.fin, 'DD/MM/YYYY'));
  ELSIF TG_OP = 'INSERT' OR NEW.fin IS DISTINCT FROM OLD.fin THEN PERFORM public.noter_acces(NEW.user_id, 'Fin d''accès', to_char(NEW.fin, 'DD/MM/YYYY'));
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS journal_fin_acces ON public.acces_temporaires;
CREATE TRIGGER journal_fin_acces AFTER INSERT OR UPDATE OR DELETE ON public.acces_temporaires
  FOR EACH ROW EXECUTE FUNCTION public.journal_fin_acces();

CREATE OR REPLACE FUNCTION public.journal_droit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.actif IS DISTINCT FROM OLD.actif THEN
    PERFORM public.noter_acces(NULL, 'Droit du réseau', CASE NEW.cle
      WHEN 'coach_valide_budget' THEN 'Le Coach valide les budgets de ses magasins'
      ELSE 'Le contrôle de gestion modifie les paramètres des budgets' END || ' : ' || CASE WHEN NEW.actif THEN 'oui' ELSE 'non' END);
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS journal_droit ON public.droits_reglages;
CREATE TRIGGER journal_droit AFTER INSERT OR UPDATE ON public.droits_reglages
  FOR EACH ROW EXECUTE FUNCTION public.journal_droit();

-- ── 4) Garde-fous communs
-- Directeurs permanents (sans fin d'accès) autres que ce compte
CREATE OR REPLACE FUNCTION public.autres_directeurs(p_user uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM auth.users u
  WHERE u.id <> p_user AND u.raw_app_meta_data->>'role' = 'directeur'
    AND NOT EXISTS (SELECT 1 FROM public.acces_temporaires t WHERE t.user_id = u.id)
$$;
REVOKE ALL ON FUNCTION public.autres_directeurs(uuid) FROM PUBLIC, anon, authenticated;

-- Contrôle de gestion désigné (table du schéma pilotage, si elle existe)
CREATE OR REPLACE FUNCTION public.est_designe_controle_gestion(p_user uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v boolean := false;
BEGIN
  IF to_regclass('pilotage.controle_gestion') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM pilotage.controle_gestion WHERE user_id = $1)' INTO v USING p_user;
  END IF;
  RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.est_designe_controle_gestion(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.designer_controle_gestion(p_user uuid, p_oui boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF to_regclass('pilotage.controle_gestion') IS NULL THEN RETURN; END IF;
  IF p_oui THEN
    EXECUTE 'INSERT INTO pilotage.controle_gestion (user_id, email) SELECT id, lower(email) FROM auth.users WHERE id = $1 ON CONFLICT (user_id) DO NOTHING' USING p_user;
  ELSE
    EXECUTE 'DELETE FROM pilotage.controle_gestion WHERE user_id = $1' USING p_user;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.designer_controle_gestion(uuid, boolean) FROM PUBLIC, anon, authenticated;

-- ── 5) Rôle d'un collaborateur : Directeur de réseau, RR, Coach, Direction, contrôle de gestion
--       Coach : p_nom = nom du Coach ; RR : identifiant du RR ; autres : nom affiché.
CREATE OR REPLACE FUNCTION public.definir_role(p_user uuid, p_role text, p_nom text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_meta jsonb; v_role text; v_nom text := left(trim(coalesce(p_nom, '')), 80);
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_role NOT IN ('directeur', 'rr', 'coach', 'direction', 'controle_gestion') OR v_nom = '' THEN RAISE EXCEPTION 'format'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  SELECT coalesce(u.raw_app_meta_data, '{}'::jsonb) INTO v_meta FROM auth.users u WHERE u.id = p_user;
  IF v_meta IS NULL THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  v_role := coalesce(v_meta->>'role', '');
  IF v_role = 'franchise' OR EXISTS (SELECT 1 FROM public.acces_franchises a WHERE a.user_id = p_user) THEN RAISE EXCEPTION 'compte_franchise'; END IF;
  IF v_role = 'directeur' AND p_role <> 'directeur' AND public.autres_directeurs(p_user) = 0 THEN RAISE EXCEPTION 'dernier_directeur'; END IF;
  -- Une personne = un compte : l'ancien compte du même Coach ou du même RR est coupé
  IF p_role IN ('coach', 'rr') THEN
    UPDATE auth.users SET raw_app_meta_data = raw_app_meta_data || jsonb_build_object('role', 'sans_acces', 'role_avant', p_role)
    WHERE id <> p_user AND raw_app_meta_data->>'role' = p_role AND raw_app_meta_data->>p_role = v_nom;
  END IF;
  UPDATE auth.users SET raw_app_meta_data = (v_meta - 'coach' - 'rr' - 'direction' - 'directeur' - 'controle_gestion' - 'franchise' - 'role_avant' - 'magasins_avant')
    || jsonb_build_object('role', p_role, p_role, v_nom)
  WHERE id = p_user;
  PERFORM public.designer_controle_gestion(p_user, p_role = 'controle_gestion'
    OR (public.est_designe_controle_gestion(p_user) AND v_role NOT IN ('', 'sans_acces', 'controle_gestion')));
END $$;

-- ── 6) Couper et rouvrir un accès, quel qu'il soit
CREATE OR REPLACE FUNCTION public.couper_acces(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_meta jsonb; v_role text; v_fr record;
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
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
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  SELECT coalesce(u.raw_app_meta_data, '{}'::jsonb), u.email INTO v_meta, v_email FROM auth.users u WHERE u.id = p_user;
  IF v_meta IS NULL THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  -- Une fin d'accès passée se retire en rouvrant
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

-- ── 7) Fin d'accès (p_fin NULL : accès sans fin)
CREATE OR REPLACE FUNCTION public.definir_fin_acces(p_user uuid, p_fin date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'son_compte'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user) THEN RAISE EXCEPTION 'compte_introuvable'; END IF;
  IF p_fin IS NULL THEN DELETE FROM public.acces_temporaires WHERE user_id = p_user; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user AND u.raw_app_meta_data->>'role' = 'directeur') AND public.autres_directeurs(p_user) = 0 THEN
    RAISE EXCEPTION 'dernier_directeur';
  END IF;
  INSERT INTO public.acces_temporaires (user_id, fin, maj_par) VALUES (p_user, p_fin, auth.uid())
  ON CONFLICT (user_id) DO UPDATE SET fin = excluded.fin, maj_par = excluded.maj_par, maj_le = now();
END $$;

-- ── 8) Tous les comptes, pour la page Utilisateurs (Directeur seul)
CREATE OR REPLACE FUNCTION public.liste_utilisateurs() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v jsonb;
BEGIN
  IF NOT public.est_directeur() THEN RAISE EXCEPTION 'acces_refuse'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'user_id', u.id, 'email', u.email,
    'role', coalesce(u.raw_app_meta_data->>'role', ''),
    'nom', u.raw_app_meta_data->>(u.raw_app_meta_data->>'role'),
    'role_avant', u.raw_app_meta_data->>'role_avant',
    'nom_avant', u.raw_app_meta_data->>(u.raw_app_meta_data->>'role_avant'),
    'franchise', coalesce(a.franchise, u.raw_app_meta_data->>'franchise'),
    'magasins', to_jsonb(coalesce(a.magasins, '{}'::text[])),
    'controle_gestion', public.est_designe_controle_gestion(u.id),
    'fin', t.fin,
    'derniere_connexion', u.last_sign_in_at,
    'cree_le', u.created_at,
    'moi', u.id = auth.uid()) ORDER BY lower(u.email)), '[]'::jsonb) INTO v
  FROM auth.users u
  LEFT JOIN public.acces_franchises a ON a.user_id = u.id
  LEFT JOIN public.acces_temporaires t ON t.user_id = u.id;
  RETURN v;
END $$;

DO $$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY['definir_role(uuid, text, text)', 'couper_acces(uuid)', 'rouvrir_acces(uuid)', 'definir_fin_acces(uuid, date)',
    'liste_utilisateurs()', 'regler_droit(text, boolean)', 'droits_du_reseau()', 'droit_actif(text)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

-- ── 9) Schéma pilotage (s'il existe) : contrôle de gestion et validation des budgets suivent la fin d'accès et les
--       interrupteurs. Les fonctions sont réécrites sur place (même méthode que 0054) ; rejouées, elles ne changent plus.
DO $$
DECLARE d text; n text;
BEGIN
  IF to_regclass('pilotage.controle_gestion') IS NULL THEN RETURN; END IF;

  -- Contrôle de gestion en cours : désigné, et compte ni coupé par la fin d'accès
  EXECUTE $f$
    CREATE OR REPLACE FUNCTION pilotage.est_controle_gestion() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $b$
      SELECT public.mon_role() <> 'expire' AND EXISTS (SELECT 1 FROM pilotage.controle_gestion c WHERE c.user_id = auth.uid())
    $b$ $f$;
  EXECUTE 'REVOKE ALL ON FUNCTION pilotage.est_controle_gestion() FROM PUBLIC, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION pilotage.est_controle_gestion() TO authenticated';

  EXECUTE $f$
    CREATE OR REPLACE FUNCTION pilotage.peut_parametrer() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $b$
      SELECT public.est_directeur() OR (pilotage.est_controle_gestion() AND public.droit_actif('controle_gestion_parametres'))
    $b$ $f$;

  -- Peut valider ou rouvrir un budget : Directeur, RR, et Coach si l'interrupteur est ouvert
  EXECUTE $f$
    CREATE OR REPLACE FUNCTION pilotage.peut_valider_budget() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $b$
      SELECT public.mon_role() IN ('directeur', 'rr') OR (public.mon_role() = 'coach' AND public.droit_actif('coach_valide_budget'))
    $b$ $f$;
  EXECUTE 'REVOKE ALL ON FUNCTION pilotage.peut_valider_budget() FROM PUBLIC, anon';
  EXECUTE 'GRANT EXECUTE ON FUNCTION pilotage.peut_valider_budget() TO authenticated';

  EXECUTE $f$
    CREATE OR REPLACE FUNCTION pilotage.mes_droits() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $b$
      SELECT jsonb_build_object('parametrer', pilotage.peut_parametrer(), 'controle_gestion', pilotage.est_controle_gestion(),
        'valider_budget', pilotage.peut_valider_budget())
    $b$ $f$;

  -- Magasins lisibles : le contrôle de gestion arrivé à sa fin d'accès n'en lit plus aucun
  SELECT pg_get_functiondef('pilotage.mes_magasins()'::regprocedure) INTO d;
  n := replace(d, 'AND EXISTS (SELECT 1 FROM pilotage.controle_gestion c WHERE c.user_id = auth.uid())', 'AND pilotage.est_controle_gestion()');
  IF n <> d THEN EXECUTE n; END IF;

  -- Budgets : le Coach entre dans la branche du RR (valider ou rouvrir, rien d'autre) quand l'interrupteur est ouvert
  IF to_regprocedure('pilotage.garde_budget()') IS NOT NULL THEN
    SELECT pg_get_functiondef('pilotage.garde_budget()'::regprocedure) INTO d;
    n := replace(d, 'IF public.mon_role() = ''rr'' THEN', 'IF public.mon_role() = ''rr'' OR (public.mon_role() = ''coach'' AND public.droit_actif(''coach_valide_budget'')) THEN');
    IF n <> d THEN EXECUTE n; END IF;
  END IF;
  IF to_regclass('pilotage.budgets') IS NOT NULL THEN
    DROP POLICY IF EXISTS "coach_validation" ON pilotage.budgets;
    CREATE POLICY "coach_validation" ON pilotage.budgets FOR UPDATE TO authenticated
      USING ((SELECT public.mon_role()) = 'coach' AND (SELECT public.droit_actif('coach_valide_budget')) AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name])
      WITH CHECK ((SELECT public.mon_role()) = 'coach' AND (SELECT public.droit_actif('coach_valide_budget')) AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]);
  END IF;

  -- Journal : désignation et retrait du contrôle de gestion
  EXECUTE $f$
    CREATE OR REPLACE FUNCTION pilotage.journal_controle_gestion() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $b$
    BEGIN
      IF TG_OP = 'INSERT' THEN PERFORM public.noter_acces(NEW.user_id, 'Contrôle de gestion', 'désigné');
      ELSE PERFORM public.noter_acces(OLD.user_id, 'Contrôle de gestion', 'retiré'); END IF;
      RETURN NULL;
    END $b$ $f$;
  EXECUTE 'DROP TRIGGER IF EXISTS journal_controle_gestion ON pilotage.controle_gestion';
  EXECUTE 'CREATE TRIGGER journal_controle_gestion AFTER INSERT OR DELETE ON pilotage.controle_gestion FOR EACH ROW EXECUTE FUNCTION pilotage.journal_controle_gestion()';
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0059', 'utilisateurs_droits')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
