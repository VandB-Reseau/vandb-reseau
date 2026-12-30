import { expect, test, type Page } from '@playwright/test'
import { magasinFictif, MAGASINS } from './donnees-fictives'
import { seConnecter, textesTropPetits, zonesTropPetites, type MagasinSimule, type PersonneSimulee, type VenteSimulee } from './ecrans/outils'

// Frais de personnel mois par mois (Joseph, 29/12/2026) : prévu face au réel, saisie du mois, magasins d'un même franchisé
// avec leurs postes communs, arrivée au jour près. Données fictives uniquement : dépôt public.
const [A, B] = MAGASINS
const budget = (magasin: string): MagasinSimule => ({ magasin, statut: 'valide', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' })
const magasins = [budget(A), budget(B)]
const reel: VenteSimulee[] = [A, B].flatMap((m) => Array.from({ length: 9 }, (_, i) => ({ store_name: m, mois: `2026-${String(i + 1).padStart(2, '0')}-01`, univers: 'cave', famille: 'Vin', ca_ht: 40_000, ca_ttc: 48_000, marge_ht: 16_000 })))
const equipe: PersonneSimulee[] = [{ id: 1, store_name: A, poste: 'Vendeur 1', categorie: 'employe', heures_hebdo: 35, brut_mensuel: 1_900, primes: [], entree: null, sortie: null }]

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

async function ouvrirPersonnel(page: Page, magasin: string) {
  await page.goto(`./#/magasins/${encodeURIComponent(magasin)}?vue=chiffres&partie=personnel`)
  await expect(page.getByRole('heading', { name: 'Frais de personnel 2026', level: 2 })).toBeVisible()
}

test('le franchisé saisit les frais et les heures de septembre ; % FP et cumul face au budget', async ({ page, isMobile }, info) => {
  const ecritures = await seConnecter(page, { role: 'franchise', magasins, reel, equipe,
    personnelMois: [{ store_name: A, annee: 2026, mois: 8, frais: 6_400, heures: 640 }] })
  await ouvrirPersonnel(page, A)
  const tableau = page.getByRole('region', { name: 'Frais de personnel mois par mois' })
  await expect(tableau.getByRole('row', { name: /^Août/ })).toContainText('16,0 %')
  await expect(tableau.getByRole('row', { name: /^Cumul 1 mois/ })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  await page.getByRole('button', { name: 'Saisir le réel' }).click()
  await page.getByLabel('Frais de personnel de septembre').fill('7200')
  await page.getByLabel('Heures de septembre').fill('600')
  await page.getByRole('region', { name: 'Changements non enregistrés' }).getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Frais de personnel enregistrés.')).toBeVisible()
  const ecrit = ecritures.find((e) => e.table === 'personnel_mois' && e.methode === 'POST')
  expect(ecrit?.corps).toEqual([{ store_name: A, annee: 2026, mois: 9, frais: 7_200, heures: 600 }])
  // 7 200 € sur 40 000 € de CA : 18 % ; cumul août-septembre 13 600 sur 80 000 = 17 %
  await expect(tableau.getByRole('row', { name: /^Sept/ })).toContainText('18,0 %')
  await expect(tableau.getByRole('row', { name: /^Cumul 2 mois/ })).toContainText('17,0 %')
  await expect(page.getByText('% FP à fin septembre')).toBeVisible()
  await page.screenshot({ path: `captures/${info.project.name}-frais-personnel.png`, fullPage: true })
})

test('magasins du franchisé additionnés, poste commun réparti au prorata du CA', async ({ page, isMobile }, info) => {
  const ecritures = await seConnecter(page, { role: 'franchise', magasins, reel, equipe,
    personnelMois: [{ store_name: A, annee: 2026, mois: 9, frais: 7_000, heures: 600 }, { store_name: B, annee: 2026, mois: 9, frais: 5_000, heures: 420 }] })
  await ouvrirPersonnel(page, A)
  await page.getByRole('button', { name: 'Tous mes magasins (2)' }).click()
  await expect(page.getByRole('region', { name: 'Par magasin' }).getByRole('row')).toHaveCount(3)
  // Septembre : 12 000 € sur 80 000 € = 15 %
  const tableau = page.getByRole('region', { name: 'Frais de personnel mois par mois, tous les magasins' })
  await expect(tableau.getByRole('row', { name: /^Sept/ })).toContainText('15,0 %')
  const communs = page.getByRole('region', { name: 'Postes communs' })
  await communs.getByRole('button', { name: 'Ajouter un poste commun' }).click()
  const fiche = page.getByRole('dialog', { name: 'Nouveau poste commun' })
  await fiche.getByLabel('Brut mensuel').fill('3000')
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-poste-commun.png` })
  await fiche.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Responsable multisite enregistré dans les postes communs.')).toBeVisible()
  const ecrit = ecritures.find((e) => e.table === 'postes_communs' && e.methode === 'POST')?.corps as Record<string, unknown>
  expect(ecrit).toMatchObject({ magasins: [A, B], poste: 'Responsable multisite', categorie: 'cadre', heures_hebdo: 35, brut_mensuel: 3_000, repartition: 'ca' })
  // Même budget pour les deux magasins : la moitié chacun
  await expect(communs).toContainText(`${A} 50,0 %`)
  // Le poste commun s'ajoute aux frais du mois consolidés : le % FP de septembre monte
  await expect(tableau.getByRole('row', { name: /^Sept/ })).not.toContainText('15,0 %')
})

test('équipe : arrivée au jour près', async ({ page }) => {
  const ecritures = await seConnecter(page, { role: 'franchise', magasins: [budget(A)], equipe })
  // Machine chargée : la navigation de la connexion peut finir après l'ouverture de la page, qui se redemande alors
  await expect(async () => {
    await page.goto(`./#/magasins/${encodeURIComponent(A)}?vue=budget&partie=equipe`)
    await expect(page.getByRole('button', { name: 'Ajouter un poste' })).toBeVisible({ timeout: 5_000 })
  }).toPass()
  await page.getByRole('button', { name: 'Ajouter un poste' }).click()
  const fiche = page.getByRole('region', { name: 'Nouveau poste' })
  await fiche.getByLabel('Brut mensuel').fill('1900')
  await fiche.getByLabel('Arrivée').click()
  await page.getByRole('option', { name: 'mars 2027' }).click()
  await fiche.getByLabel('Jour d’arrivée').click()
  await page.getByRole('option', { name: '15', exact: true }).click()
  await page.getByRole('region', { name: 'Changements non enregistrés' }).getByRole('button', { name: /^Enregistrer/ }).click()
  await expect.poll(() => ecritures.find((e) => e.table === 'equipe' && e.methode === 'POST')?.corps).toMatchObject({ entree: '2027-03-15', sortie: null, dates_exactes: true })
  await expect(page.getByText('Depuis le 15 mars 2027')).toBeVisible()
})
