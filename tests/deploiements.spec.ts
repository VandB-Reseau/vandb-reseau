import { expect, test, type Page } from '@playwright/test'
import { seConnecter, type Ecriture, type OptionsSimulation } from './supabase-simule'

// Suivi des déploiements (Joseph, 07/12/2026) : page du menu, chantiers avec magasins concernés, étapes datées, porteur,
// retards, tâches du magasin, cloche, planning, impact, et lecture par le franchisé des chantiers partagés (0057)
test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const options = [{ libelle: 'Fait', ton: 'positif' }, { libelle: 'En cours', ton: 'partiel' }, { libelle: 'Pas commencé', ton: 'negatif' }]
const etapes = [{ id: 'e1', libelle: 'Devis signé' }, { id: 'e2', libelle: 'Travaux' }, { id: 'e3', libelle: 'Formation' }]
// Jour des tests : 27/10/2026. Annecy a une étape prévue le 15/10 non faite : en retard ; Lyon a tout fait ; Nantes à venir
const deploiements = {
  thematiques: [
    { id: 'c20', libelle: 'Concept 2.0', options, etapes, magasins: ['Lyon Test', 'Annecy Test', 'Nantes Test'], debut: '2026-09-01', cible: '2027-03-31', franchise: true },
    { id: 'corner', libelle: 'Corner épicerie', options, etapes: [{ id: 'e1', libelle: 'Mobilier' }], magasins: ['Nantes Test'] },
  ],
  valeurs: { 'Lyon Test': { c20: 'Fait' } },
  journal: { 'Lyon Test': [{ date: '2026-09-25', thematique: 'c20', etat: 'Fait' }] },
  etapes: {
    'Annecy Test': { c20: { e1: { prevu: '2026-10-15' }, e2: { prevu: '2026-11-20' } } },
    'Lyon Test': { c20: { e1: { fait: '2026-09-10' }, e2: { fait: '2026-09-20' }, e3: { fait: '2026-09-25' } } },
  },
  porteurs: {},
}

// Dernière valeur écrite de la clé « deploiements » (chantiers seuls, ou tout le suivi par magasin)
const derniere = (ecritures: Ecriture[]) => {
  const e = ecritures.filter((x) => x.corps && ((x.corps as { key?: string }).key === 'deploiements' || (x.filtre ?? '').includes('key=eq.deploiements'))).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : null
}

async function ouvrir(page: Page, o: OptionsSimulation = {}) {
  await seConnecter(page, { config: { deploiements }, ...o })
  await page.goto('./#/deploiements')
  await expect(page.getByRole('tab', { name: 'Déploiements', selected: true })).toBeVisible()
}

// Joseph (29/12/2026) : les Déploiements sont un onglet de la Santé du parc, plus une entrée du menu
test('la Santé du parc mène aux chantiers : avancement, retards, puis la fiche du chantier', async ({ page, isMobile }) => {
  await seConnecter(page, { config: { deploiements } })
  if (isMobile) {
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await expect(page.getByRole('menu').getByRole('menuitem', { name: 'Déploiements', exact: true })).toHaveCount(0)
    await page.getByRole('menu').getByRole('menuitem', { name: 'Santé du parc', exact: true }).click()
  } else {
    const menu = page.getByRole('navigation', { name: 'Navigation principale' })
    await expect(menu.getByRole('button', { name: 'Déploiements' })).toHaveCount(0)
    await menu.getByRole('button', { name: 'Santé du parc' }).click()
  }
  await page.getByRole('tab', { name: 'Déploiements' }).click()
  await expect(page).toHaveURL(/#\/deploiements$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Santé du parc' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Chantiers', selected: true })).toBeVisible()
  if (!isMobile) await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Santé du parc' })).toHaveAttribute('aria-current', 'page')
  const carte = page.getByRole('article', { name: 'Concept 2.0' })
  await expect(carte).toContainText('33 %')
  await expect(carte).toContainText('1 magasin sur 3')
  await expect(carte).toContainText('1 en retard')
  await carte.getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Concept 2.0' })).toBeVisible()
  const avancement = page.getByRole('region', { name: 'Avancement du chantier' })
  await expect(avancement).toContainText('3 magasins concernés')
  await expect(avancement).toContainText('Partagé avec les franchisés concernés')
  if (isMobile) {
    await page.getByRole('button', { name: /^En retard · 1/ }).click()
    await expect(page.getByRole('button', { name: /^Annecy Test Devis signé/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Lyon Test/ })).toHaveCount(0)
  } else {
    const table = page.getByRole('table', { name: 'Magasins de Concept 2.0' })
    await table.getByRole('button', { name: 'Filtrer Statut' }).click()
    await expect(page.getByRole('menuitem', { name: /^En retard/ })).toContainText('1')
    await page.getByRole('menuitem', { name: /^En retard/ }).click()
    await page.keyboard.press('Escape')
    await expect(table.getByRole('row')).toHaveCount(2)
    await expect(table.getByRole('row').nth(1)).toContainText('Annecy Test')
    await expect(table.getByRole('row').nth(1)).toContainText('Hugo FICTIF')
    await expect(table.getByRole('row').nth(1)).toContainText('Devis signé')
    // Planning sur PC : une ligne par magasin, les mois en colonnes
    await page.getByRole('tab', { name: 'Planning' }).click()
    await expect(page.getByRole('table', { name: 'Planning de Concept 2.0' }).getByRole('row', { name: /Annecy Test/ })).toBeVisible()
  }
  await page.getByRole('tab', { name: /Impact/ }).click()
  await expect(page.getByText('Pas encore assez de magasins pour conclure')).toBeVisible()
})

test('le Directeur crée un chantier sur une sélection de magasins, avec ses étapes', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, { ecritures, persister: true })
  await page.getByRole('button', { name: 'Nouveau chantier' }).click()
  const d = page.getByRole('dialog', { name: 'Nouveau chantier' })
  await d.getByLabel('Nom du chantier').fill('Bornes de commande')
  await d.getByLabel('Fin visée').fill('2027-06-30')
  await d.getByRole('button', { name: 'Une sélection' }).click()
  await d.getByLabel(/^Magasins \(0\)/).fill('Dijon')
  await page.getByRole('option', { name: 'Dijon Test' }).click()
  await d.getByRole('switch', { name: 'Partager avec les franchisés concernés' }).check()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const t = derniere(ecritures).thematiques.find((x: { libelle: string }) => x.libelle === 'Bornes de commande')
  expect(t).toMatchObject({ magasins: ['Dijon Test'], cible: '2027-06-30', franchise: true })
  expect(t.etapes).toHaveLength(5)
  await expect(page.getByRole('article', { name: 'Bornes de commande' })).toBeVisible()
})

test('dater une étape fait avancer le magasin et son état', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, { ecritures })
  await page.getByRole('article', { name: 'Concept 2.0' }).getByRole('button').click()
  if (isMobile) await page.getByRole('button', { name: /^Annecy Test/ }).click()
  else await page.getByRole('row', { name: /Annecy Test/ }).getByText('Devis signé').click()
  const d = page.getByRole('dialog', { name: 'Concept 2.0 · Annecy Test' })
  await d.getByRole('group', { name: 'Devis signé' }).getByLabel('Faite le').fill('2026-10-20')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const v = derniere(ecritures)
  expect(v.etapes['Annecy Test'].c20.e1).toEqual({ prevu: '2026-10-15', fait: '2026-10-20' })
  expect(v.valeurs['Annecy Test'].c20).toBe('En cours')
})

test('la prochaine étape est une tâche du magasin, « Fait » la date', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { config: { deploiements }, ecritures })
  await page.goto('./#/taches?de=Hugo%20FICTIF')
  const tache = page.getByRole('listitem').filter({ hasText: 'Concept 2.0 : Devis signé' })
  await expect(tache.getByRole('link', { name: 'Déploiement : Concept 2.0' })).toBeVisible()
  await expect(tache.first()).toContainText('En retard')
  await tache.getByRole('button', { name: 'Marquer faite : Concept 2.0 : Devis signé' }).click()
  await expect.poll(() => derniere(ecritures)?.etapes?.['Annecy Test']?.c20?.e1?.fait).toBe('2026-10-27')
})

test('une étape en retard que je porte arrive dans la cloche', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, { config: { deploiements: { ...deploiements, porteurs: { 'Annecy Test': { c20: 'Dominique DIRECTION' } } } } })
  if (isMobile) await page.goto('./#/magasins?vue=liste')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await expect(page.getByRole('dialog', { name: 'Notifications' }).getByText('Concept 2.0 : Devis signé · Annecy Test')).toBeVisible()
})

// Process (0060) : le Directeur demandé parmi les prévenus d'un retard, sans porter l'étape
test('les rôles prévenus dans les process reçoivent le retard d’une étape qu’ils ne portent pas', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, { config: { deploiements, process: { deploiements: { porteur: 'coach', prevenus: ['directeur'] } } } })
  if (isMobile) await page.goto('./#/magasins?vue=liste')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await expect(page.getByRole('dialog', { name: 'Notifications' }).getByText('Concept 2.0 : Devis signé · Annecy Test')).toBeVisible()
})

// Adhésion du magasin (Joseph, 08/12/2026) : partant, en attente et pourquoi, réticent ; date cible et commentaire
test('l’équipe note l’adhésion, la raison, la date cible et un commentaire du magasin', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, { ecritures })
  await page.getByRole('article', { name: 'Concept 2.0' }).getByRole('button').click()
  if (isMobile) await page.getByRole('button', { name: /^Annecy Test/ }).click()
  else await page.getByRole('row', { name: /Annecy Test/ }).getByText('Devis signé').click()
  const d = page.getByRole('dialog', { name: 'Concept 2.0 · Annecy Test' })
  const g = d.getByRole('group', { name: 'Adhésion du magasin' })
  await g.getByRole('button', { name: 'En attente' }).click()
  await g.getByLabel('Raison').click()
  await page.getByRole('option', { name: 'Financement' }).click()
  await g.getByLabel('Date cible du magasin').fill('2027-02-15')
  await g.getByLabel('Commentaire').fill('Attend l’accord de la banque fin janvier')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const v = derniere(ecritures)
  expect(v.adhesions['Annecy Test'].c20).toEqual({ adhesion: 'attente', raison: 'Financement', cible: '2027-02-15', commentaire: 'Attend l’accord de la banque fin janvier', le: '2026-10-27' })
  // Les étapes déjà datées ne bougent pas
  expect(v.etapes['Annecy Test'].c20.e1).toEqual({ prevu: '2026-10-15' })
})

test('l’adhésion et la date cible se lisent et se filtrent dans les magasins du chantier', async ({ page, isMobile }) => {
  const adhesions = {
    'Annecy Test': { c20: { adhesion: 'reticent', raison: 'Pas convaincu de l’intérêt', commentaire: 'Veut voir les chiffres de Lyon' } },
    'Nantes Test': { c20: { adhesion: 'attente', raison: 'Financement', cible: '2026-10-01' } },
  }
  await ouvrir(page, { config: { deploiements: { ...deploiements, adhesions } } })
  await page.getByRole('article', { name: 'Concept 2.0' }).getByRole('button').click()
  if (isMobile) {
    // Date cible du magasin dépassée : en retard, même sans étape datée
    await expect(page.getByRole('button', { name: /^En retard · 2/ })).toBeVisible()
    await page.getByRole('button', { name: /^Réticent · 1/ }).click()
    const ligne = page.getByRole('button', { name: /^Annecy Test/ })
    await expect(ligne).toContainText('Réticent · Pas convaincu de l’intérêt')
    await expect(ligne).toContainText('Veut voir les chiffres de Lyon')
    await expect(page.getByRole('button', { name: /^Nantes Test/ })).toHaveCount(0)
  } else {
    // PC : plus de puces, filtres dans l'en-tête des colonnes comme les autres tableaux (Joseph, 08/12/2026)
    await expect(page.getByRole('button', { name: /^Réticent · 1/ })).toHaveCount(0)
    const table = page.getByRole('table', { name: 'Magasins de Concept 2.0' })
    const filtrer = async (colonne: string, valeur: RegExp) => {
      await table.getByRole('button', { name: `Filtrer ${colonne}` }).click()
      await page.getByRole('menuitem', { name: valeur }).click()
      await page.keyboard.press('Escape')
    }
    // Date cible du magasin dépassée : en retard, même sans étape datée
    await filtrer('Statut', /^En retard/)
    await expect(table.getByRole('row')).toHaveCount(3)
    await filtrer('Statut', /^En retard/)
    await filtrer('Adhésion', /^Réticent/)
    await expect(table.getByRole('row')).toHaveCount(2)
    await expect(page.getByText('1 magasin sur 3')).toBeVisible()
    await expect(table.getByRole('row').nth(1)).toContainText('Veut voir les chiffres de Lyon')
    await expect(table.getByRole('row').nth(1)).toContainText('Pas convaincu de l’intérêt')
    await filtrer('Adhésion', /^Réticent/)
    await filtrer('Date cible', /^octobre 2026/)
    await expect(table.getByRole('row')).toHaveCount(2)
    await expect(table.getByRole('row').nth(1)).toContainText('Nantes Test')
    await expect(table.getByRole('row').nth(1)).toContainText('1 oct. 2026')
    await page.getByRole('button', { name: /^Retirer tri et filtres/ }).click()
    await expect(table.getByRole('row')).toHaveCount(4)
  }
})

test('le franchisé lit le chantier partagé de son magasin, jamais les autres', async ({ page }) => {
  const adhesions = { 'Annecy Test': { c20: { adhesion: 'reticent', commentaire: 'Note interne' } } }
  await seConnecter(page, { config: { deploiements: { ...deploiements, adhesions } }, acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test', 'Rennes Test'] }, espace: {} })
  await page.goto('./#/magasins/Annecy%20Test')
  const bloc = page.getByRole('region', { name: 'Déploiements' })
  await expect(bloc.getByText('Concept 2.0', { exact: true })).toBeVisible()
  await expect(bloc.getByText('Devis signé')).toBeVisible()
  await expect(bloc.getByText('Prévue le 15 oct. 2026')).toBeVisible()
  await expect(bloc.getByText('En retard').first()).toBeVisible()
  await expect(page.getByText('Corner épicerie')).toHaveCount(0)
  // L'adhésion et le commentaire restent à l'équipe
  await expect(page.getByText('Réticent')).toHaveCount(0)
  await expect(page.getByText('Note interne')).toHaveCount(0)
})
