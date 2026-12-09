import type { EtapeOuverture, Magasin, Reseau, SuiviOuverture } from './modele'
import { libellesResponsable, type ResponsableEtape } from './integration'

// Ouverture suivie par étapes (sprint 25, F3), puis rétroplanning et reprise (Joseph, 08/12/2026) : les étapes viennent
// du modèle réglé par le Directeur dans Paramètres ; chacune a un délai type (jours avant la date visée), d'où une date
// prévue calculée tant que personne ne l'a changée pour ce magasin. L'ouverture elle-même reste lue sur la fiche du magasin.
// Une reprise par un autre franchisé suit ses propres étapes jusqu'à sa date.
// Implantation des produits (Joseph, 09/12/2026) : une étape comme les autres, dans les deux parcours, jamais retirée du
// modèle ; l'ancienne date de la fiche du magasin (exploitation.implantation) sert tant que l'étape n'a pas été saisie.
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

export const ID_IMPLANTATION = 'implantation'
// Délai type proposé (hypothèse, réglable dans Paramètres) : J−10 pour une ouverture, J−3 pour une reprise
export const implantationParDefaut = (genre: GenreParcours): EtapeModele =>
  ({ id: ID_IMPLANTATION, libelle: 'Implantation des produits', avant: genre === 'ouverture' ? 10 : 3, responsable: 'coach' })
// L'implantation est toujours dans le modèle, rangée à son délai
export function avecImplantation(l: EtapeModele[], genre: GenreParcours): EtapeModele[] {
  if (l.some((e) => e.id === ID_IMPLANTATION)) return l
  return [...l, implantationParDefaut(genre)].sort((a, b) => b.avant - a.avant)
}
export const modeleDe = (reseau: Reseau, genre: GenreParcours): EtapeModele[] =>
  avecImplantation(genre === 'ouverture' ? reseau.parcoursOuverture ?? ouvertureParDefaut : reseau.parcoursReprise ?? repriseParDefaut, genre)

// Étapes enregistrées d'un magasin, avec l'ancienne date d'implantation de la fiche tant que l'étape n'a rien d'enregistré
// (date passée = faite)
export function etapesStockees(reseau: Reseau, m: Magasin, genre: GenreParcours): Record<string, EtapeOuverture> {
  const suivi = genre === 'ouverture' ? reseau.ouvertures[m.nom]?.etapes ?? {} : reseau.ouvertures[m.nom]?.reprise?.etapes ?? {}
  const imp = genre === 'ouverture' ? m.exploitation?.implantation ?? '' : ''
  if (!imp || suivi[ID_IMPLANTATION]) return suivi
  return { ...suivi, [ID_IMPLANTATION]: { prevu: imp, fait: imp <= reseau.jour ? imp : '' } }
}
// La date prévue d'une étape venue de l'ancienne date de la fiche est toujours enregistrée (sinon l'ancienne revient)
export const prevuAGarder = (m: Magasin, genre: GenreParcours, id: string) => genre === 'ouverture' && id === ID_IMPLANTATION && !!m.exploitation?.implantation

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

// Nom de la personne qui porte l'étape (le repreneur pour le franchisé d'une reprise), vide si inconnu
export function nomPorteur(reseau: Reseau, m: Magasin, r: ResponsableEtape, repreneur = ''): string {
  return (r === 'coach' ? m.coach : r === 'rr' ? m.rr?.nom : r === 'directeur' ? reseau.directeur.nom : repreneur || m.responsable?.nom) ?? ''
}

// Qui porte l'étape, avec son nom quand le magasin le connaît (le repreneur tient la place du franchisé d'une reprise)
export function nomResponsable(reseau: Reseau, m: Magasin, r: ResponsableEtape, repreneur = ''): string {
  const nom = nomPorteur(reseau, m, r, repreneur)
  return nom ? `${libellesResponsable[r]} : ${nom}` : libellesResponsable[r]
}

const etatDe = (jour: string, prevu: string, fait: string): EtatEtape => (fait ? 'faite' : prevu && prevu < jour ? 'retard' : prevu ? 'prevue' : 'vide')

function suivre(reseau: Reseau, m: Magasin, genre: GenreParcours, cible: string, repreneur = ''): EtapeSuivie[] {
  const suivi = etapesStockees(reseau, m, genre)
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
  const etapes = suivre(reseau, m, 'ouverture', cible)
  etapes.push(fixe('ouverture', 'Ouverture', m.ouverture, !!m.ouverture && m.ouverture <= reseau.jour))
  return resumer('ouverture', cible, etapes)
}

export function etatReprise(reseau: Reseau, m: Magasin): EtatOuverture | null {
  const r = reseau.ouvertures[m.nom]?.reprise
  if (!r) return null
  const etapes = suivre(reseau, m, 'reprise', r.date, r.repreneur)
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

// Étape changée (faite ou rouverte) depuis une tâche : nouveau suivi du magasin à enregistrer
export function suiviAvecEtape(reseau: Reseau, m: Magasin, genre: GenreParcours, id: string, fait: string, par: string): SuiviOuverture | null {
  const suivi = reseau.ouvertures[m.nom]
  if (genre === 'reprise' && !suivi?.reprise) return null
  const etapes = { ...etapesStockees(reseau, m, genre) }
  etapes[id] = { ...(etapes[id] ?? { prevu: '' }), fait }
  const base: SuiviOuverture = { etapes: suivi?.etapes ?? {}, ...(suivi?.reprise ? { reprise: suivi.reprise } : {}), par, maj: new Date().toISOString() }
  if (genre === 'reprise') base.reprise = { ...suivi!.reprise!, etapes }
  else base.etapes = etapes
  return base
}

// Tâches des étapes d'ouverture et de reprise (Joseph, 09/12/2026) : une étape non faite, en retard ou prévue dans les
// 30 jours, devient une tâche du magasin portée par son responsable ; une étape faite reste dans les tâches faites 30 jours.
// Une étape prévue il y a plus de 90 jours et jamais cochée n'en devient pas une (choix de Claude : au lancement, les
// étapes anciennes jamais saisies, souvent faites, ne noient pas la liste) ; elle reste en retard dans le suivi du projet.
// Rien n'est recopié : « Fait » date l'étape. Le franchisé ne voit que les étapes d'ouverture qui lui reviennent.
export const JOURS_TACHE_ETAPE = 30
export const JOURS_RETARD_MAX = 90
export interface TacheEtape { m: Magasin; genre: GenreParcours; e: EtapeSuivie; porteur: string }
export function etapesEnTache(reseau: Reseau, magasins: Set<string> | null): TacheEtape[] {
  const avant = decaler(reseau.jour, JOURS_TACHE_ETAPE)
  const apres = decaler(reseau.jour, -JOURS_TACHE_ETAPE)
  const ancien = decaler(reseau.jour, -JOURS_RETARD_MAX)
  const l: TacheEtape[] = []
  for (const m of reseau.magasins) {
    if (magasins && !magasins.has(m.nom)) continue
    const projets: EtatOuverture[] = []
    if (aOuvrir(m, reseau.jour)) projets.push(etatOuverture(reseau, m))
    if (!reseau.espace) { const r = etatReprise(reseau, m); if (r && repriseSuivie(reseau, m)) projets.push(r) }
    for (const p of projets) {
      const repreneur = p.genre === 'reprise' ? reseau.ouvertures[m.nom]?.reprise?.repreneur ?? '' : ''
      for (const e of p.etapes) {
        if (!e.saisie || !e.qui) continue
        if (reseau.espace && e.qui !== 'franchise') continue
        if (e.fait ? e.fait < apres : !e.prevu || e.prevu > avant || e.prevu < ancien) continue
        l.push({ m, genre: p.genre, e, porteur: nomPorteur(reseau, m, e.qui, repreneur) })
      }
    }
  }
  return l
}
