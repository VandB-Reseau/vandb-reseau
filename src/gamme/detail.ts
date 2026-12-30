// La gamme rangée comme Joseph construit ses unités de besoin (30/12/2026) : univers, famille à un niveau de prix, région ou type, produits.
// Chaque étage dit ce qui change et la part des références, du stock et des ventes dans ce qui est ouvert.
import { bilan, moteur as E, nomRef, type Analyse, type Etat, type Produit } from './etat'
import { NIVEAUX, enRayon, groupeDe, niveauDe, prixDe, reequilibre, seuils, zoneDe, type Case } from './reequilibre'

// Sans alcool et softs : ses références se comparent aux ventes de la cave, le même stock servant aussi le bar
export const MIXTE = 'Sans alcool et softs'

// La construction des unités de besoin de Joseph (référentiel « Diagnostic cœur de gamme ») : univers, famille, région ou type, format,
// niveau de prix. Le classement de l'app mélange parfois deux familles : la couleur d'un BIB, un porto, une vodka se lisent dans le nom.
const de = (x: string, l: Record<string, string>, sinon: string) => l[x] ?? sinon
const COULEURS = { rouge: 'Vins rouges', blanc: 'Vins blancs', rose: 'Vins rosés', bulles: 'Champagnes et bulles' }
const STYLES: Record<string, string> = { pils: 'Blondes légères', triple: 'Blondes de caractère', blanche: 'Blanches', rousse: 'Ambrées et rousses', stout: 'Brunes, stouts et porters', ipa: 'IPA et pale ales', fruit: 'Fruitées et sours', cidre: 'Cidres' }
const maj = (x: string) => x[0].toUpperCase() + x.slice(1)
export function placeUb(p: { ub: string; nom: string; univ: string }): [famille: string, besoin: string] {
  const { ub } = p, d = E.detail(ub, p.nom)
  if (p.univ === 'Bière') {
    const f = /^(.*?) (\d.*cl)$/.exec(ub)
    if (/^Bouteilles 75/.test(ub) || /^Magnums/.test(ub) || /^Craft/.test(ub)) return [de(d, STYLES, 'Style non précisé'), /^Bouteilles/.test(ub) ? '75 cl' : /^Magnums/.test(ub) ? '1,5 L et plus' : '33 à 50 cl']
    return f ? [f[1], f[2].replace('-', ' à ')] : [ub, ub]
  }
  if (ub === 'BIB' || ub === 'Magnums de vin') return [de(d.split(' ')[0], COULEURS, 'Couleur non précisée'), ub === 'BIB' ? 'BIB, toutes régions' : 'Magnums, toutes régions']
  if (/^Vodka/.test(ub)) return d === 'vodka' ? ['Vodka', 'Vodka'] : ['Tequila et mezcal', de(d, { mezcal: 'Mezcal', tequila: 'Tequila' }, 'Autres')]
  if (/^Cognac/.test(ub)) return [ub, de(d, { cognac: 'Cognac', armagnac: 'Armagnac', calvados: 'Calvados', fruits: 'Eaux-de-vie de fruits' }, 'Autres')]
  if (/^Anisés/.test(ub)) return ['Apéritifs', de(d, { porto: 'Portos et vins mutés', vermouth: 'Vermouths et bitters', anis: 'Anisés et absinthes', sake: 'Saké et alcools asiatiques' }, 'Autres')]
  if (p.univ === 'Sans alcool et softs') {
    const f = /^(Bières|Vins) sans alcool (.+)$/.exec(ub)
    if (f) return [`${f[1]} sans alcool`, maj(f[2])]
    return /^Cocktails/.test(ub) ? ['Cocktails prêts à boire', ub] : /sans alcool$/.test(ub) ? ['Spiritueux sans alcool', ub.replace(/ sans alcool$/, '')] : ['Softs et mixers', ub]
  }
  return [groupeDe(ub), maj(ub.replace(/^(Rouge|Blanc|Rosé|Rhum|Whisky) (?=\S)/, ''))]
}
const seuil = ([bas, haut]: [number, number], i: number, plafond?: number) => (i === 0 ? `Moins de ${bas}\u00a0€` : i === 1 ? `De ${bas} à ${haut}\u00a0€` : plafond ? `De ${haut} à ${plafond}\u00a0€` : `${haut}\u00a0€ et plus`)

// Ce qui change dans un univers. Un ajout vaut pour une famille à un niveau de prix, tous les autres gestes pour un produit.
export interface Gestes { arreter: Produit[]; remplacer: { p: Produit; par: string }[]; ajouter: Case[] }
export function gestesDe(A: Analyse, e: Etat, un: string): Gestes {
  const b = bilan(A, un), r = reequilibre(A, e, un), par = (p: Produit) => p.laisse ?? (p.trop ? null : p.bas?.e ?? null)
  const sortir = b.sortir.map((p) => ({ p, c: par(p) }))
  return {
    arreter: [...sortir.filter((x) => !x.c).map((x) => x.p), ...r.arreter.flatMap((c) => c.arreter)],
    remplacer: [...b.remplacer.map((x) => ({ p: x.p, par: nomRef(x.e) })), ...sortir.filter((x) => x.c).map((x) => ({ p: x.p, par: nomRef(x.c!) }))], ajouter: r.renforcer,
  }
}

// Un besoin : une famille à un niveau de prix. La part se lit dans le rayon ; tous les besoins y sont, même quand rien ne change.
export interface CarteBesoin {
  cle: string; zone: string; nom: string; detail: string; produits: Produit[]; pr: number; ps: number; pc: number
  arreter: Produit[]; remplacer: { p: Produit; par: string }[]; ajouter: number; idees: Case['idees']; quand: string; gain: number; empl: number
}
export function cartesDe(A: Analyse, e: Etat, un: string): CarteBesoin[] {
  const g = gestesDe(A, e, un), P = enRayon(A, un), prix = prixDe(P), cleDe = (p: Produit) => { const t = niveauDe(p.ub, p.nom, prix(p)); return `${zoneDe(p)}|${groupeDe(p.ub)}|${t}` }
  // Au sol, une bière occupe un emplacement ou plusieurs : un besoin en gagne ou en rend
  const sol = un === 'Bière' ? (E.sol(A, e.places['Bière au sol'] ?? 0)?.l ?? []).filter((u) => Math.abs(u.d) >= 2) : []
  const cles = new Set([...P.map(cleDe), ...g.arreter.map(cleDe), ...g.remplacer.map((x) => cleDe(x.p)), ...g.ajouter.map((c) => c.cle)])
  const total = (l: Produit[]) => ({ n: l.length, stock: l.reduce((t, p) => t + p.val, 0), ca: l.reduce((t, p) => t + p.cg, 0) })
  return [...cles].map((cle): CarteBesoin => {
    const [zone, groupe, k] = cle.split('|'), i = Number(k), T = total(P.filter((p) => zoneDe(p) === zone)), l = P.filter((p) => cleDe(p) === cle), t = total(l), c = g.ajouter.find((x) => x.cle === cle)
    const S = l.map((p) => seuils(p.ub, p.nom)), memes = i < 3 && S[0] && S.every((x) => x && x[0] === S[0]![0] && x[1] === S[0]![1])
    const arreter = g.arreter.filter((p) => cleDe(p) === cle), remplacer = g.remplacer.filter((x) => cleDe(x.p) === cle), ajouter = c?.ajouter ?? 0
    const empl = zone === 'Bière au sol' ? sol.filter((u) => groupeDe(u.ub) === groupe).reduce((x, u) => x + u.d, 0) : 0
    return {
      cle, zone, nom: `${groupe}${i !== 3 ? `, ${NIVEAUX[i][0].toLowerCase()}${NIVEAUX[i].slice(1)}` : ''}`, detail: [un === 'Bière' && zone !== groupe && zone, memes && seuil(S[0]!, i, l.every((p) => /^(Rouge|Blanc|Rosé|Moelleux)/.test(p.ub)) ? E.GRAND_CRU : undefined), i === 4 && `${E.GRAND_CRU}\u00a0€ et plus`].filter(Boolean).join(', '), produits: l,
      pr: T.n ? t.n / T.n : 0, pc: T.ca ? t.ca / T.ca : 0, ps: T.stock ? t.stock / T.stock : 0,
      arreter, remplacer, ajouter, idees: c?.idees.slice(0, ajouter) ?? [], quand: c?.quand ?? '', gain: c?.gca ?? 0, empl,
    }
  }).sort((a, b) => enjeu(b) - enjeu(a) || b.pc - a.pc)
}
const enjeu = (c: CarteBesoin) => c.gain + [...c.arreter, ...c.remplacer.map((x) => x.p)].reduce((t, p) => t + p.val, 0)
export const uniteDe = (p: Produit) => placeUb(p)[1]
