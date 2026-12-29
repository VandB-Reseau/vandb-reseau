-- ════════════════════════════════════════════════════════════════
-- V and B Réseau — le franchisé construit lui-même le budget de son magasin (Joseph, 29/12/2026 : « je veux que les
-- franchisés puissent faire leur budget dans l'app »). Réexécutable.
-- Schéma : pilotage
-- Suppose pilotage 0001, 0002, 0011, 0018, 0020, 0022 (garde_budget) et public.mon_role().
--
-- Jusqu'ici seul le Directeur créait un budget (« Proposer ») ; le franchisé n'ajustait qu'une proposition du siège.
-- Désormais, sur un de ses magasins (pilotage.mes_magasins()) et seulement quand l'année n'a pas encore de budget, le
-- franchisé crée la ligne à partir de l'atterrissage de son magasin, calculé comme la proposition du siège.
-- La base force tout le reste : statut « proposé », position du siège vide, ni envoi, ni validation, ni paramètres figés.
-- Il ne remplace jamais un budget existant (garde_budget refuse de changer la proposition), il ne valide toujours pas,
-- le Directeur peut toujours mettre à jour la proposition, le RR ou le Directeur valident.
-- Coach, RR, Direction, contrôle de gestion : toujours aucune création.
-- Rejouer seule pilotage 0022 (ou 0018) ne fait que refuser de nouveau la création au franchisé ; aucun accès n'est rouvert.
-- ════════════════════════════════════════════════════════════════

-- Garde : branche du franchisé à la création, ajoutée à la fonction en place (qui garde ce que 0059 y a ajouté)
DO $$
DECLARE d text; n text;
  v_avant constant text := 'IF TG_OP <> ''UPDATE'' THEN RAISE EXCEPTION ''acces_refuse''; END IF;';
  v_branche constant text :=
    '-- 0066 : le franchisé crée le budget d''un de ses magasins, toujours au statut proposé' || chr(10) ||
    '  IF TG_OP = ''INSERT'' AND public.mon_role() = ''franchise'' AND pilotage.mes_magasins() @> ARRAY[NEW.store_name] THEN' || chr(10) ||
    '    NEW.statut := ''propose''; NEW.valide_le := NULL; NEW.envoye_le := NULL;' || chr(10) ||
    '    NEW.ajustements_siege := ''{}''::jsonb;' || chr(10) ||
    '    RETURN NEW;' || chr(10) ||
    '  END IF;' || chr(10) || '  ';
BEGIN
  -- Base sans schéma pilotage (contrôle de l'app seule) : rien à faire
  IF to_regprocedure('pilotage.garde_budget()') IS NULL OR to_regclass('pilotage.budgets') IS NULL THEN RETURN; END IF;
  SELECT pg_get_functiondef('pilotage.garde_budget()'::regprocedure) INTO d;
  IF position('-- 0066 :' IN d) = 0 AND position(v_avant IN d) > 0 THEN
    n := replace(d, v_avant, v_branche || v_avant);
    EXECUTE n;
  END IF;
  -- Règle d'accès : création sur ses magasins seulement (le Directeur garde « directeur_creation »)
  DROP POLICY IF EXISTS "franchise_creation" ON pilotage.budgets;
  CREATE POLICY "franchise_creation" ON pilotage.budgets FOR INSERT TO authenticated
    WITH CHECK ((SELECT public.mon_role()) = 'franchise' AND (SELECT pilotage.mes_magasins()) @> ARRAY[store_name]);
END $$;

INSERT INTO public.journal_migrations (numero, nom) VALUES ('0066', 'budget_construit_par_franchise')
ON CONFLICT (numero) DO UPDATE SET nom = EXCLUDED.nom, passee_le = now();
