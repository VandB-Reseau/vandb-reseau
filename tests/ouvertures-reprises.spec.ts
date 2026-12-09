import { expect, test, type Page } from '@playwright/test'
import { seConnecter, textesTropPetits, type Ecriture } from './supabase-simule'

// Étapes d'ouverture et de reprise (Joseph, 08/12/2026) : rétroplanning réglé dans Paramètres, onglet « Ouvertures et
// reprises » d'Évolution du parc avec panneau de saisie, responsable et commentaire par étape, saisie par le Coach,
// reprise lancée par le Directeur, étape en retard dans la cloche

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const decale = (j: number) => { const d = new Date(); d.setDate(d.getDate() + j); return d.toLocaleDateString('sv-SE') }
const ecrit = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => (x.corps as { key?: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}
const ouvertures = () => ({
  'Rodez Test': { etapes: { contrat: { prevu: '2026-03-01', fait: '2026-03-02' }, local: { prevu: '2026-04-01', fait: '2026-04-10' }, travaux: { prevu: decale(-9), fait: '' } }, par: 'Dominique DIRECTION', maj: '2026-10-01' },
  'Lyon Test': { etapes: {}, reprise: { date: decale(40), repreneur: 'Camille REPRENEUR', etapes: { agrement: { prevu: '', fait: decale(-20) } } }, par: 'Dominique DIRECTION', maj: '2026-10-01' },
})
const lisible = async (page: Page) => expect(await textesTropPetits(page)).toEqual([])

test('Évolution du parc : les ouvertures et reprises se suivent et s’ajustent dans un panneau', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { config: { ouvertures_magasins: ouvertures() }, ecritures })
  await page.goto('./#/evolution')
  await page.getByRole('tab', { name: /Ouvertures et reprises|Projets/ }).click()
  const prep = page.getByRole('region', { name: 'Ouvertures en préparation', exact: true })
  if (!isMobile) {
    const ligne = prep.getByRole('row').filter({ hasText: 'Rodez Test' })
    await expect(ligne).toContainText('Travaux en retard')
    await expect(ligne).toContainText('Fait 2 mars')
  } else await expect(prep.getByRole('button', { name: 'Ouverture de Rodez Test' })).toContainText('Travaux en retard')
  await expect(page.getByRole('region', { name: 'Reprises', exact: true })).toContainText('Lyon Test')
  await lisible(page)
  await prep.getByRole('button', { name: 'Ouverture de Rodez Test' }).click()
  const d = page.getByRole('dialog', { name: 'Ouverture de Rodez Test' })
  await expect(d.getByRole('link', { name: 'Voir la fiche de Rodez Test' })).toBeVisible()
  // Rétroplanning : Formation du franchisé, jamais saisie, est datée 30 jours avant l'ouverture du 20/11/2026
  await expect(d.getByRole('group', { name: 'Formation du franchisé' }).getByLabel('Prévu le')).toHaveValue('2026-10-21')
  const travaux = d.getByRole('group', { name: 'Travaux' })
  await travaux.getByLabel('Qui').click()
  await page.getByRole('option', { name: 'Coach' }).click()
  await travaux.getByLabel('Commentaire').fill('Devis du plombier attendu')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const valeur = ecrit(ecritures, 'ouvertures_magasins')
  expect(valeur['Rodez Test'].etapes.travaux).toEqual({ prevu: decale(-9), fait: '', qui: 'coach', note: 'Devis du plombier attendu' })
  // La date calculée n'est pas figée ; la reprise du magasin voisin est gardée
  expect(valeur['Rodez Test'].etapes.formation).toBeUndefined()
  expect(valeur['Lyon Test'].reprise.repreneur).toBe('Camille REPRENEUR')
})

test('le Directeur lance une reprise depuis Évolution du parc', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures })
  await page.goto('./#/evolution?vue=projets')
  await expect(page.getByRole('region', { name: 'Reprises', exact: true })).toContainText('Aucune reprise en cours.')
  await page.getByRole('button', { name: 'Lancer une reprise' }).click()
  const d = page.getByRole('dialog', { name: 'Lancer une reprise' })
  await d.getByLabel('Magasin').click()
  await page.getByRole('option', { name: 'Nantes Test' }).click()
  await d.getByLabel('Date de reprise').fill('2027-02-01')
  await d.getByLabel('Repreneur').fill('Sacha NOUVEAU')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  expect(ecrit(ecritures, 'ouvertures_magasins')['Nantes Test'].reprise).toEqual({ date: '2027-02-01', repreneur: 'Sacha NOUVEAU', etapes: {} })
})

test('la fiche montre la reprise et le Coach du magasin en saisit les étapes', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { appMetadata: { role: 'coach', coach: 'Noé MODELE' }, config: { ouvertures_magasins: ouvertures() }, ecritures })
  await page.goto('./#/magasins/Lyon%20Test')
  const liste = page.getByRole('list', { name: 'Étapes de la reprise' })
  await expect(liste.getByRole('listitem').filter({ hasText: 'Agrément du repreneur' })).toContainText('Fait le')
  await expect(liste.getByRole('listitem').filter({ hasText: 'Passation avec le cédant' })).toContainText('Prévu le')
  await expect(liste.getByRole('listitem').last()).toContainText('Reprise')
  await lisible(page)
  await page.getByRole('heading', { level: 2, name: 'Reprise' }).locator('..').getByRole('button', { name: 'Modifier' }).click()
  const d = page.getByRole('dialog', { name: 'Reprise de Lyon Test' })
  await expect(d.getByLabel('Date de reprise')).toBeDisabled()
  await d.getByRole('group', { name: 'Formation du repreneur' }).getByLabel('Fait le').fill(decale(-1))
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const reprise = ecrit(ecritures, 'ouvertures_magasins')['Lyon Test'].reprise
  expect(reprise.etapes.formation).toEqual({ prevu: '', fait: decale(-1) })
  expect(reprise.date).toBe(decale(40))
})

test('les étapes d’ouverture et de reprise se règlent dans Paramètres', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures })
  await page.goto('./#/parametres/reglages?rubrique=etapes')
  const carte = page.getByRole('heading', { name: 'Étapes d’une ouverture' }).locator('../..')
  await carte.getByRole('group', { name: 'Contrat' }).getByLabel('Jours avant').fill('120')
  await carte.getByRole('button', { name: 'Enregistrer' }).click()
  // Rangées de la plus lointaine à la plus proche : Contrat passe après Local (150 jours)
  await expect.poll(() => ecrit(ecritures, 'parcours_ouverture')?.map((e: { id: string }) => e.id).slice(0, 2)).toEqual(['local', 'contrat'])
  expect(ecrit(ecritures, 'parcours_ouverture')[1]).toEqual({ id: 'contrat', libelle: 'Contrat', avant: 120, responsable: 'directeur' })
  await expect(page.getByRole('heading', { name: 'Étapes d’une reprise' })).toBeVisible()
  await lisible(page)
})

test('une étape d’ouverture en retard arrive dans la cloche du Directeur', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, { config: { ouvertures_magasins: ouvertures() } })
  if (isMobile) await page.goto('./#/magasins?vue=liste')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await expect(page.getByRole('dialog', { name: 'Notifications' }).getByText('Travaux · Rodez Test')).toBeVisible()
})
