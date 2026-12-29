import { expect, test, type Page } from '@playwright/test'
import { textesTropPetits } from '../supabase-simule'
import { seConnecter, type GammeSimulee, type OptionsSimulation } from './ecrans/outils'
import { zonesTropPetites } from './supabase-simule'
import { MAGASINS } from './donnees-fictives'
import { FIN_VENTES, coeurFictif, exempleFictif, fichierStock, fichierVentes, referentielFictif } from './gamme-fictive'

// « Gamme et commande » (Joseph, 29/12/2026) : produits, ventes et cœur de gamme inventés, dépôt public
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
  // Sans fichier, l'outil s'ouvre sur l'exemple, comme les simulateurs
  await ouvrir(page)
  await expect(page.getByText('Exemple. Rien n’est enregistré.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Commander ou attendre' })).toBeVisible()
  await page.getByRole('button', { name: 'Choisir un magasin' }).click()
  await expect(page.getByText('Il manque le stock.')).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(2)
  await page.getByLabel('Stock du jour', { exact: true }).setInputFiles(fichierStock())
  await expect(page.getByText('Il manque les ventes.')).toBeVisible()
  await page.getByLabel('Ventes de la cave', { exact: true }).setInputFiles(fichierVentes('cave'))
  await page.getByLabel('Ventes du bar', { exact: true }).setInputFiles(fichierVentes('bar'))
  await expect(page.getByText('Il manque la région du magasin.')).toBeVisible()
  await page.getByRole('combobox', { name: 'Région du magasin' }).click()
  await page.getByRole('option', { name: 'Bretagne' }).click()
  await page.getByLabel('au', { exact: true }).fill(FIN_VENTES)
  await page.getByRole('button', { name: 'Voir ce que je dois faire' }).click()
  await expect(page.getByRole('region', { name: 'Commander ou attendre' })).toBeVisible()
  await expect.poll(() => (o.gammes![0]?.suivi as { fin?: string })?.fin).toBe(FIN_VENTES)
  expect(o.gammes![0].exports.stock).toHaveLength(1)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Commander ou attendre' })).toBeVisible()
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
  await ouvrir(page, 'reglages')
  const franco = page.getByLabel(/^Franco de la centrale/)
  await expect(franco).toBeVisible()
  Object.assign(o.gammes![0], { version: 7, suivi: { ...o.gammes![0].suivi, franco: 2500 } })
  await franco.fill('4000')
  await franco.press('Enter')
  await expect(page.getByText(/modifié depuis un autre écran/)).toBeVisible()
  expect((o.gammes![0].suivi as { franco: number }).franco).toBe(2500)
  await page.getByRole('button', { name: 'Recharger' }).click()
  await expect(franco).toHaveValue('2500')
})

test('Enregistrement impossible : c’est dit, et la page garde la saisie', async ({ page }) => {
  await seConnecter(page, pret({ panneEcriture: true }))
  await ouvrir(page, 'reglages')
  await page.getByLabel(/^Franco de la centrale/).fill('4000')
  await page.getByLabel(/^Franco de la centrale/).press('Enter')
  await expect(page.getByText('L’enregistrement n’a pas abouti. Garde cette page ouverte.')).toBeVisible()
  await expect(page.getByLabel(/^Franco de la centrale/)).toHaveValue('4000')
})

test('Magasin d’exemple : tout s’essaie, rien ne s’enregistre', async ({ page }) => {
  const o = pret({ gammes: [] }), ecritures = await seConnecter(page, o)
  await ouvrir(page)
  await expect(page.getByText('Exemple. Rien n’est enregistré.')).toBeVisible()
  await page.getByRole('button', { name: 'C’est fait' }).first().click()
  await expect(page.getByRole('button', { name: 'Remettre à faire' })).toBeVisible()
  await page.getByRole('button', { name: 'Choisir un magasin' }).click()
  await expect(page.getByText('Il manque le stock.')).toBeVisible()
  await page.getByRole('button', { name: 'Voir l’exemple d’un magasin' }).click()
  await expect(page.getByText('Exemple. Rien n’est enregistré.')).toBeVisible()
  expect(ecritures.filter((e) => e.table === 'gammes')).toEqual([])
})

test('Le Directeur charge le référentiel, puis une nouvelle liste du cœur de gamme', async ({ page }) => {
  const o = pret({ gammeReferentiel: {} })
  await seConnecter(page, o)
  await ouvrir(page)
  await expect(page.getByText('La liste du cœur de gamme n’est pas encore chargée.')).toBeVisible()
  await page.getByLabel('Fichier du réseau').setInputFiles({ name: 'reseau.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(referentielFictif())) })
  await expect(page.getByRole('region', { name: 'Commander ou attendre' })).toBeVisible()
  await ouvrir(page, 'reglages')
  const l = coeurFictif().l.slice(0, 5)
  const texte = ['Produit;Code;Prix conseillé;Unité de besoin', ...l.map((x) => `${x[1]};${x[0]};${String(x[3]).replace('.', ',')};${x[2]}`), 'Sans prix;X1;;Rouge Bordeaux'].join('\n')
  await page.getByLabel('Fichier du réseau').setInputFiles({ name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from(texte) })
  await expect(page.getByText(/^5 références enregistrées\. 1 lignes? laissée/)).toBeVisible()
  expect((o.gammeReferentiel!.coeur as { l: unknown[] }).l).toHaveLength(5)
  expect(Object.keys(o.gammeReferentiel!)).toContain('exemple')
})

test('Franchisé : ses magasins seulement, sans la liste du réseau', async ({ page }) => {
  await seConnecter(page, pret({ role: 'franchise' }))
  await ouvrir(page, 'reglages', 'Annecy Test')
  await expect(page.getByLabel(/^Franco de la centrale/)).toBeVisible()
  await expect(page.getByText('Annecy Test')).toHaveCount(0)
  await expect(page.getByText('Cœur de gamme du réseau')).toHaveCount(0)
})

test('Migration pas encore passée, ou liste absente : une phrase, pas une erreur', async ({ page }) => {
  await seConnecter(page, { role: 'coach', gammeReferentiel: null })
  await ouvrir(page)
  await expect(page.getByText('Gamme et commande n’est pas encore ouvert sur ton réseau.')).toBeVisible()
})

test('Tous les écrans : rien ne déborde, textes lisibles, zones assez grandes au doigt', async ({ page }, info) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  await seConnecter(page, pret())
  await page.goto('./#/')
  if (info.project.name === 'pc') await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Gamme et commande' }).click()
  for (const vue of ['faire', 'commande', 'gamme', 'suivi', 'fichiers', 'reglages']) {
    await ouvrir(page, vue)
    await expect(page.locator('main').getByRole('tab', { selected: true })).toBeVisible()
    await expect(page.locator('main section').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), vue).toBeLessThanOrEqual(0)
    expect(await textesTropPetits(page), vue).toEqual([])
    // Cases, interrupteurs et dépôts de fichier : la zone tactile est leur libellé, de 48 px
    if (info.project.name === 'telephone') expect((await zonesTropPetites(page)).filter((z) => !/^(INPUT|Stock du jour|Ventes d|Reprendre une sauvegarde|Fichier du réseau|Cœur de gamme : )/.test(z)), vue).toEqual([])
    await page.screenshot({ path: `captures/gamme-${vue}-${info.project.name}.png`, fullPage: true })
  }
  expect(erreurs).toEqual([])
})
