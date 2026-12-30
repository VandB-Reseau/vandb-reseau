import { expect, test } from '@playwright/test'
import { seConnecter, type Ecriture, type UtilisateurSimule } from './supabase-simule'

// Pages du menu cachées par rôle (Joseph, 30/12/2026, migration 0069) : réglées dans Utilisateurs › Droits ; la Gamme
// cachée par défaut à tous sauf au Directeur. Une page cachée quitte le menu, la barre du bas, la recherche et son adresse
// mène à l'Accueil. Données fictives uniquement.

const comptes = (): UtilisateurSimule[] => [
  { user_id: 'u-moi', email: 'directeur@exemple.test', role: 'directeur', moi: true },
  { user_id: 'u-camille', email: 'camille@exemple.test', role: 'coach', nom: 'Camille TESTARD' },
]
const CAMILLE = { role: 'coach', coach: 'Camille TESTARD' }
const PAUL = { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test', 'Rennes Test'] }

test('le Directeur cache ou montre une page par rôle, la Gamme cachée par défaut sauf pour lui', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs?vue=droits')
  const tableau = page.getByRole('table', { name: 'Accès aux modules par rôle' })
  await expect(tableau.getByRole('checkbox', { name: 'Gamme · Directeur de réseau' })).toBeChecked()
  for (const r of ['Direction', 'Responsable Régional', 'Coach', 'Franchisé']) await expect(tableau.getByRole('checkbox', { name: `Gamme · ${r}` })).not.toBeChecked()
  await expect(tableau.getByRole('checkbox', { name: 'Carnet · Franchisé' })).toBeDisabled()
  await tableau.getByRole('checkbox', { name: 'Simulateurs · Coach' }).click()
  await expect(page.getByText('Accès au module retiré.')).toBeVisible()
  const corps = ecritures.filter((e) => e.table === 'rpc/regler_process').at(-1)?.corps as { p_process: string; p_reglage: Record<string, string[]> }
  expect(corps.p_process).toBe('menus')
  expect(corps.p_reglage['/simulateurs']).toEqual(['coach'])
  expect(corps.p_reglage['/gamme']).toEqual(['direction', 'rr', 'coach', 'franchise'])
  expect(corps.p_reglage['/visites']).toEqual([])
  // Le Directeur garde la Gamme dans son menu
  if (!isMobile) await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Gamme' })).toBeVisible()
})

test('un Coach ne voit pas les pages cachées pour son rôle, même par leur adresse', async ({ page, isMobile }) => {
  await seConnecter(page, { acces: CAMILLE, config: { process: { menus: { '/gamme': ['coach'], '/visites': ['coach'] } } } })
  await page.goto('./#/')
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav.getByRole('button', { name: /^Magasins/ })).toBeVisible()
  await expect(nav.getByRole('button', { name: /Visites/ })).toHaveCount(0)
  if (!isMobile) await expect(nav.getByRole('button', { name: 'Gamme' })).toHaveCount(0)
  await page.goto('./#/gamme')
  await expect(page).toHaveURL(/#\/$/)
  await page.goto('./#/visites')
  await expect(page).toHaveURL(/#\/$/)
})

test('le franchisé n’a plus la Gamme par défaut, et la retrouve quand le Directeur la rouvre', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Menu latéral : PC')
  await seConnecter(page, { acces: PAUL })
  await page.goto('./#/')
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav.getByRole('button', { name: 'Mon budget' })).toBeVisible()
  await expect(nav.getByRole('button', { name: 'Gamme' })).toHaveCount(0)
  await page.goto('./#/gamme')
  await expect(page).toHaveURL(/#\/$/)
})

test('le franchisé voit la Gamme rouverte par le Directeur', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Menu latéral : PC')
  await seConnecter(page, { acces: PAUL, config: { process: { menus: { '/gamme': [] } } } })
  await page.goto('./#/')
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Gamme' })).toBeVisible()
})
