// Modèle métier lisible, construit à partir des tables Supabase de l'ancienne app.
import type { Piece } from '../lib/pieces'
import type { Exploitation } from './exploitation'

export type Statut = 'avenir' | 'preouverture' | 'nouveau' | 'ouvert'

export const statutLibelle: Record<Statut, string> = {
  avenir: 'À venir',
  preouverture: 'En pré-ouverture',
  nouveau: 'Nouvelle ouverture',
  ouvert: 'Ouvert',
}

// Taille du parc dite de la même façon sur chaque écran (sprint 27, S3) : magasins ouverts (dont nouvelles ouvertures),
// puis ceux à venir (à venir et en pré-ouverture) à part
export const estOuvert = (m: { statut: Statut }) => m.statut === 'ouvert' || m.statut === 'nouveau'
export function libelleParc(magasins: { statut: Statut }[]): string {
  const ouverts = magasins.filter(estOuvert).length
  const aVenir = magasins.length - ouverts
  return `${ouverts} ouvert${ouverts > 1 ? 's' : ''}${aVenir ? ` · ${aVenir} à venir` : ''}`
}

export const statutAide: Record<Statut, string> = {
  avenir: 'Ouverture prévue, préparation pas encore commencée',
  preouverture: 'Dans les mois qui précèdent l’ouverture',
  nouveau: 'Ouvert depuis peu, accompagnement renforcé',
  ouvert: 'Magasin en activité courante',
}

// Libellé de la personne qui tient le magasin
// Pas de responsable de magasin suivi dans l'app (Joseph, 26/10/2026) : franchisés, ou associés d'un intégré
export const libelleResponsable = (m: { franchise: boolean }) => (m.franchise ? 'Franchisé' : 'Associé')

export interface Personne {
  nom: string
  telephone?: string
  email?: string
}

export interface ResponsableRegional extends Personne {
  id: string
  couleur: string
  integres: boolean // Responsable Magasins Intégrés (rôle transverse)
  naissance: string
  arrivee: string
}

export interface AffectationCoach {
  coach: string
  date: string
  note: string
}

// Forme du blason de ville (charte V and B) : ville littorale, de montagne ou dans les terres
export type Topographie = 'littoral' | 'montagne' | 'terres'
// Figure au centre du blason : un élément local (voir src/components/FiguresBlason.tsx)
export type Figure = 'voile' | 'phare' | 'ancre' | 'poisson' | 'coquillage' | 'hermine' | 'sommet' | 'sapin' | 'epi' | 'feuille'
  | 'arbre' | 'clocher' | 'chateau' | 'beffroi' | 'pont' | 'soleil' | 'lavande' | 'olivier' | 'etoile' | 'fleur'

export interface Magasin {
  nom: string
  code: string
  departement: string
  ville: string
  codePostal: string
  adresse: string
  pays: string // vide = France
  ouverture: string // AAAA-MM-JJ
  ouvertureConnue: boolean
  statut: Statut
  franchise: boolean
  telephone: string
  email: string
  coach: string
  rr: ResponsableRegional | null
  rrEnDirect: boolean
  responsable: Personne | null // franchisé (ou responsable d'un magasin intégré)
  responsableARecruter: boolean // franchisé recherché
  lat: number | null
  lon: number | null
  positionApprochee: boolean // posé au centre de son département (import Excel) ou jamais trouvé : à géolocaliser
  topographie: Topographie | '' // forme du blason de ville, choisie dans la fiche ; vide = déduite du département
  figure: Figure | '' // figure au centre du blason, choisie dans la fiche ; vide = proposée selon le département
  exploitation: Exploitation // typologie, zone de chalandise, licence, horaires… (0037)
  historiqueCoach: AffectationCoach[]
  fermeture: Fermeture | null // sortie du réseau, passée ou prévue (situations, 0033)
  travaux: Travaux | null // fermeture provisoire en cours ou à venir
  situations: Situation[] // changements de situation datés, du plus ancien au plus récent
}

// Changements de situation d'un magasin, datés, saisis par le Directeur (Joseph, 24/10/2026) : simple, pas un outil
// de développement immobilier. Une reprise par un autre franchisé se gère avec les associés (entrée, sortie, mandats) ;
// ses étapes se suivent depuis le 08/12/2026 (src/data/ouvertures.ts).
//  - travaux : fermeture provisoire (travaux, lifting…), du … au …, le magasin reste dans le réseau
//  - integre / franchise : le magasin passe intégré ou franchisé à cette date
//  - sortie : le magasin quitte le réseau (fermeture, liquidation, tombée d'enseigne, cession hors réseau)
//  - inauguration : soirée d'inauguration, souvent quelques jours après une ouverture ou une reprise (dans l'agenda)
export type TypeSituation = 'travaux' | 'integre' | 'franchise' | 'sortie' | 'inauguration'
export type TypeFermeture = 'fermeture' | 'liquidation' | 'enseigne' | 'cession'
export interface Situation { date: string; type: TypeSituation; fin?: string; sortie?: TypeFermeture; motif?: string; repreneur?: string }
export interface Fermeture { date: string; type: TypeFermeture; motif: string; repreneur: string }
export interface Travaux { debut: string; fin: string; motif: string }
export const libelleFermeture: Record<TypeFermeture, string> = { fermeture: 'Fermeture', liquidation: 'Liquidation', enseigne: 'Tombée d’enseigne', cession: 'Cession hors réseau' }
export const libelleSituation: Record<TypeSituation, string> = { travaux: 'Fermeture provisoire', integre: 'Passage en intégré', franchise: 'Passage en franchisé', sortie: 'Sortie du réseau', inauguration: 'Soirée d’inauguration' }

export interface Coach extends Personne {
  rr: ResponsableRegional | null
  fictif: boolean // poste prévu, Coach pas encore recruté
  couleur: string // couleur de sa zone sur la carte (même que dans l'ancienne app)
  arrivee: string // date d'arrivée prévue ou réelle (AAAA-MM-JJ), vide si inconnue
  naissance: string
  ville: string
  lat: number | null
  lon: number | null
  // Rattachements successifs au Responsable Régional
  historiqueRR: { rr: ResponsableRegional | null; date: string }[]
}

export interface ParametresReseau {
  prepDuration: number // mois de préparation avant ouverture
  postDuration: number // mois d'accompagnement renforcé après ouverture
  maxUnits: number // charge maximale d'un Coach
  alertThreshold: number // seuil d'attention
  poidsOuvert: number // unités pour un magasin ouvert
  poidsRenforce: number // unités pour un magasin en pré-ouverture ou ouvert depuis peu
  maxTourneeHeures: number // durée de tournée au-delà de laquelle l'app propose de soulager un Coach
  maxCoachsRR: number // nombre de Coachs au-delà duquel un Responsable Régional est surchargé
}

export interface Reseau {
  magasins: Magasin[] // magasins du réseau à la date du jour (fermés et cédés retirés)
  // Coachs et Responsables Régionaux partis (date de départ passée) : sortis des listes, fiche et historique gardés
  anciens?: { coachs: Coach[]; rrs: ResponsableRegional[] }
  fermes: Magasin[] // magasins fermés ou cédés hors réseau : sortis des listes, fiche et historique gardés
  coachs: Record<string, Personne>
  equipe: Coach[] // Coachs pilotant des magasins (hors techniciens)
  techniciens: Personne[]
  directeur: Personne & { titre: string; naissance?: string; arrivee?: string }
  personnes: Record<string, Partial<import('./personnes').FichePersonnelle>>
  visites: Visite[]
  evenements: Evenement[]
  anniversaires: Anniversaire[]
  evaluations: import('./sante').Evaluations
  grilleNineBox: import('./sante').GrilleNineBox
  notesMagasins: Record<string, NoteMagasin[]>
  preparations: Record<string, PreparationVisite> // notes de la prochaine visite, par magasin (jamais montrées au franchisé)
  ouvertures: Record<string, SuiviOuverture> // étapes des ouvertures à venir, par magasin (sprint 25, F3, migration 0035)
  objectifs?: Record<string, import('./objectifs').Objectif[]> // objectifs chiffrés par magasin (refonte vague 3, 26A, 0042)
  rituels?: import('./rituels').Rituel[] // rituels d'animation (vague 4, 33A), clé rituels d'app_config
  interlocuteursDemandes?: Record<string, string> // thème de demande → interlocuteur (vague 4, 37A), clé demandes_themes
  plans?: Record<string, import('./planAction').Priorite[]> // plan d'action par magasin (refonte vague 4, 31A, 0043)
  tempsForts?: import('./tempsForts').TempsFort[] // temps forts de l'année (vague 5, 48A), clé temps_forts d'app_config
  process?: import('./process').ReglagesProcess // qui est prévenu, porteur par défaut (0060, clé process d'app_config)
  parcoursOuverture?: import('./ouvertures').EtapeModele[] // étapes d'une ouverture réglées par le Directeur (08/12/2026)
  parcoursReprise?: import('./ouvertures').EtapeModele[] // étapes d'une reprise réglées par le Directeur (08/12/2026)
  parcoursIntegration?: import('./integration').EtapeParcours[] // étapes du parcours des nouveaux magasins (vague 5, 50A)
  equipements?: Record<string, import('./equipements').Equipement[]> // équipements mis à disposition, par magasin (rubrique equipements, 0046)
  exterieur?: Record<string, import('./marcheExterieur').PlanExterieur> // plan d'action marché extérieur, par magasin (rubrique exterieur, 0048)
  integration?: Record<string, import('./integration').SuiviIntegration> // suivi du parcours par magasin (rubrique integration, 0044)
  concurrence: Record<string, import('./concurrence').AnalyseConcurrence> // analyse de la concurrence par magasin (08/12/2026, rubrique 0038)
  reperesConcurrence?: import('./concurrence').Reperes // CA par salarié et enseignes du réseau (clé concurrence_reperes, Directeur)
  motsFranchise: Record<string, import('./motFranchise').MotFranchise[]> // mots du franchisé avant ses visites, par magasin (sprint 27, F4, 0038)
  deploiements: import('./sante').Deploiements
  chiffres: Record<string, import('./chiffres').ChiffreMois[]> // par magasin, du plus ancien au plus récent
  audits: import('./chiffres').Audits
  grilles: import('./grilles').Grilles
  pratiques: import('./bonnesPratiques').BonnePratique[]
  campagnes: import('./campagnes').Campagnes
  associes: import('./associes').Associes // par magasin
  actionsLibres: Record<string, ActionLibre[]> // par magasin
  derniereSauvegarde: string // date de la dernière sauvegarde complète téléchargée
  chiffresFermes?: boolean // 0041 : chiffres saisis à la main supprimés, la caisse seule fait foi
  seuils: import('./chiffres').SeuilsAlerte
  delaisVisite: Record<string, number> // jours sans visite avant l'alerte, par case de la nine box
  rrs: ResponsableRegional[]
  parametres: ParametresReseau
  jour: string
  chargeLe: string
  espace?: import('./espaceFranchise').EspaceFranchise // espace d'un franchisé : ses magasins seulement
}

export type TypeVisite = 'terrain' | 'hygiene' | 'excellence' | 'marge' | 'ouverture' | 'feuille' | 'appel' | 'point'
export const typesVisite: { id: TypeVisite; libelle: string; couleur: string }[] = [
  { id: 'terrain', libelle: 'Visite terrain', couleur: '#307672' },
  { id: 'hygiene', libelle: 'Audit hygiène', couleur: '#3a8f8d' },
  { id: 'excellence', libelle: 'Audit excellence', couleur: '#f8bb09' },
  { id: 'marge', libelle: 'Audit de marge', couleur: '#8a5a2b' },
  { id: 'ouverture', libelle: 'Accompagnement ouverture', couleur: '#ea6029' },
  // Revue budgétaire avec le franchisé : hors rythme de visite
  { id: 'feuille', libelle: 'Feuille de route', couleur: '#312e2e' },
  // Contacts sans visite : ne comptent pas dans le rythme de visite
  { id: 'appel', libelle: 'Appel', couleur: '#1d1d1b' },
  { id: 'point', libelle: 'Point chiffre', couleur: '#c24119' },
]
// Plusieurs participants enregistrés dans la colonne visitor, séparés par une virgule
export const SEPARATEUR_VISITEURS = ', '
export const lireVisiteurs = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
export const nomsVisiteurs = (v: { visiteurs: string[] }) => v.visiteurs.join(', ')
export const libelleTypeVisite = (t: string) => typesVisite.find((x) => x.id === t)?.libelle ?? 'Visite'

export interface Document { label: string; url: string }
// echeance : AAAA-MM-JJ (texte libre pour les plans saisis avant) ; faite : date de réalisation, vide tant qu'elle est en cours
// faitePar : qui l'a cochée faite ; pieces : photos et fichiers joints
// statut (vague 4, 32A) : en cours ou bloquée (avec sa raison) ; absent = à faire, « faite » reste à part
// priorite : priorité du plan d'action du magasin (vague 4, 31A) à laquelle la tâche se rattache
export type StatutTache = 'en_cours' | 'bloquee'
export interface ActionPlan { id?: string; action: string; porteur: string; echeance: string; faite?: string; faitePar?: string; pieces?: Piece[]; statut?: StatutTache; raison?: string; priorite?: string }
// Action ajoutée hors visite, sur un magasin (app_config, clé actions, par magasin)
// fil : tâche née dans « Équipe seule » (sa carte s'affiche dans ce fil) ; message : message d'où elle vient
// Tâche née d'une alerte du budget (fusion du 04/11/2026) : type d'alerte, année, responsable et valeur de départ
// gardés pour mesurer l'effet ; origine : numéro de l'action du pilotage reprise
export interface TacheBudget { type: string; annee: number; responsable: string; depart: { valeur: number; mois: number | null } | null; abandonnee?: boolean; origine?: number; role?: string }
// exterieur : tâche née du plan « Marché extérieur » (0049), rattachée à une cible du plan
export interface ActionLibre extends ActionPlan { id: string; creeLe: string; auteur?: string; fil?: 'equipe'; message?: number; budget?: TacheBudget; exterieur?: { cible: string; nom: string } }

export interface Visite {
  id: number | null
  groupe: string // même valeur pour une tournée de plusieurs magasins saisie en une fois
  magasin: string
  date: string
  type: string
  visiteurs: string[] // participants : Coachs, RR, Directeur
  signatureRequise: boolean
  lienSigne: string
  dateSignature: string
  documents: Document[]
  notes: string
  parties: string[] // parties du compte rendu (PARTIES), vides si non abordées
  plan: ActionPlan[]
  photos?: import('./grilles').Photo[] // rangées dans la colonne docs avec un chemin d'espace photos
  creeLe?: string // date d'enregistrement (nouveautés de l'espace franchisé)
  prevue?: boolean // planifiée, pas encore faite : ni compte rendu ni « Faite » (0017)
}

// Visite faite à ce jour : une visite planifiée ne compte qu'une fois confirmée
export const visiteFaite = (v: Visite, jour: string) => v.date <= jour && !v.prevue

// visite / appreciation (Joseph 10/11/2026) : remarque interne prise pendant une visite, avec une appréciation ;
// comme tout le journal, jamais renvoyée au franchisé (espace_franchise() ne lit pas la rubrique « notes »)
export type Appreciation = 'satisfaisante' | 'mitigee' | 'preoccupante'
// Carnet du magasin (Joseph, 24/11/2026) : notes en off de l'équipe, jamais lues par le franchisé (rubrique « notes » de
// suivi_magasins). Ton et thèmes, collègues prévenus (noms), réponses en dessous, « Clore » quand l'alerte est traitée.
export type TonNote = 'alerte' | 'surveiller' | 'positif' | 'info'
export interface ReponseNote { id: string; quand: string; texte: string; par: string; mentions?: string[] }
export interface NoteMagasin {
  id: string; date: string; texte: string; par: string; visite?: number; appreciation?: Appreciation
  ton?: TonNote; themes?: string[]; mentions?: string[]; quand?: string; reponses?: ReponseNote[]; close?: { par: string; quand: string }
  prise?: { par: string; quand: string } // « Je m'en occupe » (Joseph, 25/11/2026, carnet du réseau)
}
// Vague 7 (81A) : sujets cochés de l'ordre du jour (identifiants de sujetsProposes) et sujets libres
export interface PreparationVisite { notes: string; heure: string; par: string; maj: string; sujets?: string[]; libres?: string[] }

// Ouverture suivie par étapes (sprint 25, F3) : date prévue et date faite de chaque étape ; la dernière étape,
// l'ouverture, est la date d'ouverture du magasin
// Étapes d'une ouverture ou d'une reprise (Joseph, 08/12/2026) : réglées par le Directeur dans Paramètres (clés
// « parcours_ouverture » et « parcours_reprise » d'app_config), chacune avec un délai type en jours avant la date visée
// (rétroplanning) et un responsable par défaut. Les identifiants des cinq premières étapes d'ouverture sont gardés.
export type IdEtape = string
export interface EtapeOuverture { prevu: string; fait: string; qui?: import('./integration').ResponsableEtape; note?: string }
// Reprise par un autre franchisé : date de reprise, repreneur et étapes, rangées dans la même ligne du magasin
export interface RepriseMagasin { date: string; repreneur: string; etapes: Record<string, EtapeOuverture> }
export interface SuiviOuverture { etapes: Record<string, EtapeOuverture>; reprise?: RepriseMagasin; par: string; maj: string }

// invites : magasins invités à une réunion ou une formation (script 0025_reunions.sql) ; absent = événement sans invités
// type : event, reunion ou formation ; heure (HH:MM, heure de Paris) et html (contenu mis en forme) : script 0030_animation_reseau.sql
export type TypeEvenement = 'event' | 'reunion' | 'formation'
export interface Evenement { id: number | null; titre: string; type: string; debut: string; fin: string; notes: string; couleur: string; invites?: string[]; heure?: string; html?: string }
export const libellesTypeEvenement: Record<TypeEvenement, string> = { event: 'Événement', reunion: 'Réunion', formation: 'Formation' }
// Un événement qui invite des magasins est une réunion, sauf s'il est noté formation
export const typeEvenement = (e: Pick<Evenement, 'type' | 'invites'>): TypeEvenement => (e.type === 'formation' ? 'formation' : e.type === 'reunion' || e.invites?.length ? 'reunion' : 'event')
export interface Anniversaire { nom: string; role: string; date: string; nature: 'naissance' | 'arrivee' }
