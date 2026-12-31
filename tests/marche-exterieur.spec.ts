import { expect, test, type Page, type Route } from '@playwright/test'
import { seConnecter, simulerSupabase, COMPTE, textesTropPetits, type Ecriture, type OptionsSimulation } from './supabase-simule'
import { magasinsFictifs } from './donnees-fictives'
import { zonesTropPetites } from './pilotage/supabase-simule'

// Plan d'action « Marché extérieur » en 6 étapes (Joseph, 16/11/2026), pour l'équipe et le franchisé.
// L'Annuaire des entreprises est simulé : entreprises et traiteur fictifs autour du magasin. Données fictives uniquement.
const NOM = 'Annecy Test'
const fiche = (etape?: number) => `./#/magasins/${encodeURIComponent(NOM)}?vue=exterieur${etape ? `&etape=${etape}` : ''}`

// Réponse de l'Annuaire pour les codes postaux du rayon : un grand site (groupe de 10 000 salariés, 500 sur place),
// une entreprise de 50 à 99 salariés, l'agence d'un groupe trop petite sur place (écartée), un site à l'effectif non
// publié, un V and B (jamais une cible), un site hors rayon ; un traiteur ; rien pour les autres types
const demandes: string[] = []
async function annuaire(page: Page, { sport = false, leclerc = false } = {}) {
  demandes.length = 0
  const points: { lat: number; lon: number }[] = []
  const centre = () => ({ lat: points.reduce((s, p) => s + p.lat, 0) / points.length, lon: points.reduce((s, p) => s + p.lon, 0) / points.length })
  await page.route(/^https:\/\/geo\.api\.gouv\.fr\//, (r: Route) => {
    const u = new URL(r.request().url())
    if (u.pathname === '/communes' && !u.searchParams.get('lat')) return r.fallback()
    if (!/^\/(communes|departements\/\w+\/communes)$/.test(u.pathname)) return r.fallback()
    if (u.pathname === '/communes') { points.push({ lat: Number(u.searchParams.get('lat')), lon: Number(u.searchParams.get('lon')) }); return r.fulfill({ json: [{ codeDepartement: '74' }] }) }
    const c = centre()
    return r.fulfill({ json: [
      { code: '74010', nom: 'Annecy', population: 130000, codesPostaux: ['74000'], centre: { type: 'Point', coordinates: [c.lon, c.lat] } },
      { code: '74011', nom: 'Cran-Gevrier', population: 17000, codesPostaux: ['74960'], centre: { type: 'Point', coordinates: [c.lon, c.lat + 0.05] } },
      { code: '13201', nom: 'Marseille', codesPostaux: ['13001'], centre: { type: 'Point', coordinates: [5.37, 43.3] } },
    ] })
  })
  await page.route(/^https:\/\/recherche-entreprises\.api\.gouv\.fr\//, (r: Route) => {
    const u = new URL(r.request().url())
    demandes.push(u.search)
    const { lat, lon } = centre()
    const etab = (siret: string, naf: string, tranche: string | null, dlat: number, enseigne?: string) => ({ siret, commune: dlat > 0.03 ? '74011' : '74010', activite_principale: naf, tranche_effectif_salarie: tranche, latitude: String(lat + dlat), longitude: String(lon), adresse: '1 RUE DES ESSAIS 74000 ANNECY', etat_administratif: 'A', liste_enseignes: enseigne ? [enseigne] : null })
    const vide = { results: [], total_pages: 1 }
    // Relecture du dirigeant d'une cible déjà retenue, par son SIREN
    if (u.searchParams.get('q') === '000000006') return r.fulfill({ json: { total_pages: 1, results: [{ siren: '000000006', nom_complet: 'LOGISTIQUE DISCRETE', dirigeants: [{ type_dirigeant: 'personne morale', denomination: 'HOLDING FICTIVE', qualite: 'Gérant' }] }] } })
    const tranches = u.searchParams.get('tranche_effectif_salarie')
    if (tranches) {
      // Comme l'Annuaire : seules les entreprises des tranches demandées (paquets de taille, les plus grosses d'abord)
      return r.fulfill({ json: { total_pages: 1, results: [
        { siren: '000000001', nom_complet: 'ATELIERS FICTIFS DU LAC', tranche_effectif_salarie: '21', dirigeants: [
          { type_dirigeant: 'personne morale', denomination: 'CABINET DE REVISION FICTIF', qualite: 'Commissaire aux comptes titulaire' },
          { type_dirigeant: 'personne physique', nom: 'EXEMPLE', prenoms: 'CAMILLE ANDRE', qualite: 'Président de SAS' },
        ], matching_etablissements: [etab('00000000100011', '28.29B', '21', 0.01)] },
        { siren: '000000002', nom_complet: 'V AND B EXEMPLE', tranche_effectif_salarie: '12', matching_etablissements: [etab('00000000200011', '47.25Z', '12', 0.005)] },
        { siren: '000000004', nom_complet: 'GROUPE AERONAUTIQUE FICTIF', tranche_effectif_salarie: '53', nombre_etablissements_ouverts: 40, finances: { '2023': { ca: 5200000000 } }, matching_etablissements: [etab('00000000400011', '26.51A', '41', 0.04), etab('00000000400029', '26.51A', '32', 0.5)] },
        { siren: '000000005', nom_complet: 'BANQUE FICTIVE', tranche_effectif_salarie: '53', matching_etablissements: [etab('00000000500011', '64.19Z', '02', 0.001)] },
        { siren: '000000006', nom_complet: 'LOGISTIQUE DISCRETE', tranche_effectif_salarie: '22', matching_etablissements: [etab('00000000600011', '52.29A', null, 0.02)] },
        ...(leclerc ? [
        // Le Leclerc d'Avranches (Joseph, 28/12/2026) : l'hypermarché sans enseigne, un petit site de la société porte « E.Leclerc »
        { siren: '000000009', nom_complet: 'SOC DE DISTRIBUTION FICTIVE (SDF)', tranche_effectif_salarie: '31', matching_etablissements: [etab('00000000900011', '47.11F', '22', 0.015), etab('00000000900029', '47.11F', null, 0.018, 'CENTRE DISTRIBUTEUR E.LECLERC')] },
        ] : []),
      ].filter((x) => tranches.split(',').includes(x.tranche_effectif_salarie)) } })
    }
    // Clubs et salles de sport (Joseph, 16/12/2026) : une salle de remise en forme à Annecy, un padel à Cran-Gevrier
    if (sport && (u.searchParams.get('activite_principale') ?? '').includes('93.13Z')) {
      return r.fulfill({ json: { total_pages: 1, results: [
        { siren: '000000007', nom_complet: 'SALLE FICTIVE', matching_etablissements: [etab('00000000700011', '93.13Z', '02', 0.01, 'BASIC FIT')] },
        { siren: '000000008', nom_complet: 'PADEL DU TEST', matching_etablissements: [etab('00000000800011', '93.11Z', '01', 0.05)] },
      ] } })
    }
    if ((u.searchParams.get('activite_principale') ?? '').includes('56.21Z')) {
      return r.fulfill({ json: { total_pages: 1, results: [
        { siren: '000000003', nom_complet: 'SAVEURS SIMULEES', nombre_etablissements_ouverts: 1, finances: { '2022': { ca: 900000 }, '2023': { ca: 1400000 } }, matching_etablissements: [etab('00000000300011', '56.21Z', '03', 0.02, 'TRAITEUR DU TEST')] },
      ] } })
    }
    return r.fulfill({ json: vide })
  })
}

const derniere = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => x.table === 'app_config' && (x.corps as { key?: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : null
}

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('Marché extérieur : repérage, cibles, diagnostic, matrice et plan d’action', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true })
  await annuaire(page)
  await page.goto(fiche())
  const etapes = page.getByRole('navigation', { name: 'Étapes du plan marché extérieur' })
  await expect(etapes.getByRole('button')).toHaveCount(6)
  await expect(etapes.getByRole('button', { name: 'Étape Magasin' })).toHaveAttribute('aria-current', 'step')
  await page.getByLabel('Objectif de CA extérieur sur un an (€ HT)').fill('40000')
  await expect(page.getByText('Enregistré')).toBeVisible()
  expect(derniere(ecritures, 'exterieur_magasins')[NOM].objectif).toBe(40000)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // 2 · Repérage : entreprises de 20 salariés et plus, puis traiteur ; le V and B est écarté
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByLabel('Retenir Ateliers Fictifs Du Lac')).toBeVisible()
  await expect(page.getByLabel('Retenir Traiteur Du Test (Saveurs Simulees)')).toBeVisible()
  await expect(page.getByText(/V And B Exemple/)).toHaveCount(0)
  // L'agence du groupe (3 à 5 salariés sur place) et le site hors rayon sont écartés ; le grand site arrive en tête
  await expect(page.getByText(/Banque Fictive/)).toHaveCount(0)
  await expect(page.getByLabel(/^Retenir Groupe Aeronautique Fictif/)).toHaveCount(1)
  await expect(page.getByLabel(/^Retenir /).first()).toHaveAttribute('aria-label', 'Retenir Groupe Aeronautique Fictif')
  expect(demandes.some((d) => d.includes('code_commune=74010,74011') && !d.includes('13201') && d.includes('tranche_effectif_salarie=22,31,32'))).toBe(true)
  // Paquets de taille séparés : les gros sites ne sont jamais coupés par la limite de pages
  expect(demandes.some((d) => /tranche_effectif_salarie=21&/.test(d))).toBe(true)
  expect(demandes.some((d) => /tranche_effectif_salarie=12&/.test(d))).toBe(true)
  // Cibles conseillées : cœur et raison ; chiffre d'affaires du traiteur (dernière année publiée) ; toutes restent listées
  await expect(page.getByRole('img', { name: /^Conseillée : / })).toHaveCount(3)
  await expect(page.getByRole('img', { name: 'Conseillée : Grand prescripteur : volume d’événements' })).toBeVisible()
  await expect(page.getByText('1,4 M€ (2023)').first()).toBeVisible()
  // Joseph (08/12/2026) : le CA d'une entreprise à plusieurs sites est celui de toute l'entreprise, signalé comme tel
  await expect(page.getByText(/toute l’entreprise, 40 sites/).first()).toBeVisible()
  await expect(page.getByText(/un seul site/).first()).toBeVisible()
  await expect(page.getByLabel(/^Retenir /).last()).toHaveAttribute('aria-label', 'Retenir Logistique Discrete')
  await page.getByRole('button', { name: 'Conseillées · 3' }).click()
  await expect(page.getByLabel('Retenir Logistique Discrete')).toHaveCount(0)
  await page.getByRole('button', { name: 'Conseillées · 3' }).click()
  await expect(page.getByLabel('Retenir Logistique Discrete')).toHaveCount(1)
  // Joseph (17/11/2026) : trier et filtrer la liste ; par colonne sur PC, « Trier par » sur téléphone
  if (isMobile) {
    await page.getByLabel('Trier par').selectOption('distance')
  } else {
    await page.getByRole('button', { name: 'Trier par Distance' }).click()
  }
  await expect(page.getByLabel(/^Retenir /).first()).toHaveAttribute('aria-label', 'Retenir Ateliers Fictifs Du Lac')
  if (isMobile) {
    await page.getByLabel('Trier par').selectOption('pertinence')
  } else {
    await page.getByRole('button', { name: 'Filtrer Effectif du site' }).click()
    await page.getByLabel('Au moins').fill('100')
    await page.keyboard.press('Escape')
    await expect(page.getByLabel(/^Retenir /)).toHaveCount(1)
    await page.getByRole('button', { name: /^Retirer tri et filtres/ }).click()
  }
  await expect(page.getByLabel(/^Retenir /).first()).toHaveAttribute('aria-label', 'Retenir Groupe Aeronautique Fictif')
  // Filtres de la liste : nombre de salariés du site en puces comptées (Joseph, 29/12/2026), puis nom
  const salaries = page.getByRole('group', { name: 'Filtrer par nombre de salariés' })
  await salaries.getByRole('button', { name: '100 salariés et plus · 1' }).click()
  await expect(page.getByRole('button', { name: 'Tous · 1' })).toBeVisible()
  await expect(page.getByLabel('Retenir Groupe Aeronautique Fictif')).toHaveCount(1)
  await salaries.getByRole('button', { name: '50 à 99 salariés · 1' }).click()
  await expect(page.getByLabel('Retenir Ateliers Fictifs Du Lac')).toHaveCount(1)
  await salaries.getByRole('button', { name: 'Effectif non publié · 1' }).click()
  await expect(page.getByLabel('Retenir Logistique Discrete')).toHaveCount(1)
  await salaries.getByRole('button', { name: /^Tous effectifs · / }).click()
  await expect(page.getByRole('button', { name: 'Tous · 4' })).toBeVisible()
  await page.getByLabel('Chercher un nom ou une activité').fill('traiteur')
  await expect(page.getByRole('button', { name: 'Tous · 1' })).toBeVisible()
  await page.getByLabel('Chercher un nom ou une activité').fill('')
  await page.getByRole('button', { name: 'Prescripteurs · 1' }).click()
  await expect(page.getByLabel('Retenir Ateliers Fictifs Du Lac')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tous · 4' }).click()
  await page.getByLabel('Retenir Ateliers Fictifs Du Lac').check()
  await page.getByLabel('Retenir Traiteur Du Test (Saveurs Simulees)').check()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // 3 · Cibles : un business club ajouté à la main
  await page.getByRole('button', { name: 'Cibles', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Mes cibles · 2' })).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter une cible' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter une cible' })
  await d.getByRole('textbox', { name: 'Nom', exact: true }).fill('Club des entrepreneurs fictifs')
  await d.getByLabel('Membres du club').fill('120')
  await d.getByLabel('Événements par an').fill('6')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: 'Mes cibles · 3' })).toBeVisible()
  await expect(page.getByText(/120 membres/).first()).toBeVisible()
  await expect(page.getByText(/6 événements par an/).first()).toBeVisible()
  // Joseph (17/11/2026) : une cible déjà sous contrat avant l'app, CA annuel facultatif, contrat souvent non écrit
  await page.getByRole('button', { name: 'Modifier Club des entrepreneurs fictifs' }).click()
  const k = page.getByRole('dialog', { name: 'Modifier Club des entrepreneurs fictifs' })
  await k.getByLabel('Contrat en cours').check()
  await k.getByLabel('CA annuel du contrat (€ HT)').fill('12000')
  await k.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText(/^Contrat en cours · 12\s000 € HT par an · non écrit$/)).toBeVisible()
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.cibles?.find((c: { nom: string }) => c.nom === 'Club des entrepreneurs fictifs')?.contrat).toEqual({ ca: 12000, ecrit: false })
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // 4 · Diagnostic : l'atelier rapporte (5/5 en direct) sans relais (1/5) → client à signer ; le traiteur partout à 4 → priorité
  await page.getByRole('button', { name: 'Diagnostic', exact: true }).click()
  // Joseph (17/11/2026) : la liste des cibles, on choisit celle à noter ; le panneau garde les notes, on peut y revenir
  await expect(page.getByRole('heading', { name: 'Diagnostic · 3 cibles à noter' })).toBeVisible()
  const noter = async (nom: string, notes: number[]) => {
    await page.getByRole('button', { name: new RegExp(`^(Noter|Modifier le diagnostic de) ${nom}`) }).click()
    const f = page.getByRole('dialog', { name: new RegExp(`^Diagnostic de ${nom}`) })
    for (const [i, c] of ['Potentiel commercial', 'Visibilité', 'Prescription', 'Bénéfice concret attendu', 'Intérêt pour la cause'].entries()) await f.getByRole('button', { name: `${c} : ${notes[i]} sur 5` }).click()
    return f
  }
  const f = await noter('Ateliers Fictifs Du Lac', [5, 1, 1, 5, 1])
  await expect(f.getByText('Valeur directe 5,0 / 5')).toBeVisible()
  await expect(f.getByText('Valeur relais 1,0 / 5')).toBeVisible()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await f.getByRole('button', { name: 'Enregistrer' }).click()
  await (await noter('Traiteur Du Test', [4, 4, 4, 4, 4])).getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: 'Diagnostic · 1 cible à noter' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Modifier le diagnostic de Ateliers Fictifs Du Lac' })).toBeVisible()
  // Retirer une cible depuis le diagnostic, puis « Annuler »
  if (!isMobile) {
    await page.getByRole('button', { name: 'Retirer Club des entrepreneurs fictifs' }).click()
    await expect(page.getByRole('heading', { name: 'Diagnostic · toutes les cibles sont notées' })).toBeVisible()
    await page.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByRole('heading', { name: 'Diagnostic · 1 cible à noter' })).toBeVisible()
  }
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // 5 · Matrice : une cible par case notée, le club hors matrice
  await page.getByRole('button', { name: 'Matrice', exact: true }).click()
  await expect(page.getByText('1 cible pas encore notée, hors matrice.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Priorité' })).toContainText('Traiteur Du Test')
  await expect(page.getByRole('region', { name: 'Client à signer' })).toContainText('Ateliers Fictifs Du Lac')
  await expect(page.getByRole('img', { name: /Matrice des opportunités/ })).toBeVisible()

  // 6 · Plan : la priorité en tête ; CA visé et simulateur sur la cible ; plusieurs actions, chacune une tâche du magasin
  await page.getByRole('button', { name: 'Plan d’action', exact: true }).click()
  await expect(page.getByRole('region', { name: /^Actions pour / }).first()).toHaveAttribute('aria-label', 'Actions pour Traiteur Du Test (Saveurs Simulees)')
  await page.getByRole('button', { name: 'Objectif pour Traiteur Du Test (Saveurs Simulees)' }).click()
  const o = page.getByRole('dialog', { name: /^Objectif pour Traiteur/ })
  await o.getByLabel('CA visé sur un an (€ HT)').fill('8000')
  await o.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByRole('button', { name: 'Ajouter une action pour Traiteur Du Test (Saveurs Simulees)' }).click()
  const a = page.getByRole('dialog', { name: /^Action pour Traiteur/ })
  await expect(a.getByLabel('Action')).toHaveValue('Dégustation et grille tarifaire réservée aux prescripteurs')
  await a.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('list', { name: 'Tâches pour Traiteur Du Test (Saveurs Simulees)' }).getByText('Dégustation et grille tarifaire réservée aux prescripteurs')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter une action pour Traiteur Du Test (Saveurs Simulees)' }).click()
  const a2 = page.getByRole('dialog', { name: /^Action pour Traiteur/ })
  await expect(a2.getByLabel('Action')).toHaveValue('')
  await a2.getByLabel('Action').fill('Relancer en janvier pour les mariages')
  await a2.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('list', { name: 'Tâches pour Traiteur Du Test (Saveurs Simulees)' }).getByRole('listitem')).toHaveCount(2)
  // Les deux actions sont des tâches du magasin, rattachées à la cible
  const taches = () => { const e = ecritures.filter((x) => x.table === 'app_config' && (x.corps as { key?: string }).key === 'actions').at(-1); return e ? JSON.parse((e.corps as { value: string }).value)[NOM] ?? [] : [] }
  await expect.poll(() => taches().filter((t: { exterieur?: { nom: string } }) => t.exterieur?.nom === 'Traiteur Du Test (Saveurs Simulees)').length).toBe(2)
  await expect(page.getByRole('link', { name: 'Chiffrer Traiteur Du Test (Saveurs Simulees) : Contrat extérieur' })).toHaveAttribute('href', /simulateurs\?magasin=.+&sim=exterieur$/)
  await expect(page.getByText('20 %')).toBeVisible() // 8 000 € sur un objectif de 40 000 €
  // L'action se garde juste après les notes : on attend la dernière écriture, celle qui porte le CA visé
  const traiteurEcrit = () => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.cibles?.find((c: { nom: string }) => c.nom.startsWith('Traiteur'))
  await expect.poll(() => traiteurEcrit()?.caVise).toBe(8000)
  expect(derniere(ecritures, 'exterieur_magasins')[NOM].cibles).toHaveLength(3)
  const traiteur = derniere(ecritures, 'exterieur_magasins')[NOM].cibles.find((c: { nom: string }) => c.nom.startsWith('Traiteur'))
  expect(derniere(ecritures, 'exterieur_magasins')[NOM].cibles.find((c: { nom: string }) => c.nom.startsWith('Club'))).toMatchObject({ membres: 120, evenements: 6, caSite: null })
  expect(traiteur).toMatchObject({ categorie: 'prescripteur', source: 'annuaire', caVise: 8000, offre: 'exterieur', notes: { potentiel: 4, cause: 4 } })
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  // Joseph (17/11/2026) : hors du plan, la tâche dit qu'elle vient du Marché extérieur et pour quelle cible
  await expect(page.getByText('Marché extérieur : Traiteur Du Test (Saveurs Simulees)')).toHaveCount(0)
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=actions`)
  await expect(page.getByText('Marché extérieur : Traiteur Du Test (Saveurs Simulees)').first()).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Marché extérieur : le franchisé bâtit le plan de son magasin', async ({ page, isMobile }) => {
  const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] }, persister: true }
  await simulerSupabase(page, franchise)
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto(fiche(3))
  await page.getByRole('button', { name: 'Ajouter une cible' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter une cible' })
  await d.getByRole('textbox', { name: 'Nom', exact: true }).fill('Comité des fêtes fictif')
  await d.getByLabel('Type').click()
  await page.getByRole('option', { name: 'Association ou club' }).click()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Enregistré')).toBeVisible()
  // Relu depuis la base après rechargement : le plan est bien gardé pour son magasin
  await page.reload()
  // Téléphone : l'onglet n'est pas dans la barre (Tâches et Budget y restent), le bouton du haut l'ouvre
  if (isMobile) {
    await page.goto(`./#/magasins/${encodeURIComponent(NOM)}`)
    await page.getByRole('button', { name: 'Prospection' }).click()
  }
  await page.getByRole('button', { name: /^Étape Cibles/ }).click()
  await expect(page.getByRole('heading', { name: 'Mes cibles · 1' })).toBeVisible()
  await expect(page.getByText('Comité des fêtes fictif').first()).toBeVisible()
  // Il ajoute une action : elle devient une tâche de son magasin, gardée après rechargement
  await page.getByRole('button', { name: /^Étape Plan d’action/ }).click()
  await page.getByRole('button', { name: 'Ajouter une action pour Comité des fêtes fictif' }).click()
  const t = page.getByRole('dialog', { name: 'Action pour Comité des fêtes fictif' })
  await t.getByLabel('Action').fill('Proposer la buvette du vide-greniers')
  await t.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('list', { name: 'Tâches pour Comité des fêtes fictif' }).getByText('Proposer la buvette du vide-greniers')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('list', { name: 'Tâches pour Comité des fêtes fictif' }).getByText('Proposer la buvette du vide-greniers')).toBeVisible()
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Marché extérieur : annuaire injoignable, un message humain et l’ajout à la main reste possible', async ({ page }) => {
  await seConnecter(page)
  await page.route(/^https:\/\/recherche-entreprises\.api\.gouv\.fr\//, (r) => r.fulfill({ status: 503, body: '' }))
  await page.goto(fiche(2))
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByText('L’Annuaire des entreprises ne répond pas pour le moment. Réessaie dans quelques minutes, ou ajoute tes cibles à la main à l’étape suivante.')).toBeVisible()
})

test('Prospection : l’Annuaire saturé (trop de demandes) est réessayé après l’attente demandée', async ({ page }) => {
  await seConnecter(page)
  await annuaire(page)
  // L'Annuaire limite à 7 appels par seconde : les premiers appels répondent 429, la recherche repart seule ensuite
  let refus = 3
  const departs: number[] = []
  await page.route(/^https:\/\/recherche-entreprises\.api\.gouv\.fr\//, (r) => {
    departs.push(Date.now())
    if (refus-- > 0) return r.fulfill({ status: 429, headers: { 'Retry-After': '1' }, body: '' })
    return r.fallback()
  })
  await page.goto(fiche(2))
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByLabel('Retenir Ateliers Fictifs Du Lac')).toHaveCount(1, { timeout: 20000 })
  await expect(page.getByText('L’Annuaire des entreprises ne répond pas pour le moment.', { exact: false })).toHaveCount(0)
  // Jamais plus de 7 appels dans la même seconde
  for (const d of departs) expect(departs.filter((x) => x >= d && x < d + 1000).length).toBeLessThanOrEqual(7)
})

test('Marché extérieur : repérage autour d’une autre adresse, celle d’un concurrent par exemple', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true })
  await page.goto(fiche())
  await page.getByLabel('Chercher autour d’une autre adresse').fill('Rue sans commune')
  await page.getByRole('button', { name: 'Centrer ici' }).click()
  await expect(page.getByText('Adresse introuvable. Ajoute le code postal et la ville.')).toBeVisible()
  await page.getByLabel('Chercher autour d’une autre adresse').fill('12 rue du Concurrent, 74960 Cran-Gevrier')
  await page.getByRole('button', { name: 'Centrer ici' }).click()
  await expect(page.getByText('Repérage centré sur 12 rue du Concurrent, 74960 Cran-Gevrier')).toBeVisible()
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.centre?.adresse).toBe('12 rue du Concurrent, 74960 Cran-Gevrier')
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Repérage autour de 12 rue du Concurrent, 74960 Cran-Gevrier' })).toBeVisible()
  await page.getByRole('button', { name: 'Magasin', exact: true }).click()
  await page.getByRole('button', { name: 'Revenir au magasin' }).click()
  await expect(page.getByLabel('Chercher autour d’une autre adresse')).toBeVisible()
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.centre ?? null).toBeNull()
})

test('Marché extérieur depuis le menu : on choisit le magasin, puis son plan', async ({ page, isMobile }) => {
  await seConnecter(page)
  await page.goto('./')
  if (isMobile) {
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await page.getByRole('menu').getByRole('menuitem', { name: 'Prospection' }).click()
  } else {
    await page.getByRole('navigation').getByRole('button', { name: 'Prospection' }).click()
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Prospection' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Magasin' }).fill(NOM)
  await page.getByRole('option', { name: NOM }).click()
  await expect(page.getByRole('link', { name: 'Fiche du magasin' })).toHaveAttribute('href', new RegExp(encodeURIComponent(NOM)))
  await expect(page.getByRole('navigation', { name: 'Étapes du plan marché extérieur' }).getByRole('button')).toHaveCount(6)
  await page.getByLabel('Objectif de CA extérieur sur un an (€ HT)').fill('25000')
  await expect(page.getByText('Enregistré')).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Marché extérieur depuis le menu du franchisé : ouvre le plan de son magasin sur place', async ({ page }) => {
  await simulerSupabase(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto('./#/marche-exterieur')
  // Sur place, sans renvoi vers la fiche du magasin (Joseph, 31/12/2026)
  await expect(page).toHaveURL(/#\/marche-exterieur$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Prospection' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Choisir le magasin' })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Étapes du plan marché extérieur' }).getByRole('button')).toHaveCount(6)
})

// Joseph (16/12/2026) : ne prospecter que les communes qui ne sont pas le terrain d'un autre V and B ; clubs et salles de
// sport avec des idées de partenariat ; export PDF de la matrice et du plan, ou fiche vierge
test('Prospection : communes choisies, clubs sportifs et export PDF', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  const annecy = magasinsFictifs.find((x) => x.n === NOM)!
  const voisin = { ...annecy, n: 'Voisin Test', code: '901', lat: annecy.lat + 0.08 }
  await page.addInitScript(() => { (window as unknown as { impressions: number }).impressions = 0; window.print = () => { (window as unknown as { impressions: number }).impressions++ } })
  await seConnecter(page, { ecritures, persister: true, magasinsEnPlus: [voisin] })
  await annuaire(page, { sport: true })
  await page.goto(fiche())
  // Cran-Gevrier est plus proche de Voisin Test : décochée d'office
  const zone = page.getByRole('region', { name: 'Communes prospectées' })
  await expect(zone.getByText('1 sur 2 · 1 plus proche d’un autre V and B · proposition de l’app')).toBeVisible()
  await zone.getByRole('button', { name: 'Choisir les communes' }).click()
  await expect(zone.getByRole('checkbox', { name: /^Annecy \(74000\)/ })).toBeChecked()
  await expect(zone.getByRole('checkbox', { name: /^Cran-Gevrier \(74960\)/ })).not.toBeChecked()
  await expect(zone.getByText(/plus proche de Voisin Test/)).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // Repérage dans la seule commune d'Annecy : la salle de sport, pas le padel de Cran-Gevrier
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await expect(page.getByText('1 commune prospectée : Annecy')).toBeVisible()
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByLabel('Retenir Basic Fit (Salle Fictive)')).toBeVisible()
  await expect(page.getByText(/Padel Du Test/)).toHaveCount(0)
  expect(demandes.some((d) => d.includes('code_commune=74010&') && d.includes('93.13Z'))).toBe(true)
  await page.getByRole('button', { name: 'Clubs et salles de sport · 1' }).click()
  await page.getByLabel('Retenir Basic Fit (Salle Fictive)').check()

  // Cran-Gevrier ajoutée à la main : le choix est enregistré et la recherche la couvre
  await page.getByRole('button', { name: 'Magasin', exact: true }).click()
  await zone.getByRole('button', { name: 'Choisir les communes' }).click()
  await zone.getByRole('checkbox', { name: /^Cran-Gevrier/ }).check()
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.communes).toEqual(['74010', '74011'])
  await expect(zone.getByText('2 sur 2 · 1 plus proche d’un autre V and B · choix enregistré')).toBeVisible()
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByLabel('Retenir Padel Du Test')).toBeVisible()

  // Plan d'action : idées de partenariat proposées pour la salle de sport
  await page.getByRole('button', { name: /^Étape Plan d’action/ }).click()
  await page.getByRole('button', { name: 'Ajouter une action pour Basic Fit (Salle Fictive)' }).click()
  const t = page.getByRole('dialog', { name: 'Action pour Basic Fit (Salle Fictive)' })
  await t.getByRole('group', { name: 'Idées de partenariat' }).getByRole('button', { name: 'Remise V and B aux adhérents sur présentation de leur carte' }).click()
  await expect(t.getByLabel('Action')).toHaveValue('Remise V and B aux adhérents sur présentation de leur carte')
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await t.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('list', { name: 'Tâches pour Basic Fit (Salle Fictive)' }).getByText('Remise V and B aux adhérents sur présentation de leur carte')).toBeVisible()

  // Export PDF : matrice, plan d'action et communes ; puis la fiche vierge
  await page.getByRole('button', { name: 'Exporter en PDF' }).click()
  const f = page.getByRole('dialog', { name: `Prospection · ${NOM}` })
  await expect(f.getByRole('img', { name: /^Matrice des opportunités : 0 cible placée/ })).toBeVisible()
  await expect(f.getByRole('table', { name: 'Plan d’action' }).getByText('Remise V and B aux adhérents sur présentation de leur carte')).toBeVisible()
  await expect(f.getByText('Communes prospectées · 2')).toBeVisible()
  await f.getByRole('button', { name: 'Télécharger en PDF' }).click()
  expect(await page.evaluate(() => (window as unknown as { impressions: number }).impressions)).toBe(1)
  expect(await textesTropPetits(page)).toEqual([])
  await f.getByRole('button', { name: 'Fermer' }).click()
  await page.getByRole('button', { name: 'Fiche vierge' }).click()
  const v = page.getByRole('dialog', { name: `Fiche de prospection à remplir · ${NOM}` })
  await expect(v.getByRole('img', { name: 'Matrice des opportunités vierge' })).toBeVisible()
  await expect(v.getByRole('table', { name: 'Diagnostic à remplir' }).getByRole('row')).toHaveCount(13)
})

// Joseph (28/12/2026) : le Leclerc d'Avranches manquait. Société sans enseigne déclarée sur l'hypermarché, une enseigne
// « E.Leclerc » sur un petit site : elle vaut pour toute la société, et « leclerc » la retrouve, points et accents ignorés
test('Prospection : enseigne de la société reprise sur tous ses sites, retrouvée par son nom', async ({ page }) => {
  await seConnecter(page, { persister: true })
  await annuaire(page, { leclerc: true })
  await page.goto(fiche())
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  await expect(page.getByLabel('Retenir Groupe Aeronautique Fictif')).toBeVisible()
  await expect(page.getByLabel('Retenir Centre Distributeur E.leclerc (Soc De Distribution Fictive (Sdf))')).toHaveCount(2)
  await page.getByLabel('Chercher un nom ou une activité').fill('leclerc')
  await expect(page.getByRole('button', { name: 'Tous · 2' })).toBeVisible()
  await page.getByLabel('Chercher un nom ou une activité').fill('distribution fictive')
  await expect(page.getByRole('button', { name: 'Tous · 2' })).toBeVisible()
  await page.getByLabel('Chercher un nom ou une activité').fill('E Leclerc')
  await expect(page.getByRole('button', { name: 'Tous · 2' })).toBeVisible()
})

test('Prospection : dirigeant repris de l’Annuaire, téléphone et e-mail saisis sur la cible', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true })
  await annuaire(page)
  await page.goto(fiche())
  await page.getByRole('button', { name: 'Repérage', exact: true }).click()
  await page.getByRole('button', { name: 'Chercher dans un rayon de 10 km' }).click()
  // Le président, jamais le commissaire aux comptes ; prénom usuel seulement
  await expect(page.getByText('Camille Exemple, Président de SAS')).toBeVisible()
  await expect(page.getByText(/Cabinet De Revision/)).toHaveCount(0)
  await page.getByLabel('Retenir Ateliers Fictifs Du Lac').check()
  await page.getByLabel('Retenir Logistique Discrete').check()
  await page.getByRole('button', { name: 'Cibles', exact: true }).click()
  await expect(page.getByText('Camille Exemple, Président de SAS')).toBeVisible()
  await page.getByRole('button', { name: 'Modifier Ateliers Fictifs Du Lac' }).click()
  const d = page.getByRole('dialog', { name: 'Modifier Ateliers Fictifs Du Lac' })
  await expect(d.getByLabel('Dirigeant')).toHaveValue('Camille Exemple, Président de SAS')
  await expect(d.getByRole('link', { name: 'Chercher le standard' })).toHaveAttribute('href', /google\.com\/search\?q=Ateliers%20Fictifs%20Du%20Lac%20Annecy%20t%C3%A9l%C3%A9phone/)
  await expect(d.getByRole('link', { name: 'Chercher le dirigeant' })).toHaveAttribute('href', /linkedin\.com\/.*Camille%20Exemple%20Ateliers/)
  await d.getByLabel('Téléphone').fill('04 00 00 00 00')
  await d.getByLabel('E-mail').fill('camille@exemple')
  await expect(d.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()
  await d.getByLabel('E-mail').fill('camille@exemple.test')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('link', { name: '04 00 00 00 00' })).toHaveAttribute('href', 'tel:0400000000')
  await expect(page.getByRole('link', { name: 'camille@exemple.test' })).toHaveAttribute('href', 'mailto:camille@exemple.test')
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.cibles?.find((c: { nom: string }) => c.nom === 'Ateliers Fictifs Du Lac'))
    .toMatchObject({ dirigeant: 'Camille Exemple, Président de SAS', telephone: '04 00 00 00 00', email: 'camille@exemple.test' })
  // Cible sans dirigeant connu : relu dans l'Annuaire par son SIREN à l'ouverture
  await page.getByRole('button', { name: 'Modifier Logistique Discrete' }).click()
  await expect(page.getByRole('dialog', { name: 'Modifier Logistique Discrete' }).getByLabel('Dirigeant')).toHaveValue('Holding Fictive, Gérant')
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})

test('Prospection : une cible à lancer plus tard et des notes pour garder la trace', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true })
  await page.goto(fiche(3))
  // Deux cibles saisies à la main : l'une travaillée tout de suite, l'autre à fort potentiel mise de côté
  for (const nom of ['Club fictif du lac', 'Grand comité fictif']) {
    await page.getByRole('button', { name: 'Ajouter une cible' }).click()
    const d = page.getByRole('dialog', { name: 'Ajouter une cible' })
    await d.getByRole('textbox', { name: 'Nom', exact: true }).fill(nom)
    await d.getByRole('button', { name: 'Enregistrer' }).click()
    await expect(d).toHaveCount(0)
  }
  await page.getByRole('button', { name: 'Modifier Grand comité fictif' }).click()
  const d = page.getByRole('dialog', { name: 'Modifier Grand comité fictif' })
  await d.getByLabel('Commencer à travailler la cible').click()
  await page.getByRole('option', { name: 'Mars 2027' }).click()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('À lancer en mars 2027')).toBeVisible()
  await expect(page.getByText('1 à lancer plus tard')).toBeVisible()
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.cibles?.find((c: { nom: string }) => c.nom === 'Grand comité fictif')?.lancement).toBe('2027-03')

  // Une note depuis la liste des cibles
  await page.getByRole('button', { name: 'Ajouter une note sur Grand comité fictif' }).click()
  const n = page.getByRole('dialog', { name: 'Notes sur Grand comité fictif' })
  await expect(n.getByText(/Aucune note pour l’instant/)).toBeVisible()
  await n.getByLabel('Nouvelle note').fill('Croisé le président au salon, à rappeler après le budget')
  await n.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('button', { name: 'Notes sur Grand comité fictif (1)' })).toBeVisible()

  // Plan d'action : la cible mise de côté passe sous « Lancement programmé », avec sa dernière note
  await page.getByRole('button', { name: /^Étape Plan d’action/ }).click()
  await expect(page.getByRole('heading', { name: 'Lancement programmé · 1' })).toBeVisible()
  const plusTard = page.getByLabel('Cibles à lancer plus tard')
  await expect(plusTard.getByRole('region', { name: 'Actions pour Grand comité fictif' })).toBeVisible()
  await expect(plusTard.getByRole('region', { name: 'Actions pour Club fictif du lac' })).toHaveCount(0)
  await expect(plusTard.getByText('Lancement prévu en mars 2027.')).toBeVisible()
  await expect(plusTard.getByText('Croisé le président au salon, à rappeler après le budget')).toBeVisible()
  await expect(plusTard.getByText(/27\/10\/2026/)).toBeVisible()
  // Deuxième note, la plus récente en tête de l'historique ; on retire la première
  await page.getByRole('button', { name: 'Notes sur Grand comité fictif' }).click()
  const n2 = page.getByRole('dialog', { name: 'Notes sur Grand comité fictif' })
  await expect(n2.getByRole('list', { name: 'Historique des notes sur Grand comité fictif' }).getByRole('listitem')).toHaveCount(1)
  await n2.getByLabel('Nouvelle note').fill('Mail envoyé au secrétariat')
  await n2.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(plusTard.getByText('Mail envoyé au secrétariat')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notes sur Grand comité fictif' })).toHaveText(/Notes · 2/)
  await expect.poll(() => derniere(ecritures, 'exterieur_magasins')?.[NOM]?.cibles?.find((c: { nom: string }) => c.nom === 'Grand comité fictif')?.journal?.length).toBe(2)
  // Remis à maintenant depuis l'objectif : la cible revient dans le plan courant
  await page.getByRole('button', { name: 'Objectif pour Grand comité fictif' }).click()
  const o = page.getByRole('dialog', { name: 'Objectif pour Grand comité fictif' })
  await o.getByLabel('Commencer à travailler la cible').click()
  await page.getByRole('option', { name: 'Dès maintenant' }).click()
  await o.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('heading', { name: /^Lancement programmé/ })).toHaveCount(0)
  // Gardé après rechargement
  await page.reload()
  await expect(page.getByText('Mail envoyé au secrétariat')).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
})
