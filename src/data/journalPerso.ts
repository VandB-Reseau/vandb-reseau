// Mon journal (Joseph, 30/12/2026) : les magasins où le Directeur est passé, la date et un commentaire général, pour
// le souvenir et pour voir ceux qu'il n'a pas encore vus. Table journal_perso (migration 0071) : chaque ligne n'est
// lue que par le compte qui l'a écrite, et seulement s'il est Directeur. Rien n'en sort ailleurs.
// Base d'avant 0071 : liste null, l'écran le dit sans erreur.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface Passage { id: number; magasin: string; le: string; commentaire: string }
export interface DernierPassage { le: string; commentaire: string; passages: number }

const texte = (v: unknown) => (typeof v === 'string' ? v : '')
const lire = (l: Record<string, unknown>): Passage => ({ id: Number(l.id), magasin: texte(l.store_name), le: texte(l.vu_le).slice(0, 10), commentaire: texte(l.commentaire) })

export class ErreurJournal extends Error {}
const absente = (code?: string) => code === '42P01' || code === 'PGRST205'

// Passages du compte, du plus récent au plus ancien (undefined : chargement ; null : table absente)
export function useJournalPerso(actif = true) {
  const [liste, setListe] = useState<Passage[] | null | undefined>(actif ? undefined : null)
  const charger = useCallback(async () => {
    if (!actif) return
    const { data, error } = await supabase.from('journal_perso').select('id, store_name, vu_le, commentaire').order('vu_le', { ascending: false }).order('id', { ascending: false })
    setListe(error ? null : (data ?? []).map((l) => lire(l as Record<string, unknown>)))
  }, [actif])
  useEffect(() => { void charger() }, [charger])
  return { liste, recharger: charger }
}

// Dernier passage par magasin (la liste arrive triée du plus récent au plus ancien)
export function derniersPassages(liste: Passage[]): Map<string, DernierPassage> {
  const res = new Map<string, DernierPassage>()
  for (const p of liste) {
    const d = res.get(p.magasin)
    if (d) d.passages += 1
    else res.set(p.magasin, { le: p.le, commentaire: p.commentaire, passages: 1 })
  }
  return res
}

const echec = (code?: string) => new ErreurJournal(absente(code) ? 'Ton journal n’est pas encore activé dans la base.' : 'Le passage n’a pas pu être enregistré. Vérifie ta connexion et réessaie.')

export async function enregistrerPassage(p: { id?: number; magasin: string; le: string; commentaire: string }) {
  const ligne = { store_name: p.magasin, vu_le: p.le, commentaire: p.commentaire.trim().slice(0, 5000), maj_le: new Date().toISOString() }
  const { error } = p.id ? await supabase.from('journal_perso').update(ligne).eq('id', p.id) : await supabase.from('journal_perso').insert(ligne)
  if (error) throw echec(error.code)
}

export async function supprimerPassage(id: number) {
  const { error } = await supabase.from('journal_perso').delete().eq('id', id)
  if (error) throw new ErreurJournal('Le passage n’a pas pu être supprimé. Vérifie ta connexion et réessaie.')
}
