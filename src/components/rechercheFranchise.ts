// Recherche de l'espace franchisé (Joseph, 29/12/2026) : « les franchisés doivent être capables de rechercher dans leur
// domaine ». Tout vient du réseau que la base renvoie au franchisé (espace_franchise : ses magasins, sans carnet ni notes
// de l'équipe ni médianes) et de ses simulations (pilotage.mes_magasins()) : rien d'autre ne peut sortir ici.
import { useCallback, useRef, useState } from 'react'
import type { Reseau } from '../data/modele'
import { typesVisite, visiteFaite } from '../data/modele'
import { actionsDes, monNomPorteur, portePar } from '../data/actions'
import { typesContact } from '../data/chiffres'
import { lienCompteRendu } from '../data/visites'
import { normaliser } from '../data/filtres'
import { dateCourte, lienFiche } from '../lib/format'
import { chargerSimulations, type SimulationGardee } from '../pilotage/data/pilotage'
import { LISTE_SIMULATEURS } from '../pilotage/lib/listeSimulateurs'
import type { Profil } from '../auth/roles'
import type { Resultat } from './RechercheGlobale'

const MAX = 5
const court = (s: string, n = 90) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t }
// Extrait autour du mot trouvé, pour qu'on voie pourquoi le compte rendu ressort
function extrait(texte: string, t: string): string {
  const plat = texte.replace(/\s+/g, ' ').trim()
  const i = normaliser(plat).indexOf(t)
  if (i < 0) return court(plat)
  const debut = Math.max(0, i - 30)
  return `${debut > 0 ? '…' : ''}${court(plat.slice(debut), 90)}`
}

export interface SimulationsFranchise { liste: (SimulationGardee & { magasin: string })[]; charger: () => void }

// Simulations enregistrées de ses magasins, lues une fois à l'ouverture de la recherche (rien si la base ne répond pas)
export function useSimulationsFranchise(reseau: Reseau | null): SimulationsFranchise {
  const [liste, setListe] = useState<SimulationsFranchise['liste']>([])
  const lu = useRef<string>('')
  const noms = reseau ? reseau.magasins.map((m) => m.nom).join('|') : ''
  const charger = useCallback(() => {
    if (!reseau || !noms || lu.current === noms) return
    lu.current = noms
    void Promise.all(reseau.magasins.map((m) => chargerSimulations(m.nom).then((l) => (l ?? []).map((g) => ({ ...g, magasin: m.nom }))).catch(() => [])))
      .then((l) => setListe(l.flat()))
  }, [reseau, noms])
  return { liste, charger }
}

export function resultatsFranchise(reseau: Reseau, profil: Profil | null, simulations: SimulationsFranchise, t: string): Resultat[] {
  const plusieurs = reseau.magasins.length > 1
  const avecMagasin = (magasin: string, ...reste: (string | false | undefined | null)[]) => [plusieurs && magasin, ...reste].filter(Boolean).join(' · ')
  const noms = new Set(reseau.magasins.map((m) => m.nom))
  const moi = monNomPorteur(reseau, profil)

  // Tâches : les siennes (faites ou non) s'ouvrent dans sa liste, filtrée sur le texte ; celles des autres (en cours)
  // dans l'onglet Tâches du magasin
  const taches: Resultat[] = []
  for (const x of actionsDes(reseau, noms)) {
    if (taches.length >= MAX) break
    const sienne = portePar(x.a, moi)
    if (!sienne && x.a.faite) continue
    if (!normaliser(`${x.a.action} ${x.libre?.exterieur?.nom ?? ''} ${x.campagne?.nom ?? ''}`).includes(t)) continue
    taches.push({ type: 'Tâches', libelle: court(x.a.action), detail: avecMagasin(x.magasin, x.a.faite ? 'Faite' : x.a.porteur, x.campagne && `Campagne : ${x.campagne.nom}`),
      cible: sienne ? `/taches?q=${encodeURIComponent(x.a.action.slice(0, 60))}` : `${lienFiche(x.magasin)}?vue=taches`, cle: `t-${x.cle}` })
  }

  // Comptes rendus de visite (PDF) et d'échange (lus dans l'Historique du magasin), du plus récent au plus ancien
  const comptesRendus: Resultat[] = []
  for (const v of [...reseau.visites].filter((v) => noms.has(v.magasin) && visiteFaite(v, reseau.jour)).sort((a, b) => b.date.localeCompare(a.date))) {
    if (comptesRendus.length >= MAX) break
    const type = typesVisite.find((x) => x.id === v.type)?.libelle ?? 'Visite'
    const echange = typesContact.includes(v.type)
    if (!echange && v.id === null) continue
    const plan = v.plan.map((a) => a.action).join(' · ')
    const dans = [v.notes, ...v.parties, plan].find((x) => x && normaliser(x).includes(t))
    if (!dans && !normaliser(`${type} ${v.visiteurs.join(' ')}`).includes(t)) continue
    comptesRendus.push({ type: 'Comptes rendus', libelle: `${type} du ${dateCourte(v.date)}`, detail: avecMagasin(v.magasin, dans ? extrait(dans, t) : v.visiteurs.join(', ')),
      cible: echange ? `${lienFiche(v.magasin)}?vue=historique` : lienCompteRendu(v), cle: `v-${v.id ?? `${v.magasin}-${v.date}-${v.type}`}` })
  }

  // Simulations enregistrées : rouvertes dans leur simulateur
  const sims: Resultat[] = []
  for (const g of simulations.liste) {
    if (sims.length >= MAX) break
    const titre = LISTE_SIMULATEURS.find((x) => x.cle === g.type)?.titre ?? 'Simulation'
    if (!normaliser(`${g.nom} ${g.resume} ${titre}`).includes(t)) continue
    const p = new URLSearchParams({ magasin: g.magasin, sim: g.type, rouvrir: String(g.id) })
    sims.push({ type: 'Simulations enregistrées', libelle: g.nom || titre, detail: avecMagasin(g.magasin, titre, `le ${dateCourte(g.creeLe.slice(0, 10))}`), cible: `/simulateurs?${p}`, cle: `sim-${g.id}` })
  }

  // Cibles de prospection : ouvertes à l'étape Cibles du marché extérieur
  const cibles: Resultat[] = []
  for (const m of reseau.magasins) {
    for (const c of reseau.exterieur?.[m.nom]?.cibles ?? []) {
      if (cibles.length >= MAX) break
      if (!normaliser(`${c.nom} ${c.detail} ${c.adresse} ${c.dirigeant} ${c.contact}`).includes(t)) continue
      cibles.push({ type: 'Prospection', libelle: c.nom, detail: avecMagasin(m.nom, c.adresse || c.detail),
        cible: `${lienFiche(m.nom)}?vue=exterieur&etape=3&cible=${encodeURIComponent(c.id)}`, cle: `ext-${m.nom}-${c.id}` })
    }
  }
  return [...taches, ...comptesRendus, ...sims, ...cibles]
}
