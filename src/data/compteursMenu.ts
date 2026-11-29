// Compteurs du quotidien dans le menu (Joseph, 29/11/2026, proposition 4 de la navigation) : Visites porte le nombre
// de magasins pas vus à temps, Carnet celui des notes à clore (alertes et points à surveiller encore ouverts). Une seule
// règle : ce qui attend, jamais un total. Les deux suivent le périmètre choisi dans le menu, comme les pages elles-mêmes.
import { useMemo } from 'react'
import { useAuth } from '../auth/AuthContext'
import { restreindre, useReseau } from './ReseauContext'
import { perimetreRetenu, useCleChoisie } from './perimetreChoisi'
import { anneeDe, suiviRythme } from './visites'
import { ouverte } from './carnet'
import type { Reseau } from './modele'

export interface CompteursTerrain { visites: number; carnet: number }
const AUCUN: CompteursTerrain = { visites: 0, carnet: 0 }

export function compterTerrain(reseau: Reseau): CompteursTerrain {
  const visites = suiviRythme(reseau, anneeDe(reseau.jour)).filter((l) => l.alerte).length
  const carnet = reseau.magasins.reduce((n, m) => n + (reseau.notesMagasins[m.nom] ?? []).filter(ouverte).length, 0)
  return { visites, carnet }
}

// aucun : aperçu de l'espace d'un franchisé par le Directeur
export function useCompteursTerrain(aucun = false): CompteursTerrain {
  const { reseau } = useReseau()
  const { profil } = useAuth()
  const cle = useCleChoisie()
  return useMemo(() => {
    if (!reseau || aucun || !profil || profil.role === 'franchise') return AUCUN
    const p = perimetreRetenu(reseau, profil, cle)
    return compterTerrain(p ? restreindre(reseau, p) : reseau)
  }, [reseau, profil, cle, aucun])
}
