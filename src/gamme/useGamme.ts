import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMessageAnnulable } from '../components/Annulable'
import { chargerMagasin, enregistrerMagasin } from './donnees'
import { calculer, type Calcul, type Etat, type Exports, type Quantites, type Referentiel } from './etat'

// L'outil ouvert sur un magasin : chaque geste recalcule tout, puis s'enregistre seul (une écriture à la fois, la dernière
// version gagne). Si un autre écran a enregistré entre-temps, rien n'est écrasé : on recharge et on le dit.
export type Enregistrement = 'ok' | 'en_cours' | 'erreur' | 'conflit'
export interface Gamme {
  calcul: Calcul
  exports: Exports
  quantites: Quantites
  ecriture: boolean
  enregistrement: Enregistrement
  majLe: string | null
  majNom: string | null
  agir: (geste: (e: Etat, x: Exports) => void, options?: { message?: string; fichiers?: boolean; nouvelleListe?: boolean }) => void
  saisir: (cle: string, q: number) => void
  reessayer: () => void
  jour: Date // date de l'état : tout se calcule à cette date
  precedent?: Exports
  version: () => number
  finir: () => Promise<boolean> // envoie ce qui attend ; false si ce n'est pas parti
}

const ATTENTE = 700
export interface Depart { etat: Etat; exports: Exports; version: number; majLe: string | null; majNom: string | null; jour: Date; le: string | null; precedent?: Exports }

export function useGamme(nom: string | null, depart: Depart, ref: Referentiel, ecriture: boolean, recharger: () => void) {
  const [exports, setExports] = useState(depart.exports)
  const [calcul, setCalcul] = useState<Calcul>(() => calculer(depart.etat, depart.exports, ref, depart.jour))
  const [quantites, setQuantites] = useState<Quantites>({})
  const [enregistrement, setEnregistrement] = useState<Enregistrement>('ok')
  const { signaler, bandeau } = useMessageAnnulable()
  const { le } = depart
  const version = useRef(depart.version)
  const attente = useRef<{ suivi: Etat; exports?: Exports } | null>(null)
  const minuteur = useRef<number | null>(null)
  const occupe = useRef(false)
  const bloque = useRef(false)

  const envoyer = useCallback(async () => {
    if (minuteur.current) { window.clearTimeout(minuteur.current); minuteur.current = null }
    if (!nom || occupe.current || bloque.current || !attente.current) return
    occupe.current = true
    const contenu = attente.current
    attente.current = null
    try {
      const v = await enregistrerMagasin(nom, le, version.current, contenu)
      if (v === null) { bloque.current = true; setEnregistrement('conflit') }
      else { version.current = v; setEnregistrement(attente.current ? 'en_cours' : 'ok') }
    } catch {
      // Rien n'est perdu : la saisie reste en attente, avec les fichiers s'ils n'étaient pas encore partis
      const suivant = attente.current as { suivi: Etat; exports?: Exports } | null
      attente.current = { suivi: suivant?.suivi ?? contenu.suivi, ...(suivant?.exports ?? contenu.exports ? { exports: suivant?.exports ?? contenu.exports } : {}) }
      setEnregistrement('erreur')
      occupe.current = false
      return
    }
    occupe.current = false
    if (attente.current) void envoyer()
  }, [nom, le])
  // Quitter l'écran avant la fin du délai : ce qui attend part tout de suite
  useEffect(() => () => { void envoyer() }, [envoyer])
  useEffect(() => {
    const garder = (e: BeforeUnloadEvent) => { if (attente.current || occupe.current) { void envoyer(); e.preventDefault() } }
    window.addEventListener('beforeunload', garder)
    return () => window.removeEventListener('beforeunload', garder)
  }, [envoyer])

  const noter = useCallback((etat: Etat, fichiers?: Exports) => {
    if (!nom || !ecriture || bloque.current) return
    const x = fichiers ?? attente.current?.exports
    attente.current = { suivi: etat, ...(x ? { exports: x } : {}) }
    setEnregistrement('en_cours')
    if (minuteur.current) window.clearTimeout(minuteur.current)
    minuteur.current = window.setTimeout(() => void envoyer(), ATTENTE)
  }, [nom, ecriture, envoyer])

  const poser = useCallback((etat: Etat, x: Exports, fichiers: boolean, nouvelleListe = false) => {
    const c = calculer(etat, x, ref, depart.jour, nouvelleListe)
    setCalcul(c)
    if (fichiers) setExports(x)
    noter(c.etat, fichiers ? x : undefined)
  }, [ref, depart.jour, noter])

  const agir = useCallback<Gamme['agir']>((geste, options = {}) => {
    const avant = calcul.etat, saisies = quantites
    const etat = structuredClone(avant), x = { stock: [...exports.stock], cave: [...exports.cave], bar: [...exports.bar] }
    geste(etat, x)
    setQuantites({})
    poser(etat, x, !!options.fichiers, options.nouvelleListe)
    if (options.message) signaler(options.message, () => { setQuantites(saisies); poser(avant, exports, !!options.fichiers) })
  }, [calcul, exports, quantites, poser, signaler])

  const saisir = useCallback((cle: string, q: number) => setQuantites((x) => ({ ...x, [cle]: Math.max(0, Math.round(q) || 0) })), [])
  const reessayer = useCallback(() => { if (enregistrement === 'conflit') recharger(); else { setEnregistrement('en_cours'); void envoyer() } }, [enregistrement, envoyer, recharger])

  const finir = useCallback(async () => {
    while (attente.current || occupe.current) {
      if (bloque.current) return false
      if (occupe.current) await new Promise((r) => window.setTimeout(r, 50))
      else { await envoyer(); if (attente.current && !occupe.current) return false }
    }
    return !bloque.current
  }, [envoyer])

  const g = useMemo<Gamme>(() => ({
    calcul, exports, quantites, ecriture, enregistrement, majLe: depart.majLe, majNom: depart.majNom, agir, saisir, reessayer, jour: depart.jour, precedent: depart.precedent, version: () => version.current, finir,
  }), [calcul, exports, quantites, ecriture, enregistrement, depart, agir, saisir, reessayer, finir])
  return { g, bandeau }
}

export { chargerMagasin }
