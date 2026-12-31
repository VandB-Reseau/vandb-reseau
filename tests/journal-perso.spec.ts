import { expect, test, type Page } from '@playwright/test'
import { PNG, seConnecter, textesTropPetits, type Ecriture } from './supabase-simule'
import { zonesTropPetites } from './pilotage/supabase-simule'

// Mon journal (Joseph, 30/12/2026, migration 0071) : les magasins où le Directeur est passé, la date, un commentaire ;
// ceux pas encore vus ; la carte les distingue. Rien pour le reste de l'équipe. Données fictives (date des tests : 27/10/2026).

const passages = () => [
  { id: 1, store_name: 'Lyon Test', vu_le: '2026-09-12', commentaire: 'Belle équipe, vitrine à revoir.' },
  { id: 2, store_name: 'Lyon Test', vu_le: '2026-03-02', commentaire: 'Premier passage.' },
]

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

async function lisible(page: Page, isMobile: boolean) {
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
}

test('Mon journal : magasins vus et pas encore vus, noter un passage', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, journalPerso: passages() })
  await page.goto('./#/journal')
  await expect(page.getByRole('heading', { level: 1, name: 'Mon journal' })).toBeVisible()
  await expect(page.getByText(/^1 magasin vu sur \d+ · \d+ pas encore vus$/)).toBeVisible()
  // Lyon : dernier passage et son commentaire, deux passages
  const lyon = isMobile ? page.getByRole('listitem').filter({ hasText: 'Lyon Test' }) : page.getByRole('row').filter({ hasText: 'Lyon Test' })
  await expect(lyon).toContainText('12 sept. 2026')
  await expect(lyon).toContainText('Belle équipe, vitrine à revoir.')
  await lisible(page, isMobile)

  // Pas encore vus : Lyon n'y est plus, Nantes y est
  if (isMobile) await page.getByRole('button', { name: 'Filtres' }).click()
  await page.getByRole('button', { name: /^Pas encore vus · \d+$/ }).click()
  await expect(page.getByText('Lyon Test')).toHaveCount(0)
  const nantes = isMobile ? page.getByRole('listitem').filter({ hasText: 'Nantes Test' }) : page.getByRole('row').filter({ hasText: 'Nantes Test' })
  await expect(nantes).toContainText('Pas encore vu')

  // Noter un passage à Nantes depuis sa ligne : date du jour proposée
  await nantes.click()
  const fenetre = page.getByRole('dialog', { name: 'Passage à Nantes Test' })
  await expect(fenetre.getByLabel('Vu le')).toHaveValue('2026-10-27')
  await fenetre.getByLabel('Commentaire').fill('Magasin calme, accueil soigné.')
  await lisible(page, isMobile)
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Passage noté dans ton journal.')).toBeVisible()
  const ecrit = ecritures.find((e) => e.table === 'journal_perso' && e.methode === 'POST')
  expect(ecrit?.corps).toMatchObject({ store_name: 'Nantes Test', vu_le: '2026-10-27', commentaire: 'Magasin calme, accueil soigné.' })
  await expect(page.getByText('Nantes Test')).toHaveCount(0)
})

test('Mon journal : les anciens passages d’un magasin se relisent et se modifient', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, journalPerso: passages() })
  await page.goto('./#/journal')
  await (isMobile ? page.getByRole('listitem').filter({ hasText: 'Lyon Test' }) : page.getByRole('button', { name: 'Noter un passage à Lyon Test' })).click()
  const fenetre = page.getByRole('dialog')
  await expect(fenetre.getByRole('list', { name: 'Passages déjà notés' })).toContainText('Premier passage.')
  await fenetre.getByRole('button', { name: 'Modifier le passage du 2 mars 2026' }).click()
  await expect(page.getByRole('dialog', { name: 'Passage du 2 mars 2026' })).toBeVisible()
  await fenetre.getByLabel('Commentaire').fill('Premier passage, ouverture récente.')
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Passage modifié.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'journal_perso' && e.methode === 'PATCH')?.filtre).toContain('id=eq.2')
})

test('Mon journal : photos jointes à un passage, gardées dans le seau du journal', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  const liste = passages()
  Object.assign(liste[1], { photos: [{ chemin: '00000000-0000-0000-0000-000000000001/2026-03/ancienne.jpg', taille: 2000 }] })
  await seConnecter(page, { ecritures, journalPerso: liste })
  await page.goto('./#/journal')
  // Le nombre de photos du magasin se voit dans la liste
  const lyon = isMobile ? page.getByRole('listitem').filter({ hasText: 'Lyon Test' }) : page.getByRole('row').filter({ hasText: 'Lyon Test' })
  await expect(lyon.getByLabel('1 photo')).toBeVisible()
  await (isMobile ? lyon : page.getByRole('button', { name: 'Noter un passage à Lyon Test' })).click()
  const fenetre = page.getByRole('dialog')
  await expect(fenetre.getByRole('list', { name: 'Passages déjà notés' }).getByRole('img', { name: 'Photo 1' })).toBeVisible()
  // La photo s'ouvre en grand par-dessus la page, sans nouvel onglet ; Échap ou la croix la referment, la fenêtre reste
  const onglets = page.context().pages().length
  await fenetre.getByRole('list', { name: 'Passages déjà notés' }).getByRole('button', { name: 'Voir la photo 1 en grand' }).click()
  const grande = page.getByRole('dialog', { name: 'Photo 1' })
  await expect(grande.getByRole('img', { name: 'Photo 1' })).toBeVisible()
  expect(page.context().pages()).toHaveLength(onglets)
  await page.keyboard.press('Escape')
  await expect(grande).toHaveCount(0)
  await expect(fenetre.getByRole('button', { name: 'Ajouter des photos' })).toBeVisible()
  await fenetre.getByRole('button', { name: 'Voir la photo 1 en grand' }).click()
  const croix = page.getByRole('button', { name: 'Fermer la photo' })
  expect((await croix.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  await croix.click()
  await expect(grande).toHaveCount(0)
  await expect(fenetre).toBeVisible()

  // Nouveau passage avec deux photos, l'une retirée avant d'enregistrer
  await fenetre.getByRole('button', { name: 'Ajouter des photos' }).click()
  const image = (name: string) => ({ name, mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') })
  await fenetre.getByTestId('photos-journal').setInputFiles([image('vitrine.png'), image('cave.png')])
  const zone = fenetre.getByRole('region', { name: 'Photos du passage' })
  await expect(zone.getByRole('img')).toHaveCount(2)
  await lisible(page, isMobile)
  await zone.getByRole('button', { name: 'Retirer la photo 2' }).click()
  await expect(zone.getByRole('img')).toHaveCount(1)
  await fenetre.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Passage noté dans ton journal.')).toBeVisible()
  const envois = ecritures.filter((e) => e.table === 'storage' && e.methode === 'POST' && !e.filtre.startsWith('sign/'))
  expect(envois).toHaveLength(2)
  for (const e of envois) expect(e.filtre).toMatch(/^journal\/00000000-0000-0000-0000-000000000001\/\d{4}-\d{2}\/.+\.jpg$/)
  const ecrit = ecritures.find((e) => e.table === 'journal_perso' && e.methode === 'POST')
  const photos = (ecrit?.corps as { photos: { chemin: string }[] }).photos
  expect(photos).toHaveLength(1)
  expect(envois.map((e) => e.filtre.replace(/^journal\//, ''))).toContain(photos[0].chemin)
  // La photo retirée avant d'enregistrer est effacée du seau
  await expect.poll(() => ecritures.filter((e) => e.table === 'storage' && e.methode === 'DELETE').length).toBe(1)
  const efface = ecritures.find((e) => e.table === 'storage' && e.methode === 'DELETE')
  expect(efface?.filtre).toBe('journal')
  expect((efface?.corps as { prefixes: string[] }).prefixes).toHaveLength(1)
  expect((efface?.corps as { prefixes: string[] }).prefixes[0]).not.toBe(photos[0].chemin)
})

test('Mon journal : la carte montre les magasins vus et pas encore vus', async ({ page, isMobile }) => {
  await seConnecter(page, { journalPerso: passages() })
  await page.goto('./#/magasins?vue=carte')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  if (isMobile) await page.getByRole('button', { name: 'Affichage de la carte' }).click()
  const bouton = isMobile ? page.getByRole('menuitemcheckbox', { name: 'Magasins que j’ai vus' }) : page.getByRole('button', { name: 'Magasins que j’ai vus' })
  await bouton.click()
  if (isMobile) await page.keyboard.press('Escape')
  const legende = page.getByLabel('Légende de la carte')
  await expect(legende).toContainText('Vus · 1')
  await expect(legende).toContainText(/Pas encore vus · \d+/)
  // Vus en bulle pleine, pas vus en bulle vide, zones colorées retirées (Joseph 31/12/2026)
  await expect(page.locator('.leaflet-zones-coachs-pane path, .leaflet-zones-rr-pane path')).toHaveCount(0)
  await expect(page.locator('.picto-magasin path[fill="#ffffff"]').first()).toBeAttached()
  await page.getByRole('button', { name: 'Lyon Test' }).first().click()
  await expect(page.locator('.leaflet-popup')).toContainText('Vu le 12 sept. 2026')
  // Nom du franchisé (ou des associés) dans la bulle (Joseph 31/12/2026)
  await page.getByRole('button', { name: 'Nice Test' }).first().click()
  await expect(page.locator('.leaflet-popup').last()).toContainText('Franchisé : Responsable surchargé')
  // Pastilles de la carte : petites par nature (comme sur la carte des Magasins), seuls les textes se contrôlent
  expect(await textesTropPetits(page)).toEqual([])
})

test('Mon journal : ni dans le menu, ni à son adresse pour un Coach', async ({ page, isMobile }) => {
  await seConnecter(page, { journalPerso: passages(), appMetadata: { role: 'coach', coach: 'Noé MODELE' } })
  if (!isMobile) await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Mon journal' })).toHaveCount(0)
  await page.goto('./#/journal')
  await expect(page.getByRole('heading', { level: 1, name: /^Accueil$|Bonjour|Bonsoir/ })).toBeVisible()
  await page.goto('./#/magasins?vue=carte')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Magasins que j’ai vus' })).toHaveCount(0)
})

test('Mon journal : entrée du menu du Directeur', async ({ page, isMobile }) => {
  await seConnecter(page, { journalPerso: [] })
  if (isMobile) {
    await page.goto('./#/journal')
    await expect(page.getByRole('heading', { level: 1, name: 'Mon journal' })).toBeVisible()
  } else {
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Mon journal' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Mon journal' })).toBeVisible()
  }
  await expect(page.getByText(/^0 magasin vu sur \d+/)).toBeVisible()
})
