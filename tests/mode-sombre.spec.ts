import { expect, test, type Page } from '@playwright/test'
import { seConnecter as seConnecterPilotage, magasinsParDefaut } from './pilotage/ecrans/outils'
import { COMPTE, simulerSupabase, type OptionsSimulation } from './supabase-simule'
import { magasinFictif } from './pilotage/donnees-fictives'
import { simulerPilotage, type MagasinSimule } from './pilotage/supabase-simule'

// Mode sombre de l'appareil (Joseph, 29/12/2026 : colonne figée des tableaux en blanc, texte illisible sous Chrome) :
// les couleurs calculées dans le code suivent le mode, pas seulement celles des feuilles de style.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } }

test('en mode sombre, la colonne figée des tableaux reste sombre et lisible', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await simulerSupabase(page, franchise)
  await simulerPilotage(page, { magasins, role: 'franchise', parametres: { tauxRedevance: 0.02, tauxPublicite: 0.01 } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=chiffres&partie=simulateurs&sim=prix_fut`)
  const tableau = page.getByRole('table', { name: 'Ce que paie le prix d’un fût' })
  const cellule = tableau.getByRole('cell', { name: 'Achat du fût' })
  await expect(cellule).toBeVisible()
  const { fond, texte } = await cellule.evaluate((c) => ({ fond: getComputedStyle(c).backgroundColor, texte: getComputedStyle(c).color }))
  expect(fond).toBe('rgb(49, 46, 46)')
  expect(texte).toBe('rgb(242, 242, 240)')
  const titre = await tableau.getByRole('columnheader', { name: 'Dans le prix d’un fût' }).evaluate((c) => getComputedStyle(c).color)
  expect(titre).toBe('rgb(180, 180, 186)')
})

// Revue de tous les écrans en mode sombre (Joseph, 29/12/2026 : colonne Nom de la Prospection restée blanche) :
// colonne figée sur fond sombre, et aucun texte sous un contraste de 3 pour 1 sur les écrans où il y en avait
// (montants du Pilotage invisibles, rythme des Visites, puces des tâches, écarts des simulateurs, bouton de la feuille bilan).
async function textesPeuContrastes(page: Page) {
  return page.evaluate(() => {
    const rgb = (s: string) => { const m = s.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); return { r, g, b, a } }
    const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b) }
    const fondDe = (e: Element | null) => { while (e) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0.6) return c; e = e.parentElement } return { r: 29, g: 29, b: 27 } }
    const out: string[] = []
    for (const h of document.querySelectorAll<HTMLElement>('main *')) {
      if (!h.offsetWidth || !h.offsetHeight || ![...h.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
      const st = getComputedStyle(h)
      if (st.visibility === 'hidden' || Number(st.opacity) < 0.3) continue
      const t = rgb(st.color)!, f = fondDe(h), l1 = lum(t), l2 = lum(f)
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
      if (ratio < 3) out.push(`${ratio.toFixed(1)} ${st.color} « ${h.innerText.slice(0, 30)} »`)
    }
    return out
  })
}

test('en mode sombre, tableaux, chiffres et feuilles restent lisibles sur les écrans revus', async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await seConnecterPilotage(page, {})
  const M = encodeURIComponent(magasinsParDefaut[0].magasin)
  await page.goto('./#/magasins')
  // Sur téléphone, la liste des magasins est en lignes, sans tableau
  if (!isMobile) {
    const cellule = page.getByRole('table').first().locator('tbody tr').first().locator('td').nth(1)
    await expect(cellule).toBeVisible()
    expect(await cellule.evaluate((c) => getComputedStyle(c).backgroundColor)).toBe('rgb(49, 46, 46)')
  }
  for (const r of ['/magasins', '/pilotage', '/visites', '/taches', '/performance', `/magasins/${M}/bilan`, `/magasins/${M}?vue=chiffres&partie=simulateurs&sim=prix_fut`, `/magasins/${M}?vue=chiffres&partie=simulateurs&sim=exterieur`]) {
    await page.goto(`./#${r}`)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await page.waitForTimeout(500)
    expect(await textesPeuContrastes(page), r).toEqual([])
  }
})
