// Où se range un produit dans les unités de besoin de Joseph : univers, famille, région ou type, niveau de prix. « C'est d'abord un bordeaux
// avant d'être haut ou bas de gamme » (Joseph, 30/12/2026). Tout le calcul et toute la navigation suivent cet ordre.
import { moteur as E } from './etat'

const GROUPES: [RegExp, string][] = [[/^Whisky /, 'Whiskies'], [/^Rhum /, 'Rhums'], [/^(Liqueurs|Crèmes)$/, 'Liqueurs et crèmes'], [/^Rouge /, 'Vins rouges'], [/^Blanc /, 'Vins blancs'], [/^Rosé /, 'Vins rosés'], [/^(Champagne|Crémants|Bulles)/, 'Champagnes et bulles']]
const groupeDe = (ub: string) => GROUPES.find(([r]) => r.test(ub))?.[1] ?? ub

export const NIVEAUX = ['Entrée de gamme', 'Milieu de gamme', 'Haut de gamme', 'Tous prix', 'Grands crus']
export const niveauDe = E.niveau, prixDe = E.prixDe, enRayon = E.enRayon
export const seuils = (ub: string, nom: string) => { const t = E.seuils(ub, nom); return t.length ? (t as [number, number]) : undefined }

// Les grands crus ont leur propre meuble (Joseph, 31/12/2026) : à part des meubles vin, sans notion de place
export const GRANDS_CRUS = 'Grands crus'
export const zoneDe = (p: { univ: string; r: string; gc?: boolean }) => (p.gc ? GRANDS_CRUS : p.univ !== 'Bière' ? p.univ : p.r === 'sol' ? 'Bière au sol' : p.r === 'mini' ? 'Mini-fûts' : 'Bière en crémaillère')

// La construction des unités de besoin de Joseph (référentiel « Diagnostic cœur de gamme ») : univers, famille, région ou type, format,
// niveau de prix. Le classement de l'app mélange parfois deux familles : la couleur d'un BIB, un porto, une vodka se lisent dans le nom.
const de = (x: string, l: Record<string, string>, sinon: string) => l[x] ?? sinon
const COULEURS = { rouge: 'Vins rouges', blanc: 'Vins blancs', rose: 'Vins rosés', bulles: 'Champagnes et bulles' }
const STYLES: Record<string, string> = { pils: 'Blondes légères', triple: 'Blondes de caractère', blanche: 'Blanches', rousse: 'Ambrées et rousses', stout: 'Brunes, stouts et porters', ipa: 'IPA et pale ales', fruit: 'Fruitées et sours', cidre: 'Cidres' }
const maj = (x: string) => x[0].toUpperCase() + x.slice(1)
export function placeUb(p: { ub: string; nom: string; univ: string; qc?: number; vc?: number }): [famille: string, besoin: string] {
  const { ub } = p, d = E.detail(ub, p.nom)
  if (p.univ === 'Bière') {
    const f = /^(.*?) (\d.*cl)$/.exec(ub)
    // Craft : une famille à part en crémaillère, tous styles réunis, en 33 ou en 44 cl (Joseph, 31/12/2026) ;
    // sans contenance dans le nom, celle des ventes : litres vendus par bouteille
    if (/^Craft/.test(ub)) { const cl = Number(/(\d+)(?:[.,]\d+)? ?cl\b/i.exec(p.nom)?.[1] ?? (p.qc && p.vc ? (p.vc / p.qc) * 100 : 0)); return ['Craft', !cl ? 'Format non précisé' : cl < 40 ? '33 cl' : '44 cl et plus'] }
    if (/^Bouteilles 75/.test(ub) || /^Magnums/.test(ub)) return [de(d, STYLES, 'Style non précisé'), /^Bouteilles/.test(ub) ? '75 cl' : '1,5 L et plus']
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

export const TOUS_PRIX = 3
export const cleUb = (p: { ub: string; nom: string; univ: string; r: string; qc?: number; vc?: number }, prix: number) => {
  const [famille, besoin] = placeUb(p), k = niveauDe(p.ub, p.nom, prix)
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
  if (/^(BIB|Magnums),/.test(besoin)) return `${besoin.startsWith('BIB') ? 'BIB' : 'magnums'} ${inconnue(famille) ? 'de vin' : f.startsWith('champ') ? 'de bulles' : f.replace(/^vins /, 'de vins ')}`
  if (/^(Vins (rouges|blancs|rosés)|Whiskies|Rhums)$/.test(famille)) return `${f} ${LIEUX[besoin] ?? b}`
  if (/^(Bières|Vins|Spiritueux) sans alcool$/.test(famille)) return famille.startsWith('Spi') ? `${ou(b)} sans alcool` : `${f} ${b}`
  if (besoin === 'Autres') return ou(f === 'tequila et mezcal' ? 'tequilas ou mezcals' : f === 'cognac, armagnac, calvados' ? 'cognacs, armagnacs ou calvados' : f)
  if (famille === 'Craft') return inconnue(besoin) ? 'bières craft' : `bières craft en ${b}`
  if (/\d/.test(besoin)) return `${inconnue(famille) ? 'bières' : ou(f)} en ${b}`
  return PLURIELS[besoin] ?? ou(b)
}
