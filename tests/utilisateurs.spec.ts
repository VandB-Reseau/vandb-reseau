import { expect, test, type Page } from '@playwright/test'
import { seConnecter, simulerSupabase, textesTropPetits, COMPTE, type Ecriture, type UtilisateurSimule } from './supabase-simule'

// Utilisateurs et droits gérés dans l'app (Joseph, 11/12/2026, migration 0059) : collaborateurs et franchisés séparés,
// rôle changé sans recréer le compte, second Directeur, coupure et réouverture, fin d'accès, actions en masse, tableau des
// droits avec deux interrupteurs, journal des accès. Données fictives uniquement.

const comptes = (): UtilisateurSimule[] => [
  { user_id: 'u-moi', email: 'directeur@exemple.test', role: 'directeur', moi: true, derniere_connexion: '2026-10-27T08:00:00Z' },
  { user_id: 'u-camille', email: 'camille@exemple.test', role: 'coach', nom: 'Camille TESTARD', derniere_connexion: '2026-10-20T08:00:00Z' },
  { user_id: 'u-alex', email: 'alex@exemple.test', role: 'rr', nom: 'rr1' },
  { user_id: 'u-dora', email: 'dg@exemple.test', role: 'direction', nom: 'Dora GENERALE', fin: '2026-12-31' },
  { user_id: 'u-paul', email: 'paul@exemple.test', role: 'franchise', nom: 'Paul MULTI', franchise: 'Paul MULTI', magasins: ['Lille Test'] },
  { user_id: 'u-ancien', email: 'ancien@exemple.test', role: 'sans_acces', role_avant: 'coach', nom_avant: 'Hugo FICTIF' },
]

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

const ouvrirCompte = async (page: Page, isMobile: boolean, nom: string) => {
  if (isMobile) await page.getByRole('button', { name: `Gérer l’accès de ${nom}` }).click()
  else await page.getByRole('table', { name: 'Collaborateurs' }).getByRole('button', { name: `Gérer l’accès de ${nom}` }).click()
  return page.getByRole('dialog', { name: nom })
}

test('le Directeur crée un collaborateur et lui donne son rôle depuis l’app', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toBeVisible()
  // Collaborateurs et franchisés séparés ; son propre compte n'est pas modifiable
  await expect(page.getByText('Toi', { exact: true })).toBeVisible()
  await expect(page.getByText('Paul MULTI')).toHaveCount(0)
  await expect(page.getByText('Jusqu’au 31 déc. 2026')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un collaborateur' }).click()
  const panneau = page.getByRole('dialog', { name: 'Ajouter un collaborateur' })
  await panneau.getByRole('combobox', { name: 'Rôle' }).click()
  await page.getByRole('option', { name: 'Directeur de réseau' }).click()
  await panneau.getByRole('textbox', { name: 'Nom' }).fill('Dan ADJOINT')
  await panneau.getByRole('textbox', { name: 'Email' }).fill('dga@exemple.test')
  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  // Identifiants à transmettre, une seule fois
  const identifiants = page.getByRole('dialog', { name: 'Identifiants de Dan ADJOINT' })
  await expect(identifiants).toContainText('Abcd-Efgh-Jk23')
  expect(ecritures.find((e) => e.table === 'functions/comptes')?.corps).toEqual({ action: 'creer', email: 'dga@exemple.test', equipe: true })
  expect(ecritures.find((e) => e.table === 'rpc/definir_role')?.corps).toEqual({ p_user: 'u-nouveau', p_role: 'directeur', p_nom: 'Dan ADJOINT' })
  expect(await textesTropPetits(page)).toEqual([])
  await identifiants.getByRole('button', { name: 'Fermer' }).click()
  await expect(page.getByText('Dan ADJOINT est Directeur de réseau.')).toBeVisible()
})

test('changer un rôle, poser une fin d’accès, couper puis rouvrir', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs')
  // Le Coach devient Responsable Régional, sans recréer son compte
  let fiche = await ouvrirCompte(page, isMobile, 'Camille TESTARD')
  await fiche.getByRole('combobox', { name: 'Rôle' }).click()
  await page.getByRole('option', { name: 'Responsable Régional' }).click()
  await fiche.getByRole('combobox', { name: 'Responsable Régional' }).click()
  await page.getByRole('option', { name: 'Sam SUD' }).click()
  await fiche.getByLabel('Dernier jour d’accès').fill('2027-03-31')
  await fiche.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Sam SUD est Responsable Régional.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'rpc/definir_role')?.corps).toEqual({ p_user: 'u-camille', p_role: 'rr', p_nom: 'rr2' })
  expect(ecritures.find((e) => e.table === 'rpc/definir_fin_acces')?.corps).toEqual({ p_user: 'u-camille', p_fin: '2027-03-31' })
  // Couper, puis « Annuler » rouvre aussitôt
  fiche = await ouvrirCompte(page, isMobile, 'Sam SUD')
  await fiche.getByRole('button', { name: 'Couper l’accès' }).click()
  await expect(page.getByText('Accès de Sam SUD coupé.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/couper_acces').map((e) => e.corps)).toEqual([{ p_user: 'u-camille' }])
  // Un ancien Coach coupé retrouve son rôle en un geste
  await page.getByRole('button', { name: 'Coupés ou terminés' }).click()
  fiche = await ouvrirCompte(page, isMobile, 'Hugo FICTIF')
  await expect(fiche).toContainText('retrouve son rôle : Coach')
  await fiche.getByRole('button', { name: 'Rouvrir l’accès' }).click()
  await expect(page.getByText('Accès de Hugo FICTIF rouvert.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/rouvrir_acces').map((e) => e.corps)).toEqual([{ p_user: 'u-ancien' }])
})

test('actions en masse sur PC : fin d’accès de plusieurs collaborateurs', async ({ page, isMobile }) => {
  test.skip(isMobile, 'cases à cocher sur PC seulement')
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs')
  await page.getByRole('checkbox', { name: 'Sélectionner Camille TESTARD' }).check()
  await page.getByRole('checkbox', { name: 'Sélectionner Alex NORD' }).check()
  await page.getByRole('toolbar', { name: 'Actions sur la sélection' }).getByRole('button', { name: 'Fin d’accès' }).click()
  const d = page.getByRole('dialog', { name: 'Fin d’accès de 2 comptes' })
  await d.getByLabel('Dernier jour d’accès').fill('2026-12-31')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Fin d’accès au 31 déc. 2026.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'rpc/definir_fin_acces').map((e) => e.corps)).toEqual([
    { p_user: 'u-camille', p_fin: '2026-12-31' }, { p_user: 'u-alex', p_fin: '2026-12-31' }])
})

test('franchisés à part, droits en tableau avec interrupteurs, journal des accès', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), journalAcces: [
    { id: 1, le: '2026-10-26T15:00:00Z', par_email: 'directeur@exemple.test', cible_email: 'dg@exemple.test', action: 'Fin d’accès', detail: '31/12/2026' },
  ] })
  await page.goto('./#/parametres/utilisateurs?vue=franchises')
  await expect(page.getByText('Paul MULTI')).toBeVisible()
  await expect(page.getByText('Camille TESTARD')).toHaveCount(0)
  await page.goto('./#/parametres/utilisateurs?vue=droits')
  const tableau = page.getByRole('table', { name: 'Qui voit, qui modifie quoi' })
  const valider = tableau.getByRole('row', { name: /Valider un budget/ })
  await expect(valider.getByRole('cell').nth(3)).toHaveText('Non')
  // Le franchisé voit la médiane du réseau sans nom de magasin : le tableau le dit
  await expect(tableau.getByRole('row', { name: /Médianes et comparaisons du réseau/ }).getByRole('cell').nth(6)).toHaveText('Repères anonymes')
  // Le Coach qui valide se règle dans les process (0060)
  // Sur téléphone, avec l'onglet Usage (0073), Process passe sous « Plus » : on y va par l'adresse
  await page.goto('./#/parametres/utilisateurs?vue=process')
  await page.getByRole('region', { name: 'Budget annuel' }).getByRole('checkbox', { name: 'Coach (ses magasins)' }).check()
  await page.goto('./#/parametres/utilisateurs?vue=droits')
  await expect(valider.getByRole('cell').nth(3)).toHaveText('Ses magasins')
  expect(ecritures.find((e) => e.table === 'rpc/regler_droit')?.corps).toEqual({ p_cle: 'coach_valide_budget', p_actif: true })
  expect(await textesTropPetits(page)).toEqual([])
  await page.goto('./#/parametres/utilisateurs?vue=journal')
  await expect(page.getByRole('table', { name: 'Journal des accès' })).toContainText('dg@exemple.test')
})

test('sans la migration 0059, la page le dit sans erreur technique', async ({ page }) => {
  await seConnecter(page, {})
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByText('Gestion des utilisateurs pas encore activée')).toBeVisible()
})

test('un Coach n’a pas la page Utilisateurs', async ({ page }) => {
  await seConnecter(page, { appMetadata: { role: 'coach', coach: 'Noé MODELE' }, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs')
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toHaveCount(0)
})

test('un accès arrivé à sa fin le dit à la personne', async ({ page }) => {
  await simulerSupabase(page, { acces: { role: 'expire', fin_acces: '2026-10-20' } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByText('Ton accès a pris fin')).toBeVisible()
  await expect(page.getByText(/s’est terminé le 20 oct\. 2026/)).toBeVisible()
})

// Administrateur et process (Joseph, 11/12/2026, migration 0060)
test('le Directeur règle les process et désigne un Administrateur', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs?vue=process')
  const ouvertures = page.getByRole('region', { name: 'Ouvertures et reprises' })
  await expect(ouvertures.getByRole('checkbox', { name: 'Responsable Régional' })).toBeChecked()
  await ouvertures.getByRole('checkbox', { name: 'Coach' }).check()
  await expect.poll(() => ecritures.filter((e) => e.table === 'rpc/regler_process').at(-1)?.corps).toEqual({ p_process: 'ouvertures', p_reglage: { prevenus: ['rr', 'directeur', 'coach'] } })
  const deploiements = page.getByRole('region', { name: 'Déploiements' })
  await expect(deploiements.getByRole('checkbox', { name: 'Le porteur' })).toBeDisabled()
  await deploiements.getByLabel('Porteur par défaut').click()
  await page.getByRole('option', { name: 'Responsable Régional du magasin' }).click()
  await expect.poll(() => ecritures.filter((e) => e.table === 'rpc/regler_process').at(-1)?.corps).toEqual({ p_process: 'deploiements', p_reglage: { porteur: 'rr', prevenus: [] } })
  await deploiements.getByRole('checkbox', { name: 'Directeur de réseau' }).check()
  await expect.poll(() => ecritures.filter((e) => e.table === 'rpc/regler_process').at(-1)?.corps).toEqual({ p_process: 'deploiements', p_reglage: { porteur: 'rr', prevenus: ['directeur'] } })
  expect(await textesTropPetits(page)).toEqual([])
  // Désigner Dora (Direction) Administrateur depuis son compte
  await page.getByRole('tab', { name: 'Collaborateurs' }).click()
  const fiche = await ouvrirCompte(page, isMobile, 'Dora GENERALE')
  await fiche.getByRole('switch', { name: /^Administrateur/ }).check()
  await fiche.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Dora GENERALE est Administrateur.')).toBeVisible()
  expect(ecritures.find((e) => e.table === 'rpc/designer_administrateur')?.corps).toEqual({ p_user: 'u-dora', p_oui: true })
})

test('un Administrateur gère les comptes, sauf ceux des Directeurs, et ne nomme pas de Directeur', async ({ page, isMobile }) => {
  const us = comptes().map((u) => (u.user_id === 'u-moi' ? { ...u, moi: false } : u.user_id === 'u-dora' ? { ...u, moi: true, administrateur: true } : u))
  await seConnecter(page, { acces: { role: 'direction', direction: 'Dora GENERALE', administrateur: true }, utilisateurs: us })
  if (isMobile) {
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await page.getByRole('menu').getByRole('menuitem', { name: 'Utilisateurs', exact: true }).click()
  } else {
    const menu = page.getByRole('navigation', { name: 'Navigation principale' })
    await menu.getByRole('button', { name: 'Réglages' }).click()
    await menu.getByRole('button', { name: 'Utilisateurs' }).click()
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toBeVisible()
  // Le compte du Directeur reste en lecture
  await expect(page.getByRole('button', { name: 'Gérer l’accès de directeur@exemple.test' })).toHaveCount(0)
  const fiche = await ouvrirCompte(page, isMobile, 'Camille TESTARD')
  await fiche.getByLabel('Rôle').click()
  await expect(page.getByRole('option', { name: 'Responsable Régional' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Directeur de réseau' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(fiche.getByRole('switch', { name: /^Administrateur/ })).toHaveCount(0)
  // Les autres réglages restent fermés
  await page.goto('./#/parametres/reglages')
  await expect(page.getByRole('heading', { level: 1, name: 'Utilisateurs' })).toHaveCount(0)
})

// Joseph (11/12/2026) : les Coachs et RR de l'équipe sans compte se voient, avec « Ouvrir l'accès » sur leur ligne
test('l’équipe sans accès s’affiche et son accès s’ouvre depuis sa ligne', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes(), comptes: {} })
  await page.goto('./#/parametres/utilisateurs')
  const bloc = isMobile ? page.getByRole('region', { name: 'Équipe sans accès' }) : page.getByRole('table', { name: 'Équipe sans accès' })
  await expect(bloc).toBeVisible()
  // Camille a un compte, l'ancien Coach coupé aussi : ils n'y sont pas
  await expect(bloc.getByText('Camille TESTARD')).toHaveCount(0)
  const ouvrir = bloc.getByRole('button', { name: /^Ouvrir l’accès de / }).first()
  const nom = (await ouvrir.getAttribute('aria-label'))!.replace('Ouvrir l’accès de ', '')
  await ouvrir.click()
  const panneau = page.getByRole('dialog', { name: `Ouvrir l’accès de ${nom}` })
  const email = panneau.getByRole('textbox', { name: 'Email' })
  if (!(await email.inputValue())) await email.fill('equipe@exemple.test')
  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  await expect.poll(() => ecritures.find((e) => e.table === 'rpc/definir_role')?.corps).toBeTruthy()
  expect((ecritures.find((e) => e.table === 'rpc/definir_role')!.corps as { p_role: string }).p_role).toMatch(/^(coach|rr)$/)
  expect(await textesTropPetits(page)).toEqual([])
})

// Toutes les notifications dans les process (Joseph, 11/12/2026, migration 0061) : une ligne par événement
test('le Directeur règle qui est prévenu de chaque notification', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, utilisateurs: comptes() })
  await page.goto('./#/parametres/utilisateurs?vue=process')
  const notifications = page.getByRole('region', { name: 'Notifications' })
  await expect(notifications.getByText('La personne à qui elle est confiée')).toBeVisible()
  const comptesRendus = notifications.getByRole('group', { name: /^Compte rendu de visite publié/ })
  await expect(comptesRendus.getByRole('checkbox', { name: 'Coach' })).toBeChecked()
  // Le compte rendu de visite officiel est lu par le franchisé (18/12/2026, 0064) : sa case se coche, cochée par défaut
  await expect(comptesRendus.getByRole('checkbox', { name: 'Franchisé' })).toBeEnabled()
  await expect(comptesRendus.getByRole('checkbox', { name: 'Franchisé' })).toBeChecked()
  // Tous les rôles sur chaque ligne (18/12/2026, 0063) : le franchisé grisé, avec la raison, là où il n'a pas accès
  await expect(comptesRendus.getByRole('checkbox', { name: 'Administrateur' })).toBeEnabled()
  const carnet = notifications.getByRole('group', { name: 'Alerte notée dans le carnet' })
  await expect(carnet.getByRole('checkbox', { name: 'Franchisé' })).toBeDisabled()
  if (!isMobile) {
    await carnet.getByText('Franchisé').hover()
    await expect(page.getByRole('tooltip')).toHaveText('Le carnet reste réservé à l’équipe : le franchisé n’y a pas accès.')
  }
  const cloture = notifications.getByRole('group', { name: /^Clôture du mois/ })
  await expect(cloture.getByRole('checkbox')).toHaveCount(6)
  await expect(cloture.getByRole('checkbox', { name: 'Directeur de réseau' })).toBeDisabled()
  await expect(notifications.getByRole('group', { name: /^Compte rendu d’échange publié/ }).getByRole('checkbox', { name: 'Franchisé' })).toBeEnabled()
  await notifications.getByRole('group', { name: /^Nine box/ }).getByRole('checkbox', { name: 'Administrateur' }).check()
  const budget = notifications.getByRole('group', { name: /^Alerte du budget/ })
  await expect(budget.getByRole('checkbox', { name: 'Franchisé' })).not.toBeChecked()
  await budget.getByRole('checkbox', { name: 'Responsable Régional' }).check()
  await expect.poll(() => (ecritures.filter((e) => e.table === 'rpc/regler_process').at(-1)?.corps as { p_process: string; p_reglage: Record<string, string[]> } | undefined))
    .toMatchObject({ p_process: 'notifications', p_reglage: { alerteBudget: ['rr'], nineBox: ['directeur', 'rr', 'administrateur'], compteRenduVisite: ['directeur', 'direction', 'rr', 'coach', 'franchise'], tacheRetard: [] } })
  expect(await textesTropPetits(page)).toEqual([])
})

test('la cloche suit les process : tâche en retard ajoutée, rapport du mois retiré', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, { config: { process: { notifications: { tacheRetard: ['directeur'], rapportMois: [] } } } })
  if (isMobile) await page.goto('./#/magasins?vue=liste')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  const volet = page.getByRole('dialog', { name: 'Notifications' })
  await expect(volet.getByText('Recrutement de l’équipe · Dax Test · Franchisé 27')).toBeVisible()
  await expect(volet.getByText('Rapport de septembre 2026')).toHaveCount(0)
})

test('la cloche prévient l’Administrateur coché, en plus de son rôle', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, { acces: { role: 'coach', coach: 'Hugo FICTIF', administrateur: true }, config: { process: { notifications: { rapportMois: ['administrateur'] } } } })
  if (isMobile) await page.goto('./#/magasins?vue=liste')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  await expect(page.getByRole('dialog', { name: 'Notifications' }).getByText('Rapport de septembre 2026')).toBeVisible()
})

// Joseph, 18/12/2026 (0064) : le compte rendu de visite officiel est lu par le franchisé, il en est prévenu dans la cloche
// (coché par défaut) et l'ouvre avec son PDF ; le carnet de l'équipe ne lui arrive pas
test('le franchisé est prévenu d’un compte rendu de visite publié et l’ouvre', async ({ page, isMobile }) => {
  await page.addInitScript(() => { try { localStorage.setItem('vandb-notifications-lues', '[]') } catch { /* rien */ } })
  await seConnecter(page, {
    acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: ['Annecy Test'] },
    espace: { visites: [{ id: 77, store: 'Annecy Test', visit_date: '2026-10-20', type: 'terrain', visitor: 'Hugo FICTIF', signed_required: false, docs: [], notes: 'Vitrine refaite, bon accueil.', sections: [], action_plan: [] }] },
  })
  if (isMobile) await page.goto('./#/magasins')
  await page.getByRole('button', { name: /^Notifications/ }).click()
  const volet = page.getByRole('dialog', { name: 'Notifications' })
  await expect(volet.getByText('Compte rendu de visite publié')).toBeVisible()
  await volet.getByText('Hugo FICTIF · Annecy Test').click()
  await expect(page).toHaveURL(/visites\/compte-rendu\/77/)
  await expect(page.getByText('Vitrine refaite, bon accueil.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Télécharger en PDF' })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
})

// Joseph, 31/12/2026 : les magasins d'un accès franchisé suivent ses associés ; la fiche du compte y mène et permet au
// Directeur d'en rattacher ou d'en retirer un, ce qui l'inscrit ou le fait sortir des associés du magasin
test('le Directeur rattache et retire un magasin depuis la fiche du compte d’un franchisé', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  const utilisateurs = comptes().map((u) => (u.user_id === 'u-paul' ? { ...u, magasins: ['Annecy Test', 'Rennes Test'] } : u))
  await seConnecter(page, { ecritures, persister: true, utilisateurs, accesFranchises: [{ user_id: 'u-paul', email: 'paul@exemple.test', franchise: 'Paul MULTI', magasins: ['Annecy Test', 'Rennes Test'] }] })
  await page.goto('./#/parametres/utilisateurs?vue=franchises')
  if (isMobile) await page.getByRole('button', { name: 'Gérer l’accès de Paul MULTI' }).click()
  else await page.getByRole('table', { name: 'Franchisés' }).getByRole('button', { name: 'Gérer l’accès de Paul MULTI' }).click()
  const bloc = page.getByRole('dialog', { name: 'Paul MULTI' }).getByRole('region', { name: 'Magasins de l’accès' })
  await expect(bloc.getByRole('link', { name: 'Rennes Test' })).toHaveAttribute('href', /Rennes%20Test\?infos=1$/)
  await bloc.getByLabel('Rattacher un autre magasin').click()
  await page.getByRole('option', { name: 'Nantes Test' }).click()
  await bloc.getByRole('button', { name: 'Rattacher' }).click()
  await expect(bloc.getByText('Nantes Test est rattaché')).toBeVisible()
  await expect(bloc.getByRole('link', { name: 'Nantes Test' })).toBeVisible()
  const maj = () => ecritures.filter((e) => e.table === 'rpc/maj_acces_franchise').map((e) => e.corps)
  expect([...maj().at(-1)!.p_magasins as string[]].sort()).toEqual(['Annecy Test', 'Nantes Test', 'Rennes Test'])
  const associes = () => JSON.parse((ecritures.filter((x) => x.table === 'app_config' && ((x.corps as { key?: string }).key === 'associes' || x.filtre.includes('key=eq.associes'))).at(-1)!.corps as { value: string }).value)
  expect(associes()['Nantes Test'].map((a: { nom: string }) => a.nom)).toContain('Paul MULTI')
  await bloc.getByRole('button', { name: 'Retirer Rennes Test' }).click()
  await expect(bloc.getByText('Rennes Test est retiré')).toBeVisible()
  await expect(bloc.getByRole('link', { name: 'Rennes Test' })).toHaveCount(0)
  expect([...maj().at(-1)!.p_magasins as string[]].sort()).toEqual(['Annecy Test', 'Nantes Test'])
  expect(associes()['Rennes Test'].find((a: { nom: string }) => a.nom === 'Paul MULTI').sortie).toBe('2026-10-27')
  expect(await textesTropPetits(page)).toEqual([])
  // Le lien ouvre la fiche du magasin sur ses associés
  await bloc.getByRole('link', { name: 'Nantes Test' }).click()
  await expect(page.getByRole('dialog', { name: 'Infos du magasin' }).getByText('Paul MULTI').first()).toBeVisible()
})
