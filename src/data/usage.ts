import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Mesure simple de l'usage (Joseph, 31/12/2026 : « combien de temps ils passent par jour ou par semaine et quels onglets
// ils utilisent le plus ; un truc très simple, pas les espionner »). Migration 0073_mesure_usage : un cumul par compte,
// par jour et par rubrique (secondes actives, ouvertures). Ni ce qui est saisi, ni l'heure, ni l'ordre des pages.
// Temps actif : l'onglet est au premier plan et la personne a fait un geste dans les 2 dernières minutes.

const PAS = 15 // secondes comptées à chaque tic
const INACTIF = 120_000 // au-delà, plus de geste : plus de temps compté
const ENVOI = 60_000

// Rubrique de l'app d'après l'adresse ; la fiche magasin est comptée par onglet (« magasin-budget »)
export function rubriqueDe(pathname: string, search: string): string {
  const morceaux = pathname.split('/').filter(Boolean)
  const [a, b, c] = morceaux
  if (!a) return 'accueil'
  if (a === 'magasins' && b) {
    if (c === 'visite' || c === 'preparer') return 'visite'
    if (c === 'bilan') return 'magasin-bilan'
    const vue = new URLSearchParams(search).get('vue') ?? 'fiche'
    return /^[a-z0-9-]{1,30}$/.test(vue) ? `magasin-${vue}` : 'magasin-fiche'
  }
  if (a === 'visites' && b === 'compte-rendu') return 'compte-rendu'
  if (a === 'equipe') return 'equipe'
  if (a === 'parametres') return 'reglages'
  if (a === 'plus' && b === 'agenda') return 'agenda'
  if (a === 'plus' && b === 'sante') return 'sante'
  if (a === 'echanges') return 'echanges'
  const cle = a.toLowerCase()
  return /^[a-z0-9-]{1,40}$/.test(cle) ? cle : 'autre'
}

const LIBELLES: Record<string, string> = {
  accueil: 'Accueil', magasins: 'Magasins', visites: 'Visites', visite: 'Préparer ou faire une visite', 'compte-rendu': 'Compte rendu de visite',
  carnet: 'Carnet', journal: 'Mon journal', deploiements: 'Santé du parc', sante: 'Santé du parc', echanges: 'Échanges', taches: 'Tâches',
  demandes: 'Demandes', infos: 'Infos réseau', agenda: 'Agenda', performance: 'Performance', evolution: 'Évolution du parc', plus: 'Plus',
  partage: 'Partager', budgets: 'Budgets', simulateurs: 'Simulateurs', gamme: 'Gamme et commande', 'marche-exterieur': 'Marché extérieur',
  concurrence: 'Concurrence', pilotage: 'Pilotage', equipe: 'Équipe', reglages: 'Réglages', autre: 'Autres pages',
}
const ONGLETS_FICHE: Record<string, string> = {
  fiche: 'Vue d’ensemble', carnet: 'Carnet', taches: 'Tâches', chiffres: 'Chiffres', budget: 'Budget', evenements: 'Marché extérieur',
  exterieur: 'Prospection', concurrence: 'Concurrence', ninebox: 'Nine box', equipements: 'Équipements', activite: 'Historique',
  historique: 'Historique', bilan: 'Bilan de l’année', visites: 'Visites',
}
export function libelleRubrique(cle: string): string {
  if (cle.startsWith('magasin-')) {
    const o = cle.slice('magasin-'.length)
    return `Fiche magasin › ${ONGLETS_FICHE[o] ?? o.charAt(0).toUpperCase() + o.slice(1)}`
  }
  return LIBELLES[cle] ?? cle.charAt(0).toUpperCase() + cle.slice(1).replace(/-/g, ' ')
}

// ── Compteur dans la page : cumule en mémoire, envoie chaque minute et quand l'onglet passe en arrière-plan
export function useMesureUsage(actif: boolean) {
  const { pathname, search } = useLocation()
  const rubrique = rubriqueDe(pathname, search)
  const etat = useRef({ rubrique, geste: Date.now(), cumul: new Map<string, { s: number; o: number }>(), coupe: false })
  useEffect(() => {
    if (!actif) return
    const e = etat.current
    e.rubrique = rubrique
    const c = e.cumul.get(rubrique) ?? { s: 0, o: 0 }
    e.cumul.set(rubrique, { s: c.s, o: c.o + 1 })
  }, [rubrique, actif])
  useEffect(() => {
    if (!actif) return
    const e = etat.current
    e.geste = Date.now()
    const envoyer = () => {
      if (e.coupe || !e.cumul.size) return
      const lots = [...e.cumul.entries()]
      e.cumul.clear()
      for (const [r, { s, o }] of lots) {
        if (!s && !o) continue
        void supabase.rpc('noter_usage', { p_rubrique: r, p_secondes: s, p_ouvertures: o }).then(({ error }) => {
          // Migration 0073 pas encore passée : on se tait jusqu'au prochain chargement
          if (error && (error.code === 'PGRST202' || error.code === '42883')) e.coupe = true
        }, () => undefined)
      }
    }
    const geste = () => { e.geste = Date.now() }
    const evenements = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll', 'mousemove'] as const
    let dernierMouvement = 0
    const mouvement = () => { const t = Date.now(); if (t - dernierMouvement > 5000) { dernierMouvement = t; geste() } }
    for (const ev of evenements) window.addEventListener(ev, ev === 'mousemove' ? mouvement : geste, { passive: true, capture: true })
    const tic = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - e.geste > INACTIF) return
      const c = e.cumul.get(e.rubrique) ?? { s: 0, o: 0 }
      e.cumul.set(e.rubrique, { s: c.s + PAS, o: c.o })
    }, PAS * 1000)
    const minute = window.setInterval(envoyer, ENVOI)
    const visibilite = () => { if (document.visibilityState === 'hidden') envoyer(); else geste() }
    document.addEventListener('visibilitychange', visibilite)
    window.addEventListener('pagehide', envoyer)
    return () => {
      for (const ev of evenements) window.removeEventListener(ev, ev === 'mousemove' ? mouvement : geste, { capture: true })
      window.clearInterval(tic); window.clearInterval(minute)
      document.removeEventListener('visibilitychange', visibilite)
      window.removeEventListener('pagehide', envoyer)
    }
  }, [actif])
}

// ── Lecture des cumuls (Directeur seul, usage_comptes)
export interface LigneUsage { userId: string; jour: string; rubrique: string; secondes: number; ouvertures: number }
export async function lireUsage(depuis: string): Promise<LigneUsage[] | null> {
  const { data, error } = await supabase.rpc('usage_comptes', { p_depuis: depuis })
  if (error || !Array.isArray(data)) return null
  return (data as Record<string, unknown>[]).map((l) => ({
    userId: String(l.user_id ?? ''), jour: String(l.jour ?? '').slice(0, 10), rubrique: String(l.rubrique ?? ''),
    secondes: Number(l.secondes) || 0, ouvertures: Number(l.ouvertures) || 0,
  }))
}

export interface UsageCompte { userId: string; joursActifs: number; secondes: number; moyenneParJour: number; dernierJour: string; rubriques: { cle: string; secondes: number; ouvertures: number }[] }
export function resumerUsage(lignes: LigneUsage[], depuis: string): Map<string, UsageCompte> {
  const parCompte = new Map<string, { jours: Set<string>; secondes: number; dernier: string; rubriques: Map<string, { s: number; o: number }> }>()
  for (const l of lignes) {
    if (l.jour < depuis) continue
    const c = parCompte.get(l.userId) ?? { jours: new Set<string>(), secondes: 0, dernier: '', rubriques: new Map() }
    if (l.secondes > 0) c.jours.add(l.jour)
    c.secondes += l.secondes
    if (l.secondes > 0 && l.jour > c.dernier) c.dernier = l.jour
    const r = c.rubriques.get(l.rubrique) ?? { s: 0, o: 0 }
    c.rubriques.set(l.rubrique, { s: r.s + l.secondes, o: r.o + l.ouvertures })
    parCompte.set(l.userId, c)
  }
  const res = new Map<string, UsageCompte>()
  for (const [id, c] of parCompte) {
    res.set(id, {
      userId: id, joursActifs: c.jours.size, secondes: c.secondes, moyenneParJour: c.jours.size ? Math.round(c.secondes / c.jours.size) : 0, dernierJour: c.dernier,
      rubriques: [...c.rubriques.entries()].map(([cle, v]) => ({ cle, secondes: v.s, ouvertures: v.o })).sort((a, b) => b.secondes - a.secondes || b.ouvertures - a.ouvertures),
    })
  }
  return res
}

// « 1 h 05 », « 12 min », « moins d'1 min »
export function duree(secondes: number): string {
  if (secondes < 60) return secondes > 0 ? 'moins d’1 min' : '0 min'
  const min = Math.round(secondes / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return `${h} h ${String(m).padStart(2, '0')}`
}
