import { pilotage } from '../pilotage/lib/supabase'
import { etatNeuf, exportsVides, type Etat, type Exports, type Referentiel, type ReglagesReseau } from './etat'
import type { Coeur } from './moteur/moteur'

// Base de l'outil (schéma « pilotage », migration 0065) : une ligne par magasin, et le référentiel du réseau. Le dépôt est
// public : cœur de gamme, prix, classement et magasin d'exemple ne vivent qu'en base, jamais dans le code.

export interface Exemple { stock: unknown[][]; cave: unknown[][]; bar: unknown[][]; deb: string; fin: string; jour: string }
export interface MagasinGamme { etat: Etat; exports: Exports; version: number; majLe: string | null; majNom: string | null }

// Table absente : la migration n'est pas encore passée
export class PasActivee extends Error {}
const absente = (e: { code?: string; message?: string }) => ['42P01', 'PGRST205', 'PGRST204'].includes(e.code ?? '') || /schema cache|does not exist/i.test(e.message ?? '')
function verifier(e: { code?: string; message?: string } | null) {
  if (e) throw absente(e) ? new PasActivee() : new Error(e.message)
}

export async function chargerReferentiel(): Promise<Referentiel | null> {
  const { data, error } = await pilotage().from('gamme_referentiel').select('cle, valeur').in('cle', ['classement', 'coeur', 'reglages'])
  verifier(error)
  const v = Object.fromEntries((data ?? []).map((l: { cle: string; valeur: unknown }) => [l.cle, l.valeur]))
  return v.coeur ? { coeur: v.coeur as Coeur, classement: (v.classement ?? {}) as Record<string, string>, reglages: (v.reglages ?? null) as Partial<ReglagesReseau> | null } : null
}
export async function chargerExemple(): Promise<Exemple | null> {
  const { data, error } = await pilotage().from('gamme_referentiel').select('valeur').eq('cle', 'exemple').maybeSingle()
  verifier(error)
  return (data?.valeur as Exemple | undefined) ?? null
}
export async function enregistrerReferentiel(lignes: { cle: 'classement' | 'coeur' | 'exemple'; valeur: unknown }[]) {
  const { error } = await pilotage().from('gamme_referentiel').upsert(lignes, { onConflict: 'cle' })
  verifier(error)
}

// Avant la migration 0067, la base refuse la clé « reglages » (23514)
export async function enregistrerReglages(valeur: ReglagesReseau) {
  const { error } = await pilotage().from('gamme_referentiel').upsert([{ cle: 'reglages', valeur }], { onConflict: 'cle' })
  if (error?.code === '23514') throw new PasActivee()
  verifier(error)
}

export async function chargerMagasin(nom: string): Promise<MagasinGamme> {
  const { data, error } = await pilotage().from('gammes').select('exports, suivi, version, maj_le, maj_nom').eq('store_name', nom).maybeSingle()
  verifier(error)
  return {
    etat: { ...etatNeuf(), ...(data?.suivi as Partial<Etat> | undefined) }, exports: { ...exportsVides(), ...(data?.exports as Partial<Exports> | undefined) },
    version: data?.version ?? 0, majLe: data?.maj_le ?? null, majNom: data?.maj_nom ?? null,
  }
}
// Renvoie la nouvelle version, ou null si quelqu'un d'autre a enregistré entre-temps (rien n'est alors écrasé)
export async function enregistrerMagasin(nom: string, version: number, contenu: { suivi: Etat; exports?: Exports }): Promise<number | null> {
  if (!version) {
    const { data, error } = await pilotage().from('gammes').insert({ store_name: nom, ...contenu }).select('version').single()
    if (error?.code === '23505') return null
    verifier(error)
    return data!.version as number
  }
  const { data, error } = await pilotage().from('gammes').update(contenu).eq('store_name', nom).eq('version', version).select('version')
  verifier(error)
  return (data?.[0]?.version as number | undefined) ?? null
}
