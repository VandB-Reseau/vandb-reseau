import { expect, test } from '@playwright/test'
import { seConnecter, textesTropPetits, type UtilisateurSimule } from './supabase-simule'

// Mesure simple de l'usage (Joseph, 31/12/2026, migration 0073) : temps actif et rubriques ouvertes, cumulés par jour,
// tous les rôles ; lus par le Directeur seul dans Réglages › Utilisateurs › Usage. Données fictives uniquement.

const comptes = (): UtilisateurSimule[] => [
  { user_id: 'u-moi', email: 'directeur@exemple.test', role: 'directeur', moi: true },
  { user_id: 'u-camille', email: 'camille@exemple.test', role: 'coach', nom: 'Camille TESTARD' },
  { user_id: 'u-paul', email: 'paul@exemple.test', role: 'franchise', nom: 'Paul MULTI', franchise: 'Paul MULTI', magasins: ['Lille Test'] },
  { user_id: 'u-lea', email: 'lea@exemple.test', role: 'franchise', nom: 'Léa FICTIVE', franchise: 'Léa FICTIVE', magasins: ['Annecy Test'] },
]
const usage = [
  { user_id: 'u-paul', jour: '2026-10-26', rubrique: 'budgets', secondes: 1500, ouvertures: 3 },
  { user_id: 'u-paul', jour: '2026-10-26', rubrique: 'accueil', secondes: 300, ouvertures: 2 },
  { user_id: 'u-paul', jour: '2026-10-22', rubrique: 'magasin-budget', secondes: 600, ouvertures: 1 },
  { user_id: 'u-paul', jour: '2026-10-05', rubrique: 'simulateurs', secondes: 3600, ouvertures: 1 },
  { user_id: 'u-camille', jour: '2026-10-27', rubrique: 'visites', secondes: 900, ouvertures: 4 },
]

test('le Directeur lit le temps passé et les rubriques les plus utilisées, franchisés puis équipe', async ({ page, isMobile }) => {
  await seConnecter(page, { utilisateurs: comptes(), usage })
  await page.goto('./#/parametres/utilisateurs?vue=usage')
  if (isMobile) {
    const lignes = page.getByRole('region', { name: 'Usage par personne' })
    await expect(lignes).toContainText('Paul MULTI')
    await expect(lignes).toContainText('2 jours sur 7 · 20 min par jour · Budgets')
    await expect(lignes).toContainText('Pas venu sur les 7 derniers jours')
  } else {
    const tableau = page.getByRole('table', { name: 'Usage par personne' })
    const paul = tableau.getByRole('row', { name: /Paul MULTI/ })
    await expect(paul).toContainText('2 / 7')
    await expect(paul).toContainText('20 min')
    await expect(paul).toContainText('Budgets (25 min), Fiche magasin › Budget (10 min), Accueil (5 min)')
    await expect(tableau.getByRole('row', { name: /Léa FICTIVE/ })).toContainText('Pas venu')
    await expect(tableau).not.toContainText('Camille TESTARD')
  }
  await expect(page.getByRole('list', { name: 'Rubriques les plus utilisées' })).toContainText('Budgets')
  // 30 jours : le passage du 5 octobre dans les simulateurs compte
  await page.getByRole('group', { name: 'Période' }).getByRole('button', { name: '30 derniers jours' }).click()
  await expect(page.getByRole('list', { name: 'Rubriques les plus utilisées' }).getByRole('listitem').first()).toContainText('Simulateurs')
  await page.getByRole('group', { name: 'Qui' }).getByRole('button', { name: 'Équipe' }).click()
  await expect(page.getByText('Camille TESTARD')).toBeVisible()
  await expect(page.getByText('Paul MULTI')).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
})

test('sans la migration 0073, l’onglet Usage le dit sans erreur technique', async ({ page }) => {
  await seConnecter(page, { utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs?vue=usage')
  await expect(page.getByText('Mesure de l’usage pas encore activée')).toBeVisible()
})

test('un Administrateur n’a pas l’onglet Usage', async ({ page }) => {
  await seConnecter(page, { acces: { role: 'coach', coach: 'Noé MODELE', administrateur: true }, appMetadata: { role: 'coach', coach: 'Noé MODELE' }, utilisateurs: comptes(), usage })
  await page.goto('./#/parametres/utilisateurs?vue=usage')
  await expect(page.getByRole('tab', { name: 'Collaborateurs' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Usage' })).toHaveCount(0)
  await expect(page.getByText('Rubriques les plus utilisées')).toHaveCount(0)
})

test('le franchisé : rubriques ouvertes notées, envoyées quand l’onglet passe en arrière-plan', async ({ page }) => {
  const notes: Record<string, unknown>[] = []
  await seConnecter(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] }, usageNote: notes })
  await page.goto('./#/taches')
  await page.goto('./#/magasins/Annecy%20Test?vue=budget')
  await page.waitForTimeout(300)
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => notes.map((n) => n.p_rubrique)).toEqual(expect.arrayContaining(['accueil', 'taches', 'magasin-budget']))
  // Rien d'autre que la rubrique, un temps et un nombre d'ouvertures
  for (const n of notes) expect(Object.keys(n).sort()).toEqual(['p_ouvertures', 'p_rubrique', 'p_secondes'])
})
