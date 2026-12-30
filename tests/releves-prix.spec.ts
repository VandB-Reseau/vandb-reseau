import { expect, test } from '@playwright/test'
import { seConnecter, textesTropPetits, type Ecriture } from './supabase-simule'
import { zonesTropPetites } from './pilotage/supabase-simule'

// Relevés de prix chez les concurrents (Joseph, 10/12/2026) : saisie dans l'onglet Concurrence, indice prix, synthèse
// produit × concurrent, relevés de plus de 6 mois à refaire, page réseau, panier de référence du Directeur, tâche en
// préparation de visite. Données fictives uniquement ; date des tests : 27/10/2026.
const NOM = 'Annecy Test'
const fiche = `./#/magasins/${encodeURIComponent(NOM)}?vue=concurrence`
const k = (id: string, nom: string, famille: string, distance: number, extra: Record<string, unknown> = {}) => ({ id, nom, famille, enseigne: '', distance, source: 'saisie', tranche: '', notes: {}, ...extra })
const rel = (id: string, ref: string, produit: string, prix: number, prixVandB: number | null, le: string, extra: Record<string, unknown> = {}) => ({ id, ref, produit, prix, prixVandB, le, par: 'Noé MODELE', promo: false, ...extra })
const config = {
  concurrents_magasins: {
    [NOM]: { rayon: 5, concurrents: [
      // Nicolas : champagne 10 % moins cher, whisky 2 % plus cher ; un rhum en promotion (hors indice) ; un gin relevé il y a 8 mois
      k('k1', 'Nicolas Fictif', 'reseau', 400, { enseigne: 'Nicolas', releves: [
        rel('r1', 'champagne', 'Champagne brut de grande marque 75 cl', 36, 40, '2026-10-01'),
        rel('r2', 'whisky', 'Whisky écossais blended 70 cl', 20.4, 20, '2026-10-01'),
        rel('r3', 'rhum', 'Rhum ambré 70 cl', 15, 20, '2026-10-01', { promo: true }),
        rel('r4', 'gin', 'Gin 70 cl', 25, 30, '2026-02-10'),
      ] }),
      k('k2', 'Cave Fictive', 'independante', 1500),
    ] },
    'Lyon Test': { rayon: 5, concurrents: [
      k('k3', 'Nicolas Lyon Fictif', 'reseau', 900, { enseigne: 'Nicolas', releves: [rel('r5', 'champagne', 'Champagne brut de grande marque 75 cl', 38, 40, '2026-09-15')] }),
      k('k4', 'Hyper Fictif', 'gms', 2500, { releves: [rel('r6', 'whisky', 'Whisky écossais blended 70 cl', 22, 20, '2026-09-15')] }),
    ] },
  },
}
const suiviEcrit = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => x.methode === 'SUIVI' && (x.corps as { key: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}
const configEcrite = (ecritures: Ecriture[], cle: string) => {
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

test('Relevés de prix : indice, synthèse, relevés à refaire, saisie d’un relevé', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true, config })
  await page.goto(fiche)
  const suivis = page.getByRole(isMobile ? 'list' : 'table', { name: 'Concurrents suivis' })
  // Indice : (−10 % + 2 %) ÷ 2 = −4 % sur 2 produits (promotion et relevé de 8 mois écartés)
  await expect(suivis.getByText('−4 % · 2 produits')).toBeVisible()
  await expect(suivis.getByText('Pas de relevé')).toBeVisible()
  const synthese = page.getByRole(isMobile ? 'list' : 'table', { name: 'Relevés de prix' })
  await expect(synthese.getByText('Champagne brut de grande marque 75 cl')).toBeVisible()
  await expect(synthese.getByText('−10 % · le moins cher')).toBeVisible()
  await expect(synthese.getByText('−25 % · promo')).toBeVisible()
  await expect(synthese.getByText('−16,7 % · à refaire')).toBeVisible()
  await expect(page.getByText('1 relevé de plus de 6 mois à refaire')).toBeVisible()
  await expect(page.getByText(/^Panier de référence pas encore relevé : Crémant brut 75 cl/)).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  // Nouveau relevé à la cave : le prix V and B se reprend du dernier relevé du produit
  await page.getByRole('button', { name: 'Ajouter un relevé' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter un relevé de prix' })
  await d.getByRole('combobox', { name: 'Concurrent' }).click()
  await page.getByRole('option', { name: 'Cave Fictive' }).click()
  await d.getByRole('combobox', { name: 'Produit' }).click()
  await page.getByRole('option', { name: 'Champagne brut de grande marque 75 cl' }).click()
  await expect(d.getByLabel('Prix V and B (€ TTC)')).toHaveValue('40')
  await d.getByLabel('Prix chez Cave Fictive (€ TTC)').fill('44,50')
  await expect(d.getByText('Écart : +11,3 % (plus cher que nous)')).toBeVisible()
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Relevé ajouté chez Cave Fictive.')).toBeVisible()
  await expect.poll(() => suiviEcrit(ecritures, 'concurrents_magasins')?.[NOM]?.concurrents?.find((c: { id: string }) => c.id === 'k2')?.releves?.[0])
    .toMatchObject({ ref: 'champagne', prix: 44.5, prixVandB: 40, promo: false, le: '2026-10-27' })
  await expect(suivis.getByText('+11,3 % · 1 produit')).toBeVisible()

  // La note « prix » de la menace vient des relevés
  await page.getByRole('button', { name: 'Modifier Nicolas Fictif' }).click()
  await expect(page.getByRole('dialog', { name: 'Nicolas Fictif' }).getByText('Note 3, d’après les relevés : −4 % en moyenne face à V and B sur 2 produits')).toBeVisible()
})

test('Relevés de prix du réseau : écart par enseigne, panier par univers, panier réglé dans les Paramètres', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true, config })
  await page.goto('./#/concurrence?vue=prix')
  const enseignes = page.getByRole('table', { name: 'Écart de prix par enseigne' })
  // Nicolas : (−10 + 2 − 5) ÷ 3 ≈ −4,3 % sur 3 produits, 2 magasins ; grande distribution : +10 %
  const nicolas = enseignes.getByRole('row').filter({ hasText: 'Nicolas' })
  await expect(nicolas).toContainText('−4,3 %')
  await expect(nicolas).toContainText('Annecy Test')
  await expect(nicolas).toContainText('Lyon Test')
  await expect(enseignes.getByRole('row').filter({ hasText: 'Grande distribution' })).toContainText('+10 %')
  // Panier de référence par univers : cave, bar (pression), extérieur (fût de 30 l)
  const produits = page.getByRole('table', { name: 'Panier de référence' })
  const champagne = produits.getByRole('row').filter({ hasText: 'Champagne brut de grande marque 75 cl' })
  await expect(champagne).toContainText('2 relevés sur 2')
  await expect(champagne).toContainText('1 oct. 2026')
  await expect(produits.getByRole('row', { name: 'Bar', exact: true })).toBeVisible()
  await expect(produits.getByRole('row').filter({ hasText: 'Fût de bière 30 l, le moins cher' })).toContainText('Jamais relevé')
  expect(await textesTropPetits(page)).toEqual([])

  // Le Directeur règle le panier dans les Paramètres : marque et format, prix conseillé, un produit retiré
  await page.getByRole('link', { name: 'Modifier' }).click()
  await expect(page).toHaveURL(/rubrique=concurrence/)
  const r = page.getByRole('region', { name: 'Panier de référence' })
  const cave = r.getByRole('group', { name: 'Cave' })
  await cave.getByLabel('Produit 1 (marque, format)', { exact: true }).fill('Champagne Brut Fictif 75 cl')
  await cave.getByRole('button', { name: 'Retirer Pastis 1 l' }).click()
  const exterieur = r.getByRole('group', { name: 'Extérieur' })
  await exterieur.getByLabel('Prix conseillé V and B (€ TTC)').fill('89,90')
  await r.getByRole('button', { name: 'Enregistrer' }).click()
  await expect.poll(() => configEcrite(ecritures, 'concurrence_reperes')?.panier?.length).toBe(16)
  const ecrit = configEcrite(ecritures, 'concurrence_reperes')
  expect(ecrit.panier[0]).toEqual({ id: 'champagne', libelle: 'Champagne Brut Fictif 75 cl', univers: 'cave', prixConseille: null })
  expect(ecrit.panier.find((p: { id: string }) => p.id === 'fut-30')).toEqual({ id: 'fut-30', libelle: 'Fût de bière 30 l, le moins cher', univers: 'exterieur', prixConseille: 89.9 })
  expect(ecrit.enseignes.length).toBeGreaterThan(10)

  // Sans prix V and B connu dans le magasin, le relevé reprend le prix conseillé
  await page.goto(fiche)
  await page.getByRole('button', { name: 'Ajouter un relevé' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter un relevé de prix' })
  await d.getByRole('combobox', { name: 'Produit' }).click()
  await page.getByRole('option', { name: 'Fût de bière 30 l, le moins cher' }).click()
  await expect(d.getByLabel('Prix V and B (€ TTC)')).toHaveValue('89,9')
})

// Joseph (30/12/2026) : la page Concurrence du menu s'ouvre, comme la Prospection, sur un magasin choisi, avec sa saisie
test('Concurrence du menu : choisir un magasin et y ajouter un relevé de prix', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true, config })
  await page.goto('./#/concurrence')
  await expect(page.getByRole('tab', { name: 'Un magasin' })).toHaveAttribute('aria-selected', 'true')
  const choix = page.getByRole('combobox', { name: 'Magasin' })
  await choix.click()
  await page.getByRole('option', { name: 'Lyon Test' }).click()
  await expect(page).toHaveURL(/magasin=Lyon(%20|\+)Test/)
  await expect(page.getByText('Hyper Fictif').first()).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un relevé' }).click()
  const d = page.getByRole('dialog', { name: 'Ajouter un relevé de prix' })
  await d.getByRole('combobox', { name: 'Concurrent' }).click()
  await page.getByRole('option', { name: 'Hyper Fictif' }).click()
  await d.getByRole('combobox', { name: 'Produit' }).click()
  await page.getByRole('option', { name: 'Champagne brut de grande marque 75 cl' }).click()
  await d.getByLabel('Prix chez Hyper Fictif (€ TTC)').fill('35')
  await d.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByText('Relevé ajouté chez Hyper Fictif.')).toBeVisible()
  await expect.poll(() => suiviEcrit(ecritures, 'concurrents_magasins')?.['Lyon Test']?.concurrents?.find((c: { id: string }) => c.id === 'k4')?.releves?.length).toBe(2)
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  // Depuis le rapport des prix, un magasin s'ouvre dans l'onglet du magasin de la même page
  await page.goto('./#/concurrence?vue=prix')
  await page.getByRole('table', { name: 'Écart de prix par enseigne' }).getByRole('link', { name: 'Annecy Test' }).first().click()
  await expect(page).toHaveURL(/#\/concurrence\?magasin=Annecy%20Test/)
  await expect(choix).toHaveValue('Annecy Test')
})

test('Relevés de prix : à faire dans la fiche avant visite, avec la tâche', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { ecritures, persister: true, config })
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}/preparer`)
  const bloc = page.getByRole('table', { name: 'Relevés de prix à faire' })
  await expect(bloc.getByRole('row').filter({ hasText: 'Cave Fictive' })).toContainText('Jamais relevé')
  await expect(bloc.getByRole('row').filter({ hasText: 'Nicolas Fictif' })).toHaveCount(0)
  await bloc.getByRole('row').filter({ hasText: 'Cave Fictive' }).getByRole('button', { name: 'Ajouter aux tâches' }).click()
  await expect(bloc.getByRole('row').filter({ hasText: 'Cave Fictive' })).toContainText('Dans les tâches')
  const taches = () => { const e = ecritures.filter((x) => x.table === 'app_config' && (x.corps as { key?: string }).key === 'actions').at(-1); return e ? JSON.parse((e.corps as { value: string }).value)[NOM] ?? [] : [] }
  await expect.poll(() => taches().some((t: { action: string }) => t.action === 'Relevé de prix chez Cave Fictive : produits du panier de référence')).toBe(true)
  expect(await textesTropPetits(page)).toEqual([])
})
