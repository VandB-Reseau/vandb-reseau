import { expect, test, type Page } from '@playwright/test'
import { deplierPoint, ouvrirOnglet, seConnecter, simulerSupabase, textesTropPetits, COMPTE, type Ecriture, type OptionsSimulation } from './supabase-simule'

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

// Paul MULTI, franchisé fictif d'Annecy Test et de Rennes Test
const PAUL = { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test', 'Rennes Test'] }
const espace = {
  visites: [
    { id: 50, store: 'Annecy Test', visit_date: '2026-09-15', type: 'terrain', visitor: 'Hugo FICTIF', signed_required: false, docs: [], notes: '', sections: ['', '', 'Vitrine propre.', '', '', 'Bon mois.'],
      action_plan: [{ id: 'b1', action: 'Lancer une dégustation', porteur: 'Paul MULTI', echeance: '2026-09-30' }, { id: 'b2', action: 'Former au conseil', porteur: 'Hugo FICTIF', echeance: '2099-01-31' }] },
    { id: 51, store: 'Annecy Test', visit_date: '2099-01-10', type: 'terrain', visitor: 'Hugo FICTIF', signed_required: false, docs: [] },
    // Compte rendu d'échange (0055, 25/11/2026) : lu par le franchisé comme un compte rendu, sans PDF
    { id: 52, store: 'Annecy Test', visit_date: '2026-10-20', type: 'appel', visitor: 'Hugo FICTIF', signed_required: false, docs: [], notes: 'Dégustation du samedi relancée, on refait le point fin novembre.' },
  ],
  campagnes: { liste: [{ id: 'noel', nom: 'Noël', debut: '2020-01-01', fin: '2099-12-31', points: [{ id: 'p1', libelle: 'Vitrine de Noël' }, { id: 'p2', libelle: 'Coffrets en tête de gondole' }], perimetre: 'tous', magasins: [] }],
    constats: { noel: { 'Annecy Test': { p1: { fait: true, date: '2026-10-01', par: 'Hugo FICTIF' } } } } },
  pratiques: [{ id: 'bp1', magasin: 'Lyon Test', date: '2026-09-01', titre: 'Dégustation du vendredi', theme: 'Animation et événements', texte: 'Une dégustation chaque vendredi soir.', par: 'Noé MODELE', photos: [], reprises: [] }],
}

async function seConnecterFranchise(page: Page, options: OptionsSimulation = {}) {
  await seConnecter(page, { acces: PAUL, espace, ...options })
}

test('un franchisé arrive sur son accueil, limité à ses magasins', async ({ page, isMobile }, info) => {
  const ecritures: Ecriture[] = []
  await seConnecterFranchise(page, { ecritures })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil')
  await deplierPoint(page)
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav.getByRole('button')).toHaveText(isMobile ? ['Accueil', 'Magasin', /Tâches$/, /Plus$/] : ['Accueil', 'Mes magasins', 'Mon budget', 'Simulateurs', 'Prospection', 'Concurrence', 'Pilotage', /Tâches/, /Mes demandes/, /Bonnes pratiques/])
  await expect(page.getByText('Paramètres')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Rechercher' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Magasins affichés' }).getByRole('button')).toHaveText(['Tous mes magasins', 'Annecy Test', 'Rennes Test'])
  for (const t of ['Mes chiffres', 'Repères réseau · septembre 2026', 'Mes tâches', 'Visites et audits', 'Campagnes en cours', 'Mon équipe V and B', 'Actualités']) {
    await expect(page.getByRole('heading', { name: t, exact: true })).toBeVisible()
  }
  // Tâches : celle en retard d'abord ; rien de Lyon ni de Brest
  const actions = page.getByRole('list', { name: 'Tâches en cours' }).getByRole('listitem')
  // + 3 points de la campagne Noël non constatés faits (2 magasins × 2 points, 1 déjà fait), échéance en fin de campagne (18/11/2026)
  await expect(actions).toHaveCount(5)
  await expect(actions.filter({ hasText: 'Campagne : Noël' })).toHaveCount(3)
  await expect(actions.first()).toContainText('Lancer une dégustation')
  await expect(actions.first()).toContainText('En retard')
  await expect(page.getByText('Refaire la vitrine')).toHaveCount(0)
  // Actualités de ses magasins ; seule exception : les bonnes pratiques, communes à tout le réseau, citent leur magasin
  await expect(page.getByText(/Brest Test/)).toHaveCount(0)
  await expect(page.getByText(/Lyon Test/)).toHaveCount(1)
  await expect(page.getByRole('article', { name: 'Dégustation du vendredi' })).toContainText('Lyon Test')
  // Aucun libellé de pilotage interne
  await expect(page.getByText(/Décroche|À surveiller|nine box/i)).toHaveCount(0)
  await expect(page.getByText('Hugo FICTIF').first()).toBeVisible()
  await expect(page.getByText('Alex NORD')).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-franchise-dashboard.png`, fullPage: true })
  // Un seul magasin choisi : chiffres détaillés et repères
  await page.getByRole('button', { name: 'Annecy Test', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Mes chiffres · septembre 2026' })).toBeVisible()
  // Tuiles comme sur l'accueil de l'équipe (Joseph, 23/10/2026) : le CA sur toute la largeur, puis deux par ligne sur téléphone
  const chiffres = page.getByRole('region', { name: 'Mes chiffres' })
  await expect(chiffres.getByRole('group', { name: 'CA cumulé' })).toContainText('vs septembre 2025')
  // Choix 119 : le chiffre dit en clair
  await expect(chiffres.getByRole('group', { name: 'CA cumulé' })).toContainText(/En septembre 2026, tu fais (autant|[\d,]+\s% de (plus|moins)) qu’en septembre 2025\./)
  await expect(chiffres.getByRole('group')).toHaveCount(5)
  const reperes = page.getByRole('region', { name: 'Repères réseau' })
  // Refonte vague 2 (19A) : repères repliés en bas de l'accueil
  await expect(reperes.getByRole('group')).toHaveCount(0)
  await reperes.getByRole('button', { name: 'Afficher' }).click()
  const panier = reperes.getByRole('group', { name: 'Panier moyen HT cave' })
  await expect(panier).toContainText('Médiane 38,00 €')
  await expect(panier).toContainText('Au-dessus de la médiane')
  await expect(reperes.getByRole('group', { name: 'Évolution du CA vs N-1' })).toContainText('Au-dessus de la médiane')
  const [t1, t2] = await Promise.all([panier, reperes.getByRole('group', { name: 'Évolution du CA vs N-1' })].map(async (l) => (await l.boundingBox())!))
  expect(Math.abs(t1.y - t2.y)).toBeLessThan(2)
  if (isMobile) {
    const boutons = nav.getByRole('button')
    for (const b of await boutons.all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  }
  await page.screenshot({ path: `captures/${info.project.name}-franchise-magasin-choisi.png`, fullPage: true })
  // Le franchisé n'écrit rien et ne lit aucune table directement : seulement les fonctions de lecture qui lui sont dédiées
  // menus_caches (0069) : les pages cachées par le Directeur, sans aucune donnée du réseau
  expect(ecritures.filter((e) => !/^rpc\/(\w+_franchise|menus_caches)$/.test(e.table))).toEqual([])
  expect(ecritures.filter((e) => e.table === 'rpc/espace_franchise').map((e) => e.corps)).toEqual([{}])
})

test('la fiche magasin du franchisé est en lecture seule, avec le compte rendu complet', async ({ page, isMobile }, info) => {
  await seConnecterFranchise(page)
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: isMobile ? 'Magasin' : 'Mes magasins', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Annecy Test', 'Rennes Test'])
  await page.getByRole('link', { name: /Annecy Test/ }).click()
  const onglets = page.getByRole('tablist', { name: 'Rubriques de Annecy Test' })
  // Plus d'onglet Messages, comme pour l'équipe : le picto message ouvre le groupe du magasin (Joseph, 23/10/2026)
  await expect(onglets.getByRole('tab')).toHaveText((isMobile ? ['Vue d’ensemble', 'Tâches', 'Chiffres', 'Budget', 'Marché extérieur', 'Concurrence', 'Équipements', 'Historique'] : ['Vue d’ensemble', 'Tâches', 'Chiffres', 'Budget', 'Marché extérieur', 'Prospection', 'Concurrence', 'Équipements', 'Historique']))
  await expect(page.getByRole('button', { name: /Modifier|Réaffecter|Saisir/ })).toHaveCount(0)
  // 313 : plus de compteurs dans l'en-tête ; les infos du magasin s'ouvrent par le picto « Infos »
  await expect(page.getByRole('region', { name: 'Fil du magasin' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Infos du magasin' }).click()
  const infos = page.getByRole('dialog', { name: 'Infos du magasin' })
  await expect(infos.getByText('Paul MULTI')).toBeVisible()
  await page.screenshot({ path: `captures/${info.project.name}-franchise-fiche-profil.png`, fullPage: true })
  await page.keyboard.press('Escape')
  await expect(infos).toBeHidden()
  // 314 : les visites dans l'Historique, les campagnes sous les Tâches
  await ouvrirOnglet(page, 'Historique', onglets)
  await expect(page.getByText('À venir', { exact: true })).toBeVisible()
  await expect(page.getByText('2 tâches au plan · 0 faite')).toBeVisible()
  await expect(page.getByText('Dégustation du samedi relancée, on refait le point fin novembre.')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Compte rendu du 20 oct/ })).toHaveCount(0)
  await page.screenshot({ path: `captures/${info.project.name}-franchise-fiche-visites.png`, fullPage: true })
  await page.getByRole('link', { name: /^Compte rendu du 15 sept/ }).click()
  await expect(page.getByText('Vitrine propre.')).toBeVisible()
  await expect(page.getByText('Bon mois.')).toBeVisible()
  await page.goBack()
  await ouvrirOnglet(page, 'Tâches', page.getByRole('tablist', { name: 'Rubriques de Annecy Test' }))
  await expect(page.getByRole('heading', { name: 'Noël' })).toBeVisible()
  await expect(page.getByText('Vitrine de Noël')).toBeVisible()
  await expect(page.getByText('En partie')).toBeVisible()
  await ouvrirOnglet(page, 'Chiffres', page.getByRole('tablist', { name: 'Rubriques de Annecy Test' }))
  await expect(page.getByRole('heading', { name: 'Mois enregistrés' })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  // Le picto message ouvre le groupe du magasin dans Messages ; l'ancien onglet y mène aussi
  await page.getByRole('button', { name: 'Écrire un message' }).click()
  await expect(page).toHaveURL(/#\/echanges\/magasin\/Annecy%20Test$/)
  await page.goto('./#/magasins/Annecy%20Test?vue=messages')
  await expect(page).toHaveURL(/#\/echanges\/magasin\/Annecy%20Test$/)
})

test('un franchisé d’un seul magasin arrive sur sa fiche par l’onglet Mes magasins ; ses bonnes pratiques sont dans l’Activité', async ({ page, isMobile }, info) => {
  await seConnecter(page, { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] }, espace: { ...espace, pratiques: [...espace.pratiques,
    { id: 'bp2', magasin: 'Annecy Test', date: '2026-09-20', titre: 'Coffrets à composer', theme: 'Vente additionnelle', texte: 'Le client choisit trois bouteilles.', par: 'Hugo FICTIF', photos: [], reprises: [] }] } })
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: isMobile ? 'Magasin' : 'Mes magasins', exact: true }).click()
  await expect(page).toHaveURL(/#\/magasins\/Annecy%20Test$/)
  const onglets = page.getByRole('tablist', { name: 'Rubriques de Annecy Test' })
  await expect(onglets).toBeVisible()
  await ouvrirOnglet(page, 'Historique', onglets)
  await expect(page.getByRole('article', { name: 'Coffrets à composer' })).toBeVisible()
  await expect(page.getByText('Dégustation du vendredi')).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-franchise-fiche-pratiques.png`, fullPage: true })
})

test('un franchisé ne peut ouvrir ni un autre magasin ni les écrans de l’équipe', async ({ page }) => {
  await seConnecterFranchise(page)
  await page.goto('./#/magasins/Lyon%20Test')
  await expect(page.getByText('Magasin introuvable')).toBeVisible()
  for (const ecran of ['/equipe', '/parametres/reglages', '/visites', '/plus/sante', '/parametres/franchises']) {
    await page.goto(`./#${ecran}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil')
  }
  // Choix 217 (15/11/2026) : la page du franchisé est « Bonnes pratiques », sans onglets
  await page.goto('./#/infos')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bonnes pratiques')
  await expect(page.getByRole('heading', { name: 'Dégustation du vendredi' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Modifier|Ajouter/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Lyon Test' })).toHaveCount(0)
})

test('un compte sans accès ouvert ne voit rien', async ({ page }) => {
  await simulerSupabase(page, { acces: { role: 'sans_acces' } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByText('Ton accès n’est pas encore ouvert')).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
})

test('le Directeur ouvre l’accès d’un franchisé et voit son espace', async ({ page }, info) => {
  const ecritures: Ecriture[] = []
  const options: OptionsSimulation = { ecritures, accesFranchises: [], espace }
  await seConnecter(page, options)
  await page.goto('./#/equipe/franchise/Paul%20MULTI')
  const acces = page.getByRole('heading', { name: 'Accès à l’app' }).locator('xpath=ancestor::div[contains(@class,"MuiCard-root")]')
  await acces.getByLabel('Email du compte').fill('inconnu@exemple.test')
  await acces.getByRole('button', { name: 'Ouvrir l’accès' }).click()
  await expect(acces.getByText('Aucun compte n’existe avec cet email. Crée-le dans Réglages, Utilisateurs.')).toBeVisible()
  await acces.getByLabel('Email du compte').fill('paul@exemple.test')
  await acces.getByRole('button', { name: 'Ouvrir l’accès' }).click()
  await expect(page.getByText('Accès ouvert pour Paul MULTI.')).toBeVisible()
  const ouverture = ecritures.filter((e) => e.table === 'rpc/ouvrir_acces_franchise').at(-1)!
  expect(ouverture.corps).toEqual({ p_email: 'paul@exemple.test', p_franchise: 'Paul MULTI', p_magasins: ['Annecy Test', 'Rennes Test'] })
  await expect(acces.getByText('paul@exemple.test')).toBeVisible()
  await expect(acces.getByText('Jamais connecté')).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-franchise-acces.png`, fullPage: true })
  // Aperçu : la même fonction de la base, pour ce franchisé
  await acces.getByRole('button', { name: 'Voir son espace' }).click()
  await expect(page.getByRole('region', { name: 'Aperçu' })).toContainText('Espace de Paul MULTI')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil')
  expect(ecritures.filter((e) => e.table === 'rpc/espace_franchise').at(-1)!.corps).toEqual({ p_franchise: 'Paul MULTI', p_magasins: ['Annecy Test', 'Rennes Test'] })
  await page.screenshot({ path: `captures/${info.project.name}-franchise-apercu.png`, fullPage: true })
  // Rechargement : l'aperçu reste ouvert ; le quitter ramène à la fiche du franchisé
  await page.reload()
  await expect(page.getByRole('region', { name: 'Aperçu' })).toBeVisible()
  await page.getByRole('button', { name: 'Quitter l’aperçu' }).click()
  await expect(page.getByRole('heading', { name: 'Paul MULTI', level: 1 })).toBeVisible()
  // Couper l'accès
  await acces.getByRole('button', { name: 'Couper l’accès' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Couper l’accès' }).click()
  await expect(page.getByText('Accès de Paul MULTI coupé.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/couper_acces_franchise').at(-1)!.corps).toEqual({ p_user: 'u-nouveau' })
  await expect(acces.getByLabel('Email du compte')).toBeVisible()
})

test('les accès suivent les magasins du franchisé à chaque chargement', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, accesFranchises: [
    { user_id: 'u1', email: 'paul@exemple.test', franchise: 'Paul MULTI', magasins: ['Annecy Test'] },
    { user_id: 'u2', email: 'ancien@exemple.test', franchise: 'Nom inconnu', magasins: ['Gap Test'] },
  ] })
  await expect.poll(() => ecritures.filter((e) => e.table === 'rpc/maj_acces_franchise').map((e) => e.corps)).toEqual([
    { p_user: 'u1', p_franchise: 'Paul MULTI', p_magasins: ['Annecy Test', 'Rennes Test'] },
  ])
})

test('sans le script de la base, l’équipe garde son app et les accès sont signalés inactifs', async ({ page }) => {
  await seConnecter(page, { acces: null })
  await page.goto('./#/equipe/franchise/Paul%20MULTI')
  await expect(page.getByText('Les accès franchisés ne sont pas encore activés dans la base.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Paul MULTI', level: 1 })).toBeVisible()
})

test('chacun peut changer son mot de passe', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecterFranchise(page, { ecritures })
  await page.getByRole('button', { name: 'Mon compte' }).click()
  await page.getByRole('menuitem', { name: 'Changer mon mot de passe' }).click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nouveau mot de passe').fill('court')
  await expect(d.getByText('8 caractères au moins')).toBeVisible()
  await d.getByLabel('Nouveau mot de passe').fill('nouveau-mot-de-passe')
  await d.getByLabel('Confirmer le mot de passe').fill('nouveau-mot-de-passe')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Mot de passe changé.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'auth/user')?.corps).toMatchObject({ password: 'nouveau-mot-de-passe' })
})

test('la connexion d’un franchisé n’affiche jamais l’app de l’équipe, même un instant', async ({ page }) => {
  await simulerSupabase(page, { acces: PAUL, espace })
  const vus: string[] = []
  // Exception écrite (CLAUDE.md) : le schéma pilotage, où il lit les lignes de ses magasins (commentaires de son budget
  // pour la cloche, vague 2)
  page.on('request', (r) => { if (r.url().includes('/rest/v1/') && !r.url().includes('/rpc/') && r.headers()['accept-profile'] !== 'pilotage') vus.push(r.url()) })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accueil')
  expect(vus).toEqual([])
})

test('l’accueil du franchisé : le fil au centre, à faire et visites à droite', async ({ page, isMobile }, info) => {
  await seConnecterFranchise(page)
  await page.getByRole('button', { name: 'Annecy Test', exact: true }).click()
  await deplierPoint(page)
  const aFaire = page.getByRole('region', { name: 'À faire' })
  // 348 : sur téléphone, « Clôturer » est dans le bandeau du haut, pas répété dans À faire
  await expect(aFaire.getByRole('link')).toHaveText(isMobile ? [/Relire mon budget/] : [/Clôturer septembre 2026/, /Relire mon budget/])
  if (!isMobile) {
    // Vague 8 (Joseph, 11/11/2026) : le fil en premier plan à gauche ; mes chiffres et à faire à droite
    const [chiffres, gauche, droite] = await Promise.all([page.getByRole('region', { name: 'Mes chiffres' }), page.getByRole('region', { name: 'Actualités' }), aFaire].map(async (l) => (await l.boundingBox())!))
    expect(chiffres.x).toBeGreaterThan(gauche.x + gauche.width)
    expect(gauche.y).toBeLessThanOrEqual(chiffres.y + 1)
    expect(droite.x).toBeGreaterThan(gauche.x + gauche.width)
  } else for (const l of await aFaire.getByRole('link').all()) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  expect(await textesTropPetits(page)).toEqual([])
  await page.screenshot({ path: `captures/${info.project.name}-franchise-tableau-de-bord.png`, fullPage: true })
  if (isMobile) {
    // 348 : sur téléphone, « Clôturer » du bandeau « Mon mois » ouvre la clôture sur place
    await page.getByRole('main').getByRole('button', { name: 'Clôturer', exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    return
  }
  await aFaire.getByRole('link', { name: /Clôturer/ }).click()
  await expect(page).toHaveURL(/vue=chiffres&partie=cloture/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annecy Test')
})
