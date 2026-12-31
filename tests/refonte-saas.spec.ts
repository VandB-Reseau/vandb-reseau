import { expect, test, type Page } from '@playwright/test'
import { deplierPoint, COMPTE, simulerSupabase, textesTropPetits } from './supabase-simule'
import { magasinFictif } from './pilotage/donnees-fictives'
import { simulerPilotage, zonesTropPetites, type MagasinSimule, type TicketsSimules, type VenteSimulee } from './pilotage/supabase-simule'

// Refonte façon SaaS (Joseph, 09/11/2026 : 1A 2A 3A 4A 5A 6A 7A 8C 9A) : menu clair en quatre rubriques sans barre noire,
// fiche à cinq onglets et deux niveaux au plus, tableau des magasins avec aperçu sur PC (lignes sur téléphone), période des
// chiffres en tête de l'accueil, actualités visibles dès l'arrivée, style sobre hors des écrans qui communiquent,
// recherche Ctrl K qui crée, fenêtres de saisie en panneau à droite. Données fictives uniquement.

const M = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: M, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const mois = (a: number, m: number) => `${a}-${String(m).padStart(2, '0')}-01`
const reel: VenteSimulee[] = []
const tickets: TicketsSimules[] = []
for (const a of [2025, 2026]) for (let m = 1; m <= (a === 2026 ? 9 : 12); m++) {
  reel.push({ store_name: M, mois: mois(a, m), univers: 'cave', famille: 'Vin', ca_ht: 30_000 + m * 1_000, ca_ttc: 36_000 + m * 1_200, marge_ht: 11_000 + m * 300 })
  tickets.push({ store_name: M, mois: mois(a, m), univers: 'cave', tickets: 1_500 + m * 10 })
}

async function connecter(page: Page) {
  await simulerSupabase(page, {})
  await simulerPilotage(page, { magasins, reel, tickets })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
}
const fiche = (suite = '') => `./#/magasins/${encodeURIComponent(M)}${suite}`

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('PC : menu clair en quatre rubriques, tête noire ; téléphone : barre du haut noire (Joseph, 14/11/2026) et barre du bas inchangée', async ({ page, isMobile }, info) => {
  await connecter(page)
  if (isMobile) {
    const fond = await page.getByRole('banner').evaluate((e) => getComputedStyle(e).backgroundColor)
    expect(fond).toBe('rgb(0, 0, 0)')
    await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button')).toHaveText(['Accueil', 'Magasins', /Visites$/, /Carnet$/, /Tâches$/])
    expect(await zonesTropPetites(page)).toEqual([])
  } else {
    await expect(page.getByRole('banner')).toHaveCount(0)
    const menu = page.getByRole('navigation', { name: 'Navigation principale' })
    for (const r of ['Mon travail', 'Réseau', 'Performance', 'Siège']) await expect(menu.getByText(r, { exact: true })).toBeVisible()
    // 29/11/2026 : Siège et Réglages repliés, ouverts d'un clic
    for (const r of [/^Siège/, /^Réglages/]) await menu.getByRole('button', { name: r }).click()
    await expect(menu.getByRole('button')).toHaveText(['Accueil', /^Tâches/, 'Agenda', 'Mon journal', 'Magasins', 'Santé du parc', /Visites/, /Carnet/, 'Chiffres', 'Pilotage', 'Budget prévisionnel', 'Simulateurs', 'Gamme', 'Prospection', 'Concurrence', 'Siège', /^Animation/, /^Demandes/, 'Réglages', 'Équipe', 'Paramètres', 'Utilisateurs'])
    // Choix 213 (15/11/2026) : Actualités et Campagnes réunies dans Animation ; l'ancienne adresse y mène
    await expect(menu.getByRole('button', { name: 'Campagnes' })).toHaveCount(0)
    await page.goto('./#/animation')
    await expect(page.getByRole('tab', { name: 'Communications' })).toHaveAttribute('aria-selected', 'true')
    await expect(menu.getByRole('button', { name: /^Animation/ })).toHaveAttribute('aria-current', 'page')
  }
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-refonte-coquille.png` })
})

test('PC : Ctrl K place le curseur dans la recherche, qui propose de créer et ouvre la saisie en panneau à droite', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'raccourci clavier et panneau latéral : PC')
  await connecter(page)
  const champ = page.getByRole('combobox', { name: 'Recherche globale' })
  // Le raccourci s'écoute une fois le menu affiché : on attend le champ avant d'appuyer (course vue sur la CI)
  await expect(champ).toBeVisible()
  await page.keyboard.press('Control+k')
  await expect(champ).toBeFocused()
  await champ.fill('Annecy')
  const action = page.getByRole('option', { name: `Saisir une visite à ${M}` })
  await expect(action).toBeVisible()
  await action.click()
  const fenetre = page.getByRole('dialog', { name: 'Saisir une visite' })
  await expect(fenetre).toBeVisible()
  // Panneau collé au bord droit, sur toute la hauteur
  const b = (await fenetre.boundingBox())!
  // Bord droit de la zone d'affichage (hors gouttière de la barre de défilement, réservée par la page)
  const largeur = await page.locator('.MuiDialog-root').evaluate((e) => e.getBoundingClientRect().right)
  expect(Math.abs(b.x + b.width - largeur)).toBeLessThanOrEqual(2)
  expect(b.height).toBeGreaterThan(page.viewportSize()!.height - 4)
  await page.screenshot({ path: `captures/${info.project.name}-refonte-panneau.png` })
})

test('la fiche du magasin tient en cinq onglets et deux niveaux ; le suivi, la santé et les saisies sont dans Chiffres', async ({ page, isMobile }, info) => {
  await connecter(page)
  await page.goto(fiche())
  const onglets = page.getByRole('tablist', { name: `Rubriques de ${M}` })
  if (!isMobile) await expect(onglets.getByRole('tab')).toHaveText(['Vue d’ensemble', /^Carnet/, 'Tâches', 'Chiffres', 'Budget', 'Marché extérieur', 'Prospection', 'Concurrence', 'Nine box', 'Équipements', 'Historique'])
  // Activité : un seul fil, filtré par des puces (vague 3, 23A)
  await page.goto(fiche('?vue=visites'))
  const filtres = page.getByRole('group', { name: 'Filtrer l’activité' })
  await expect(filtres.getByRole('button')).toHaveText(['Tout', 'Visites', 'Tâches', 'Notes et journal'])
  await expect(filtres.getByRole('button', { name: 'Visites' })).toHaveAttribute('aria-pressed', 'true')
  // Chiffres : une seule sous-navigation
  await page.goto(fiche('?vue=chiffres'))
  const parties = page.getByRole('tablist', { name: 'Parties des chiffres' })
  await expect(parties.getByRole('tab', { name: 'Vue d’ensemble' })).toHaveAttribute('aria-selected', 'true')
  // Vague 6 (76A) : cinq puces, la santé dans l'Analyse
  await expect(parties.getByRole('tab')).toHaveText(['Vue d’ensemble', 'Mois par mois', 'Frais de personnel', 'Comptes et trésorerie', /^Atterrissage/, 'Analyse'])
  await expect(page.getByRole('tablist', { name: 'Espaces du magasin' })).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-refonte-chiffres.png` })
  // Ancien lien vers la santé : l'onglet Nine box (Joseph, 13/11/2026)
  await page.goto(fiche('?vue=sante'))
  await expect(page.getByRole('heading', { name: 'Santé', exact: true })).toBeVisible()
  // Saisies : depuis l'onglet Chiffres
  await page.goto(fiche('?vue=chiffres'))
  // Saisies : la liste de la clôture du mois, pas un troisième rang d'onglets (vague 2, 12A)
  await page.getByRole('navigation', { name: 'Pages du magasin' }).getByRole('button', { name: /^Clôturer / }).click()
  await expect(page.getByRole('region', { name: 'Clôture du mois' }).getByRole('list').getByRole('button')).toHaveText([/^Réel du mois/, /^Stock de fin de mois/, /^Frais de personnel du mois/, /^Frais \d{4}/])
  // Ancien lien vers une partie du suivi depuis Budget : l'onglet Chiffres
  await page.goto(fiche('?vue=budget&partie=mois'))
  await expect(page).toHaveURL(/vue=chiffres/)
  // Budget : seulement les étapes du budget
  await page.goto(fiche('?vue=budget'))
  await expect(page.getByRole('tablist', { name: /Étapes du budget/ })).toBeVisible()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('PC : les magasins en tableau, une ligne ouvre l’aperçu ; téléphone : les lignes restent', async ({ page, isMobile }, info) => {
  await connecter(page)
  await page.goto('./#/magasins')
  if (isMobile) {
    await expect(page.getByRole('table', { name: 'Tableau des magasins' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Annecy Test/ }).first()).toBeVisible()
    expect(await zonesTropPetites(page)).toEqual([])
    await page.screenshot({ path: `captures/${info.project.name}-refonte-magasins.png` })
    return
  }
  const tableau = page.getByRole('table', { name: 'Tableau des magasins' })
  await expect(tableau).toBeVisible()
  await expect(tableau.getByRole('columnheader')).toContainText(['Magasin', 'CA du mois', 'vs N-1', 'Nine box', 'Dernière visite', 'Tâches'])
  // Plus de lignes qu'avant à l'écran (9 avant la refonte) : au moins 11 magasins visibles sans défiler
  // (12 avant les onglets Magasins / Évolution du parc, Joseph 29/12/2026)
  // 321 (18/11/2026) : les magasins sans chiffres sont repliés en bas
  await page.getByRole('button', { name: /^Afficher les \d+ sans chiffres$/ }).click()
  const visibles = await tableau.locator('tbody tr').evaluateAll((l) => l.filter((r) => r.getBoundingClientRect().bottom <= window.innerHeight).length)
  expect(visibles).toBeGreaterThanOrEqual(11)
  await expect(page.getByRole('group', { name: 'Vues enregistrées' }).getByRole('button', { name: /^Tous/ })).toHaveAttribute('aria-pressed', 'true')
  await tableau.getByRole('row').filter({ hasText: M }).getByRole('cell').nth(5).click()
  const apercu = page.getByRole('complementary', { name: `Aperçu de ${M}` })
  await expect(apercu).toBeVisible()
  await expect(apercu.getByRole('button', { name: 'Ouvrir la fiche' })).toBeVisible()
  await page.screenshot({ path: `captures/${info.project.name}-refonte-magasins.png` })
  await page.getByRole('group', { name: 'Vues enregistrées' }).getByRole('button', { name: /^À voir/ }).click()
  await expect(page).toHaveURL(/alerte=visite/)
  await apercu.getByRole('button', { name: 'Ouvrir la fiche' }).click()
  await expect(page).toHaveURL(new RegExp(`/magasins/${encodeURIComponent(M)}`))
})

// 429 (25/11/2026) : plus de chiffre d'affaires ni de période sur l'accueil
test('accueil : sans chiffre d’affaires ni période, actualités visibles dès l’arrivée sur PC ; style de la charte gardé sur l’accueil seulement', async ({ page, isMobile }, info) => {
  await connecter(page)
  await deplierPoint(page)
  await expect(page.getByRole('link', { name: /^CA de / })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Période des chiffres' })).toHaveCount(0)
  if (!isMobile) {
    const actualites = page.getByRole('region', { name: 'Actualités' })
    const b = (await actualites.boundingBox())!
    expect(b.y).toBeLessThan(page.viewportSize()!.height / 2)
  }
  if (isMobile) await page.getByRole('dialog', { name: 'Mon point du jour' }).getByRole('button', { name: 'Fermer' }).click()
  // Vague 5 (52A) : l'accueil reprend la casse normale des autres écrans
  const casse = () => page.getByRole('heading', { level: 1 }).first().evaluate((e) => getComputedStyle(e).textTransform)
  expect(await casse()).toBe('none')
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-refonte-accueil.png` })
  await page.goto('./#/magasins')
  await expect(page.getByRole('heading', { level: 1, name: 'Magasins' })).toBeVisible()
  expect(await casse()).toBe('none')
  // Fiche : titre de section sobre, sans cartouche noir
  await page.goto(fiche())
  const fond = await page.getByRole('heading', { name: 'À faire', exact: true }).evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(fond).toBe('rgba(0, 0, 0, 0)')
})
