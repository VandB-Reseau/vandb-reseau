import { expect, test } from '@playwright/test'
import { seConnecter, simulerSupabase, COMPTE, textesTropPetits, type Ecriture } from './supabase-simule'

// Joseph (09/12/2026) : l'implantation des produits est une étape d'ouverture et de reprise comme les autres, et les
// étapes deviennent des tâches avec leur picto ; « Fait » date l'étape, rien n'est recopié. Le franchisé coche les siennes.
const NOM = 'Rodez Test' // ouverture le 20/11/2026, Coach Camille TESTARD, franchisé « Franchisé 28 »

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs).toEqual([])
})

const ecrit = (ecritures: Ecriture[], cle: string) => {
  const e = ecritures.filter((x) => (x.corps as { key?: string }).key === cle).at(-1)
  return e ? JSON.parse((e.corps as { value: string }).value) : undefined
}
const ouvertures = () => ({
  [NOM]: { etapes: { travaux: { prevu: '2026-10-18', fait: '', qui: 'directeur' }, recrutement: { prevu: '2026-10-30', fait: '' } }, par: 'Dominique DIRECTION', maj: '2026-10-01' },
})

test('Directeur : une étape d’ouverture est une tâche avec son picto, « Fait » date l’étape', async ({ page, isMobile }) => {
  const ecritures: Ecriture[] = []
  await seConnecter(page, { config: { ouvertures_magasins: ouvertures() }, ecritures })
  await page.goto('./#/taches')
  const tache = page.getByRole('listitem').filter({ hasText: 'Travaux' }).filter({ hasText: NOM }).first()
  await expect(tache.getByRole('link', { name: 'Étape d’ouverture' })).toHaveAttribute('href', /evolution\?vue=projets/)
  await expect(tache).toContainText('En retard')
  expect(await textesTropPetits(page)).toEqual([])
  // Filtre : seulement les étapes d'ouverture et de reprise
  if (isMobile) await page.getByRole('button', { name: 'Filtres' }).click()
  await page.getByRole('button', { name: 'Ouvertures et reprises' }).click()
  await expect(page.getByRole('button', { name: 'Ouvertures et reprises' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('list', { name: 'Tâches à faire' }).getByRole('listitem').filter({ hasNotText: /Étape d’ouverture|Étape de reprise/ }).filter({ has: page.getByRole('button', { name: /^Marquer faite/ }) })).toHaveCount(0)
  await page.getByRole('button', { name: 'Marquer faite : Travaux' }).click()
  await expect.poll(() => ecrit(ecritures, 'ouvertures_magasins')?.[NOM]?.etapes?.travaux).toEqual({ prevu: '2026-10-18', fait: '2026-10-27', qui: 'directeur' })
  expect(ecrit(ecritures, 'ouvertures_magasins')[NOM].etapes.recrutement).toEqual({ prevu: '2026-10-30', fait: '' })
})

test('Coach : l’implantation des produits est une étape de l’ouverture et une tâche du magasin', async ({ page }) => {
  await seConnecter(page, { appMetadata: { role: 'coach', coach: 'Camille TESTARD' }, config: { ouvertures_magasins: ouvertures() } })
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}`)
  // J−10 par défaut : prévue le 10/11/2026
  await expect(page.getByRole('list', { name: 'Étapes de l’ouverture' }).getByRole('listitem').filter({ hasText: 'Implantation des produits' })).toContainText('Prévu le 10 nov. 2026')
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=actions`)
  const tache = page.getByRole('listitem').filter({ hasText: 'Implantation des produits' }).first()
  await expect(tache.getByRole('link', { name: 'Étape d’ouverture' })).toBeVisible()
  // Formation (J−30, 21/10) en retard : une tâche ; Contrat (J−180, mai) jamais coché : trop ancien pour en être une
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Marquer faite : Formation du franchisé' }) }).first()).toContainText('En retard')
  await expect(page.getByRole('button', { name: 'Marquer faite : Contrat' })).toHaveCount(0)
})

test('Paramètres : l’implantation des produits se règle mais ne se retire pas', async ({ page }) => {
  await seConnecter(page)
  await page.goto('./#/parametres/reglages?rubrique=etapes')
  const carte = page.getByRole('heading', { name: 'Étapes d’une ouverture' }).locator('../..')
  const imp = carte.getByRole('group', { name: 'Implantation des produits' })
  await expect(imp.getByLabel('Jours avant')).toHaveValue('10')
  await expect(imp.getByRole('button', { name: /^Retirer/ })).toHaveCount(0)
  await expect(carte.getByRole('group', { name: 'Contrat' }).getByRole('button', { name: 'Retirer Contrat' })).toBeVisible()
  const reprise = page.getByRole('heading', { name: 'Étapes d’une reprise' }).locator('../..')
  await expect(reprise.getByRole('group', { name: 'Implantation des produits' }).getByLabel('Jours avant')).toHaveValue('3')
})

test('franchisé : il voit et coche les étapes d’ouverture qui lui reviennent', async ({ page }) => {
  const ecritures: Ecriture[] = []
  await simulerSupabase(page, { acces: { role: 'franchise', franchise: 'Franchisé 28', magasins: [NOM] }, config: { ouvertures_magasins: ouvertures() }, ecritures, persister: true })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto('./#/taches')
  const ligne = page.getByRole('listitem').filter({ hasText: 'Recrutement de l’équipe' }).first()
  await expect(ligne.getByText('Étape d’ouverture')).toBeVisible()
  // Les étapes de l'équipe ne sont pas les siennes
  await expect(page.getByRole('button', { name: 'Marquer faite : Travaux' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Marquer faite : Recrutement de l’équipe' }).click()
  await expect.poll(() => ecritures.find((e) => e.table === 'rpc/etape_ouverture_franchise')?.corps).toEqual({ p_store: NOM, p_etape: 'recrutement', p_fait: '2026-10-27' })
})
