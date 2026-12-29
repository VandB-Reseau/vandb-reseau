import { expect, test, type Page } from '@playwright/test'
import { seConnecter, type Ecriture, type OptionsSimulation } from './supabase-simule'

// Volets d'un chantier (Joseph, 11/12/2026) : « Ancrage local » saisi en 3 chantiers se regroupe en un seul, avec un volet
// par ancien chantier ; une ligne, une adhésion, une tâche par magasin ; volet sans objet dans un magasin ; filtre par
// volet ; garde-fou à la création d'un chantier au nom proche
test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const options = [{ libelle: 'Fait', ton: 'positif' }, { libelle: 'En cours', ton: 'partiel' }, { libelle: 'Pas commencé', ton: 'negatif' }]
// Trois chantiers dupliqués : Apéro (Lyon, Annecy), Associations (Lyon, Nantes), Commerces (Annecy, sans étapes, fait)
const tripliques = {
  thematiques: [
    { id: 'apero', libelle: 'Ancrage local – Apéro des voisins', options, etapes: [{ id: 'e1', libelle: 'Date fixée' }, { id: 'e2', libelle: 'Apéro fait' }], magasins: ['Lyon Test', 'Annecy Test'], cible: '2027-01-31' },
    { id: 'asso', libelle: 'Ancrage local – Associations', options, etapes: [{ id: 'e1', libelle: 'Partenariat signé' }], magasins: ['Lyon Test', 'Nantes Test'], cible: '2027-03-31', franchise: true },
    { id: 'com', libelle: 'Ancrage local – Commerces voisins', options, magasins: ['Annecy Test'] },
  ],
  valeurs: { 'Annecy Test': { com: 'Fait' } },
  journal: { 'Annecy Test': [{ date: '2026-09-15', thematique: 'com', etat: 'Fait' }] },
  etapes: { 'Lyon Test': { apero: { e1: { fait: '2026-10-01' }, e2: { prevu: '2026-11-15' } }, asso: { e1: { prevu: '2026-10-10' } } } },
  porteurs: { 'Lyon Test': { asso: 'Hugo FICTIF' } },
  adhesions: { 'Lyon Test': {
    apero: { adhesion: 'partant', commentaire: 'Motivé', le: '2026-09-01' },
    asso: { adhesion: 'attente', raison: 'Planning du franchisé', cible: '2027-02-01', commentaire: 'Après les fêtes', le: '2026-10-20' },
  } },
}
// Le même chantier déjà regroupé, avec ses volets ; l'apéro est sans objet à Nantes
const avecVolets = {
  thematiques: [{ id: 'ancrage', libelle: 'Ancrage local', options, magasins: ['Lyon Test', 'Annecy Test', 'Nantes Test'], etapes: [
    { id: 'a1', libelle: 'Date fixée', volet: 'Apéro des voisins' }, { id: 'a2', libelle: 'Apéro fait', volet: 'Apéro des voisins' },
    { id: 's1', libelle: 'Partenariat signé', volet: 'Associations' },
  ] }],
  valeurs: {}, journal: {},
  etapes: { 'Nantes Test': { ancrage: { a1: { na: true }, a2: { na: true } } }, 'Lyon Test': { ancrage: { a1: { fait: '2026-10-01' } } } },
  porteurs: {},
}

const derniere = (ecritures: Ecriture[]) => {
  const e = ecritures.filter((x) => x.corps && ((x.corps as { key?: string }).key === 'deploiements' || (x.filtre ?? '').includes('key=eq.deploiements'))).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : null
}

async function ouvrir(page: Page, deploiements: unknown, o: OptionsSimulation = {}) {
  await seConnecter(page, { config: { deploiements }, ...o })
  await page.goto('./#/deploiements')
  await expect(page.getByRole('tab', { name: 'Déploiements', selected: true })).toBeVisible()
}

test('le Directeur regroupe trois chantiers en un seul, avec un volet chacun, et peut annuler', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, tripliques, { ecritures, persister: true })
  await page.getByRole('button', { name: 'Regrouper' }).click()
  const d = page.getByRole('dialog', { name: 'Regrouper des chantiers' })
  await d.getByLabel('Chantiers à regrouper').click()
  for (const nom of ['Apéro des voisins', 'Associations', 'Commerces voisins']) await page.getByRole('option', { name: `Ancrage local – ${nom}` }).click()
  await page.keyboard.press('Escape')
  await expect(d.getByLabel('Nom du chantier regroupé')).toHaveValue('Ancrage local')
  const volets = d.getByRole('region', { name: 'Volets du chantier regroupé' })
  await expect(volets).toContainText('Apéro des voisins')
  await expect(volets).toContainText('Commerces voisins')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const v = derniere(ecritures)
  expect(v.thematiques).toHaveLength(1)
  const t = v.thematiques[0]
  expect(t).toMatchObject({ id: 'apero', libelle: 'Ancrage local', cible: '2027-03-31', franchise: true })
  expect(t.magasins.sort()).toEqual(['Annecy Test', 'Lyon Test', 'Nantes Test'])
  expect(t.etapes.map((e: { volet: string }) => e.volet)).toEqual(['Apéro des voisins', 'Apéro des voisins', 'Associations', 'Commerces voisins'])
  // Dates reprises ; volets sans objet là où l'ancien chantier ne concernait pas le magasin ; « fait » sans étapes daté
  expect(v.etapes['Lyon Test'].apero).toEqual({ 'apero-e1': { fait: '2026-10-01' }, 'apero-e2': { prevu: '2026-11-15' }, 'asso-e1': { prevu: '2026-10-10' }, 'com-fait': { na: true } })
  expect(v.etapes['Nantes Test'].apero).toMatchObject({ 'apero-e1': { na: true }, 'com-fait': { na: true } })
  expect(v.etapes['Annecy Test'].apero).toMatchObject({ 'asso-e1': { na: true }, 'com-fait': { fait: '2026-09-15' } })
  // Une adhésion : la plus récente, date cible la plus tardive, commentaires mis bout à bout ; un porteur
  expect(v.adhesions['Lyon Test']).toEqual({ apero: { adhesion: 'attente', raison: 'Planning du franchisé', cible: '2027-02-01', commentaire: 'Motivé\nAprès les fêtes', le: '2026-10-20' } })
  expect(v.porteurs['Lyon Test']).toEqual({ apero: 'Hugo FICTIF' })
  expect(v.valeurs['Lyon Test']).toEqual({ apero: 'En cours' })
  // Annuler remet les trois chantiers
  await page.getByRole('button', { name: 'Annuler' }).click()
  // Les chantiers s'écrivent d'abord, puis le suivi de chaque magasin
  await expect.poll(() => derniere(ecritures)?.adhesions?.['Lyon Test']?.asso?.commentaire).toBe('Après les fêtes')
  expect(derniere(ecritures).thematiques).toHaveLength(3)
})

test('un chantier à volets : une ligne par magasin, avancement par volet, filtre et volet sans objet', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, avecVolets, { ecritures })
  await expect(page.getByRole('article', { name: 'Ancrage local' })).toContainText('2 volets')
  await page.getByRole('article', { name: 'Ancrage local' }).getByRole('button').click()
  const parVolet = page.getByRole('list', { name: 'Avancement par volet' })
  await expect(parVolet.getByRole('listitem', { name: /^Volet Apéro des voisins/ })).toContainText('0 sur 2')
  await expect(parVolet.getByRole('listitem', { name: /^Volet Associations/ })).toContainText('0 sur 3')
  // Filtre par volet : Nantes, sans objet pour l'apéro, disparaît
  await page.getByRole('button', { name: 'Apéro des voisins', exact: true }).click()
  if (isMobile) {
    await expect(page.getByRole('button', { name: /^Nantes Test/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'Tous les volets' }).click()
    await page.getByRole('button', { name: /^Lyon Test/ }).click()
  } else {
    const table = page.getByRole('table', { name: 'Magasins de Ancrage local' })
    await expect(table.getByRole('row', { name: /Nantes Test/ })).toHaveCount(0)
    await expect(table.getByRole('row', { name: /Lyon Test/ })).toContainText('Apéro des voisins · Apéro fait')
    await page.getByRole('button', { name: 'Tous les volets' }).click()
    await expect(table.getByRole('row')).toHaveCount(4)
    await table.getByRole('row', { name: /Lyon Test/ }).getByText('1 / 3').click()
  }
  // Associations sans objet à Lyon
  const d = page.getByRole('dialog', { name: 'Ancrage local · Lyon Test' })
  await d.getByRole('group', { name: 'Volet Associations' }).getByRole('switch', { name: 'Concerné' }).uncheck()
  await expect(d.getByText('Volet sans objet pour ce magasin.')).toBeVisible()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  expect(derniere(ecritures).etapes['Lyon Test'].ancrage).toEqual({ a1: { fait: '2026-10-01' }, s1: { na: true } })
})

test('la tâche du magasin nomme le volet ; une seule par magasin', async ({ page }) => {
  await seConnecter(page, { config: { deploiements: avecVolets } })
  await page.goto('./#/taches?de=Hugo%20FICTIF')
  // Annecy (Hugo FICTIF) : la prochaine étape, celle du premier volet, et rien d'autre du chantier
  const taches = page.getByRole('listitem').filter({ hasText: 'Ancrage local :' }).filter({ hasText: 'Annecy Test' })
  await expect(taches).toHaveCount(1)
  await expect(taches).toContainText('Ancrage local : Apéro des voisins · Date fixée')
})

test('créer un chantier au nom proche propose d’ajouter un volet au chantier existant', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await ouvrir(page, avecVolets, { ecritures })
  await page.getByRole('button', { name: 'Nouveau chantier' }).click()
  await page.getByRole('dialog', { name: 'Nouveau chantier' }).getByLabel('Nom du chantier').fill('Ancrage local – Fête du quartier')
  await page.getByRole('button', { name: 'Ajouter un volet à Ancrage local' }).click()
  const d = page.getByRole('dialog', { name: 'Modifier Ancrage local' })
  await d.getByLabel(/^Étape 4/).fill('Fête organisée')
  await expect(d.getByLabel('Volet', { exact: true }).nth(3)).toHaveValue('Fête du quartier')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(d).toBeHidden()
  const t = derniere(ecritures).thematiques
  expect(t).toHaveLength(1)
  expect(t[0].etapes.at(-1)).toMatchObject({ libelle: 'Fête organisée', volet: 'Fête du quartier' })
})
