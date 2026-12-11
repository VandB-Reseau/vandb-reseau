import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth as useAuthReseau } from '../../auth/AuthContext'
import { useApercu } from '../../auth/Apercu'
import { pilotage } from '../lib/supabase'
import type { Profil } from './roles'

// Profil du pilotage, construit sur celui de l'app réseau (même compte, rôle lu en base par mon_acces) et complété des
// droits propres au pilotage (mes_droits : paramétrage, contrôle de gestion). Fonction absente ou injoignable : aucun
// droit de plus que le rôle.
interface EtatPilotage { profil: Profil | null; pret: boolean }
const Ctx = createContext<EtatPilotage>({ profil: null, pret: false })

// valideur (0059) : le Coach valide les budgets de ses magasins quand le Directeur l'a ouvert (page Utilisateurs › Droits)
export async function lireDroits(): Promise<{ parametreur: boolean; controleGestion: boolean; valideur: boolean }> {
  try {
    const { data, error } = await pilotage().rpc('mes_droits')
    const d = !error && data && typeof data === 'object' ? (data as { parametrer?: unknown; controle_gestion?: unknown; valider_budget?: unknown }) : {}
    return { parametreur: d.parametrer === true, controleGestion: d.controle_gestion === true, valideur: d.valider_budget === true }
  } catch {
    return { parametreur: false, controleGestion: false, valideur: false }
  }
}

type Droits = { id: string; parametreur: boolean; controleGestion: boolean; valideur: boolean }
let droitsLus: Droits | null = null

export function PilotageAuthProvider({ children }: { children: ReactNode }) {
  const { profil } = useAuthReseau()
  const { apercu, equipe } = useApercu()
  // Droits déjà lus pour ce compte : l'écran s'ouvre tout de suite, ils sont relus derrière (Joseph, 23/11/2026)
  const [droits, setDroits] = useState<Droits | null>(droitsLus)
  const id = profil?.id ?? null
  useEffect(() => {
    if (!id) return
    let actif = true
    lireDroits().then((d) => {
      const memes = droitsLus?.id === id && droitsLus.parametreur === d.parametreur && droitsLus.controleGestion === d.controleGestion && droitsLus.valideur === d.valideur
      if (!memes) droitsLus = { id, ...d }
      if (actif) setDroits(droitsLus)
    })
    return () => { actif = false }
  }, [id])
  const pret = !!profil && droits?.id === profil.id
  const valeur: EtatPilotage = {
    pret,
    // « Voir comme » : le rôle de la personne vue, sans les droits propres du Directeur (paramètres, contrôle de gestion)
    profil: !profil || !pret ? null
      : apercu ? { id: profil.id, email: profil.email, nom: apercu.franchise, role: 'franchise', apercu: true }
      : equipe ? { id: profil.id, email: profil.email, nom: profil.nom, role: profil.role === 'direction' ? 'directeur' : profil.role, apercu: true }
      // Direction (0038) : les budgets de tout le réseau, comme le Directeur, en lecture seule
      : profil.role === 'direction' ? { id: profil.id, email: profil.email, nom: profil.nom, role: 'directeur', apercu: true }
      : { id: profil.id, email: profil.email, nom: profil.nom, role: profil.role, parametreur: droits!.parametreur, controleGestion: droits!.controleGestion, valideur: droits!.valideur },
  }
  return <Ctx.Provider value={valeur}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): EtatPilotage {
  return useContext(Ctx)
}
