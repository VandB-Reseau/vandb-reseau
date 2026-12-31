// Où se range un produit dans les unités de besoin de Joseph : univers, famille, région ou type, niveau de prix. « C'est d'abord un bordeaux
// avant d'être haut ou bas de gamme » (Joseph, 30/12/2026). Tout le calcul et toute la navigation suivent cet ordre.
import { moteur as E } from './etat'

const GROUPES: [RegExp, string][] = [[/^Whisky /, 'Whiskies'], [/^Rhum /, 'Rhums'], [/^(Liqueurs|Crèmes|Portos et vins doux)$/, 'Liqueurs, crèmes et portos'], [/^Rouge /, 'Vins rouges'], [/^Blanc /, 'Vins blancs'], [/^Rosé /, 'Vins rosés'], [/^(Champagne|Crémants|Bulles)/, 'Champagnes et bulles']]
const groupeDe = (ub: string) => GROUPES.find(([r]) => r.test(ub))?.[1] ?? ub

export const NIVEAUX = ['Entrée de gamme', 'Milieu de gamme', 'Haut de gamme', 'Tous prix', 'Grands crus']
export const niveauDe = E.niveau, prixDe = E.prixDe, enRayon = E.enRayon
export const seuils = (ub: string, nom: string) => { const t = E.seuils(ub, nom); return t.length ? (t as [number, number]) : undefined }

// Les grands crus ont leur propre meuble (Joseph, 31/12/2026) : à part des meubles vin, sans notion de place
export const GRANDS_CRUS = 'Grands crus'
// Vendu au bar, jamais à la cave (Joseph, 31/12/2026, 16 h 01) : hors des rayons de la cave, rien à arrêter ni à ajouter
export const AU_BAR = 'Au bar'
export const horsRayon = (zone: string) => zone === GRANDS_CRUS || zone === AU_BAR
export const zoneDe = (p: { univ: string; r: string; gc?: boolean; auBar?: boolean }) => (p.gc ? GRANDS_CRUS : p.auBar ? AU_BAR : p.univ !== 'Bière' ? p.univ : p.r === 'sol' ? 'Bière au sol' : p.r === 'mini' ? 'Mini-fûts' : 'Bière en crémaillère')

// L'arbre des unités de besoin de Joseph (référentiel « Diagnostic cœur de gamme », V7 du 23/11/2026, 223 unités ; rappelé le 31/12/2026,
// 12 h 49) : univers, famille, sous-famille, puis format ou niveau de prix. La couleur d'un BIB, un porto ou une vodka se lisent dans le nom,
// sinon dans le code de la centrale.
const de = (x: string, l: Record<string, string>, sinon: string) => l[x] ?? sinon
const COULEURS: Record<string, string> = { rouge: 'Vins rouges', blanc: 'Vins blancs', rose: 'Vins rosés', bulles: 'Champagnes et bulles' }
const STYLES: Record<string, string> = { pils: 'Blondes légères', triple: 'Blondes de caractère', blanche: 'Blanches', rousse: 'Ambrées et rousses', stout: 'Brunes, stouts et porters', ipa: 'IPA et pale ales', fruit: 'Fruitées et sours', cidre: 'Cidres' }
const SA: Record<string, string> = {
  'Bières sans alcool blondes': 'Blondes et lagers', 'Bières sans alcool blanches': 'Blanches', 'Bières sans alcool IPA': 'IPA et pale ales', 'Bières sans alcool fruitées': 'Fruitées, ambrées et brunes', 'Bières sans alcool brunes et ambrées': 'Fruitées, ambrées et brunes',
  'Jus et boissons aux fruits': 'Jus, pétillants et cidres', 'Kombuchas et kéfirs': 'Kombuchas, kéfirs, thés et matés', 'Thés glacés et matés': 'Kombuchas, kéfirs, thés et matés', Colas: 'Limonades et sodas', Eaux: 'Limonades et sodas', 'Sirops et sucres': 'Sirops',
  'Rhums et whiskies sans alcool': 'Rhums, whiskies et agaves', 'Gins et botaniques sans alcool': 'Gins et blancs', 'Apéritifs et liqueurs sans alcool': 'Apéritifs et bitters',
}
const maj = (x: string) => x[0].toUpperCase() + x.slice(1), LITRES = /\b(\d+(?:[.,]\d+)?) ?L\b/i
export function placeUb(p: { ub: string; nom: string; univ: string; r?: string; code?: string }): [famille: string, besoin: string] {
  const { ub } = p, d = E.detail(ub, p.nom, p.code)
  if (p.univ === 'Bière') {
    const f = /^(.*?) (\d.*cl)$/.exec(ub)
    if (/^Craft/.test(ub)) return ['Craft', de(d, STYLES, 'Autres styles')]
    // Les bières sans style lisible sont en général du craft (Joseph, 31/12/2026, 7 h 55)
    if (/^Bouteilles 75/.test(ub)) return STYLES[d] ? ['Bouteilles 75 cl', STYLES[d]] : ['Craft', 'Bouteilles 75 cl']
    if (/^Magnums/.test(ub)) return ['Grands formats 1,5 L', 'Tous styles']
    return f ? [f[1], f[2].replace('-', ' à ')] : [ub, ub]
  }
  if (ub === 'BIB' || ub === 'Magnums de vin') {
    // Sans couleur dans le nom, celle que l'appellation donne : un saint-émilion est rouge
    const c = d.split(' ')[0], f = COULEURS[c] ?? COULEURS[/^(Rouge|Blanc|Rosé)/.exec(E.vin(p.nom.replace(/magnum|bib|\d+([.,]\d+)? ?c?l\b/gi, ' ')))?.[1].toLowerCase().replace('é', 'e') ?? 'rouge']
    return [f, ub !== 'BIB' ? 'Magnums et grands formats' : Number(LITRES.exec(p.nom)?.[1].replace(',', '.') ?? 5) < 5 ? 'BIB 3 L' : 'BIB 5 L et plus']
  }
  if (/^Vodka/.test(ub)) return d === 'vodka' ? ['Vodka', 'Vodka'] : ['Tequila et mezcal', de(d, { mezcal: 'Mezcal' }, 'Tequila')]
  if (/^Cognac/.test(ub)) return ['Cognac, armagnac et brandies', de(d, { armagnac: 'Armagnac', calvados: 'Calvados', fruits: 'Eaux-de-vie de fruits' }, 'Cognac')]
  if (/^Anisés/.test(ub)) return ['Apéritifs', de(d, { anis: 'Anisés et absinthes', sake: 'Saké et alcools asiatiques' }, 'Vermouths et bitters')]
  if (ub === 'Gin') return ['Gin', d === 'aroma' ? 'Aromatisé et contemporain' : 'Classique (London dry)']
  if (p.univ === 'Sans alcool et softs') {
    const f = /^(Bières|Vins) sans alcool (.+)$/.exec(ub)
    if (f) return [`${f[1]} sans alcool`, SA[ub] ?? maj(f[2])]
    return /^Cocktails/.test(ub) ? ['Cocktails prêts à boire', ub] : /sans alcool$/.test(ub) ? ['Spiritueux sans alcool', SA[ub] ?? ub] : ['Softs et mixers', SA[ub] ?? ub]
  }
  return [groupeDe(ub), maj(ub.replace(/^(Rouge|Blanc|Rosé|Rhum|Whisky) (?=\S)/, ''))]
}
const seuil = ([bas, haut]: [number, number], i: number, plafond?: number) => (i === 0 ? `Moins de ${bas}\u00a0€` : i === 1 ? `De ${bas} à ${haut}\u00a0€` : plafond ? `De ${haut} à ${plafond}\u00a0€` : `${haut}\u00a0€ et plus`)

export const TOUS_PRIX = 3
export const cleUb = (p: { ub: string; nom: string; univ: string; r: string; code?: string; auBar?: boolean }, prix: number) => {
  const [famille, besoin] = placeUb(p), k = niveauDe(p.ub, p.nom, prix)
  if (p.auBar) return [AU_BAR, AU_BAR, famille, TOUS_PRIX].join('|')
  // Une unité de besoin de grands crus par couleur et région : « Bordeaux, rouges »
  return (k === 4 ? [GRANDS_CRUS, GRANDS_CRUS, /^Vins /.test(famille) ? `${besoin}, ${famille.slice(5)}` : besoin, k] : [zoneDe({ univ: p.univ, r: p.r }), famille, besoin, k]).join('|')
}
// Le nom ne dit pas la couleur ou le style : on n'en conclut rien sur la famille
export const inconnue = (famille: string) => /non précisée?$/.test(famille)
export function bornes(l: { ub: string; nom: string }[], niveau: number): string {
  const S = l.map((p) => seuils(p.ub, p.nom)), un = S[0]
  if (niveau === 4) return `${E.GRAND_CRU}\u00a0€ et plus`
  return niveau < 3 && un && S.every((x) => x && x[0] === un[0] && x[1] === un[1]) ? seuil(un, niveau, l.every((p) => /^(Rouge|Blanc|Rosé|Moelleux)/.test(p.ub)) ? E.GRAND_CRU : undefined) : ''
}

// Une unité de besoin dite en une phrase : « vins rouges de Bordeaux », « whiskies d'Écosse », « rhums agricoles »
const LIEUX: Record<string, string> = { Bordeaux: 'de Bordeaux', Bourgogne: 'de Bourgogne', Beaujolais: 'du Beaujolais', Loire: 'de la Loire', 'Languedoc-Roussillon': 'du Languedoc-Roussillon', 'Sud-Ouest': 'du Sud-Ouest', 'Vallée du Rhône': 'de la vallée du Rhône', 'Provence et Corse': 'de Provence et de Corse', 'Alsace, Jura et Savoie': 'd’Alsace, du Jura ou de Savoie', 'Autres régions de France': 'd’autres régions de France', 'Vin de France': '« Vin de France »', 'Vins du monde': 'du monde',
  Écosse: 'd’Écosse', France: 'de France', Irlande: 'd’Irlande', Japon: 'du Japon', 'États-Unis': 'des États-Unis', 'Reste du monde': 'du reste du monde', 'Origine non précisée': 'd’origine non précisée', Agricole: 'agricoles', Traditionnel: 'traditionnels', 'Arrangés et punchs': 'arrangés ou punchs', Épicés: 'épicés' }
const PLURIELS: Record<string, string> = { Gin: 'gins', Vodka: 'vodkas', Mezcal: 'mezcals', Tequila: 'tequilas', Cognac: 'cognacs', Armagnac: 'armagnacs', Champagne: 'champagnes', 'Cocktails sans alcool prêts à boire': 'cocktails sans alcool' }
export function dire(famille: string, besoin: string): string {
  const bas = (x: string) => (/^[A-Z]{2}/.test(x) ? x : x[0].toLowerCase() + x.slice(1)), f = bas(famille), b = bas(besoin), ou = (x: string) => x.replace(/ et /g, ' ou ')
  if (famille === GRANDS_CRUS) return `grands crus (${besoin})`
  if (/^(BIB|Magnums) /.test(besoin)) return `${besoin.startsWith('BIB') ? besoin.replace(' et plus', '') : 'magnums'} ${f.startsWith('champ') ? 'de bulles' : f.replace(/^vins /, 'de vins ')}`
  if (/^(Vins (rouges|blancs|rosés)|Whiskies|Rhums)$/.test(famille)) return `${f} ${LIEUX[besoin] ?? b}`
  if (/^(Bières|Vins|Spiritueux) sans alcool$/.test(famille)) return famille.startsWith('Spi') ? `${ou(b)} sans alcool` : `${f} ${b}`
  if (famille === 'Craft') return `bières craft, ${b}`
  if (famille === 'Bouteilles 75 cl') return `${ou(b)} en 75 cl`
  if (famille === 'Gin') return `gins, ${b}`
  if (/\d/.test(besoin)) return `${ou(f)} en ${b}`
  return PLURIELS[besoin] ?? ou(b)
}
