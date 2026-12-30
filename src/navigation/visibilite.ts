// Pages cachées par rôle (Joseph, 30/12/2026, migration 0069), réglées dans Réglages › Utilisateurs › Droits.
// enFranchise : l'espace franchisé (ou son aperçu par le Directeur) suit les réglages du rôle Franchisé.
import { useCallback } from 'react'
import { useAuthSiDispo } from '../auth/AuthContext'
import { useReseauSiDispo } from '../data/ReseauContext'
import { pageCachee } from '../data/process'
import type { Destination, Rubrique } from './destinations'

export function usePageVisible(enFranchise?: boolean) {
  const profil = useAuthSiDispo()?.profil
  const role = enFranchise ? 'franchise' : profil?.role
  const menus = useReseauSiDispo()?.reseau?.process?.menus
  return useCallback((chemin: string) => !pageCachee(menus, chemin, role), [menus, role])
}

// Adresse d'une page cachée : fermée seulement une fois le réseau chargé (avant, les réglages ne sont pas encore connus,
// et une page rouverte par le Directeur serait quittée à tort au rechargement)
export function usePageFermee(chemin: string, enFranchise?: boolean) {
  const visible = usePageVisible(enFranchise)
  const charge = !!useReseauSiDispo()?.reseau
  return charge && !visible(chemin)
}

export const filtrerDestinations = (liste: Destination[], visible: (c: string) => boolean) => liste.filter((d) => visible(d.chemin))
export const filtrerRubriques = (liste: Rubrique[], visible: (c: string) => boolean) =>
  liste.map((r) => ({ ...r, destinations: filtrerDestinations(r.destinations, visible) })).filter((r) => r.destinations.length)
