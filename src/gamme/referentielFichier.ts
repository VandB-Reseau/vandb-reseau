import type { Coeur, LigneCoeur } from './moteur/moteur'
import type { Exemple } from './donnees'
import { classeur, nomFichier, telecharger, type Cellule } from '../pilotage/lib/xlsx'
import { moteur as E } from './etat'

// Fichiers du réseau déposés par le Directeur : tout en un (.json), ou la seule liste du cœur de gamme (Excel)
export type LigneReferentiel = { cle: 'classement' | 'coeur' | 'exemple'; valeur: unknown }
const objet = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

export function lireReferentiel(texte: string): LigneReferentiel[] {
  const x: unknown = JSON.parse(texte)
  if (!objet(x)) throw new Error('format')
  const lignes: LigneReferentiel[] = []
  if (objet(x.classement) && Object.values(x.classement).every((v) => typeof v === 'string')) lignes.push({ cle: 'classement', valeur: x.classement })
  const c = x.coeur as Coeur | undefined
  if (objet(c) && Array.isArray(c.l) && c.l.length && c.l.every((l) => Array.isArray(l) && typeof l[0] === 'string' && typeof l[2] === 'string' && typeof l[3] === 'number')) lignes.push({ cle: 'coeur', valeur: c })
  const e = x.exemple as Exemple | undefined
  if (objet(e) && [e.stock, e.cave, e.bar].every(Array.isArray) && [e.deb, e.fin, e.jour].every((d) => /^\d{4}-\d\d-\d\d$/.test(String(d)))) lignes.push({ cle: 'exemple', valeur: e })
  if (!lignes.length) throw new Error('format')
  return lignes
}

const COLONNES = ['Code', 'Produit', 'Unité de besoin', 'Prix conseillé', 'Détail']
export function telechargerCoeur(c: Coeur) {
  telecharger(nomFichier('Coeur de gamme du reseau'), classeur([{
    nom: 'Cœur de gamme', largeurs: [18, 52, 32, 16, 16], figer: { lignes: 1, colonnes: 0 },
    lignes: [COLONNES.map((v): Cellule => ({ v, s: 'entete' })), ...c.l.map((l): Cellule[] => [l[0], l[1], l[2], { v: l[3], s: 'euros2' }, l[4]])],
  }]))
}

// Liste Excel : colonnes retrouvées par leur nom, dans n'importe quel ordre. Un produit sans code, sans unité de besoin
// ou sans prix est laissé de côté et compté. Le détail (style, usage) manquant est repris de l'ancienne liste.
export function lireListeCoeur(lignes: unknown[][], ancien: Coeur | null, date: string): { coeur: Coeur; ecartes: number } {
  const debut = lignes.findIndex((l) => l.some((c) => E.nz(c) === 'CODE') && l.some((c) => E.nz(c).startsWith('UNITE DE BESOIN')))
  if (debut < 0) throw new Error('colonnes')
  const titres = lignes[debut].map((c) => E.nz(c)), col = (t: string) => titres.findIndex((x) => x.startsWith(t))
  const [code, nom, ub, prix, detail] = [col('CODE'), col('PRODUIT'), col('UNITE DE BESOIN'), col('PRIX'), col('DETAIL')]
  if (nom < 0 || prix < 0) throw new Error('colonnes')
  const avant = new Map((ancien?.l ?? []).map((l) => [l[0], l[4]])), vus = new Set<string>(), l: LigneCoeur[] = []
  let ecartes = 0
  for (const x of lignes.slice(debut + 1)) {
    const texte = (i: number) => (i < 0 ? '' : String(x[i] ?? '').trim())
    if (!x.some((c) => c !== null && c !== undefined && String(c).trim())) continue
    const p = typeof x[prix] === 'number' ? x[prix] : Number(texte(prix).replace(/[€\s]/g, '').replace(',', '.')), c = texte(code)
    if (!c || !texte(nom) || !texte(ub) || !(p > 0) || vus.has(c)) { ecartes++; continue }
    vus.add(c)
    l.push([c, texte(nom), texte(ub), p, detail < 0 ? avant.get(c) ?? '' : texte(detail)])
  }
  if (!l.length) throw new Error('vide')
  return { coeur: { maj: date, l, ...(ancien?.det ? { det: ancien.det } : {}) }, ecartes }
}
