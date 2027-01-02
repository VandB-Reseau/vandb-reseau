import { expect, test, type Locator, type Page } from '@playwright/test'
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
const deplier = (page: Page) => page.getByRole('tab', { name: /^Place/ }).click()
const surUnivers = async (page: Page, u: string) => { await page.getByRole('tab', { name: 'Ma gamme' }).click(); await page.getByRole('tablist', { name: 'Univers' }).getByRole('tab', { name: u, exact: true }).click() }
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
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
  await expect.poll(() => (o.gammes![0]?.suivi as { fin?: string })?.fin).toBe(FIN_VENTES)
  expect(o.gammes![0].exports.stock).toHaveLength(1)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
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

test('Garder l’ancien produit : le refus se retrouve dans « À garder » et se reprend', async ({ page }) => {
  await seConnecter(page, pret())
  await ouvrir(page, 'commande')
  await page.getByRole('button', { name: /^Garder l’ancien : / }).first().click()
  await page.getByRole('menuitem', { name: 'Produit local' }).click()
  const garde = page.getByRole('button', { name: /^Gardés à ta demande \(1\)/ }), univers = page.getByRole('tablist', { name: 'Univers' }).getByRole('tab')
  await ouvrir(page)
  for (let i = 1; i < (await univers.count()) && !(await garde.count()); i++) { await univers.nth(i).click(); await page.getByRole('button', { name: 'Mes choix et repères' }).click() }
  await garde.click()
  await page.getByRole('button', { name: 'Reproposer un équivalent' }).click()
  await expect(garde).toHaveCount(0)
})

test('Deux écrans ouverts : le travail de l’autre n’est jamais écrasé', async ({ page }) => {
  const o = pret()
  await seConnecter(page, o)
  await ouvrir(page)
  await deplier(page)
  const volume = (nom: RegExp) => page.getByRole('group', { name: 'Volume en rayon' }).getByRole('button', { name: nom })
  await expect(volume(/^Plein/)).toHaveAttribute('aria-pressed', 'true')
  Object.assign(o.gammes![0], { version: 7, suivi: { ...o.gammes![0].suivi, volMagasin: 'maxi' } })
  await volume(/^Minimum/).click()
  await expect(page.getByText(/modifié depuis un autre écran/)).toBeVisible()
  expect((o.gammes![0].suivi as { volMagasin: string }).volMagasin).toBe('maxi')
  await page.getByRole('button', { name: 'Recharger' }).click()
  await expect(page.getByText(/modifié depuis un autre écran/)).toHaveCount(0)
  await deplier(page)
  await expect(volume(/^Maxi/)).toHaveAttribute('aria-pressed', 'true')
})

test('Enregistrement impossible : c’est dit, et la page garde la saisie', async ({ page }) => {
  await seConnecter(page, pret({ panneEcriture: true }))
  await ouvrir(page)
  await deplier(page)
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
  // Le stock maximum se règle par famille
  const ipa = page.getByLabel('Stock maximum : IPA et craft')
  await expect(ipa).toHaveValue('3')
  await ipa.fill('1')
  await ipa.press('Enter')
  await enregistrer.click()
  await expect(page.getByText('Règles de commande enregistrées pour tous les magasins.')).toBeVisible()
  expect((o.gammeReferentiel!.reglages as { franco: number }).franco).toBe(4000)
  expect((o.gammeReferentiel!.reglages as { stock: Record<string, number> }).stock).toMatchObject({ craft: 1, spi: 12 })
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

test('Ma gamme d’abord, la commande à la fin ; même page pour tout le magasin et pour chaque univers', async ({ page, isMobile }) => {
  await seConnecter(page, pret())
  await ouvrir(page)
  const onglets = page.getByRole('tablist', { name: 'Gamme' })
  if (!isMobile) await expect(onglets.getByRole('tab')).toHaveText(['Mes fichiers', 'Place et réglages', 'Ma gamme', 'Mon récap', 'Ma commande'])
  await expect(onglets.getByRole('tab', { name: 'Ma gamme' })).toHaveAttribute('aria-selected', 'true')
  const univers = page.getByRole('tablist', { name: 'Univers' })
  await expect(univers).toBeVisible()
  // Rien sur la commande : ruptures et fûts sont dans « Ma commande »
  await deplier(page)
  await expect(page.getByRole('region', { name: 'Autres actions' })).toBeVisible()
  await expect(page.getByText(/^Recommande tes/)).toHaveCount(0)
  expect(await page.locator('main section h2').allInnerTexts()).toEqual(expect.arrayContaining(['Ma place en magasin', 'Stock minimum en rayon', 'Emplacements au sol']))
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toHaveCount(0)
  await expect(univers).toHaveCount(0)
  await page.getByRole('tab', { name: 'Ma gamme' }).click()
  await expect(univers).toBeVisible()
  const noms = await univers.getByRole('tab').allInnerTexts()
  expect(noms.length).toBeGreaterThan(4)
  for (const u of noms) {
    await univers.getByRole('tab', { name: u, exact: true }).click()
    await expect(page.getByRole('region', { name: 'Ma gamme', exact: true }).getByRole('heading', { level: 3, name: u, exact: true })).toBeVisible()
    if (u !== noms[0]) await page.getByRole('button', { name: 'Mes choix et repères' }).click()
    const titres = await page.locator('main section h2').allInnerTexts()
    expect(titres[0], u).toBe('Ma gamme')
    if (u !== noms[0]) expect(titres.slice(1), u).toEqual(['À garder'])
  }
})

test('Mes références en stock : le compte par famille, dans Place et réglages et dans Mes fichiers', async ({ page }) => {
  await seConnecter(page, pret())
  for (const vue of [undefined, 'fichiers']) {
    await ouvrir(page, vue)
    if (!vue) await deplier(page)
    const carte = page.getByRole('region', { name: 'Mes références en stock' })
    await expect(carte.getByText(/^\d+ références$/)).toBeVisible()
    await carte.getByRole('button', { name: /^Sans alcool et softs/ }).click()
    await expect(carte.getByRole('list', { name: 'Références en stock : Sans alcool et softs' }).getByText('Limonades et sodas')).toBeVisible()
  }
})

test('Ma gamme : une ligne annonce ce qu’on trouve en l’ouvrant, avec les mêmes chiffres, jusqu’aux produits', async ({ page }) => {
  await seConnecter(page, pret())
  await ouvrir(page)
  const gamme = page.getByRole('region', { name: 'Ma gamme', exact: true }), rangs = gamme.getByRole('list', { name: 'Tout le magasin' }).getByRole('listitem')
  await expect(rangs.first()).toBeVisible()
  await expect(page.getByRole('region', { name: /à faire$/ })).toHaveCount(0)
  await expect(gamme.getByRole('checkbox')).toHaveCount(0)
  // Le gain se lit en haut, à chaque étage
  for (const x of [/^de marge par an, \+.+ de CA \(\+[\d,]+\s%\)$/, /^de stock récupéré$/, /^références cœur de gamme$/]) await expect(gamme.getByText(x)).toBeVisible()
  // On descend en suivant ce qu'il y a à remplacer, jusqu'aux produits
  const refs = /\d+(?: → \d+)? références?/, texte = async (l: Locator) => (await l.innerText()).replace(/\u00a0/g, ' ')
  const suivant = () => gamme.getByRole('listitem').filter({ hasText: /remplacer/i }).first().getByRole('button')
  while (!(await gamme.getByRole('heading', { level: 4 }).count())) {
    const avant = await gamme.getByRole('heading', { level: 3 }).textContent(), annonce = refs.exec(await texte(suivant()))![0]
    await suivant().click()
    await expect(gamme.getByRole('heading', { level: 3 })).not.toHaveText(avant!)
    expect(refs.exec(await texte(gamme))![0]).toBe(annonce)
  }
  await expect(gamme.getByRole('heading', { level: 4, name: 'À remplacer', exact: true })).toBeVisible()
  // Ce qui reste est replié
  const garder = gamme.getByRole('button', { name: /^À garder \(\d+\)$/ })
  if (await garder.count()) await expect(garder).toHaveAttribute('aria-expanded', 'false')
  // Un produit gardé quitte la liste
  const produits = gamme.getByRole('list', { name: /^À remplacer : / }).getByRole('listitem'), nom = (await produits.first().getByRole('button').first().getAttribute('aria-label'))!
  await produits.first().getByRole('button').first().click()
  await expect(produits.first().getByText(/^Remplacé par /)).toBeVisible()
  await page.getByRole('button', { name: `Garder : ${nom}` }).click()
  await page.getByRole('menuitem', { name: 'Ta signature' }).click()
  await expect(gamme.getByRole('list', { name: /^À remplacer : / }).getByRole('button', { name: nom, exact: true })).toHaveCount(0)
})

test('Avant l’analyse : les ruptures, puis ce qu’il y a à vérifier en rayon ; on passe, et on reprend où l’on en était', async ({ page }, info) => {
  const m = enBase(), ref = referentielFictif(), x = m.exports as unknown as Record<'stock' | 'cave', { rows: unknown[] }[]>, noms = ['Alba', 'Boréal', 'Cobalt'].map((n) => `Bordeaux essai ${n} 75 cl`)
  noms.forEach((nom, i) => x.stock[0].rows.push({ code: `VBX300${i}`, nom, stk: 1, val: 6, pr: 6, cat: 'VIN', sc: 'ROUGE' }))
  x.cave[0].rows.push({ code: 'VBX3002', nom: noms[2], q: 200, v: 0, ca: 2000, mb: 700 })
  const o = pret({ gammes: [m], gammeReferentiel: { ...ref, classement: { ...ref.classement, ...Object.fromEntries(noms.map((_, i) => [`VBX300${i}`, 'Rouge Bordeaux'])) } } })
  await seConnecter(page, o)
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Vin`)
  // Repliées : l'analyse est là sans rien pointer
  const rupture = page.getByRole('button', { name: /^En rupture ou presque \(\d+\)/ }), verifier = page.getByRole('button', { name: /^À vérifier en rayon \(\d+\)/ })
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
  // Le travail de la gamme d'abord, les ruptures en dernier
  const haut = async (l: Locator) => (await l.boundingBox())!.y
  expect(await haut(page.getByRole('region', { name: 'Ma gamme', exact: true }))).toBeLessThan(await haut(verifier))
  expect(await haut(verifier)).toBeLessThan(await haut(rupture))
  for (const b of [rupture, verifier]) await expect(b).toHaveAttribute('aria-expanded', 'false')
  await rupture.click()
  await expect(page.getByRole('list', { name: 'En rupture ou presque' }).getByText(noms[2])).toBeVisible()
  const combien = async () => Number(/\((\d+)\)/.exec((await verifier.textContent())!)![1]), avant = await combien()
  await verifier.click()
  expect(await textesTropPetits(page)).toEqual([])
  if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^INPUT/.test(z))).toEqual([])
  await page.getByRole('button', { name: `Absent : ${noms[0]}` }).click()
  await expect.poll(combien).toBe(avant - 1)
  await expect.poll(() => Object.values((o.gammes![0].suivi as { rayon?: Record<string, { la: boolean }> }).rayon ?? {}).map((v) => v.la)).toEqual([false])
  // Plus tard : le reste attend, ce qui est pointé aussi
  await page.reload()
  await expect.poll(combien).toBe(avant - 1)
  await verifier.click()
  await page.getByRole('button', { name: 'Déjà vérifiés (1)' }).click()
  await expect(page.getByText(/^1 à corriger dans la caisse/)).toBeVisible()
  await page.getByRole('button', { name: `Revenir dessus : ${noms[0]}` }).click()
  await expect.poll(combien).toBe(avant)
  await rupture.click()
  await page.getByRole('button', { name: 'Voir la commande' }).click()
  await expect(page.getByRole('tab', { name: /^(Ma commande|Commande)$/ })).toHaveAttribute('aria-selected', 'true')
})

test('À doubler : la référence qui fait les ventes prend deux places en linéaire, « Déjà 2 places » la range et se reprend', async ({ page }, info) => {
  const m = enBase(), ref = referentielFictif(), x = m.exports as unknown as Record<'stock' | 'cave', { rows: unknown[] }[]>
  const vin = (code: string, nom: string, pr: number, q: number, prix: number) => {
    x.stock[0].rows.push({ code, nom, stk: 3, val: pr * 3, pr, cat: 'VIN', sc: 'ROUGE' })
    if (q) x.cave[0].rows.push({ code, nom, q, v: 0, ca: q * prix, mb: q * prix * 0.3 })
  }
  const crus = ['Alba', 'Boréal', 'Cobalt', 'Delta', 'Ébène', 'Fjord', 'Granit', 'Havre'], q = [900, 3, 2, 1]
  crus.forEach((c, i) => vin(`VBO300${i}`, `Cuvée essai ${c} 75 cl`, 14, i ? 0 : 1, 22))
  q.forEach((n, i) => vin(`VLR100${i}`, `Languedoc essai ${crus[i]} 75 cl`, 4, n, 7))
  const classement = { ...ref.classement, ...Object.fromEntries([...crus.map((_, i) => [`VBO300${i}`, 'Rouge Bordeaux']), ...q.map((_, i) => [`VLR100${i}`, 'Rouge Languedoc-Roussillon'])]) }
  const o = pret({ gammes: [m], gammeReferentiel: { ...ref, classement } })
  await seConnecter(page, o)
  await ouvrir(page)
  const carte = page.getByRole('region', { name: 'Ma gamme', exact: true })
  await carte.getByRole('button', { name: 'Vin', exact: true }).click()
  await carte.getByRole('button', { name: 'Vins rouges', exact: true }).click()
  const region = carte.getByRole('button', { name: 'Languedoc-Roussillon', exact: true })
  await expect(region.getByText('Doubler', { exact: true })).toBeVisible()
  await region.click()
  const liste = carte.getByRole('list', { name: /^À doubler : / }), nom = 'Languedoc essai Alba 75 cl'
  await expect(liste.getByRole('listitem')).toHaveCount(1)
  await expect(liste.getByText('→ 2 places en linéaire, 3 en stock')).toBeVisible()
  await liste.getByRole('button', { name: nom, exact: true }).click()
  expect(await textesTropPetits(page)).toEqual([])
  if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^INPUT/.test(z))).toEqual([])
  await liste.getByRole('button', { name: 'Déjà 2 places' }).click()
  await expect(liste).toHaveCount(0)
  await expect.poll(() => (o.gammes![0].suivi as { empl?: Record<string, number> }).empl).toEqual({ VLR1000: 2 })
  // Elle reste dans la gamme, sur deux places, et peut revenir à une
  await carte.getByRole('button', { name: /^À garder/ }).click()
  await carte.getByRole('button', { name: nom, exact: true }).click()
  await carte.getByRole('button', { name: 'Revenir à une place' }).click()
  await expect(liste.getByRole('listitem')).toHaveCount(1)
})

test('Ma gamme : un étage à la fois, du magasin aux produits, et retour en arrière', async ({ page }, info) => {
  // Un whisky sur deux vient de France
  const ref = referentielFictif(), classement = Object.fromEntries(Object.entries(ref.classement).map(([code, ub], i) => [code, ub === 'Whisky Écosse' && i % 2 ? 'Whisky France' : ub]))
  await seConnecter(page, pret({ gammeReferentiel: { ...ref, classement } }))
  await ouvrir(page)
  const carte = page.getByRole('region', { name: 'Ma gamme', exact: true }), titre = (nom: string) => carte.getByRole('heading', { level: 3, name: nom, exact: true })
  await expect(titre('Tout le magasin')).toBeVisible()
  const biere = carte.getByRole('button', { name: 'Bière', exact: true })
  for (const x of ['Références', 'Stock (€)', 'Ventes (€)']) await expect(biere.getByText(x, { exact: true })).toBeVisible()
  await biere.click()
  await expect(titre('Bière')).toBeVisible()
  // Ce qui change le plus est en haut, et se lit sans descendre
  await expect(carte.getByRole('list', { name: 'Bière' }).getByRole('button').first().getByText(/^\d+\s(→\s\d+|changements|à (remplacer|doubler|arrêter|ajouter))$/).first()).toBeVisible()
  await carte.getByRole('button', { name: 'Revenir à Tout le magasin' }).click()
  // Dans l'ordre des unités de besoin : la famille, la région ou le type, puis le prix ; un choix unique se passe
  const descendu = ['Tout le magasin', 'Spiritueux'], etage = () => carte.getByRole('list', { name: descendu.at(-1)!, exact: true })
  await carte.getByRole('button', { name: 'Spiritueux', exact: true }).click()
  await expect(etage().getByRole('button', { name: 'Whiskies', exact: true })).toBeVisible()
  await expect(etage().getByRole('button', { name: /gamme$/ })).toHaveCount(0)
  // Chaque ligne dit si elle a sa part
  await expect(etage().getByText(/^(Trop de|Pas assez de) références pour ses ventes|^Bonne part/).first()).toBeVisible()
  for (let suivant = 'Whiskies'; suivant; ) {
    await etage().getByRole('button', { name: suivant, exact: true }).click()
    await expect(titre(suivant)).toBeVisible()
    await expect(titre(descendu.at(-1)!)).toHaveCount(0)
    descendu.push(suivant)
    suivant = (await etage().count()) ? (await etage().getByRole('button').first().getAttribute('aria-label'))! : ''
  }
  expect(descendu[3]).toMatch(/^(Écosse|France)$/)
  await expect(carte.getByRole('heading', { level: 4 }).first()).toHaveText(/^(À arrêter|À remplacer|À doubler|À ajouter)$/)
  expect(await textesTropPetits(page)).toEqual([])
  if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^INPUT/.test(z))).toEqual([])
  for (const x of descendu.slice(0, -1).reverse()) {
    await carte.getByRole('button', { name: `Revenir à ${x}`, exact: true }).click()
    await expect(titre(x)).toBeVisible()
  }
})

test('Mon récap : la trésorerie et les gains en tête, puis la liste à imprimer, sans rien à cocher', async ({ page }, info) => {
  await page.addInitScript(() => { window.print = () => { (window as unknown as { papier: unknown }).papier = { titre: document.title, lignes: document.querySelectorAll('[data-papier] li').length } } })
  await seConnecter(page, pret())
  await ouvrir(page, 'suivi')
  const gains = page.getByRole('region', { name: 'Ce que tu gagnes' }), liste = page.getByRole('region', { name: 'Ma liste', exact: true })
  for (const x of ['de trésorerie, une fois', /^de marge par an/, /au total$/]) await expect(gains.getByText(x).first()).toBeVisible()
  expect(await page.locator('main section h2').allInnerTexts()).toEqual(['Ce que tu gagnes', 'Ma liste'])
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'C’est fait' })).toHaveCount(0)
  await gains.getByRole('button', { name: 'D’où vient la trésorerie' }).click()
  await liste.getByRole('button', { name: /^Spiritueux/ }).click()
  // Même ordre que « Ma gamme » : les familles, puis chaque produit avec sa raison
  await expect(liste.getByRole('heading', { name: 'Pourquoi changer' })).toBeVisible()
  await liste.getByRole('button', { name: /^Whiskies/ }).click()
  await expect(liste.getByRole('listitem').filter({ hasText: /^(Arrêter|Remplacer|Doubler|Ajouter)/ }).first()).toContainText(/Aucune vente|vendus?|Cœur de gamme|cœur de gamme|des ventes ici/)
  expect(await textesTropPetits(page)).toEqual([])
  if (info.project.name === 'telephone') expect(await zonesTropPetites(page)).toEqual([])
  // Un univers, puis tout : le papier porte la liste entière
  const papier = async (titre: RegExp) => { const lu = () => page.evaluate(() => (window as unknown as { papier?: { titre: string; lignes: number } }).papier); await expect.poll(async () => (await lu())?.titre ?? '').toMatch(titre); return (await lu())!.lignes }
  await liste.getByRole('button', { name: 'Spiritueux en PDF' }).click()
  const un = await papier(/^Gamme .* Spiritueux /)
  expect(un).toBeGreaterThan(0)
  await liste.getByRole('button', { name: 'Télécharger en PDF' }).click()
  expect(await papier(/^Gamme (?!.*Spiritueux)/)).toBeGreaterThan(un)
  // Sur le papier : la fiche seule, avec le nom du magasin
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('[data-papier]').getByText(NOM, { exact: true })).toBeVisible()
  await expect(liste).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  const [fichier] = await Promise.all([page.waitForEvent('download'), liste.getByRole('button', { name: 'Excel' }).click()])
  expect(fichier.suggestedFilename()).toMatch(/^Recap gamme .*\.xlsx$/)
})

test('Ma place : le nombre de meubles donne les références possibles, et ce qui dépasse sort', async ({ page }) => {
  await seConnecter(page, pret())
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Spiritueux`)
  await deplier(page)
  const place = page.getByRole('region', { name: 'Ma place en magasin' }), champ = place.getByLabel('Nombre de meubles : Meubles spiritueux'), rayon = (nom: string) => place.locator('tr, li').filter({ hasText: nom }), spi = rayon('Meubles spiritueux')
  await expect(champ).toHaveValue('0')
  await expect(spi.getByText(/^Tes \d+ références remplissent environ \d+ meubles$/)).toBeVisible()
  await champ.fill('1')
  await champ.press('Enter')
  await expect(place.getByText('36 références possibles')).toBeVisible()
  await expect(spi.getByText(/^\d+ places libres$/)).toBeVisible()
  await place.getByRole('combobox', { name: 'Références par niveau : Meubles spiritueux' }).click()
  await page.getByRole('option', { name: '10' }).click()
  await expect(place.getByText('40 références possibles')).toBeVisible()
  await surUnivers(page, 'Spiritueux')
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true }).getByText(/^\d+\s→\s40 références$/)).toBeVisible()
  await deplier(page)
  await champ.fill('0')
  await champ.press('Enter')
  await expect(spi.getByText(/^Tes \d+ références remplissent/)).toBeVisible()
  // Sans alcool et softs : le stock se lit face aux ventes de la cave et du bar, les bières au sol s'ajoutent aux meubles
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=${encodeURIComponent('Sans alcool et softs')}`)
  await deplier(page)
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
  await deplier(page)
  const crem = place.getByLabel('Place disponible : Bière en crémaillère')
  await expect(place.getByText('Mini-fûts')).toHaveCount(0) // à part : ni sol ni crémaillère (Joseph, 30/12/2026)
  await crem.fill('1')
  await crem.press('Enter')
  await expect(rayon('Bière en crémaillère').getByText(/^\d+ de trop( après les changements)?$/)).toBeVisible()
  // Tu as plus de bières que de place : la liste dit quoi arrêter
  await surUnivers(page, 'Bière')
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true }).getByText(/à arrêter/).first()).toBeVisible()
})

test('Ma place : la saisie compte dès que la frappe s’arrête, et ne se perd pas en changeant d’onglet', async ({ page }) => {
  await seConnecter(page, pret())
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=${encodeURIComponent('Bière')}`)
  await deplier(page)
  const place = page.getByRole('region', { name: 'Ma place en magasin' }), crem = place.getByLabel('Place disponible : Bière en crémaillère'), ligne = place.locator('tr, li').filter({ hasText: 'Bière en crémaillère' })
  await crem.fill('40')
  await expect(ligne.getByText(/^\d+ places libres$/)).toBeVisible()
  await expect(crem).toBeFocused()
  // Un changement d'onglet qui ne fait pas sortir du champ, comme sur certains téléphones, juste après la frappe
  await crem.fill('60')
  await page.getByRole('tab', { name: /gamme$/i }).first().evaluate((x: HTMLElement) => x.click())
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
  await deplier(page)
  await expect(crem).toHaveValue('60')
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
  // Un changement de meubles se calcule, sans rien enregistrer
  await page.getByRole('tab', { name: 'Spiritueux', exact: true }).click()
  await deplier(page)
  const place = page.getByRole('region', { name: 'Ma place en magasin' }), meubles = place.getByLabel('Nombre de meubles : Meubles spiritueux')
  await meubles.fill('1')
  await meubles.press('Enter')
  await expect(place.getByText('36 références possibles')).toBeVisible()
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
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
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
  await expect(page.locator('main').getByRole('tab', { name: 'Réglages', exact: true })).toHaveCount(0)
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

test('Un seul mois de ventes déposé : l’outil propose, et dit que c’est à confirmer', async ({ page }) => {
  const g = enBase(), fin = g.suivi.fin as string
  await seConnecter(page, pret({ gammes: [{ ...g, suivi: { ...g.suivi, deb: new Date(Date.parse(fin) - 40 * 864e5).toISOString().slice(0, 10) } }] }))
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Vin`)
  await expect(page.getByText(/^Tes ventes couvrent .+ Propositions à confirmer pour le vin \(6 mois conseillés\)\.$/)).toBeVisible()
  const gamme = page.getByRole('region', { name: 'Ma gamme', exact: true })
  await expect(gamme.getByText(/^\d+(\s→\s\d+)? références/).first()).toBeVisible()
  await expect(gamme.getByText(/à (arrêter|remplacer)/).first()).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  await ouvrir(page, 'suivi')
  await expect(page.getByText(/^Tes ventes couvrent .+ Propositions à confirmer pour /)).toBeVisible()
})

test('Grands crus : à part dans « Ma gamme » et dans « Ma place », hors des références visées des meubles vin', async ({ page }) => {
  const g = enBase(), x = g.exports as unknown as Record<'stock', { rows: unknown[] }[]>
  for (let i = 0; i < 3; i++) x.stock[0].rows.push({ code: `VBO300${i}`, nom: `Grand cru essai ${i} 75 cl`, stk: 2, val: 80, pr: 40, cat: 'VIN', sc: 'ROUGE' })
  await seConnecter(page, pret({ gammes: [g] }))
  await page.goto(`./#/gamme?magasin=${encodeURIComponent(NOM)}&univers=Vin`)
  const carte = page.getByRole('region', { name: 'Ma gamme', exact: true })
  await expect(carte.getByText(/^\d+(\s→\s\d+)? références, dont 3 grands crus à part$/)).toBeVisible()
  const ligne = carte.getByRole('button', { name: 'Grands crus', exact: true })
  await expect(ligne.getByText('Hors meubles vin')).toBeVisible()
  await expect(ligne.getByText('3 références', { exact: true })).toBeVisible()
  await expect(ligne.getByText('Références', { exact: true })).toHaveCount(0)
  await deplier(page)
  await expect(page.getByRole('region', { name: 'Ma place en magasin' }).getByText('En références, 3 grands crus à part')).toBeVisible()
  await surUnivers(page, 'Vin')
  await ligne.click()
  await expect(carte.getByRole('heading', { level: 3, name: /^Grands crus$|^Vin de France, rouges$/ })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
})

const etatDu = (page: Page) => page.getByRole('combobox', { name: 'État du' })
test('Plusieurs états datés pour un magasin : on en crée un autre, on rouvre et on modifie l’ancien', async ({ page }, info) => {
  const m = enBase(), o = pret({ gammes: [{ ...m, etat_le: '2026-09-30', suivi: { ...m.suivi, places: { Spiritueux: 40 }, volMagasin: 'maxi' } }] })
  await seConnecter(page, o)
  await ouvrir(page)
  await expect(etatDu(page)).toHaveText('30 septembre 2026')
  await page.getByRole('button', { name: 'Nouvel état' }).click()
  const date = page.getByRole('dialog', { name: 'Nouvel état du magasin' }), champ = date.getByLabel('Date')
  await expect(champ).toHaveValue('2026-10-27')
  await champ.fill('2026-09-30')
  await expect(date.getByText('Il y a déjà un état à cette date.')).toBeVisible()
  await champ.fill('2026-10-28')
  await expect(date.getByText('Cette date n’est pas encore passée.')).toBeVisible()
  await expect(date.getByRole('button', { name: 'Créer' })).toBeDisabled()
  await champ.fill('2026-10-27')
  await date.getByRole('button', { name: 'Créer' }).click()
  // Les fichiers sont à déposer ; la place et les réglages suivent. Rien n'est écrit avant le premier geste
  await expect(etatDu(page)).toHaveText('27 octobre 2026')
  await expect(page.getByText('Il manque le stock.')).toBeVisible()
  expect(o.gammes).toHaveLength(1)
  await page.getByLabel('Stock du jour', { exact: true }).setInputFiles(fichierStock())
  await page.getByLabel('Ventes de la cave', { exact: true }).setInputFiles(fichierVentes('cave'))
  await page.getByLabel('au', { exact: true }).fill(FIN_VENTES)
  await expect.poll(() => (o.gammes!.find((g) => g.etat_le === '2026-10-27')?.suivi as { fin?: string } | undefined)?.fin).toBe(FIN_VENTES)
  expect(o.gammes!.find((g) => g.etat_le === '2026-10-27')!.suivi).toMatchObject({ places: { Spiritueux: 40 }, volMagasin: 'maxi' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `captures/gamme-etats-${info.project.name}.png` })
  expect(await textesTropPetits(page)).toEqual([])
  if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^(INPUT|Stock du jour|Ventes d)/.test(z))).toEqual([])
  // L'ancien se rouvre tel quel et se modifie, sans toucher au nouveau
  await etatDu(page).click()
  await expect(page.getByRole('option')).toHaveText(['27 octobre 2026', '30 septembre 2026'])
  await page.getByRole('option', { name: '30 septembre 2026' }).click()
  await expect(page.getByRole('region', { name: 'Ma gamme', exact: true })).toBeVisible()
  await deplier(page)
  await page.getByRole('group', { name: 'Volume en rayon' }).getByRole('button', { name: /^Minimum/ }).click()
  const volume = (d: string) => (o.gammes!.find((g) => g.etat_le === d)!.suivi as { volMagasin?: string }).volMagasin
  // Passer à l'autre état sans attendre : ce qui vient d'être changé part d'abord
  await etatDu(page).click()
  await page.getByRole('option', { name: '27 octobre 2026' }).click()
  await expect(etatDu(page)).toHaveText('27 octobre 2026')
  expect([volume('2026-09-30'), volume('2026-10-27')]).toEqual(['normal', 'maxi'])
  // La date se corrige
  await page.getByRole('button', { name: 'Changer la date' }).click()
  await page.getByRole('dialog', { name: 'Date de cet état' }).getByLabel('Date').fill('2026-10-15')
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(etatDu(page)).toHaveText('15 octobre 2026')
  expect(o.gammes!.map((g) => g.etat_le).sort()).toEqual(['2026-09-30', '2026-10-15'])
})

test('États datés : avant le passage de la migration, l’outil marche comme avant', async ({ page }) => {
  const o = pret({ gammeSansEtats: true })
  await seConnecter(page, o)
  await ouvrir(page)
  await deplier(page)
  await page.getByRole('group', { name: 'Volume en rayon' }).getByRole('button', { name: /^Minimum/ }).click()
  await expect.poll(() => (o.gammes![0].suivi as { volMagasin?: string }).volMagasin).toBe('normal')
  await expect(etatDu(page)).toHaveCount(0)
})
