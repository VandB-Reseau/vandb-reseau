import { expect, test, type Page } from '@playwright/test'
import { COMPTE, seConnecter, simulerSupabase, textesTropPetits, type Ecriture, type OptionsSimulation } from './supabase-simule'
import { zonesTropPetites } from './pilotage/supabase-simule'

// La concurrence ouverte au franchisé (Joseph, 30/12/2026, migration 0070) : il suit ses concurrents et relève leurs prix
// sur son magasin, et voit les prix relevés chez les enseignes connues dans sa région et en France, sans nom de magasin.
// Données fictives uniquement ; date des tests : 27/10/2026.
const NOM = 'Annecy Test' // département 74, Auvergne-Rhône-Alpes, comme Lyon Test (69)
const fiche = `./#/magasins/${encodeURIComponent(NOM)}?vue=concurrence`
const k = (id: string, nom: string, famille: string, distance: number, extra: Record<string, unknown> = {}) => ({ id, nom, famille, enseigne: '', distance, source: 'saisie', tranche: '', notes: {}, ...extra })
const rel = (id: string, ref: string, produit: string, prix: number, prixVandB: number | null, le: string, extra: Record<string, unknown> = {}) => ({ id, ref, produit, prix, prixVandB, le, par: 'Noé MODELE', promo: false, ...extra })
const CHAMPAGNE = 'Champagne brut de grande marque 75 cl'
const config = {
  concurrents_magasins: {
    [NOM]: { rayon: 5, concurrents: [k('k1', 'Nicolas Fictif', 'reseau', 400, { enseigne: 'Nicolas', releves: [rel('r1', 'champagne', CHAMPAGNE, 36, 40, '2026-10-01')] })] },
    // Un autre magasin de la région : son nom, son prix V and B et le nom du concurrent ne doivent jamais apparaître
    'Lyon Test': { rayon: 5, concurrents: [
      k('k3', 'Nicolas Presqu’île Fictif', 'reseau', 900, { enseigne: 'Nicolas', releves: [rel('r5', 'champagne', CHAMPAGNE, 38, 44.5, '2026-09-15')] }),
      k('k4', 'Cave Lyonnaise Fictive', 'independante', 300, { releves: [rel('r6', 'champagne', CHAMPAGNE, 30, 44.5, '2026-09-15')] }),
    ] },
  },
}
// Un relevé d'une autre région (Bretagne)
const ailleurs = [{ enseigne: 'Nicolas', famille: 'reseau', dep: '35', ref: 'champagne', produit: CHAMPAGNE, prix: 42, promo: false, le: '2026-10-05' }]

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

async function connecterFranchise(page: Page, options: OptionsSimulation = {}) {
  await simulerSupabase(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] }, persister: true, config, relevesEnseignes: ailleurs, ...options })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}

test('Concurrence : le franchisé voit ses concurrents et les prix des enseignes dans sa région et en France', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await connecterFranchise(page, { ecritures })
  // Le menu ouvre la concurrence de son magasin sur place, sans renvoi vers la fiche (Joseph, 31/12/2026)
  await page.goto('./#/concurrence')
  await expect(page.getByRole('heading', { level: 1, name: 'Concurrence' })).toBeVisible()
  await expect(page).toHaveURL(/#\/concurrence$/)
  await expect(page.getByRole(isMobile ? 'list' : 'table', { name: 'Concurrents suivis' }).getByText('Nicolas Fictif')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ajouter un concurrent' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chercher les concurrents' }).or(page.getByText('Le magasin n’est pas encore placé'))).toBeVisible()
  // Prix de Nicolas : région = médiane (36 ; 38) = 37 €, France = médiane (36 ; 38 ; 42) = 38 € ; face à V and B (40 €) : −7,5 %
  const bloc = page.getByRole('region', { name: 'Prix des enseignes dans le réseau' })
  await expect(bloc.getByRole('button', { name: 'Nicolas · 3' })).toBeVisible()
  const prix = bloc.getByRole(isMobile ? 'list' : 'table', { name: 'Prix Nicolas dans le réseau' })
  await expect(prix.getByText(CHAMPAGNE)).toBeVisible()
  await expect(prix.getByText('−7,5 %')).toBeVisible()
  if (isMobile) await expect(prix.getByText('V and B 40,00 € · Auvergne-Rhône-Alpes 37,00 € (2) · France 38,00 € (3)')).toBeVisible()
  else {
    await expect(prix.getByRole('columnheader', { name: 'Auvergne-Rhône-Alpes' })).toBeVisible()
    await expect(prix.getByText('37,00 €')).toBeVisible()
    await expect(prix.getByText('38,00 €')).toBeVisible()
    await expect(prix.getByText('3 relevés')).toBeVisible()
  }
  // Jamais les autres magasins, leurs prix V and B, ni les caves indépendantes qu'ils suivent
  await expect(page.getByText('Lyon Test')).toHaveCount(0)
  await expect(page.getByText('Presqu’île')).toHaveCount(0)
  await expect(page.getByText('44,50 €')).toHaveCount(0)
  await expect(page.getByText('Cave Lyonnaise Fictive')).toHaveCount(0)
  expect(ecritures.filter((e) => e.table.startsWith('rpc/ecrire'))).toEqual([])
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Concurrence : le franchisé ajoute un concurrent et un relevé, gardés après rechargement', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await connecterFranchise(page, { ecritures })
  await page.goto(fiche)
  await page.getByRole('button', { name: 'Ajouter un concurrent' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter un concurrent' })
  await d.getByRole('textbox', { name: 'Nom', exact: true }).fill('Bar du Lac Fictif')
  await d.getByLabel('Famille').click()
  await page.getByRole('option', { name: 'Bar', exact: true }).click()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Concurrent ajouté.')).toBeVisible()
  const ecrit = ecritures.filter((e) => e.table === 'rpc/ecrire_concurrence').at(-1)
  expect((ecrit?.corps as { p_store: string }).p_store).toBe(NOM)
  // Un relevé chez Nicolas
  await page.getByRole('button', { name: 'Ajouter un relevé' }).click()
  const r = page.getByRole('dialog', { name: 'Ajouter un relevé de prix' })
  await r.getByRole('combobox', { name: 'Concurrent' }).click()
  await page.getByRole('option', { name: 'Nicolas Fictif' }).click()
  await r.getByRole('combobox', { name: 'Produit' }).click()
  await page.getByRole('option', { name: 'Gin 70 cl' }).click()
  await r.getByLabel('Prix chez Nicolas Fictif (€ TTC)').fill('27')
  await r.getByLabel('Prix V and B (€ TTC)').fill('30')
  await r.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Relevé ajouté chez Nicolas Fictif.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Bar du Lac Fictif').first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Prix des enseignes dans le réseau' }).getByRole('button', { name: 'Nicolas · 4' })).toBeVisible()
})

test('Concurrence : cachée au franchisé dans les droits, l’onglet et le menu disparaissent', async ({ page }) => {
  await connecterFranchise(page, { config: { ...config, process: { menus: { '/concurrence': ['franchise'] } } } })
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}`)
  await expect(page.getByRole('tab', { name: 'Prospection' }).or(page.getByRole('button', { name: 'Prospection' })).first()).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Concurrence' })).toHaveCount(0)
})

test('Concurrence : l’équipe voit aussi les prix des enseignes relevés ailleurs dans le réseau', async ({ page, isMobile }) => {
  await seConnecter(page, { config, relevesEnseignes: ailleurs })
  await page.goto(fiche)
  const prix = page.getByRole('region', { name: 'Prix des enseignes dans le réseau' }).getByRole(isMobile ? 'list' : 'table', { name: 'Prix Nicolas dans le réseau' })
  await expect(prix.getByText('−7,5 %')).toBeVisible()
})

// Plusieurs magasins (Joseph, 31/12/2026) : Concurrence et Prospection restent sur leur page, une puce par magasin
test('Concurrence et Prospection : avec plusieurs magasins, le franchisé choisit le magasin sur place', async ({ page }) => {
  await connecterFranchise(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM, 'Lyon Test'] } })
  await page.goto('./#/concurrence')
  const choix = page.getByRole('group', { name: 'Choisir le magasin' })
  await expect(choix.getByRole('button', { name: NOM })).toHaveAttribute('aria-pressed', 'true')
  await choix.getByRole('button', { name: 'Lyon Test' }).click()
  await expect(page).toHaveURL(/#\/concurrence\?magasin=Lyon/)
  await expect(choix.getByRole('button', { name: 'Lyon Test' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Cave Lyonnaise Fictive').first()).toBeVisible()
  await page.goto('./#/marche-exterieur')
  await expect(page.getByRole('heading', { level: 1, name: 'Prospection' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Choisir le magasin' }).getByRole('button')).toHaveCount(2)
  await expect(page.getByRole('navigation', { name: 'Étapes du plan marché extérieur' })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  expect(await zonesTropPetites(page)).toEqual([])
})
