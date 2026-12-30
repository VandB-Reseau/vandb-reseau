import { expect, test, type Page, type Route } from '@playwright/test'
import { seConnecter, textesTropPetits, type Ecriture } from './supabase-simule'
import { zonesTropPetites } from './pilotage/supabase-simule'

// Analyse de la concurrence (Joseph, 08/12/2026) : onglet Concurrence de la fiche magasin et page réseau.
// L'Annuaire des entreprises est simulé : hypermarché, caves et bar fictifs autour du magasin. Données fictives uniquement.
const NOM = 'Annecy Test'
const fiche = `./#/magasins/${encodeURIComponent(NOM)}?vue=concurrence`

async function annuaire(page: Page) {
  const points: { lat: number; lon: number }[] = []
  const centre = () => ({ lat: points.reduce((s, p) => s + p.lat, 0) / points.length, lon: points.reduce((s, p) => s + p.lon, 0) / points.length })
  await page.route(/^https:\/\/geo\.api\.gouv\.fr\//, (r: Route) => {
    const u = new URL(r.request().url())
    if (u.pathname === '/communes' && u.searchParams.get('lat')) { points.push({ lat: Number(u.searchParams.get('lat')), lon: Number(u.searchParams.get('lon')) }); return r.fulfill({ json: [{ codeDepartement: '74' }] }) }
    if (/^\/departements\/\w+\/communes$/.test(u.pathname)) { const c = centre(); return r.fulfill({ json: [{ codesPostaux: ['74000'], centre: { type: 'Point', coordinates: [c.lon, c.lat] } }] }) }
    return r.fallback()
  })
  await page.route(/^https:\/\/recherche-entreprises\.api\.gouv\.fr\//, (r: Route) => {
    const u = new URL(r.request().url())
    // Recherche autour du point : le cercle est donné par lat, long et radius ; recherche des enseignes : par nom (q)
    if (u.pathname === '/near_point') { expect(u.searchParams.get('radius')).toBe('5'); points.push({ lat: Number(u.searchParams.get('lat')), lon: Number(u.searchParams.get('long')) }) }
    const { lat, lon } = centre()
    const etab = (siret: string, naf: string, tranche: string | null, dlat: number, enseignes: string[] | null = null) => ({ siret, activite_principale: naf, tranche_effectif_salarie: tranche, latitude: String(lat + dlat), longitude: String(lon), adresse: '2 RUE DES ESSAIS 74000 ANNECY', etat_administratif: 'A', liste_enseignes: enseignes })
    const naf = u.searchParams.get('activite_principale') ?? ''
    const q = u.searchParams.get('q') ?? ''
    // Une Cervoiserie déclarée en débit de boissons, sous le nom de sa société : trouvée par son enseigne
    const cervoiserie = { siren: '000000016', nom_complet: 'LES 3 C FICTIVE', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001600011', '56.30Z', '01', 0.002, ['LA CERVOISERIE'])] }
    const results = q ? (q === 'La Cervoiserie' ? [cervoiserie] : q === 'Nicolas' ? [
      { siren: '000000017', nom_complet: 'NICOLAS FOURNIL FICTIF', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001700011', '10.71C', '01', 0.001)] },
    ] : []) : naf.includes('47.11F') ? [
      { siren: '000000011', nom_complet: 'HYPER FICTIF DU LAC', nombre_etablissements_ouverts: 120, finances: { '2023': { ca: 9000000000 } }, matching_etablissements: [etab('00000001100011', '47.11F', '22', 0.02)] },
    ] : naf.includes('47.25Z') ? [
      { siren: '000000012', nom_complet: 'MY BEERS ANNECY', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001200011', '47.25Z', '01', 0.003)] },
      { siren: '000000013', nom_complet: 'CAVE DU COIN FICTIVE', nombre_etablissements_ouverts: 1, finances: { '2023': { ca: 420000 } }, matching_etablissements: [etab('00000001300011', '47.25Z', '01', 0.006)] },
      { siren: '000000014', nom_complet: 'V AND B EXEMPLE', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001400011', '47.25Z', '12', 0.001)] },
    ] : naf.includes('56.30Z') ? [
      { siren: '000000015', nom_complet: 'LE BAR DE NUIT FICTIF', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001500011', '56.30Z', '02', 0.004)] },
      { siren: '000000018', nom_complet: 'BAR CHEZ NICOLAS FICTIF', nombre_etablissements_ouverts: 1, matching_etablissements: [etab('00000001800011', '56.30Z', '01', 0.005)] },
      cervoiserie,
    ] : []
    return r.fulfill({ json: { total_pages: 1, results } })
  })
}

const suiviEcrit = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => x.methode === 'SUIVI' && (x.corps as { key: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}
const configEcrite = (ecritures: Ecriture[], cle: string) => {
  // Création (clé dans le corps) ou mise à jour d'une clé existante (clé dans le filtre)
  const e = ecritures.filter((x) => x.table === 'app_config' && ((x.corps as { key?: string }).key === cle || x.filtre.includes(`key=eq.${cle}`))).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('Concurrence : repérage des quatre familles, CA marqué selon son origine, menace et riposte', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true })
  await annuaire(page)
  await page.goto(fiche)
  await expect(page.getByText('Aucun concurrent suivi pour le moment.')).toBeVisible()
  await page.getByRole('button', { name: 'Chercher les concurrents' }).click()
  // Le V and B n'est jamais un concurrent ; My Beers est reconnue comme cave en réseau, la Cervoiserie aussi malgré son
  // code de bar et le nom de sa société ; « Bar chez Nicolas » reste un bar, la boulangerie « Nicolas » n'apparaît pas
  const reperage = page.getByRole('list', { name: 'Repérage des concurrents' })
  await expect(reperage.getByRole('listitem')).toHaveCount(6)
  await expect(page.getByText(/V And B/)).toHaveCount(0)
  await expect(page.getByText(/Fournil/)).toHaveCount(0)
  const familles = page.getByRole('group', { name: 'Familles' })
  for (const libelle of ['Tous · 6', 'Grande distribution · 1', 'Caves indépendantes · 1', 'Caves en réseau · 2', 'Bars · 2']) await expect(familles.getByRole('button', { name: libelle })).toBeVisible()
  await expect(reperage.getByText(/Cave en réseau · My Beers/)).toBeVisible()
  await expect(reperage.getByRole('listitem').filter({ hasText: 'La Cervoiserie (Les 3 C Fictive)' }).getByText(/Cave en réseau · La Cervoiserie/)).toBeVisible()
  await expect(reperage.getByRole('listitem').filter({ hasText: 'Bar Chez Nicolas Fictif' }).getByText(/^Bar · /)).toBeVisible()
  await expect(reperage.getByText(/CA publié 420 k€ \(2023\)/)).toBeVisible()
  // Le CA de l'hypermarché est celui de toute l'entreprise (120 sites) : jamais repris
  await expect(reperage.getByText(/9 000|9,0 M€/)).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  for (const n of ['Hyper Fictif Du Lac', 'Cave Du Coin Fictive', 'Le Bar De Nuit Fictif']) {
    await page.getByLabel(`Suivre ${n}`).check()
    await expect(page.getByText(`${n} ajouté aux concurrents suivis.`)).toBeVisible()
  }
  await expect.poll(() => suiviEcrit(ecritures, 'concurrents_magasins')?.[NOM]?.concurrents?.length).toBe(3)
  const suivis = page.getByRole(isMobile ? 'list' : 'table', { name: 'Concurrents suivis' })
  // Hypermarché : 100 à 199 salariés sur le site × 250 k€ = estimé ; cave : publié (un seul établissement)
  await expect(suivis.getByText('37,5 M€')).toBeVisible()
  await expect(suivis.getByText('Estimé').first()).toBeVisible()
  await expect(suivis.getByText('420 k€')).toBeVisible()
  await expect(suivis.getByText('Publié')).toBeVisible()

  // Le bar de nuit est complémentaire : il amène des clients
  await page.getByRole('button', { name: 'Modifier Le Bar De Nuit Fictif' }).click()
  const bar = page.getByRole('dialog', { name: 'Le Bar De Nuit Fictif' })
  await bar.getByLabel(/^Complémentaire/).check()
  await bar.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(suivis.getByText('Complémentaire')).toBeVisible()

  // La cave du coin, toute proche, notée haut : menace forte ; son CA corrigé à la main
  await page.getByRole('button', { name: 'Modifier Cave Du Coin Fictive' }).click()
  const cave = page.getByRole('dialog', { name: 'Cave Du Coin Fictive' })
  for (const k of ['Prix', 'Gamme', 'Animation', 'Consommation sur place', 'Notoriété']) await cave.getByRole('button', { name: `${k} 4`, exact: true }).click()
  await cave.getByLabel('CA annuel connu (€ HT)').fill('500000')
  await cave.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(suivis.getByText('Menace forte')).toBeVisible()
  await expect(suivis.getByText('500 k€')).toBeVisible()
  await expect(suivis.getByText('Saisi')).toBeVisible()
  await expect.poll(() => suiviEcrit(ecritures, 'concurrents_magasins')?.[NOM]?.concurrents?.find((c: { nom: string }) => c.nom === 'Cave Du Coin Fictive')).toMatchObject({ caSaisi: 500000, notes: { prix: 4, notoriete: 4 } })

  // Riposte : une tâche du magasin
  await page.getByRole('button', { name: 'Riposte à Cave Du Coin Fictive' }).click()
  const r = page.getByRole('dialog', { name: 'Riposte à Cave Du Coin Fictive' })
  await r.getByLabel('Action').fill('Dégustation mensuelle des vins du coin')
  await r.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Riposte ajoutée aux tâches du magasin.')).toBeVisible()
  const taches = () => { const e = ecritures.filter((x) => x.table === 'app_config' && (x.corps as { key?: string }).key === 'actions').at(-1); return e ? JSON.parse((e.corps as { value: string }).value)[NOM] ?? [] : [] }
  await expect.poll(() => taches().some((t: { action: string }) => t.action === 'Riposte à Cave Du Coin Fictive : Dégustation mensuelle des vins du coin')).toBe(true)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Concurrence : les concurrents ajoutés à la main dans l’ancien bloc sont repris', async ({ page }) => {
  await seConnecter(page, { config: { concurrents_magasins: { [NOM]: { ajoutes: [{ id: 'a_1', nom: 'Rayon cave du supermarché', detail: 'Centre commercial', note: 'Prix bas', par: 'Noé MODELE', le: '2026-10-20' }], masques: ['node/3'], notes: {} } } } })
  await page.goto(fiche)
  await expect(page.getByText('Rayon cave du supermarché')).toBeVisible()
  await expect(page.getByText('« Prix bas »').first()).toBeVisible()
})

test('Concurrence du réseau : magasins exposés, enseignes, repères réglés par le Directeur', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  const k = (id: string, nom: string, famille: string, distance: number, extra: Record<string, unknown> = {}) => ({ id, nom, famille, enseigne: '', distance, source: 'annuaire', tranche: '01', notes: {}, ...extra })
  const fortes = { prix: 5, gamme: 5, animation: 4, surPlace: 4, notoriete: 4 }
  await seConnecter(page, { ecritures, persister: true, config: { concurrents_magasins: {
    [NOM]: { rayon: 5, concurrents: [k('siret/1', 'My Beers Annecy', 'reseau', 300, { enseigne: 'My Beers', notes: fortes }), k('siret/2', 'Cave Fictive', 'independante', 1500)] },
    'Lyon Test': { rayon: 5, concurrents: [k('siret/3', 'My Beers Lyon', 'reseau', 900, { enseigne: 'My Beers' })] },
  } } })
  await page.goto('./#/concurrence?vue=magasins')
  const magasins = page.getByRole('table', { name: 'Magasins exposés' })
  await expect(magasins.getByRole('row')).toHaveCount(3)
  await expect(magasins.getByRole('row').nth(1)).toContainText(NOM)
  await expect(magasins.getByRole('row').nth(1)).toContainText('1 forte')
  await page.getByRole('tab', { name: /Enseignes/ }).click()
  await expect(page.getByRole('table', { name: 'Enseignes concurrentes' }).getByRole('row').nth(1)).toContainText('My Beers')
  await expect(page.getByRole('table', { name: 'Enseignes concurrentes' }).getByRole('row').nth(1)).toContainText('2')
  expect(await textesTropPetits(page)).toEqual([])

  // Les repères ne sont plus un onglet : le Directeur les règle dans les Paramètres (Joseph, 11/12/2026)
  await expect(page.getByRole('tab', { name: /Repères/ })).toHaveCount(0)
  // Le Directeur donne le CA moyen d'une boutique My Beers : il remplace l'estimation, jamais le CA du groupe
  await page.goto('./#/parametres/reglages?rubrique=concurrence')
  const r = page.getByRole('region', { name: 'Enseignes concurrentes' })
  await r.getByLabel('CA moyen d’une boutique (€ HT)').first().fill('650000')
  await r.getByRole('button', { name: 'Enregistrer' }).click()
  await expect.poll(() => configEcrite(ecritures, 'concurrence_reperes')?.enseignes?.[0]).toEqual({ nom: 'My Beers', famille: 'reseau', caMoyen: 650000 })
  await page.goto('./#/concurrence?vue=enseignes')
  await expect(page.getByRole('table', { name: 'Enseignes concurrentes' }).getByRole('row').nth(1)).toContainText('650 k€ HT')
  await page.goto(fiche)
  const suivis = page.getByRole(isMobile ? 'list' : 'table', { name: 'Concurrents suivis' })
  await expect(suivis.getByText('650 k€')).toBeVisible()
  await expect(suivis.getByText('Moyenne de l’enseigne')).toBeVisible()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Repères : les nouvelles enseignes s’ajoutent sans écraser les saisies du Directeur', async ({ page }) => {
  const ecritures: Ecriture[] = []
  // Repères déjà enregistrés : CA My Beers corrigé, ancienne écriture « La Vignerie » sans CA, Cavavin retiré
  await seConnecter(page, { ecritures, persister: true, config: { concurrence_reperes: {
    caParSalarie: { gms: 250000, independante: 200000, reseau: 200000, bar: 130000 },
    enseignes: [{ nom: 'My Beers', famille: 'reseau', caMoyen: 900000 }, { nom: 'La Vignerie', famille: 'reseau', caMoyen: null }, { nom: 'Cave Fictive', famille: 'reseau', caMoyen: 250000 }],
    retirees: ['Cavavin'],
  } } })
  await page.goto('./#/parametres/reglages?rubrique=concurrence')
  const t = page.getByRole('region', { name: 'Enseignes concurrentes' })
  const valeur = async (nom: string) => {
    const noms = await t.getByRole('textbox', { name: 'Enseigne', exact: true }).evaluateAll((l) => l.map((x) => (x as HTMLInputElement).value))
    const i = noms.indexOf(nom)
    return i < 0 ? null : await t.getByLabel('CA moyen d’une boutique (€ HT)').nth(i).inputValue()
  }
  await expect.poll(() => valeur('My Beers')).toBe('900000')
  expect(await valeur('La Vignery')).toBe('1500000')
  expect(await valeur('Cave Fictive')).toBe('250000')
  expect(await valeur('Cavavin')).toBeNull()
  expect(await valeur('La Vignerie')).toBeNull()
  await expect(t.getByText('Réglé par le Directeur').first()).toBeVisible()
  await expect(t.getByText(/^Estimation par analogie/)).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])

  // Retirer une enseigne proposée : elle est notée pour ne pas revenir
  await t.getByRole('button', { name: 'Retirer Beers & Co' }).click()
  await t.getByRole('button', { name: 'Enregistrer' }).click()
  await expect.poll(() => configEcrite(ecritures, 'concurrence_reperes')?.retirees).toEqual(['Cavavin', 'Beers & Co'])
  const ecrit = configEcrite(ecritures, 'concurrence_reperes')
  expect(ecrit.enseignes.find((e: { nom: string }) => e.nom === 'My Beers')).toEqual({ nom: 'My Beers', famille: 'reseau', caMoyen: 900000 })
  expect(await valeur('Beers & Co')).toBeNull()
})
