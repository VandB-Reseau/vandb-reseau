import { expect, test, type Page } from '@playwright/test'
import { textesTropPetits } from '../supabase-simule'
import { seConnecter as connecter, type GammeSimulee, type OptionsSimulation } from './ecrans/outils'
// La Gamme est cachée par défaut (Joseph, 30/12/2026, 0069) : ces tests la rouvrent à tous les rôles
const seConnecter = (page: Parameters<typeof connecter>[0], o?: OptionsSimulation) => connecter(page, o, { config: { process: { menus: { '/gamme': [] } } } })
import { zonesTropPetites } from './supabase-simule'
import { MAGASINS } from './donnees-fictives'
import { FIN_VENTES, coeurFictif, exempleFictif, fichierStock, fichierStockBar, fichierVentes, referentielFictif } from './gamme-fictive'

// « Gamme » (Joseph, 29/12/2026) : produits, ventes et cœur de gamme inventés, dépôt public
const NOM = MAGASINS[0]
const enBase = (nom = NOM): GammeSimulee => {
  const x = exempleFictif(), ligne = (cles: string[]) => (l: unknown[]) => Object.fromEntries(cles.map((k, i) => [k, l[i]]))
  const f = (fam: string, sig: string, rows: unknown[]) => [{ nom: `${fam}.csv`, fam, sig, n: rows.length, rows }], v = ['code', 'nom', 'q', 'v', 'ca', 'mb']
  return { store_name: nom, version: 1, maj_le: '2026-10-26T09:00:00Z', maj_nom: 'Franchise Test', suivi: { region: 'Bretagne', deb: x.deb, fin: x.fin },
    exports: { stock: f('Stock', 's', x.stock.map(ligne(['code', 'nom', 'stk', 'val', 'pr', 'cat', 'sc']))), cave: f('Bières', 'c', x.cave.map(ligne(v))), bar: f('Bières', 'b', x.bar.map(ligne(v))) } }
}
const ouvrir = (page: Page, vue?: string, nom = NOM) => page.goto(`./#/gamme?magasin=${encodeURIComponent(nom)}${vue ? `&vue=${vue}` : ''}`)
const pret = (o: Partial<OptionsSimulation> = {}): OptionsSimulation => ({ gammeReferentiel: referentielFictif(), gammes: [enBase()], ...o })
const passer = (page: Page) => page.getByRole('button', { name: 'Commande passée' })

test('Déposer ses fichiers : tout se calcule, et le travail se retrouve à la réouverture', async ({ page }) => {
  const o: OptionsSimulation = { role: 'franchise', gammeReferentiel: referentielFictif(), gammes: [] }
  await seConnecter(page, o)
  // Sans fichier, l'accueil est le dépôt des fichiers (Joseph, 30/12/2026)
  await ouvrir(page)
  await expect(page.getByRole('region', { name: /^Dépose les exports de caisse d/ })).toBeVisible()
  await expect(page.getByText('Il manque le stock.')).toBeVisible()
  await expect(page.locator('main').getByRole('tab')).toHaveCount(0)
  await page.getByLabel('Stock du jour', { exact: true }).setInputFiles(fichierStock())
  await expect(page.getByText('Il manque les ventes.')).toBeVisible()
  await page.getByLabel('Ventes de la cave', { exact: true }).setInputFiles(fichierVentes('cave'))
  await page.getByLabel('Ventes du bar', { exact: true }).setInputFiles(fichierVentes('bar'))
  await expect(page.getByText('Il manque la région du magasin.')).toBeVisible()
  await page.getByRole('combobox', { name: 'Région du magasin' }).click()
  await page.getByRole('option', { name: 'Bretagne' }).click()
  await page.getByLabel('au', { exact: true }).fill(FIN_VENTES)
  await page.getByRole('button', { name: 'Voir ma gamme' }).click()
  await expect(page.getByRole('region', { name: 'Bilan' })).toBeVisible()
  await expect.poll(() => (o.gammes![0]?.suivi as { fin?: string })?.fin).toBe(FIN_VENTES)
  expect(o.gammes![0].exports.stock).toHaveLength(1)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Bilan' })).toBeVisible()
})

test('Un fichier inconnu ou déjà déposé est refusé avec une phrase claire', async ({ page }) => {
  await seConnecter(page, pret())
  await ouvrir(page, 'fichiers')
  await page.getByLabel('Stock du jour', { exact: true }).setInputFiles({ name: 'vacances.csv', mimeType: 'text/csv', buffer: Buffer.from('a;b\n1;2') })
  await expect(page.getByText(/« vacances.csv » n’est pas un export reconnu/)).toBeVisible()
  await page.getByLabel('Ventes de la cave', { exact: true }).setInputFiles(fichierVentes('cave'))
  await page.getByLabel('Ventes du bar', { exact: true }).setInputFiles(fichierVentes('cave'))
  await expect(page.getByText(/identique à un fichier déjà déposé/)).toBeVisible()
})

test('Le stock en plusieurs fichiers, un par catégorie : tout s’ajoute, une catégorie oubliée est signalée', async ({ page }) => {
  const o = pret({ gammes: [{ ...enBase(), exports: { ...enBase().exports, stock: [] } }] })
  await seConnecter(page, o)
  await ouvrir(page, 'fichiers')
  const lignes = fichierStock().buffer.toString('utf8').split('\r\n')
  const partie = (nom: string, debut: RegExp) => ({ name: `${nom}.csv`, mimeType: 'text/csv', buffer: Buffer.from([lignes[0], ...lignes.slice(1).filter((l) => debut.test(l))].join('\r\n'), 'utf8') })
  const stock = page.getByLabel('Stock du jour', { exact: true })
  await stock.setInputFiles([partie('bieres', /^B/), partie('spiritueux', /^S/), partie('softs', /^Z/)])
  await expect(page.getByText('Il manque le stock : vins.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Retirer .*, Stock du jour$/ })).toHaveCount(3)
  await stock.setInputFiles(partie('vins', /^V/))
  await expect(page.getByRole('button', { name: /^Retirer .*, Stock du jour$/ })).toHaveCount(4)
  await expect(page.getByText(/^Il manque le stock/)).toHaveCount(0)
  await expect.poll(() => (o.gammes![0].exports.stock as unknown[]).length).toBe(4)
})

test('Stock de la cave et stock du bar déposés ensemble : les deux restent, les négatifs sont dits', async ({ page }) => {
  const o = pret({ gammes: [{ ...enBase(), exports: { ...enBase().exports, stock: [] } }] })
  await seConnecter(page, o)
  await ouvrir(page, 'fichiers')
  await page.getByLabel('Stock du jour', { exact: true }).setInputFiles([fichierStock(), fichierStockBar()])
  await expect(page.getByRole('button', { name: /^Retirer .*, Stock du jour$/ })).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Retirer Bar, Stock du jour' })).toBeVisible()
  await expect(page.getByText('1 quantité négative comptée à zéro')).toBeVisible()
  await expect.poll(() => (o.gammes![0].exports.stock as { lieu?: string }[]).map((f) => f.lieu ?? 'cave')).toEqual(['cave', 'bar'])
  expect(await textesTropPetits(page)).toEqual([])
  await page.getByRole('button', { name: 'Voir ma gamme' }).click()
  await expect(page.getByRole('heading', { name: 'Tout le magasin' })).toBeVisible()
})

test('Ma commande : quantité modifiable, Excel, commande passée et annulée', async ({ page }) => {
  const o = pret()
  await seConnecter(page, o)
  await ouvrir(page, 'commande')
  const total = page.getByText(/€ à la centrale/).last(), avant = await total.textContent()
  await page.getByRole('button', { name: /^Plus : / }).first().click()
  await expect(total).not.toHaveText(avant!)
  const [fichier] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Télécharger en Excel' }).click()])
  expect(fichier.suggestedFilename()).toMatch(/\.xlsx$/)
  await passer(page).click()
  await expect(passer(page)).toHaveCount(0)
  await expect.poll(() => (o.gammes![0].suivi as { cmds?: unknown[] }).cmds?.length).toBe(1)
  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(passer(page)).toBeVisible()
  await expect.poll(() => (o.gammes![0].suivi as { cmds?: unknown[] }).cmds?.length).toBe(0)
})

test('Garder l’ancien produit : le refus se retrouve dans le suivi', async ({ page }) => {
  await seConnecter(page, pret())
  await ouvrir(page, 'commande')
  await page.getByRole('button', { name: /^Garder l’ancien : / }).first().click()
  await page.getByRole('menuitem', { name: 'Produit local' }).click()
  await ouvrir(page, 'suivi')
  await page.getByRole('button', { name: /^Remplacements refusés \(1\)/ }).click()
  await expect(page.getByText(/^Produit local, le 27 octobre/)).toBeVisible()
})

test('Deux écrans ouverts : le travail de l’autre n’est jamais écrasé', async ({ page }) => {
  const o = pret()
  await seConnecter(page, o)
  await ouvrir(page, 'suivi')
  const volume = (nom: RegExp) => page.getByRole('group', { name: 'Volume en rayon' }).getByRole('button', { name: nom })
  await expect(volume(/^Plein/)).toHaveAttribute('aria-pressed', 'true')
  Object.assign(o.gammes![0], { version: 7, suivi: { ...o.gammes![0].suivi, volMagasin: 'maxi' } })
  await volume(/^Minimum/).click()
  await expect(page.getByText(/modifié depuis un autre écran/)).toBeVisible()
  expect((o.gammes![0].suivi as { volMagasin: string }).volMagasin).toBe('maxi')
  await page.getByRole('button', { name: 'Recharger' }).click()
  await expect(volume(/^Maxi/)).toHaveAttribute('aria-pressed', 'true')
})

test('Enregistrement impossible : c’est dit, et la page garde la saisie', async ({ page }) => {
  await seConnecter(page, pret({ panneEcriture: true }))
  await ouvrir(page, 'suivi')
  const minimum = page.getByRole('group', { name: 'Volume en rayon' }).getByRole('button', { name: /^Minimum/ })
  await minimum.click()
  await expect(page.getByText('L’enregistrement n’a pas abouti. Garde cette page ouverte.')).toBeVisible()
  await expect(minimum).toHaveAttribute('aria-pressed', 'true')
})

test('Règles de commande dans les Réglages de l’app : le Directeur les change pour tous les magasins', async ({ page }) => {
  const o = pret({ gammes: [enBase(), { ...enBase('Annecy Test'), suivi: { ...enBase().suivi, franco: 1234 } }] })
  await seConnecter(page, o)
  await page.goto('./#/parametres/reglages?rubrique=commandes')
  const franco = page.getByLabel(/^Franco de la centrale/), enregistrer = page.getByRole('button', { name: 'Enregistrer', exact: true })
  await expect(franco).toHaveValue('3000')
  await expect(enregistrer).toBeDisabled()
  await franco.fill('4000')
  await franco.press('Enter')
  await enregistrer.click()
  await expect(page.getByText('Règles de commande enregistrées pour tous les magasins.')).toBeVisible()
  expect((o.gammeReferentiel!.reglages as { franco: number }).franco).toBe(4000)
  // Tous les magasins suivent, même celui qui avait sa propre valeur
  for (const nom of [NOM, 'Annecy Test']) {
    await ouvrir(page, 'commande', nom)
    await expect(page.getByText(/4.000.€/).first()).toBeVisible()
  }
  await page.goto('./#/parametres/reglages?rubrique=commandes')
  await expect(franco).toHaveValue('4000')
  await page.getByRole('button', { name: 'Remettre les valeurs de départ' }).click()
  await expect(franco).toHaveValue('3000')
  await page.getByRole('button', { name: 'Annuler', exact: true }).click()
  await expect(franco).toHaveValue('4000')
})

test('Règles de commande : enregistrement impossible, c’est dit et la saisie reste', async ({ page }) => {
  await seConnecter(page, pret({ panneEcriture: true }))
  await page.goto('./#/parametres/reglages?rubrique=commandes')
  await page.getByLabel(/^Franco de la centrale/).fill('4000')
  await page.getByLabel(/^Franco de la centrale/).press('Enter')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByText(/Les réglages n’ont pas pu être enregistrés/)).toBeVisible()
  await expect(page.getByLabel(/^Franco de la centrale/)).toHaveValue('4000')
})

test('Ma gamme d’abord, la commande à la fin ; chaque univers a les mêmes blocs, dans le même ordre', async ({ page, isMobile }) => {
  await seConnecter(page, pret())
  await ouvrir(page)
  const onglets = page.getByRole('tablist', { name: 'Gamme' })
  if (!isMobile) await expect(onglets.getByRole('tab')).toHaveText(['Mes fichiers', 'Ma gamme', 'Mon suivi', 'Ma commande'])
  await expect(onglets.getByRole('tab', { name: 'Ma gamme' })).toHaveAttribute('aria-selected', 'true')
  // Rien sur la commande dans la vue d'ensemble : ruptures et fûts sont dans « Ma commande »
  await expect(page.getByText('À faire en premier')).toBeVisible()
  await expect(page.getByText(/^Recommande tes/)).toHaveCount(0)
  const univers = page.getByRole('tablist', { name: 'Univers' })
  await expect(univers).toBeVisible()
  const noms = (await univers.getByRole('tab').allInnerTexts()).slice(1)
  expect(noms.length).toBeGreaterThan(3)
  await page.getByRole('region', { name: 'Univers par univers' }).getByRole('button', { name: noms[1] }).click()
  await expect(univers.getByRole('tab', { name: noms[1] })).toHaveAttribute('aria-selected', 'true')
  for (const u of noms) {
    await univers.getByRole('tab', { name: u, exact: true }).click()
    await expect(page.getByRole('region', { name: 'Bilan' }).getByRole('heading', { name: u })).toBeVisible()
    const titres = (await page.locator('main section h2').allInnerTexts()).slice(1).map((x) => x.replace(/^[\d\s]+besoins? à revoir$/, 'Besoins à revoir'))
    expect(titres, u).toEqual(['Besoins à revoir', 'Ma place en magasin', ...(u === 'Bière' ? ['Emplacements au sol'] : []), 'À garder'])
  }
})

test('Mes références en stock : le compte par famille, dans Ma gamme et dans Mes fichiers', async ({ page }) => {
  await seConnecter(page, pret())
  for (const vue of [undefined, 'fichiers']) {
    await ouvrir(page, vue)
    const carte = page.getByRole('region', { name: 'Mes références en stock' })
    await expect(carte.getByText(/^\d+ références$/)).toBeVisible()
    await carte.getByRole('button', { name: /^Sans alcool et softs/ }).click()
    await expect(carte.getByRole('list', { name: 'Références en stock : Sans alcool et softs' }).getByText('Limonades et sodas')).toBeVisible()
  }
})

test('Besoins à revoir : place, stock, ventes et action sur une ligne, raison et échanges au clic', async ({ page }) => {
  await seConnecter(page, pret())
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Vin`)
  const choix = page.getByRole('region', { name: /besoins? à revoir$/ }), fiche = choix.locator('section').filter({ hasText: /\d+ à remplacer/ }).first()
  // Fermée : une ligne, les trois mesures et l'action se lisent sans rien ouvrir
  const besoin = (await fiche.getAttribute('aria-label'))!, tete = choix.getByRole('region', { name: besoin, exact: true }).getByRole('button').first()
  for (const x of ['Place', 'Stock', 'Ventes']) await expect(tete.getByText(x, { exact: true })).toBeVisible()
  await expect(choix.getByRole('heading', { level: 4 })).toHaveCount(0)
  await tete.click()
  await expect(choix.getByRole('heading', { name: 'Pourquoi' })).toBeVisible()
  const echange = choix.getByRole('list', { name: `Échanges : ${besoin}` }).getByRole('listitem').first()
  await expect(echange.getByText(/^(Aucune vente|Se vend peu)$/)).toBeVisible()
  await expect(echange.getByText(/vendus? en \d+ mois/)).toBeVisible()
  // L'avant / après suit
  const apres = choix.getByRole('region', { name: 'Si tu appliques tout' })
  await expect(apres.getByText('Stock sans aucune vente')).toBeVisible()
  // Ta signature : le produit quitte les échanges et reste marqué ; on peut la retirer
  const garder = echange.getByRole('button', { name: /^Garder : / })
  const nom = (await garder.getAttribute('aria-label'))!.replace('Garder : ', '')
  await garder.click()
  await page.getByRole('menuitem', { name: 'Ta signature' }).click()
  await expect(choix.getByRole('button', { name: `Garder : ${nom}` })).toHaveCount(0)
  const ouvrirFiche = async () => {
    const bien = choix.getByRole('button', { name: /besoins? équilibrés?$/ })
    if (!(await tete.isVisible())) await bien.click()
    if ((await tete.getAttribute('aria-expanded')) === 'false') await tete.click()
  }
  await ouvrirFiche()
  await expect(choix.getByRole('list', { name: `Signatures : ${besoin}` }).getByText(nom)).toBeVisible()
  await choix.getByRole('button', { name: /^Tous les produits/ }).click()
  await choix.getByRole('button', { name: `Retirer de mes signatures : ${nom}` }).click()
  await ouvrirFiche()
  await expect(choix.getByRole('button', { name: `Garder : ${nom}` })).toBeVisible()
})

test('Tout le magasin : une ligne par univers avec ses besoins à revoir, et l’avant / après global', async ({ page }) => {
  await seConnecter(page, pret())
  await ouvrir(page)
  const carte = page.getByRole('region', { name: 'Univers par univers' })
  await expect(carte.getByRole('button', { name: 'Vin', exact: true }).getByText(/besoins? à revoir$/)).toBeVisible()
  // Pas de place entre univers : un emplacement au sol et une place en meuble ne se comparent pas (Joseph, 30/12/2026)
  const vin = carte.getByRole('button', { name: 'Vin', exact: true })
  for (const x of ['Références', 'Stock', 'Ventes']) await expect(vin.getByText(x, { exact: true })).toBeVisible()
  await expect(carte.getByText('Place', { exact: true })).toHaveCount(0)
  await expect(carte.getByRole('region', { name: 'Si tu appliques tout' }).getByText('Références')).toBeVisible()
})

test('Ma place : le nombre de meubles donne les références possibles, et ce qui dépasse sort', async ({ page }) => {
  await seConnecter(page, pret())
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Spiritueux`)
  const place = page.getByRole('region', { name: 'Ma place en magasin' }), champ = place.getByLabel('Nombre de meubles : Meubles spiritueux')
  await expect(champ).toHaveValue('0')
  await expect(place.getByText(/^Tes \d+ références remplissent environ \d+ meubles$/)).toBeVisible()
  await champ.fill('1')
  await champ.press('Enter')
  await expect(place.getByText('36 références possibles')).toBeVisible()
  await expect(place.getByText(/^\d+ places libres$/)).toBeVisible()
  await place.getByRole('combobox', { name: 'Références par niveau : Meubles spiritueux' }).click()
  await page.getByRole('option', { name: '10' }).click()
  await expect(place.getByText('40 références possibles')).toBeVisible()
  await champ.fill('0')
  await champ.press('Enter')
  await expect(place.getByText(/^Tes \d+ références remplissent/)).toBeVisible()
  // Sans alcool et softs : le stock se lit face aux ventes de la cave et du bar, les bières au sol s'ajoutent aux meubles
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=${encodeURIComponent('Sans alcool et softs')}`)
  const sansAlcool = place.getByLabel('Nombre de meubles : Rayon sans alcool et softs'), sol = place.getByLabel('Bières sans alcool au sol')
  await expect(sol).toBeDisabled()
  await sansAlcool.fill('2')
  await sansAlcool.press('Enter')
  await expect(place.getByText('50 références possibles')).toBeVisible()
  await sol.fill('3')
  await sol.press('Enter')
  await expect(place.getByText('53 références possibles')).toBeVisible()
  // Bière : la place se saisit directement ; en dessous d'aujourd'hui, ce qui dépasse sort
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=${encodeURIComponent('Bière')}`)
  const crem = place.getByLabel('Place disponible : Bière en crémaillère')
  await expect(place.getByText('Mini-fûts')).toHaveCount(0) // à part : ni sol ni crémaillère (Joseph, 30/12/2026)
  await crem.fill('1')
  await crem.press('Enter')
  await expect(place.getByText(/^\d+ de trop$/)).toBeVisible()
  const fiches = page.getByRole('region', { name: /besoins? à revoir$/ }).locator('section').filter({ hasText: /\d+ à sortir/ })
  await fiches.first().getByRole('button').first().click()
  await expect(page.getByText('Plus de références que de place').first()).toBeVisible()
})

test('Magasin d’exemple : tout s’essaie, rien ne s’enregistre, on en sort d’un geste', async ({ page, isMobile }, info) => {
  const o = pret({ gammes: [] }), ecritures = await seConnecter(page, o)
  await ouvrir(page)
  await expect(page.getByRole('region', { name: /^Dépose les exports de caisse d/ })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  // INPUT : le champ caché de la liste « Région », et ceux des fichiers
  if (isMobile) expect((await zonesTropPetites(page)).filter((z) => !/^(INPUT|Stock du jour|Ventes d)/.test(z))).toEqual([])
  await page.screenshot({ path: `captures/gamme-accueil-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Voir un exemple' }).click()
  await expect(page.getByText('Exemple. Rien n’est enregistré.')).toBeVisible()
  await page.getByRole('button', { name: 'C’est fait' }).first().click()
  await expect(page.getByRole('button', { name: 'Remettre à faire' })).toBeVisible()
  // La sortie reste à l'écran en bas de page et sur tous les onglets ; le bouton retour sort aussi
  const quitter = page.getByRole('button', { name: 'Quitter l’exemple' }), depot = page.getByRole('region', { name: /^Dépose les exports de caisse d/ })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(quitter).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: `captures/gamme-exemple-${info.project.name}.png` })
  await page.getByRole('tab', { name: 'Ma commande' }).click()
  await quitter.click()
  await expect(depot).toBeVisible()
  await page.getByRole('button', { name: 'Voir un exemple' }).click()
  await expect(quitter).toBeVisible()
  await page.goBack()
  await expect(depot).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'gammes')).toEqual([])
})

test('Le Directeur charge le référentiel, puis une nouvelle liste du cœur de gamme', async ({ page }) => {
  const o = pret({ gammeReferentiel: {} })
  await seConnecter(page, o)
  await ouvrir(page)
  await page.getByRole('link', { name: 'Déposer la liste' }).click()
  await expect(page.getByText('La liste du cœur de gamme n’est pas encore chargée.')).toBeVisible()
  await page.getByLabel('Fichier du réseau').setInputFiles({ name: 'reseau.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(referentielFictif())) })
  await expect(page.getByText('Fichier du réseau enregistré.')).toBeVisible()
  await ouvrir(page)
  await expect(page.getByRole('region', { name: 'Bilan' })).toBeVisible()
  await page.goto('./#/parametres/reglages?rubrique=coeur')
  const l = coeurFictif().l.slice(0, 5)
  const texte = ['Produit;Code;Prix conseillé;Unité de besoin', ...l.map((x) => `${x[1]};${x[0]};${String(x[3]).replace('.', ',')};${x[2]}`), 'Sans prix;X1;;Rouge Bordeaux'].join('\n')
  await page.getByLabel('Fichier du réseau').setInputFiles({ name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from(texte) })
  await expect(page.getByText(/^5 références enregistrées\. 1 lignes? laissée/)).toBeVisible()
  expect((o.gammeReferentiel!.coeur as { l: unknown[] }).l).toHaveLength(5)
  expect(Object.keys(o.gammeReferentiel!)).toContain('exemple')
})

test('Franchisé : ses magasins seulement, sans les réglages du réseau', async ({ page }) => {
  await seConnecter(page, pret({ role: 'franchise' }))
  await ouvrir(page, 'fichiers', 'Annecy Test')
  await expect(page.getByRole('region', { name: 'Mes exports de caisse' })).toBeVisible()
  await expect(page.getByText('Reprendre une sauvegarde')).toHaveCount(0)
  await expect(page.locator('main').getByRole('tab', { name: 'Réglages' })).toHaveCount(0)
  await expect(page.getByText('Annecy Test')).toHaveCount(0)
  await page.goto('./#/parametres/reglages?rubrique=commandes')
  await expect(page.getByLabel(/^Franco de la centrale/)).toHaveCount(0)
})

test('Migration pas encore passée, ou liste absente : une phrase, pas une erreur', async ({ page }) => {
  await seConnecter(page, { role: 'coach', gammeReferentiel: null })
  await ouvrir(page)
  await expect(page.getByText('La gamme n’est pas encore ouverte sur ton réseau.')).toBeVisible()
})

test('Tous les écrans : rien ne déborde, textes lisibles, zones assez grandes au doigt', async ({ page }, info) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await seConnecter(page, pret())
  await page.goto('./#/')
  if (info.project.name === 'pc') await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Gamme' }).click()
  for (const vue of ['gamme', 'gamme&univers=Bi%C3%A8re', 'suivi', 'fichiers', 'commande', 'coeur', 'commandes']) {
    const reglages = ['coeur', 'commandes'].includes(vue)
    if (reglages) await page.goto(`./#/parametres/reglages?rubrique=${vue}`)
    else { await ouvrir(page, vue); await expect(page.locator('main').getByRole('tab', { selected: true }).first()).toBeVisible() }
    if (reglages) await expect(page.getByRole('region', { name: vue === 'coeur' ? 'Cœur de gamme du réseau' : 'Stock minimum par rayon' })).toBeVisible()
    await expect(page.locator('main section').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), vue).toBeLessThanOrEqual(0)
    expect(await textesTropPetits(page), vue).toEqual([])
    // Cases, interrupteurs et dépôts de fichier : la zone tactile est leur libellé, de 48 px
    if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^(INPUT|Stock du jour|Ventes d|Fichier du réseau|Cœur de gamme : )/.test(z)), vue).toEqual([])
    await page.screenshot({ path: `captures/gamme-${vue.replace(/&.*/, '-univers')}-${info.project.name}.png`, fullPage: true })
  }
  expect(erreurs).toEqual([])
})

// iPhone, clavier ouvert (Joseph, 30/12/2026) : la hauteur d'écran annoncée devient minuscule, la liste ne doit pas s'écraser
test('Choisir le magasin : la liste reste lisible quand le clavier réduit l’écran', async ({ page }) => {
  await seConnecter(page, { ...pret(), role: 'directeur' })
  await page.goto('./#/gamme')
  const champ = page.getByRole('combobox', { name: 'Magasin', exact: true })
  await champ.click()
  const liste = page.getByRole('listbox')
  await expect(liste).toBeVisible()
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 60 })
  expect(await liste.evaluate((l) => [l.clientHeight >= Math.min(200, l.scrollHeight), l.scrollHeight > 100])).toEqual([true, true])
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 859 })
  const choix = liste.getByRole('option').nth(1), nom = await choix.innerText()
  await choix.click()
  await expect(champ).toHaveValue(nom)
})
