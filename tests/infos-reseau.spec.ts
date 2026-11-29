import { expect, test, type Page } from '@playwright/test'
import { seConnecter, textesTropPetits, type CommunicationSimulee } from './supabase-simule'

// Onglet Infos réseau (Joseph, 22/10/2026) : communications et bonnes pratiques réunies, recherche et filtres communs

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const AUTRE = '00000000-0000-0000-0000-000000000009'
const ilYa = (jours: number) => new Date(Date.now() - jours * 86_400_000).toISOString()
const communications: CommunicationSimulee[] = [
  { id: 1, titre: 'Coffrets de Noël', texte: 'Arrivée le 2 novembre.', magasins: null, auteur: AUTRE, auteur_nom: 'Joseph PERREAU', auteur_role: 'directeur', cree_le: ilYa(5) },
  { id: 2, titre: 'Réunion du Sud', texte: 'Rendez-vous à Marseille.', magasins: ['Nice Test'], auteur: AUTRE, auteur_nom: 'Sam SUD', auteur_role: 'rr', cree_le: ilYa(10) },
  { id: 3, titre: 'Bilan de l’été', texte: 'Ventes en hausse.', magasins: null, auteur: AUTRE, auteur_nom: 'Joseph PERREAU', auteur_role: 'directeur', cree_le: ilYa(200) },
]
const pratiques = [
  { id: 'bp_1', magasin: 'Annecy Test', date: ilYa(3).slice(0, 10), titre: 'Dégustation du samedi', theme: 'Animation et événements', texte: 'Trois vins ouverts chaque samedi.', par: 'Hugo FICTIF', photos: [], reprises: [], jaime: [] },
  { id: 'bp_2', magasin: 'Nice Test', date: ilYa(20).slice(0, 10), titre: 'Accord mets et vins', theme: 'Vente additionnelle', texte: 'Une fiche par plat.', par: 'Sam SUD', photos: [], reprises: [], jaime: [] },
]

// Téléphone : dans le menu du compte (vague 8, 110A) ; PC : en bas du menu latéral (refonte 09/11/2026)
const telephone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 900
const infos = async (page: Page) => {
  if (!telephone(page)) {
    // Siège est replié par défaut dans le menu PC : on le déplie pour lire Animation
    const siege = page.locator('.MuiDrawer-paper').getByRole('button', { name: /^Siège/ }).filter({ visible: true }).first()
    if ((await siege.getAttribute('aria-expanded')) === 'false') await siege.click()
    return page.locator('.MuiDrawer-paper').getByRole('button', { name: /^Animation/ }).filter({ visible: true }).first()
  }
  if (!(await page.getByRole('menu').count())) await page.getByRole('button', { name: /^Mon compte/ }).click()
  return page.getByRole('menuitem', { name: /^Animation/ })
}
const ouvrir = async (page: Page) => {
  await (await infos(page)).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Animation' })).toBeVisible()
}
const titres = (page: Page, section: string) => page.getByRole('region', { name: section }).getByRole('article')

test('communications et bonnes pratiques réunies, filtrées ensemble', async ({ page, isMobile }, info) => {
  await seConnecter(page, { communications, config: { bonnes_pratiques: pratiques } })
  await ouvrir(page)
  // Vague 5 (45A) : un onglet par partie, sur PC comme sur téléphone ; les filtres restent d'un onglet à l'autre
  const voir = async (section: 'Communications' | 'Bonnes pratiques') => {
    await page.getByRole('tab', { name: section }).click()
  }
  await voir('Communications')
  await expect(titres(page, 'Communications')).toHaveCount(3)
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-infos-reseau.png` })

  // Recherche commune
  await page.getByRole('textbox', { name: /Rechercher une communication/ }).fill('noel')
  await expect(titres(page, 'Communications')).toHaveText([/Coffrets de Noël/])
  await page.getByRole('textbox', { name: /Rechercher une communication/ }).fill('')

  // Période : les 3 derniers mois écartent le bilan de l'été
  if (isMobile) await page.getByRole('button', { name: /^Filtres/ }).click()
  await page.getByRole('button', { name: 'Filtre Période' }).click()
  await page.getByRole('menuitem', { name: /3 derniers mois/ }).click()
  await expect(titres(page, 'Communications')).toHaveCount(2)

  // Magasin : Nice garde les communications à tout le réseau et la sienne, et sa bonne pratique
  await page.getByRole('button', { name: 'Filtre Magasin' }).click()
  await page.getByRole('menuitem', { name: /^Nice Test/ }).click()
  await page.keyboard.press('Escape')
  await expect(titres(page, 'Communications')).toHaveCount(2)
  await voir('Bonnes pratiques')
  await expect(titres(page, 'Bonnes pratiques')).toHaveText([/Accord mets et vins/])
})

test('le picto compte les communications et bonnes pratiques pas encore vues, puis retombe à zéro', async ({ page, isMobile }, info) => {
  // Appareil où l'onglet a déjà été ouvert, avant ces publications
  // Date calculée côté test : l'horloge des tests (tests/horloge.ts) vaut aussi pour la page
  await page.addInitScript((vu: string) => {
    if (sessionStorage.getItem('pose')) return
    localStorage.setItem('vandb-reseau-vu', vu)
    localStorage.setItem('vandb-pratiques-vues', JSON.stringify(['bp_2']))
    sessionStorage.setItem('pose', '1')
  }, new Date(Date.now() - 7 * 86_400_000).toISOString())
  await seConnecter(page, { communications, config: { bonnes_pratiques: pratiques } })
  // Coffrets de Noël (5 jours) et Dégustation du samedi
  // Téléphone : un point rouge sur le compte signale les nouveautés
  if (isMobile) await expect(page.getByRole('button', { name: 'Mon compte : 2 actualités à lire' })).toBeVisible()
  await expect(await infos(page)).toHaveAccessibleName('Animation : 2 nouveautés')
  if (isMobile) expect((await (await infos(page)).boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await page.screenshot({ path: `captures/${info.project.name}-infos-picto.png`, clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: 120 } })
  await ouvrir(page)
  await expect(await infos(page)).toHaveAccessibleName('Animation')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(await infos(page)).toHaveAccessibleName('Animation')
})

test('le franchisé n’a pas l’onglet Infos réseau', async ({ page }) => {
  await seConnecter(page, { appMetadata: { role: 'franchise' }, acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] }, espace: {} })
  // Pas de picto « Infos réseau » hors de son menu (son entrée de menu reste, Joseph 23/10/2026)
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  expect(await page.evaluate(() => [...document.querySelectorAll('button[aria-label^="Bonnes pratiques"]')].filter((b) => !b.closest('nav') && (b as HTMLElement).offsetParent).length)).toBe(0)
  // Choix 217 (15/11/2026) : sa page s'appelle « Bonnes pratiques »
  await page.goto('./#/infos')
  await expect(page.getByRole('heading', { level: 1, name: 'Bonnes pratiques' })).toBeVisible()
})
