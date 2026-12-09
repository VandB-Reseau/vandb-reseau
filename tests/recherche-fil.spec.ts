import { expect, test, type Page } from '@playwright/test'
import { seConnecter, textesTropPetits, type CommunicationSimulee } from './supabase-simule'
import { zonesTropPetites } from './pilotage/supabase-simule'

// Recherche par mots-clés dans le fil d'actualité de l'Accueil (Joseph, 09/12/2026) : communications, campagnes, bonnes
// pratiques, comptes rendus ; sur tout l'historique, sans tenir compte des accents ; chacun ne retrouve que ce qu'il voit

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

const DIRECTION = '00000000-0000-0000-0000-0000000000dd'
const PAUL = { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test', 'Rennes Test'] }
const com = (id: number, titre: string, texte: string, cree_le: string, magasins: string[] | null = null): CommunicationSimulee =>
  ({ id, titre, texte, magasins, auteur: DIRECTION, auteur_nom: 'Dominique DIRECTION', auteur_role: 'directeur', cree_le })
const communications = () => [
  com(1, 'Opération bières de Noël', 'Les fûts arrivent la semaine prochaine.', '2026-10-20T09:00:00Z'),
  // Plus de huit mois : hors du fil affiché, retrouvée par la recherche
  com(2, 'Rappel sur les vitrines d’été', 'Les vitrines se changent le 1er juin.', '2026-02-10T09:00:00Z'),
  com(3, 'Note réservée à Lyon', 'Vitrine de Lyon à refaire.', '2026-10-21T09:00:00Z', ['Magasin Ailleurs']),
]

async function rechercher(page: Page, isMobile: boolean, texte: string) {
  const fil = page.getByRole('region', { name: 'Actualités' })
  if (isMobile && !(await fil.getByRole('textbox', { name: 'Rechercher dans les actualités' }).isVisible())) await fil.getByRole('button', { name: 'Rechercher dans les actualités' }).click()
  await fil.getByRole('textbox', { name: 'Rechercher dans les actualités' }).fill(texte)
  return fil
}

test('l’équipe retrouve une communication ancienne par un mot-clé, sans accent ; rien ne correspond, puis effacer', async ({ page, isMobile }) => {
  await seConnecter(page, { communications: communications() })
  await page.goto('./#/')
  const fil = page.getByRole('region', { name: 'Actualités' })
  await expect(fil.getByRole('article', { name: 'Opération bières de Noël' })).toBeVisible()
  await expect(fil.getByRole('article', { name: 'Rappel sur les vitrines d’été' })).toHaveCount(0)
  await rechercher(page, isMobile, 'VITRINES ete')
  await expect(fil.getByRole('article', { name: 'Rappel sur les vitrines d’été' })).toBeVisible()
  await expect(fil.getByRole('article', { name: 'Opération bières de Noël' })).toHaveCount(0)
  await expect(fil.getByRole('status')).toHaveText('1 publication pour « VITRINES ete »')
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await rechercher(page, isMobile, 'introuvable')
  await expect(fil.getByText('Rien ne correspond')).toBeVisible()
  await fil.getByRole('button', { name: 'Effacer la recherche' }).click()
  await expect(fil.getByRole('article', { name: 'Opération bières de Noël' })).toBeVisible()
})

test('le franchisé cherche dans son fil, sans retrouver ce qui ne le concerne pas', async ({ page, isMobile }) => {
  await seConnecter(page, { acces: PAUL, communications: communications() })
  await page.goto('./#/')
  const fil = await rechercher(page, isMobile, 'vitrine')
  await expect(fil.getByRole('article', { name: 'Rappel sur les vitrines d’été' })).toBeVisible()
  await expect(fil.getByRole('article', { name: 'Note réservée à Lyon' })).toHaveCount(0)
})
