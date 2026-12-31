// Mon journal (Joseph, 30/12/2026) : les magasins où le Directeur est passé, la date et un commentaire général, pour
// le souvenir et pour voir ceux qu'il n'a pas encore vus. Table journal_perso (migration 0071) : chaque ligne n'est
// lue que par le compte qui l'a écrite, et seulement s'il est Directeur. Rien n'en sort ailleurs.
// Base d'avant 0071 : liste null, l'écran le dit sans erreur.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Photo } from './grilles'

export interface Passage { id: number; magasin: string; le: string; commentaire: string; photos: Photo[] }
export interface DernierPassage { le: string; commentaire: string; passages: number; photos: number }

const texte = (v: unknown) => (typeof v === 'string' ? v : '')
const photosDe = (v: unknown): Photo[] => (Array.isArray(v) ? v : [])
  .filter((x): x is Photo => !!x && typeof (x as Photo).chemin === 'string').map((x) => ({ chemin: x.chemin, taille: Number(x.taille) || 0 }))
const lire = (l: Record<string, unknown>): Passage => ({ id: Number(l.id), magasin: texte(l.store_name), le: texte(l.vu_le).slice(0, 10), commentaire: texte(l.commentaire), photos: photosDe(l.photos) })
export const PHOTOS_MAX = 12

export class ErreurJournal extends Error {}
const absente = (code?: string) => code === '42P01' || code === 'PGRST205'

// Passages du compte, du plus récent au plus ancien (undefined : chargement ; null : table absente)
export function useJournalPerso(actif = true) {
  const [liste, setListe] = useState<Passage[] | null | undefined>(actif ? undefined : null)
  const [photosActives, setPhotosActives] = useState(false)
  const charger = useCallback(async () => {
    if (!actif) return
    const tri = (c: string) => supabase.from('journal_perso').select(c).order('vu_le', { ascending: false }).order('id', { ascending: false })
    let { data, error } = await tri('id, store_name, vu_le, commentaire, photos')
    // Base d'avant 0072 : le journal se lit sans ses photos
    const sansPhotos = error?.code === '42703' || error?.code === 'PGRST204'
    if (sansPhotos) ({ data, error } = await tri('id, store_name, vu_le, commentaire'))
    setPhotosActives(!error && !sansPhotos)
    setListe(error ? null : ((data ?? []) as unknown as Record<string, unknown>[]).map(lire))
  }, [actif])
  useEffect(() => { void charger() }, [charger])
  return { liste, recharger: charger, photosActives }
}

// Dernier passage par magasin (la liste arrive triée du plus récent au plus ancien)
export function derniersPassages(liste: Passage[]): Map<string, DernierPassage> {
  const res = new Map<string, DernierPassage>()
  for (const p of liste) {
    const d = res.get(p.magasin)
    if (d) d.passages += 1
    else res.set(p.magasin, { le: p.le, commentaire: p.commentaire, passages: 1, photos: 0 })
    res.get(p.magasin)!.photos += p.photos.length
  }
  return res
}

const echec = (code?: string) => new ErreurJournal(absente(code) ? 'Ton journal n’est pas encore activé dans la base.' : 'Le passage n’a pas pu être enregistré. Vérifie ta connexion et réessaie.')

export async function enregistrerPassage(p: { id?: number; magasin: string; le: string; commentaire: string; photos?: Photo[] }) {
  const ligne = { store_name: p.magasin, vu_le: p.le, commentaire: p.commentaire.trim().slice(0, 5000), maj_le: new Date().toISOString(), ...(p.photos ? { photos: p.photos.slice(0, PHOTOS_MAX) } : {}) }
  const { error } = p.id ? await supabase.from('journal_perso').update(ligne).eq('id', p.id) : await supabase.from('journal_perso').insert(ligne)
  if (error) throw echec(error.code)
}

export async function supprimerPassage(id: number) {
  const { error } = await supabase.from('journal_perso').delete().eq('id', id)
  if (error) throw new ErreurJournal('Le passage n’a pas pu être supprimé. Vérifie ta connexion et réessaie.')
}
