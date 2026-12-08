import { expect, test, type Page } from '@playwright/test'
import { ouvrirInfosMagasin, seConnecter, textesTropPetits, type Ecriture } from './supabase-simule'
import { magasinsFictifs, visitesFictives } from './donnees-fictives'

// Sprint 27 (Joseph, 26/10/2026) : S1 listes de tâches en puces, S3 même nombre de magasins partout,
// F3 concurrents à 2 km (retirés le 08/12/2026), F4 le mot du franchisé avant une visite

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const jour = (decalage = 0) => { const d = new Date(); d.setDate(d.getDate() + decalage); return d.toLocaleDateString('sv-SE') }
const NOE = { appMetadata: { role: 'coach', coach: 'Noé MODELE' } }

async function avecVisites(page: Page, ajout: Record<string, unknown>[]) {
  const visites = [...visitesFictives, ...ajout]
  await page.route('https://supabase.test/rest/v1/visits**', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: visites }) : r.fallback()))
}

const suiviEcrit = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => x.methode === 'SUIVI' && (x.corps as { key: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}

test('S1 : les listes de tâches sont des puces avec leur nombre, ouverture sur une liste qui a du contenu', async ({ page, isMobile }, info) => {
  await seConnecter(page)
  await page.goto('./#/taches')
  const vues = page.getByRole('tablist', { name: 'Liste de tâches' })
  for (const v of [/^Mes tâches · \d+$/, /^Franchisés · \d+$/]) await expect(vues.getByRole('tab', { name: v })).toBeVisible()
  for (const b of await vues.getByRole('tab').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  // Le Directeur n'a rien à faire à son nom : la liste des franchisés s'ouvre
  await expect(vues.getByRole('tab', { name: /^Mes tâches · 0$/ })).toBeVisible()
  await expect(vues.getByRole('tab', { name: /^Franchisés/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('list', { name: 'Tâches à faire' })).toContainText('Refaire la vitrine')
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-s27-taches-puces.png` })
  // Liste d'un membre de l'équipe (onglet « Une personne », sur PC ; derrière « Plus » sur téléphone)
  if (!isMobile) {
    await vues.getByRole('tab', { name: 'Une personne' }).click()
    await page.getByRole('combobox', { name: 'Personne' }).click()
    await page.getByRole('option', { name: 'Noé MODELE', exact: true }).click()
    await expect(page.getByText('Tâches de Noé MODELE', { exact: true })).toBeVisible()
    await expect(vues.getByRole('tab', { name: 'Une personne' })).toHaveAttribute('aria-selected', 'true')
  }
  // Retour à sa liste, même vide
  await vues.getByRole('tab', { name: /^Mes tâches/ }).click()
  await expect(page.getByText('Tâches de Noé MODELE', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tâches')
})

test('S1 : une liste demandée par lien reste ouverte', async ({ page }) => {
  await seConnecter(page)
  await page.goto('./#/taches?de=No%C3%A9%20MODELE')
  await expect(page.getByText('Tâches de Noé MODELE', { exact: true })).toBeVisible()
})

test('S3 : le même nombre de magasins ouverts sur la liste et la santé du parc', async ({ page }) => {
  await seConnecter(page)
  await page.goto('./#/magasins')
  const sousTitre = page.getByText(/^\d+ ouverts · \d+ à venir$/)
  await expect(sousTitre).toBeVisible()
  const ouverts = /^(\d+) ouverts/.exec((await sousTitre.textContent())!)![1]
  await page.goto('./#/plus/sante')
  await expect(page.getByText(new RegExp(`classés? sur ${ouverts} ouverts$`))).toBeVisible()
})

// 08/12/2026 (Joseph) : le bloc « Concurrents à 2 km » ne fonctionnait pas, il est retiré de la fiche et de la préparation de visite
test('F3 : plus de bloc « Concurrents à 2 km » sur la fiche magasin', async ({ page }) => {
  let appels = 0
  page.on('request', (r) => { if (/overpass/.test(r.url())) appels++ })
  await seConnecter(page)
  await page.goto('./#/magasins/Lyon%20Test')
  await ouvrirInfosMagasin(page)
  await expect(page.getByRole('heading', { name: 'Équipe', exact: true })).toBeVisible()
  await expect(page.getByText('Concurrents à 2 km')).toHaveCount(0)
  expect(appels).toBe(0)
})

test('F4 : le franchisé écrit son mot avant la visite prévue', async ({ page }, info) => {
  const ecritures: Ecriture[] = []
  const visite = { id: 51, store: 'Annecy Test', visit_date: jour(5), type: 'terrain', visitor: 'Hugo FICTIF', signed_required: false, docs: [], prevue: true }
  await seConnecter(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] }, espace: { visites: [visite] }, ecritures })
  const bloc = page.getByRole('region', { name: 'Avant la visite' })
  await expect(bloc).toContainText('Hugo FICTIF')
  await bloc.getByRole('button', { name: 'Écrire mon mot' }).click()
  const d = page.getByRole('dialog').last()
  await d.getByLabel('Ce qui marche', { exact: true }).fill('Les dégustations du samedi')
  await d.getByLabel('Ce qui bloque', { exact: true }).fill('Livraisons en retard')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Ton mot est envoyé à l’équipe.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'rpc/ecrire_mot_franchise')!.corps).toEqual({ p_store: 'Annecy Test', p_visite: 51, p_marche: 'Les dégustations du samedi', p_bloque: 'Livraisons en retard', p_besoin: '' })
  await expect(bloc).toContainText('Livraisons en retard')
  await expect(bloc.getByRole('button', { name: 'Modifier mon mot' })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-s27-mot-franchise.png` })
})

test('F4 : pas de mot pour une visite passée', async ({ page }) => {
  await seConnecter(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] }, espace: { visites: [{ id: 52, store: 'Annecy Test', visit_date: jour(-5), type: 'terrain', visitor: 'Hugo FICTIF', docs: [] }] } })
  // 349 (18/11/2026) : « Mes tâches » disparaît quand il n'y a rien à faire ; on attend l'accueil
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Avant la visite' })).toHaveCount(0)
})

test('F4 : l’équipe lit le mot du franchisé avant la visite', async ({ page }, info) => {
  const mot = { visite: 99, date: jour(3), marche: 'Le corner épicerie démarre bien', bloque: '', besoin: 'Un point sur les commandes de Noël', par: 'Franchisé Lyon', le: `${jour()}T09:00:00Z` }
  await seConnecter(page, { ...NOE, config: { mots_franchise: { 'Lyon Test': [mot] } } })
  await avecVisites(page, [{ id: 99, store: 'Lyon Test', visit_date: jour(3), type: 'terrain', visitor: 'Noé MODELE', docs: [], prevue: true }])
  await page.goto('./#/magasins/Lyon%20Test/preparer')
  await page.reload()
  const bloc = page.getByRole('region', { name: 'Le mot du franchisé' })
  await expect(bloc).toContainText('Le corner épicerie démarre bien')
  await expect(bloc).toContainText('Un point sur les commandes de Noël')
  await expect(bloc).toContainText('Franchisé Lyon')
  await expect(bloc).not.toContainText('Ce qui bloque')
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-s27-mot-fiche-avant-visite.png` })
  // Signalé dans la semaine du Coach
  await page.goto('./#/visites?vue=semaine')
  await expect(page.getByText(/mot du franchisé reçu/).first()).toBeVisible()
})
