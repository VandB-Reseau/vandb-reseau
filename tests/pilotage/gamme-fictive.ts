import type { Coeur } from '../../src/gamme/moteur/moteur'

// Magasin inventé pour « Gamme » : produits, prix et ventes fabriqués ici par une règle, aucune donnée réelle
// (dépôt public). Ventes du 01/01 au 20/10/2026, date des tests : 27/10/2026.
export const FIN_VENTES = '2026-10-20'
const UNITES: [string, string, number, number, string, string][] = [
  // unité de besoin, préfixe du code, produits, prix de vente TTC, catégorie et sous-catégorie de la caisse
  ['Blondes de caractère 25-33 cl', 'BBO1', 14, 2.6, 'BIERE', 'SOL'], ['Blondes légères 50 cl', 'BBO2', 6, 2.4, 'BIERE', 'SOL'], ['Blanches 25-33 cl', 'BBO3', 6, 2.5, 'BIERE', 'SOL'],
  ['Craft et crémaillère 33-50 cl', 'BBO4', 12, 4.5, 'BIERE', 'CREMAILLERE'], ['Bouteilles 75 cl', 'BBO5', 6, 7.9, 'BIERE', 'CREMAILLERE'],
  ['Rouge Bordeaux', 'VBO1', 9, 9.5, 'VIN', 'ROUGE'], ['Blanc Loire', 'VBO2', 6, 8.5, 'VIN', 'BLANC'], ['Rhum Traditionnel', 'SRH1', 8, 34, 'SPIRITUEUX', 'RHUM'], ['Whisky Écosse', 'SWH1', 8, 42, 'SPIRITUEUX', 'WHISKY'],
  ['Softs et mixers', 'ZSO1', 6, 1.9, 'SOFT', 'AUTRES'],
]
const PRENOMS = ['Alouette', 'Brume', 'Cascade', 'Dune', 'Écureuil', 'Falaise', 'Galet', 'Horizon', 'Iris', 'Jonquille', 'Lanterne', 'Mirage', 'Nuage', 'Orage']
const FORMAT: Record<string, string> = { BBO1: '33 cl', BBO2: '50 cl', BBO3: '33 cl', BBO4: '44 cl', BBO5: '75 cl', VBO1: '75 cl', VBO2: '75 cl', SRH1: '70 cl', SWH1: '70 cl', ZSO1: '33 cl' }
const NOMS: Record<string, string> = { BBO1: 'Bière', BBO2: 'Lager', BBO3: 'Blanche', BBO4: 'Mousse', BBO5: 'Grande bière', VBO1: 'Château', VBO2: 'Domaine', SRH1: 'Rhum', SWH1: 'Whisky', ZSO1: 'Limonade' }

export interface ProduitFictif { code: string; nom: string; ub: string; pvc: number; cout: number; stk: number; cave: number; bar: number; coeur: boolean; cat: string; sc: string }
// Dans chaque unité : le 1er se vend le mieux, un tiers est au cœur de gamme, un sur cinq est épuisé, le dernier ne se vend jamais ;
// une bière qui se vend peu n'a plus qu'une bouteille : elle laisse sa place
export const produits: ProduitFictif[] = UNITES.flatMap(([ub, prefixe, n, prix, cat, sc]) => Array.from({ length: n }, (_, i) => {
  const pvc = Math.round((prix + (i % 4) * prix * 0.04) * 100) / 100, dernier = i === n - 1
  return {
    code: `${prefixe}${String(i + 1).padStart(3, '0')}`, nom: `${NOMS[prefixe]} ${PRENOMS[i]} ${FORMAT[prefixe]}`, ub, pvc, cout: Math.round(pvc * 55) / 100, cat, sc,
    stk: prefixe === 'BBO1' && i === 10 ? 1 : i % 5 === 1 ? 0 : dernier ? 48 : 12 + ((i * 7) % 5) * 12, cave: dernier ? 0 : Math.round((prix > 20 ? 40 : 700) / (i + 1.5)), bar: prix > 20 || dernier ? 0 : Math.round(80 / (i + 1)), coeur: i % 3 === 0,
  }
}))
const nouveaux = UNITES.map(([ub, prefixe, , prix]) => ({ code: `${prefixe}901`, nom: `${NOMS[prefixe]} Nouvelle Étoile ${FORMAT[prefixe]}`, ub, pvc: prix }))
export const MANQUANT = nouveaux[0].nom

export const coeurFictif = (): Coeur => ({ maj: '01/10/2026', l: [...produits.filter((p) => p.coeur), ...nouveaux].map((p) => [p.code, p.nom, p.ub, p.pvc, '']) })
export const classementFictif = () => Object.fromEntries([...produits, ...nouveaux].map((p) => [p.code, p.ub]))

const r2 = (x: number) => Math.round(x * 100) / 100
const ventes = (k: 'cave' | 'bar', l = produits) => l.filter((p) => p[k] > 0).map((p) => { const ca = (p.pvc * p[k]) / 1.2; return [p.code, p.nom, p[k], 0, r2(ca), r2(ca - p.cout * p[k])] })
const stock = () => produits.map((p) => [p.code, p.nom, p.stk, r2(p.stk * p.cout), p.cout, p.cat, p.sc])
export const exempleFictif = () => ({ stock: stock(), cave: ventes('cave'), bar: ventes('bar'), deb: '2026-01-01', fin: FIN_VENTES, jour: '2026-10-27' })
export const referentielFictif = () => ({ classement: classementFictif(), coeur: coeurFictif(), exemple: exempleFictif() })

// Mêmes données, en fichiers comme ceux de la caisse
const csv = (lignes: (string | number)[][]) => Buffer.from(lignes.map((l) => l.map((c) => String(c).replace('.', ',')).join(';')).join('\r\n'), 'utf8')
const fichier = (name: string, lignes: (string | number)[][]) => ({ name, mimeType: 'text/csv', buffer: csv(lignes) })
export const fichierStock = () => fichier('stock.csv', [['Code', 'Libellé', 'Stock', 'Valeur', 'PR DI', 'Catégorie', 'Sous catégorie'], ...stock()])
// Stock du bar, au format de la caisse : unités et litres, ni prix ni catégorie
export const lignesBar = (): (string | number)[][] => [['Code', 'Libellé', 'Stock (unitaire)', 'Stock (en litre)', 'Valorisation', 'Détails'],
  ...produits.filter((p) => /^B/.test(p.code)).map((p, i) => [p.code, p.nom, i ? 2 : -9, i ? '0,660' : '-2,970', i ? 2 * p.cout : -9 * p.cout, '']),
  ['BFU999001', 'FUT ESSAI BLONDE 20L', 0, '30,000', 90, '']]
export const fichierStockBar = () => fichier('stock bar.csv', lignesBar())
export const fichierVentes = (k: 'cave' | 'bar') => fichier(`ventes ${k}.csv`, [['Code', 'Nom commercial', 'Quantité', 'Volume', 'Chiffre d’affaires', 'Marge brute'], ...ventes(k)])
