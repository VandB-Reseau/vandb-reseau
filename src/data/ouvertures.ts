import type { EtapeOuverture, Magasin, Reseau } from './modele'
import { libellesResponsable, type ResponsableEtape } from './integration'

// Ouverture suivie par étapes (sprint 25, F3), puis rétroplanning et reprise (Joseph, 08/12/2026) : les étapes viennent
// du modèle réglé par le Directeur dans Paramètres ; chacune a un délai type (jours avant la date visée), d'où une date
// prévue calculée tant que personne ne l'a changée pour ce magasin. L'implantation des produits et l'ouverture elle-même
// restent lues sur la fiche du magasin. Une reprise par un autre franchisé suit ses propres étapes jusqu'à sa date.
export type GenreParcours = 'ouverture' | 'reprise'
export interface EtapeModele { id: string; libelle: string; avant: number; responsable: ResponsableEtape }

// Modèles proposés tant que le Directeur n'a rien réglé
export const ouvertureParDefaut: EtapeModele[] = [
  { id: 'contrat', libelle: 'Contrat', avant: 180, responsable: 'directeur' },
  { id: 'local', libelle: 'Local', avant: 150, responsable: 'directeur' },
  { id: 'travaux', libelle: 'Travaux', avant: 60, responsable: 'rr' },
  { id: 'recrutement', libelle: 'Recrutement de l’équipe', avant: 45, responsable: 'franchise' },
  { id: 'formation', libelle: 'Formation du franchisé', avant: 30, responsable: 'coach' },
]
export const repriseParDefaut: EtapeModele[] = [
  { id: 'agrement', libelle: 'Agrément du repreneur', avant: 90, responsable: 'directeur' },
  { id: 'formation', libelle: 'Formation du repreneur', avant: 30, responsable: 'coach' },
  { id: 'cession', libelle: 'Signature de la cession', avant: 15, responsable: 'directeur' },
  { id: 'passation', libelle: 'Passation avec le cédant', avant: 7, responsable: 'coach' },
  { id: 'inventaire', libelle: 'Inventaire de reprise', avant: 0, responsable: 'rr' },
]
export const libellesGenre: Record<GenreParcours, string> = { ouverture: 'Ouverture', reprise: 'Reprise' }
export const AVANT_MAX = 730

export const modeleDe = (reseau: Reseau, genre: GenreParcours): EtapeModele[] =>
  genre === 'ouverture' ? reseau.parcoursOuverture ?? ouvertureParDefaut : reseau.parcoursReprise ?? repriseParDefaut

const texte = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
export function normaliserModele(v: unknown, defaut: EtapeModele[]): EtapeModele[] {
  if (!Array.isArray(v)) return defaut
  return v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object').map((x) => {
    const avant = Math.round(Number(x.avant))
    return {
      id: texte(x.id, 60), libelle: texte(x.libelle, 120), avant: Number.isFinite(avant) ? Math.min(AVANT_MAX, Math.max(0, avant)) : 0,
      responsable: (Object.keys(libellesResponsable) as ResponsableEtape[]).includes(x.responsable as ResponsableEtape) ? x.responsable as ResponsableEtape : 'directeur',
    }
  }).filter((e) => e.id && e.libelle)
}

export const decaler = (iso: string, jours: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + jours); return d.toISOString().slice(0, 10) }
// Date prévue tirée du délai type, seulement si la date visée est connue
export const prevuCalcule = (cible: string, avant: number) => (cible ? decaler(cible, -avant) : '')

export type EtatEtape = 'faite' | 'retard' | 'prevue' | 'vide'
export interface EtapeSuivie {
  id: string; libelle: string; prevu: string; calcule: boolean; fait: string; etat: EtatEtape
  qui: ResponsableEtape | null; nomQui: string; note: string; saisie: boolean // saisie : étape du modèle, modifiable
}
export interface EtatOuverture {
  genre: GenreParcours
  cible: string
  etapes: EtapeSuivie[]
  faites: number
  total: number
  retard: { libelle: string; prevu: string } | null
  prochaine: { libelle: string; prevu: string } | null
}

export const aOuvrir = (m: Magasin, jour: string) => !m.ouverture || m.ouverture > jour

// Qui porte l'étape, avec son nom quand le magasin le connaît (le repreneur tient la place du franchisé d'une reprise)
export function nomResponsable(reseau: Reseau, m: Magasin, r: ResponsableEtape, repreneur = ''): string {
  const nom = r === 'coach' ? m.coach : r === 'rr' ? m.rr?.nom : r === 'directeur' ? reseau.directeur.nom : repreneur || m.responsable?.nom
  return nom ? `${libellesResponsable[r]} : ${nom}` : libellesResponsable[r]
}

const etatDe = (jour: string, prevu: string, fait: string): EtatEtape => (fait ? 'faite' : prevu && prevu < jour ? 'retard' : prevu ? 'prevue' : 'vide')

function suivre(reseau: Reseau, m: Magasin, genre: GenreParcours, suivi: Record<string, EtapeOuverture>, cible: string, repreneur = ''): EtapeSuivie[] {
  return modeleDe(reseau, genre).map((e) => {
    const x: EtapeOuverture = suivi[e.id] ?? { prevu: '', fait: '' }
    const calcule = !x.prevu && !!cible
    const prevu = x.prevu || prevuCalcule(cible, e.avant)
    const qui = x.qui ?? e.responsable
    return { id: e.id, libelle: e.libelle, prevu, calcule, fait: x.fait, etat: etatDe(reseau.jour, prevu, x.fait), qui, nomQui: nomResponsable(reseau, m, qui, repreneur), note: x.note ?? '', saisie: true }
  })
}
const fixe = (id: string, libelle: string, prevu: string, faite: boolean): EtapeSuivie =>
  ({ id, libelle, prevu, calcule: false, fait: faite ? prevu : '', etat: faite ? 'faite' : prevu ? 'prevue' : 'vide', qui: null, nomQui: '', note: '', saisie: false })

function resumer(genre: GenreParcours, cible: string, etapes: EtapeSuivie[]): EtatOuverture {
  const enRetard = etapes.find((e) => e.etat === 'retard')
  const suivante = etapes.find((e) => e.etat !== 'faite')
  return {
    genre, cible, etapes, total: etapes.length, faites: etapes.filter((e) => e.etat === 'faite').length,
    retard: enRetard ? { libelle: enRetard.libelle, prevu: enRetard.prevu } : null,
    prochaine: suivante ? { libelle: suivante.libelle, prevu: suivante.prevu } : null,
  }
}

export function etatOuverture(reseau: Reseau, m: Magasin): EtatOuverture {
  const cible = m.ouverture && m.ouvertureConnue ? m.ouverture : ''
  const etapes = suivre(reseau, m, 'ouverture', reseau.ouvertures[m.nom]?.etapes ?? {}, cible)
  // Implantation des produits (Joseph, 26/10/2026) : mise en rayon pendant la pré-ouverture, date de la fiche du magasin
  const imp = m.exploitation.implantation
  etapes.push(fixe('implantation', 'Implantation des produits', imp, !!imp && imp <= reseau.jour))
  etapes.push(fixe('ouverture', 'Ouverture', m.ouverture, !!m.ouverture && m.ouverture <= reseau.jour))
  return resumer('ouverture', cible, etapes)
}

export function etatReprise(reseau: Reseau, m: Magasin): EtatOuverture | null {
  const r = reseau.ouvertures[m.nom]?.reprise
  if (!r) return null
  const etapes = suivre(reseau, m, 'reprise', r.etapes, r.date, r.repreneur)
  etapes.push(fixe('reprise', 'Reprise', r.date, !!r.date && r.date <= reseau.jour))
  return resumer('reprise', r.date, etapes)
}

// Une reprise reste suivie tant qu'une étape manque, puis 30 jours après sa date
export function repriseSuivie(reseau: Reseau, m: Magasin): boolean {
  const e = etatReprise(reseau, m)
  if (!e) return false
  return e.faites < e.total || !e.cible || decaler(e.cible, 30) >= reseau.jour
}

export interface ProjetMagasin { m: Magasin; e: EtatOuverture }
// Tous les projets en cours du réseau : ouvertures (sans limite de date) et reprises suivies
export function projetsDuReseau(reseau: Reseau): { ouvertures: ProjetMagasin[]; reprises: ProjetMagasin[] } {
  const parDate = (a: ProjetMagasin, b: ProjetMagasin) => (a.e.cible || '9999').localeCompare(b.e.cible || '9999') || a.m.nom.localeCompare(b.m.nom, 'fr')
  return {
    ouvertures: reseau.magasins.filter((m) => aOuvrir(m, reseau.jour)).map((m) => ({ m, e: etatOuverture(reseau, m) })).sort(parDate),
    reprises: reseau.magasins.filter((m) => repriseSuivie(reseau, m)).map((m) => ({ m, e: etatReprise(reseau, m)! })).sort(parDate),
  }
}
