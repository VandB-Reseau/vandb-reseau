import { expect, test, type Page } from '@playwright/test'
import { seConnecter, simulerSupabase, textesTropPetits, COMPTE, type Ecriture, type UtilisateurSimule } from './supabase-simule'

// Utilisateurs et droits gérés dans l'app (Joseph, 11/12/2026, migration 0059) : collaborateurs et franchisés séparés,
// rôle changé sans recréer le compte, second Directeur, coupure et réouverture, fin d'accès, actions en masse, tableau des
// droits avec deux interrupteurs, journal des accès. Données fictives uniquement.

const comptes = (): UtilisateurSimule[] => [
  { user_id: 'u-moi', email: 'directeur@exemple.test', role: 'directeur', moi: true, derniere_connexion: '2026-10-27T08:00:00Z' },
  { user_id: 'u-camille', email: 'camille@exemple.test', role: 'coach', nom: 'Camille TESTARD', derniere_connexion: '2026-10-20T08:00:00Z' },
  { user_id: 'u-alex', email: 'alex@exemple.test', role: 'rr', nom: 'rr1' },
  { user_id: 'u-dora', email: 'dg@exemple.test', role: 'direction', nom: 'Dora GENERALE', fin: '2026-12-31' },
  { user_id: 'u-paul', email: 'paul@exemple.test', role: 'franchise', nom: 'Paul MULTI', franchise: 'Paul MULTI', magasins: ['Lille Test'] },
  { user_id: 'u-ancien', email: 'ancien@exemple.test', role: 'sans_acces', role_avant: 'coach', nom_avant: 'Hugo FICTIF' },
]

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

const ouvrirCompte = async (page: Page, isMobile: boolean, nom: string) => {
  if (isMobile) await page.getByRole('button', { name: `Gérer l’accès de ${nom}` }).click()
  else await page.getByRole('table', { name: 'Collaborateurs' }).getByRole('button', { name: `Gérer l’accès de ${nom}` }).click()
  return page.getByRole('dialog', { name: nom })
}

test('le Directeur crée un collaborateur et lui donne son rôle depuis l’app', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toBeVisible()
  // Collaborateurs et franchisés séparés ; son propre compte n'est pas modifiable
  await expect(page.getByText('Toi', { exact: true })).toBeVisible()
  await expect(page.getByText('Paul MULTI')).toHaveCount(0)
  await expect(page.getByText('Jusqu’au 31 déc. 2026')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un collaborateur' }).click()
  const panneau = page.getByRole('dialog', { name: 'Ajouter un collaborateur' })
  await panneau.getByRole('combobox', { name: 'Rôle' }).click()
  await page.getByRole('option', { name: 'Directeur de réseau' }).click()
  await panneau.getByRole('textbox', { name: 'Nom' }).fill('Dan ADJOINT')
  await panneau.getByRole('textbox', { name: 'Email' }).fill('dga@exemple.test')
  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  // Identifiants à transmettre, une seule fois
  const identifiants = page.getByRole('dialog', { name: 'Identifiants de Dan ADJOINT' })
  await expect(identifiants).toContainText('Abcd-Efgh-Jk23')
  expect(ecritures.find((e) => e.table === 'functions/comptes')?.corps).toEqual({ action: 'creer', email: 'dga@exemple.test', equipe: true })
  expect(ecritures.find((e) => e.table === 'rpc/definir_role')?.corps).toEqual({ p_user: 'u-nouveau', p_role: 'directeur', p_nom: 'Dan ADJOINT' })
  expect(await textesTropPetits(page)).toEqual([])
  await identifiants.getByRole('button', { name: 'Fermer' }).click()
  await expect(page.getByText('Dan ADJOINT est Directeur de réseau.')).toBeVisible()
})

test('changer un rôle, poser une fin d’accès, couper puis rouvrir', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs')
  // Le Coach devient Responsable Régional, sans recréer son compte
  let fiche = await ouvrirCompte(page, isMobile, 'Camille TESTARD')
  await fiche.getByRole('combobox', { name: 'Rôle' }).click()
  await page.getByRole('option', { name: 'Responsable Régional' }).click()
  await fiche.getByRole('combobox', { name: 'Responsable Régional' }).click()
  await page.getByRole('option', { name: 'Sam SUD' }).click()
  await fiche.getByLabel('Dernier jour d’accès').fill('2027-03-31')
  await fiche.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Sam SUD est Responsable Régional.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'rpc/definir_role')?.corps).toEqual({ p_user: 'u-camille', p_role: 'rr', p_nom: 'rr2' })
  expect(ecritures.find((e) => e.table === 'rpc/definir_fin_acces')?.corps).toEqual({ p_user: 'u-camille', p_fin: '2027-03-31' })
  // Couper, puis « Annuler » rouvre aussitôt
  fiche = await ouvrirCompte(page, isMobile, 'Sam SUD')
  await fiche.getByRole('button', { name: 'Couper l’accès' }).click()
  await expect(page.getByText('Accès de Sam SUD coupé.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/couper_acces').map((e) => e.corps)).toEqual([{ p_user: 'u-camille' }])
  // Un ancien Coach coupé retrouve son rôle en un geste
  await page.getByRole('button', { name: 'Coupés ou terminés' }).click()
  fiche = await ouvrirCompte(page, isMobile, 'Hugo FICTIF')
  await expect(fiche).toContainText('retrouve son rôle : Coach')
  await fiche.getByRole('button', { name: 'Rouvrir l’accès' }).click()
  await expect(page.getByText('Accès de Hugo FICTIF rouvert.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/rouvrir_acces').map((e) => e.corps)).toEqual([{ p_user: 'u-ancien' }])
})

test('actions en masse sur PC : fin d’accès de plusieurs collaborateurs', async ({ page, isMobile }) => {
  test.skip(isMobile, 'cases à cocher sur PC seulement')
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs')
  await page.getByRole('checkbox', { name: 'Sélectionner Camille TESTARD' }).check()
  await page.getByRole('checkbox', { name: 'Sélectionner Alex NORD' }).check()
  await page.getByRole('toolbar', { name: 'Actions sur la sélection' }).getByRole('button', { name: 'Fin d’accès' }).click()
  const d = page.getByRole('dialog', { name: 'Fin d’accès de 2 comptes' })
  await d.getByLabel('Dernier jour d’accès').fill('2026-12-31')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Fin d’accès au 31 déc. 2026.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/definir_fin_acces').map((e) => e.corps)).toEqual([
    { p_user: 'u-camille', p_fin: '2026-12-31' }, { p_user: 'u-alex', p_fin: '2026-12-31' }])
})

test('franchisés à part, droits en tableau avec interrupteurs, journal des accès', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), journalAcces: [
    { id: 1, le: '2026-10-26T15:00:00Z', par_email: 'directeur@exemple.test', cible_email: 'dg@exemple.test', action: 'Fin d’accès', detail: '31/12/2026' },
  ] })
  await page.goto('./#/parametres/utilisateurs?vue=franchises')
  await expect(page.getByText('Paul MULTI')).toBeVisible()
  await expect(page.getByText('Camille TESTARD')).toHaveCount(0)
  await page.goto('./#/parametres/utilisateurs?vue=droits')
  const tableau = page.getByRole('table', { name: 'Qui voit, qui modifie quoi' })
  const valider = tableau.getByRole('row', { name: /Valider un budget/ })
  await expect(valider.getByRole('cell').nth(3)).toHaveText('Non')
  await page.getByRole('switch', { name: /Le Coach valide les budgets/ }).check()
  await expect(valider.getByRole('cell').nth(3)).toHaveText('Ses magasins')
  expect(ecritures.find((e) => e.table === 'rpc/regler_droit')?.corps).toEqual({ p_cle: 'coach_valide_budget', p_actif: true })
  expect(await textesTropPetits(page)).toEqual([])
  await page.goto('./#/parametres/utilisateurs?vue=journal')
  await expect(page.getByRole('table', { name: 'Journal des accès' })).toContainText('dg@exemple.test')
})

test('sans la migration 0059, la page le dit sans erreur technique', async ({ page }) => {
  await seConnecter(page, {})
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByText('Gestion des utilisateurs pas encore activée')).toBeVisible()
})

test('un Coach n’a pas la page Utilisateurs', async ({ page }) => {
  await seConnecter(page, { appMetadata: { role: 'coach', coach: 'Noé MODELE' }, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toHaveCount(0)
})

test('un accès arrivé à sa fin le dit à la personne', async ({ page }) => {
  await simulerSupabase(page, { acces: { role: 'expire', fin_acces: '2026-10-20' } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByText('Ton accès a pris fin')).toBeVisible()
  await expect(page.getByText(/s’est terminé le 20 oct\. 2026/)).toBeVisible()
})
