import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Badge from '@mui/material/Badge'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { ClotureMois, dernierMoisClos } from '../components/ClotureMois'
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined'
import ChevronLeftOutlined from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined'
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined'
import PrintOutlined from '@mui/icons-material/PrintOutlined'
import SendOutlined from '@mui/icons-material/SendOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import { useAuth } from '../auth/AuthContext'
import { peutValiderBudget } from '../auth/roles'
import { hautEntete } from '../../components/Collant'
import { AFaireFranchise } from '../components/AFaireFranchise'
import { BarreEnregistrement } from '../components/BarreEnregistrement'
import { HistoriqueBudget } from '../components/HistoriqueBudget'
import { AvecCommentaires, BoutonCommentaires, BoutonCommenter } from '../components/Commentaires'
import { AlertesEtActions } from '../components/PlanAction'
import { AtterrissageMagasin } from '../components/AtterrissageMagasin'
import { DetailCalcul } from '../components/DetailCalcul'
import { VersionsBudget } from '../components/VersionsBudget'
import { CompteResultatMois } from '../components/CompteResultatMois'
import { CopieHypotheses } from '../components/CopieHypotheses'
import { ANCRES_QUESTIONS, QuestionsCalendrier } from '../components/QuestionsCalendrier'
import { EtatVide } from '../components/EtatVide'
import { Panne } from '../components/Panne'
import { EquipeMagasin } from '../components/EquipeMagasin'
import { FraisBudget } from '../components/FraisBudget'
import { FraisMagasin } from '../components/FraisMagasin'
import { useGarde, useSaisieEnCours } from '../components/GardeSaisie'
import { PastilleStatut } from '../components/PastilleStatut'
import { ComparaisonMagasin } from '../components/ComparaisonMagasin'
import { QuadrimestresMagasin } from '../components/QuadrimestresMagasin'
import { ReelAnnee } from '../components/ReelAnnee'
import { poidsValides, SaisonnaliteMagasin } from '../components/SaisonnaliteMagasin'
import { StockMagasin } from '../components/StockMagasin'
import { PersonnelMois } from '../components/PersonnelMois'
import { SuiviBudget } from '../components/SuiviBudget'
import { TravauxMagasin } from '../components/TravauxMagasin'
import { BaseCAMagasin } from '../components/BaseCAMagasin'
import { EvenementsMagasin } from '../components/EvenementsMagasin'
import { EvenementsGardes } from '../components/EvenementsGardes'
import { AchatsMagasin, CapaciteAutofinancement, FinancementsMagasin } from '../components/InvestissementsMagasin'
import { PretsMagasin } from '../components/PretsMagasin'
import { pretsDeLAnnee, pretsDeuxAnnees, pretsValides } from '../moteur/financement'
import { etatCalendrier, etatInvestissements, QUESTIONS_CALENDRIER, QUESTIONS_INVESTISSEMENTS } from '../moteur/questions'
import { TresorerieBudget } from '../components/TresorerieBudget'
import { TresorerieDepart } from '../components/TresorerieDepart'
import { EconomieFranchise } from '../components/EconomieFranchise'
import { FamillesReseau } from '../components/FamillesReseau'
import { SyntheseMagasin } from '../components/SyntheseMagasin'
import { Effet, HypotheseCle, HypothesesUnivers, TableauHypotheses } from '../components/HypothesesUnivers'
import { HypothesesCartes } from '../components/HypothesesCartes'
import { RevueChangements } from '../components/RevueChangements'
import { SimulateurObjectif } from '../components/ObjectifEbe'
import type { AjoutBudget } from '../components/Simulateurs'
import { Simulateurs } from '../components/SimulateursDifferes'
import { economieFranchise } from '../moteur/economie'
import { changementsCibles, changementsParTheme, effetsChangements, pointsAvantValidation, themeDeCle, type ThemeAccord } from '../moteur/changements'
import { marquesEtapes } from '../moteur/campagne'
import { tresorerieDepartEstimee } from '../moteur/reprise'
import { ResultatDirect } from '../components/ResultatDirect'
import { PanneauImpact } from '../components/PanneauImpact'
import { impactBudget, libelleDernier, suivreDernier, tauxSurCA } from '../moteur/impact'
import { AccordTheme } from '../components/AccordTheme'
import {
  anneeBudget, avecEquipeEtFrais, changerStatut, chargerBudgets, envoyerAuSiege, chargerParametres, chargerReel, enregistrerAjustements, hypothesesDe, niveauxDe, parametresDuBudget, statutLibelle, valeursSansCible, type LigneMagasin,
} from '../data/pilotage'
import { useChargement } from '../data/useChargement'
import { nombreChangements, reelEnRetard } from '../lib/aFaire'
import { feuillesBudget } from '../lib/exports'
import { lienMagasin, milliers, MOIS_LONGS, taux } from '../lib/format'
import { styleSousNavigation } from '../../components/Onglets'
import { ESPACES, PARTIE_PAR_DEFAUT, espaceDe, estTheme, etapeDe, libelleEspace, partieConnue, partieDe, partiesDe, sectionDe, THEMES, type Espace } from '../lib/navigation'
import { classeur, nomFichier, telecharger } from '../lib/xlsx'
import { syntheseReel } from '../moteur/reel'
import { calculerBudget, effetTravaux } from '../moteur/budget'
import { campagneDe } from '../moteur/campagne'
import { compteResultat } from '../moteur/compteResultat'
import { grilleDe } from '../moteur/parametres'
import { parametresSimulateurs } from '../moteur/simulateurs'
import { reglesDe } from '../moteur/regles'
import { pointsAttention } from '../moteur/attention'
import { PointsAttention } from '../components/PointsAttention'
import { ExplicationsEcarts } from '../components/CausesEcarts'
import Chip from '@mui/material/Chip'
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined'
import { tresorerieBudget } from '../moteur/tresorerie'
import { copieParThemes, ecarts, ecrireCible, valeurHeritee, type Cibles, type ThemeCopie } from '../moteur/cibles'
import { trancheMillesime } from '../moteur/projection'
import { annees, anneeSuivi } from '../data/annees'
import { anneesDeSaisie } from '../moteur/annees'


// Onglet avec une pastille quand il manque quelque chose ; le détail est lu par les lecteurs d'écran
function LibelleOnglet({ texte, manque, detail, marque }: { texte: string; manque: boolean; detail: string; marque?: string }) {
  return (
    <Box component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.3 }}>
      <Badge variant="dot" color="warning" invisible={!manque} sx={{ '& .MuiBadge-dot': { right: -6, top: 2 } }}>
        {texte}{manque && <Box component="span" sx={visuellementCache}> ({detail})</Box>}
      </Badge>
      {marque && <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 600, opacity: 0.8 }}>{marque}</Box>}
    </Box>
  )
}
// Lot 36 : la fiche se découpe en parties rangées dans trois espaces (Données, Budget, Suivi), voir lib/navigation

// Pastille de l'onglet d'un espace : ce qui manque dans une de ses pages
const ESPACE_MANQUES: Record<Espace, string[]> = { suivi: ['atterrissage'], budget: ['budget'], donnees: ['reel', 'frais'] }

const visuellementCache = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const

type Message = { gravite: 'success' | 'error' | 'warning'; texte: string; details?: string[] }

// Fusion avec l'app réseau : le budget et le suivi d'un magasin sont l'onglet « Budget » de sa fiche ; la partie
// affichée est dans l'adresse (?vue=budget&partie=…). La fiche porte déjà le nom du magasin et son fil d'Ariane.
// Refonte (Joseph, 09/11/2026, 3A) : dans la fiche du magasin, mode « chiffres » (suivi, santé et saisies, onglet Chiffres)
// ou « budget » (étapes du budget, onglet Budget) ; sans mode (espace du contrôle de gestion), les trois espaces en onglets.
// sante : santé, leviers et chiffres du réseau, fournis par la fiche, affichés dans la puce « Santé et leviers »
// Joseph (14/11/2026) : mode « simulateurs », onglet Simulateurs de la fiche, au même niveau que Chiffres et Budget
export function Magasin({ nom, mode, sante, santeLibelle = 'Santé et leviers' }: { nom: string; mode?: 'chiffres' | 'budget' | 'simulateurs' | 'evenements'; sante?: ReactNode; santeLibelle?: string }) {
  const [params, setParams] = useSearchParams()
  const partieUrl = params.get('partie') ?? undefined
  const location = useLocation()
  const navigate = useNavigate()
  // Panneau Impact (03/11/2026) : à droite dès que l'écran laisse la place au tableau des hypothèses à côté
  const impactACoteCartes = useMediaQuery('(min-width:1280px)')
  // Joseph (10/11/2026) : le panneau à droite (vague 2, 13B) obligeait à faire défiler les tableaux vers la droite et
  // l'Équipe s'ouvrait autrement. Chaque carte ouvre désormais son détail sur toute la largeur, comme l'Équipe, et
  // l'Impact y passe en bande collante en haut : les tableaux de saisie gardent toute la largeur de la page.
  const impactEnBandeau = useMediaQuery('(min-width:1024px)')
  // Refonte vague 2 (11A) : sur PC, statut et étapes du budget sur une seule ligne
  const etapesEnLigne = useMediaQuery('(min-width:1360px)')
  const { profil } = useAuth()
  const annee = anneeBudget()
  const { donnees, erreur, chargement, recharger } = useChargement(
    () => Promise.all([chargerBudgets(annee), chargerParametres(annee), chargerParametres(anneeSuivi())])
      .then(([d, p, pN]) => ({ d, parametres: p.parametres, parametresN: pN.parametres })), [nom, annee])
  const [brouillon, setBrouillon] = useState<Cibles>({})
  // Une confirmation peut suivre le changement d'onglet (Chiffres vers Budget), qui recrée cette page
  const [message, setMessage] = useState<Message | null>(() => {
    const texte = (location.state as { confirmation?: string } | null)?.confirmation
    return texte ? { gravite: 'success', texte } : null
  })
  const [occupe, setOccupe] = useState(false)
  const [copie, setCopie] = useState(false)
  const [cibleActions, setCibleActions] = useState<HTMLElement | null>(null) // Fiche de visite à côté de « Clôturer » (23/11/2026)
  // Vague 6 (74A) : points d'attention encore sans justification, qui retiennent l'envoi au siège
  const [bloquants, setBloquants] = useState(0)
  // Action préparée depuis les leviers commerciaux de la synthèse (lot 28) : le plan d'action s'ouvre pré-rempli
  const [proposition, setProposition] = useState<{ intitule: string; n: number } | null>(null)
  // Budget de l'an prochain, réel de l'année en cours et de la précédente
  const anneeEnCours = anneeSuivi()
  // Lot 36 : la partie affichée vient de l'adresse ; un ancien lien (sans partie, ou par l'état « onglet ») est réécrit
  const etatLien = location.state as { onglet?: string; section?: string } | null
  const defaut = mode === 'budget' ? 'budget' : mode === 'simulateurs' ? 'simulateurs' : 'synthese'
  const voulu = partieUrl ?? etatLien?.onglet ?? defaut
  const onglet = mode === 'simulateurs' ? 'simulateurs' : partieConnue(voulu) && voulu !== 'simulateurs' && (voulu !== 'sante' || !!sante) ? partieDe(voulu) : defaut
  useEffect(() => {
    if (mode === 'evenements' || mode === 'simulateurs' || partieUrl === onglet) return
    const { onglet: _o, ...reste } = etatLien ?? {}
    navigate(lienMagasin(nom, onglet), { replace: true, state: { ...reste, section: sectionDe(voulu) ?? undefined } })
  }, [partieUrl, onglet, nom]) // eslint-disable-line react-hooks/exhaustive-deps
  // Partie regroupée demandée (« calendrier », « plan »…) : la page défile jusqu'à elle une fois affichée
  const [section, setSection] = useState<string | null>(etatLien?.section ?? null)
  useEffect(() => { if (etatLien?.section) setSection(etatLien.section) }, [etatLien?.section])
  useEffect(() => {
    if (!section) return
    const t = window.setTimeout(() => { document.getElementById(`partie-${section}`)?.scrollIntoView({ block: 'start' }); setSection(null) }, 50)
    return () => window.clearTimeout(t)
  }, [section, onglet])
  const [anneeReel, setAnneeReel] = useState(anneeEnCours)
  const [anneeQuadri, setAnneeQuadri] = useState(anneeEnCours)

  const ligne = donnees?.d.magasins.find((l) => l.magasin === nom) ?? null
  // Le brouillon est repris du magasin une fois chargé : avant, aucune saisie n'est « en cours » (pas de garde intempestive)
  const [brouillonDe, setBrouillonDe] = useState<object | null>(null)
  // Un prêt enregistré recharge le magasin sans perdre les ajustements en cours du budget
  const garderBrouillon = useRef<Cibles | null>(null)
  useEffect(() => {
    const garde = garderBrouillon.current
    garderBrouillon.current = null
    setBrouillon(garde ?? ligne?.ajustements ?? {}); setBrouillonDe(ligne)
  }, [ligne])
  const rechargerEnGardant = () => { garderBrouillon.current = brouillon; recharger() }
  useSaisieEnCours(!!ligne && brouillonDe === ligne && JSON.stringify(brouillon) !== JSON.stringify(ligne.ajustements))
  // Panneau Impact : les hypothèses telles qu'avant le dernier changement (moteur : suivreDernier)
  const [avantDernier, setAvantDernier] = useState<Cibles | null>(null)
  const brouillonPrecedent = useRef<Cibles>(brouillon)
  useEffect(() => {
    const precedent = brouillonPrecedent.current, enregistre = ligne?.ajustements ?? {}
    setAvantDernier((a) => suivreDernier(a, precedent, brouillon, enregistre))
    brouillonPrecedent.current = brouillon
  }, [brouillon]) // eslint-disable-line react-hooks/exhaustive-deps
  const garde = useGarde()
  // Réel de l'année : pastille de l'onglet si le dernier mois terminé manque (gardé en mémoire pour les onglets Réel et Atterrissage)
  const reel = useChargement(() => chargerReel(nom, anneeEnCours), [nom, anneeEnCours])
  // Lot 38 (D2) : statut du budget de l'année en cours, affiché dans l'en-tête du Suivi
  const budgetsN = useChargement(() => chargerBudgets(anneeEnCours), [anneeEnCours])
  // Magasins de la liste d'où l'on vient (filtres compris), pour passer au précédent ou au suivant

  const directeur = profil?.role === 'directeur'
  // Joseph, 29/10/2026 : le budget est validé par le RR (ses magasins) ou par le Directeur
  const peutValider = peutValiderBudget(profil)
  const peutSaisir = !!profil && profil.role !== 'aucun'
  const franchise = profil?.role === 'franchise'
  // Dans la fiche du magasin de l'app réseau : ni fil d'Ariane ni précédent et suivant, la fiche les porte
  const retour = null

  // Quitter le budget sans enregistrer (la garde a demandé confirmation) : on repart des ajustements enregistrés
  const espaceAffiche = espaceDe(onglet)
  useEffect(() => { if (espaceAffiche !== 'budget' && ligne) setBrouillon(ligne.ajustements) }, [espaceAffiche]) // eslint-disable-line react-hooks/exhaustive-deps
  // Lot 43 (Joseph, 03/11/2026) : l'état de chaque étape du budget, lu dans les onglets sans ouvrir l'étape
  const modifieMenu = !!ligne && brouillonDe === ligne && JSON.stringify(brouillon) !== JSON.stringify(ligne.ajustements)
  const marquesMenu: Record<string, string> = ligne ? marquesEtapes({
    statut: ligne.statut, propose: !!ligne.base, modifie: modifieMenu, role: profil?.role ?? 'aucun',
    changements: ligne.statut === 'propose' ? changementsCibles(ligne.siege ?? {}, ligne.ajustements).length : 0,
  }) : {}

  if (chargement && !donnees) return <Box>{retour}<Skeleton variant="rounded" height={160} /></Box>
  // Onglet Chiffres de la fiche : la santé du magasin (données du réseau) reste lisible même si le suivi financier ne se charge pas
  if (erreur) return <Box>{retour}<Panne quoi="Les chiffres du magasin" recharger={recharger} />{mode === 'chiffres' && sante && <Box sx={{ mt: 3 }}>{sante}</Box>}</Box>
  if (!donnees || !ligne) {
    // 303 (Joseph, 18/11/2026) : dans la fiche, le magasin est forcément dans le périmètre ; il n'a simplement pas encore de chiffres ici
    if (mode) return <Box>{retour}<EtatVide titre="Pas encore de chiffres pour ce magasin" texte="Le suivi et le budget apparaissent dès que sa caisse est importée ou que son budget est proposé." />{mode === 'chiffres' && sante && <Box sx={{ mt: 3 }}>{sante}</Box>}</Box>
    return <Box>{retour}<EtatVide titre="Ce magasin n’est pas dans ton périmètre" texte="Il n’apparaît pas parmi les magasins rattachés à ton compte. Reviens à la liste pour choisir un de tes magasins." /></Box>
  }

  const { d } = donnees
  // Lot 38 : un budget validé se calcule avec les paramètres réseau du jour de sa validation
  const parametres = parametresDuBudget(ligne, donnees.parametres)
  const resolu = hypothesesDe(ligne, d, brouillon)
  const b = resolu ? calculerBudget(resolu.hypotheses, parametres) : null
  const modifie = JSON.stringify(brouillon) !== JSON.stringify(ligne.ajustements)
  const peutAjuster = (directeur || profil?.role === 'franchise') && !profil?.apercu && !!ligne.base && ligne.statut !== 'valide'
  // Joseph (29/12/2026, migration 0066) : sans proposition du siège, le franchisé construit son budget depuis l'atterrissage
  const peutConstruire = franchise && !profil?.apercu && !ligne.base && ligne.statut !== 'valide' && annees().campagne
  const nbEcarts = resolu ? ecarts(resolu.provenance).length : 0
  // Lot 35 : frais du budget à partir des frais de l'année en cours ; inflation des frais pour les lignes sans choix
  const baseFrais = ligne.base ? avecEquipeEtFrais(ligne.base, d.equipes[ligne.magasin], d.frais[ligne.magasin], d.comptes?.[ligne.magasin], d.prets?.[ligne.magasin]) : null
  const inflation = resolu?.provenance.find((x) => x.cle === 'inflationFrais')?.valeur ?? 0
  const enregistrable = poidsValides(brouillon.poidsMois)
  // Lot 42 (proposition 5) : sans trésorerie au 1er janvier saisie, celle estimée depuis les comptes de l'année
  const estimee = ligne.statut === 'valide' && ligne.figees ? ligne.figees.departEstime ?? null
    : baseFrais ? tresorerieDepartEstimee(baseFrais, d.comptes?.[ligne.magasin], parametres) : null
  const departDe = (c: Cibles) => c.tresorerieDepart ?? estimee?.montant ?? 0
  // EBE du budget avec une hypothèse changée (objectif d'EBE, effet de la hausse des salaires et de l'inflation des frais)
  const ebeAvec = (cle: string, x: number) => { const h = hypothesesDe(ligne, d, ecrireCible(brouillon, cle, x)); return h ? calculerBudget(h.hypotheses, parametres).ebe : 0 }
  // Effet des travaux : même budget sans eux
  const tresorerie = b && resolu ? tresorerieBudget(b, resolu.hypotheses, parametres, parametres.tresorerie, departDe(brouillon)) : null
  // Lot 42 (proposition 4) : EBE de la proposition du siège, pour lire l'écart en direct
  const auSiege = ligne.base ? hypothesesDe(ligne, d, ligne.siege ?? {}) : null
  const bSiege = auSiege ? calculerBudget(auSiege.hypotheses, parametres) : null
  const ebeSiege = bSiege ? bSiege.ebe : null
  const tresoSiege = bSiege && auSiege ? tresorerieBudget(bSiege, auSiege.hypotheses, parametres, parametres.tresorerie, departDe(ligne.siege ?? {})) : null
  const attention = b && ligne.base ? pointsAttention({ budget: b, pointBas: tresorerie?.pointBas ?? null, tauxMargeSiege: bSiege && ligne.siege ? bSiege.tauxMarge : null, regles: reglesDe(parametres) }, MOIS_LONGS) : []
  const sansTravaux = resolu?.hypotheses.travaux ? calculerBudget({ ...resolu.hypotheses, travaux: undefined }, parametres) : null
  // Lot 42 (proposition 3) : copie thème par thème vers les magasins dont le budget est proposé ou en discussion
  const groupesNoms = new Map(d.groupes.map((g) => [g.id, g.nom]))
  const destinations = d.magasins.filter((l) => l.magasin !== ligne.magasin && l.base && (l.statut === 'propose' || l.statut === 'en_discussion'))
  const copieVers = (cible: LigneMagasin, themes: ThemeCopie[]) => copieParThemes(ligne.ajustements, cible.ajustements, themes)
  const ebeCopie = (nom: string, themes: ThemeCopie[]) => {
    const cible = destinations.find((l) => l.magasin === nom)
    if (!cible) return null
    const p = parametresDuBudget(cible, donnees.parametres)
    const avant = hypothesesDe(cible, d), apres = hypothesesDe(cible, d, copieVers(cible, themes))
    return avant && apres ? { avant: calculerBudget(avant.hypotheses, p).ebe, apres: calculerBudget(apres.hypotheses, p).ebe } : null
  }
  const copier = (vers: string[], themes: ThemeCopie[]) => void agir(async () => {
    for (const nom of vers) {
      const cible = destinations.find((l) => l.magasin === nom)
      if (!cible) continue
      const ajustements = copieVers(cible, themes)
      const h = hypothesesDe(cible, d, ajustements)
      if (h) await enregistrerAjustements(nom, annee, ajustements, h.hypotheses)
    }
    setCopie(false)
  }, vers.length > 1 ? `Hypothèses copiées vers ${vers.length} magasins.` : `Hypothèses copiées vers ${vers[0]}.`)

  // Simulateurs (choix 126) : une soirée ou un investissement ajouté au budget, à la suite de ce qui y est déjà
  const mettreAuBudget = async (ajout: AjoutBudget) => {
    if (!resolu) return
    const h0 = resolu.hypotheses
    const c: Cibles = { ...ligne.ajustements }
    if (ajout.tempsForts) c.tempsForts = [...(h0.tempsForts ?? []), ...ajout.tempsForts]
    if (ajout.investissements) c.investissements = [...(h0.investissements ?? []), ...ajout.investissements]
    if (ajout.emprunts) c.emprunts = [...(h0.emprunts ?? []), ...ajout.emprunts]
    if (ajout.ajustementsCA) c.ajustementsCA = [...(h0.ajustementsCA ?? []), ...ajout.ajustementsCA]
    const h = hypothesesDe(ligne, d, c)
    if (!h) throw new Error('budget')
    await enregistrerAjustements(ligne.magasin, annee, c, h.hypotheses)
    recharger()
  }

  // Joseph (11/12/2026) : les événements gardés depuis les simulateurs ont leur onglet dans la fiche ; « Simuler un
  // événement » y ouvre le simulateur sans quitter la fiche (partie « simuler »), un bouton ramène à la liste
  if (mode === 'evenements') {
    if (partieUrl !== 'simuler') return <EvenementsGardes key={ligne.magasin} magasin={ligne.magasin} parametres={parametres} />
    const versListe = () => setParams((x) => { const n = new URLSearchParams(x); n.delete('partie'); n.delete('sim'); return n })
    return (
      <Stack spacing={2}>
        <Box><Button startIcon={<ArrowBack />} onClick={versListe} className="pas-a-l-impression" sx={{ minHeight: 48 }}>Retour aux événements</Button></Box>
        <Simulateurs key={`simulateurs-${ligne.magasin}`} magasin={ligne.magasin} budget={b} hypotheses={resolu?.hypotheses ?? null} parametres={parametres}
          depart={departDe(ligne.ajustements)} peutGarder={!!profil && profil.role !== 'aucun' && !profil.apercu}
          budgetValide={ligne.statut === 'valide'} mettreAuBudget={peutAjuster && resolu ? mettreAuBudget : null} />
      </Stack>
    )
  }

  // Export du budget tel qu'à l'écran, ajustements en cours compris
  const exporter = () => {
    if (!b || !resolu) return
    const statut = `${ligne.statut ? statutLibelle[ligne.statut] : 'Pas encore proposé'}${modifie ? ', ajustements non enregistrés' : ''}`
    telecharger(nomFichier(`Budget ${annee} - ${ligne.magasin}`),
      classeur(feuillesBudget({ magasin: ligne.magasin, annee, statut, lignes: compteResultat(b, resolu.hypotheses, parametres), familles: b.familles, flux: b.flux, tresorerie })))
  }

  const agir = async (action: () => Promise<void>, reussite: string) => {
    setOccupe(true)
    setMessage(null)
    try {
      await action()
      setMessage({ gravite: 'success', texte: reussite })
      recharger()
    } catch {
      setMessage({ gravite: 'error', texte: 'L’enregistrement n’a pas abouti. Vérifie ta connexion, puis réessaie.' })
    } finally {
      setOccupe(false)
    }
  }


  // Lot 36 : l'espace de la partie affichée ; aller à une partie = changer d'adresse, en gardant la liste d'où l'on vient
  const espace = espaceDe(onglet)
  const aller = (o: string, confirmation?: string) => {
    const { onglet: _o, section: _s, confirmation: _c, ...reste } = (location.state ?? {}) as Record<string, unknown>
    navigate(lienMagasin(ligne.magasin, partieDe(o)), { state: confirmation ? { ...reste, confirmation } : reste })
    setSection(sectionDe(o))
  }
  const reelRetard = !!reel.donnees && reelEnRetard(syntheseReel(reel.donnees.lignes, reel.donnees.tickets).moisRenseignes)
  const manques: Record<string, { detail: string } | undefined> = {
    reel: reelRetard ? { detail: 'en retard' } : undefined,
    frais: !d.frais[ligne.magasin]?.length ? { detail: 'à renseigner' } : undefined,
    budget: !d.equipes[ligne.magasin]?.length && !d.comptes?.[ligne.magasin]?.quadrimestres.length ? { detail: 'équipe à renseigner' } : undefined,
    atterrissage: directeur && !ligne.statut ? { detail: 'budget à proposer' } : peutConstruire ? { detail: 'budget à construire' } : undefined,
  }
  const anneesPassees = [...annees().aClore, ...annees().passees]
  const parties = [...partiesDe(espace, anneeEnCours), ...(espace === 'suivi' && anneesPassees.length ? [{ cle: 'passees', libelle: 'Années passées' }] : [])]
  // Budget : la partie affichée ; les autres parties du budget restent dans la page pour l'impression
  const partie = (cle: string) => (onglet === partieDe(cle) ? undefined : 'partie-cachee')
  // Lot 37 : un thème des hypothèses (ventes, calendrier, équipe, frais, trésorerie) s'ouvre depuis sa carte
  const themeOuvert = estTheme(onglet) ? THEMES.find((t) => t.cle === onglet)! : null
  const bandeauImpact = !!themeOuvert && impactEnBandeau
  const impactACote = !themeOuvert && impactACoteCartes
  const communHypotheses = ligne.base ? {
    cibles: brouillon, auDessus: niveauxDe(ligne, d).slice(0, -1), valeursBase: valeursSansCible(ligne.base), onChange: setBrouillon, lectureSeule: !peutAjuster,
  } : null

  // Effet des changements non enregistrés, face au budget enregistré
  const enregistre = hypothesesDe(ligne, d, ligne.ajustements)
  const bAvant = enregistre ? calculerBudget(enregistre.hypotheses, parametres) : null
  const tresoAvant = bAvant && enregistre ? tresorerieBudget(bAvant, enregistre.hypotheses, parametres, parametres.tresorerie, departDe(ligne.ajustements)) : null
  const anneeChoix = (valeur: number, choisir: (v: number) => void, libelle: string) => (
    <ToggleButtonGroup exclusive size="small" value={valeur} onChange={(_, v: number | null) => v && choisir(v)} aria-label={libelle}>
      {anneesDeSaisie(annees()).map((a) => <ToggleButton key={a} value={a} sx={{ minHeight: 48, minWidth: 72 }}>{a}</ToggleButton>)}
    </ToggleButtonGroup>
  )
  const enregistrer = () => resolu && void agir(() => enregistrerAjustements(ligne.magasin, annee, brouillon, resolu.hypotheses),
    franchise ? 'Ajustements enregistrés. Envoie-les au siège quand ils sont prêts (étape 3).' : 'Ajustements enregistrés.')

  // Lot 41 (proposition 3) : ce que le magasin a changé par rapport au siège, avec l'effet de chaque changement sur l'EBE
  const nomsFrais = Object.fromEntries((baseFrais?.frais ?? []).map((f) => [f.code, f.libelle]))
  const revue = onglet === 'echanges' && ligne.base && ligne.statut !== 'valide' ? (() => {
    const siege = ligne.siege ?? {}
    const ebe = (c: typeof brouillon) => { const h = hypothesesDe(ligne, d, c); return h ? calculerBudget(h.hypotheses, parametres).ebe : 0 }
    const r = effetsChangements(siege, brouillon, changementsCibles(siege, brouillon, nomsFrais), ebe)
    return { ...r, themes: changementsParTheme(siege, r.effets, ebe) }
  })() : null
  const envoyer = () => resolu && void agir(async () => {
    if (modifie) await enregistrerAjustements(ligne.magasin, annee, brouillon, resolu.hypotheses)
    await envoyerAuSiege(ligne.magasin, annee)
  }, 'Budget envoyé au siège : il est en discussion.')
  const boutonValider = peutValider && ligne.base && ligne.statut !== 'valide' ? (
    <Button variant="contained" color="success" startIcon={<CheckCircleOutlined />} disabled={occupe || !enregistrable} sx={{ minHeight: 48 }}
      onClick={() => resolu && void agir(async () => {
        if (modifie) await enregistrerAjustements(ligne.magasin, annee, brouillon, resolu.hypotheses)
        // Lot 42 : la trésorerie estimée est figée avec le budget (le RR ne touche pas aux ajustements)
        await changerStatut(ligne.magasin, annee, 'valide', brouillon.tresorerieDepart === undefined && estimee ? { ...resolu.hypotheses, departEstime: estimee } : resolu.hypotheses)
      }, `Budget ${annee} validé.`)}>
      Valider le budget
    </Button>
  ) : null
  // Lot 42 (proposition 6) : « D'accord » thème par thème, pour le franchisé qui peut encore ajuster
  const themesChanges = new Set(changementsCibles(ligne.siege ?? {}, brouillon).map((c) => themeDeCle(c.cle)))
  const accordTheme = franchise && peutAjuster ? (theme: ThemeAccord, nom: string) => (
    <AccordTheme nom={nom} change={themesChanges.has(theme)} accepte={(brouillon.accords ?? []).includes(theme)}
      onChange={(oui) => setBrouillon((c) => {
        const l = (c.accords ?? []).filter((t) => t !== theme)
        const accords = oui ? [...l, theme] : l
        const { accords: _, ...reste } = c
        return accords.length ? { ...reste, accords } : reste
      })} />
  ) : null
  const alerteMessage = message ? (
    <Alert severity={message.gravite} onClose={() => setMessage(null)} closeText="Fermer" slotProps={{ closeButton: { sx: { width: 48, height: 48 } } }}>
          {message.texte}
          {message.details?.length ? <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{message.details.map((t) => <li key={t}>{t}</li>)}</Box> : null}
        </Alert>
  ) : null
  // Panneau Impact (Joseph, 03/11/2026) : sur l'étape Construire et ses thèmes, il remplace la barre d'enregistrement
  const avecImpact = espace === 'budget' && !!b && !!ligne.base && (onglet === 'budget' || estTheme(onglet))
  const barreBudget = espace === 'budget' && peutAjuster && modifie && b && !avecImpact ? (
    <BarreEnregistrement
          changements={nombreChangements(ligne.ajustements, brouillon)} occupe={occupe} desactive={!enregistrable}
          libelle="Enregistrer les ajustements" onAnnuler={() => setBrouillon(ligne.ajustements)} onEnregistrer={enregistrer}
          avertissement={enregistrable ? undefined : 'La saisonnalité doit faire 100 %.'}
          effets={bAvant ? [
            { libelle: 'CA', avant: milliers(bAvant.ca), apres: milliers(b.ca) },
            { libelle: 'EBE', avant: milliers(bAvant.ebe), apres: milliers(b.ebe) },
            ...(tresoAvant && tresorerie ? [{ libelle: 'Trésorerie fin décembre', avant: milliers(tresoAvant.fin), apres: milliers(tresorerie.fin) }] : []),
          ] : []}
        />
  ) : null

  const avantH = avecImpact && avantDernier && peutAjuster ? hypothesesDe(ligne, d, avantDernier) : null
  const bDernier = avantH ? calculerBudget(avantH.hypotheses, parametres) : null
  const panneau = avecImpact && b && bAvant ? (
    <PanneauImpact
      key={`impact-${ligne.magasin}`} cote={impactACote} bandeau={bandeauImpact}
      enregistre={impactBudget(b, bAvant, tresorerie, tresoAvant)}
      siege={bSiege ? impactBudget(b, bSiege, tresorerie, tresoSiege) : null}
      referenceParDefaut={peutAjuster ? 'enregistre' : 'siege'}
      dernier={bDernier && avantDernier ? { libelle: libelleDernier(avantDernier, brouillon, nomsFrais), ca: b.ca - bDernier.ca, ebe: b.ebe - bDernier.ebe } : null}
      onAnnulerDernier={avantDernier ? () => setBrouillon(avantDernier) : undefined}
      changements={peutAjuster && modifie ? nombreChangements(ligne.ajustements, brouillon) : 0}
      onAnnuler={() => setBrouillon(ligne.ajustements)} onEnregistrer={peutAjuster ? enregistrer : undefined}
      occupe={occupe} desactive={!enregistrable} avertissement={enregistrable ? undefined : 'La saisonnalité doit faire 100 %.'}
      infos={{ ca: <DetailCalcul quoi="ca" budget={b} annee={annee} />, marge: <DetailCalcul quoi="marge" budget={b} annee={annee} />, ebe: <DetailCalcul quoi="ebe" budget={b} annee={annee} /> }}
    />
  ) : null


  // Lot 38 (D1) : passer d'une étape du budget à la suivante sans remonter en haut de page
  // Lot 43 : du point de départ aussi (la trésorerie au 1er janvier y est un ajustement) ; seules les parts de l'année
  // saisies au point de départ, et la fiche de l'équipe, demandent confirmation
  const allerEtape = (cle: string) => garde(() => aller(cle), espace === 'budget' && onglet !== 'equipe')
  const iEtape = espace === 'budget' && !themeOuvert ? parties.findIndex((x) => x.cle === etapeDe(onglet)) : -1
  const etapeAvant = iEtape > 0 ? parties[iEtape - 1] : null
  const etapeApres = iEtape >= 0 && iEtape < parties.length - 1 ? parties[iEtape + 1] : null
  const sansNumero = (t: string) => t.replace(/^\d · /, '')
  const piedEtapes = iEtape >= 0 ? (
    <Box component="nav" aria-label="Étape précédente ou suivante" className="pas-a-l-impression" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 4, pt: 2, borderTop: 1, borderColor: 'divider' }}>
      {etapeAvant && (
        <Button variant="text" startIcon={<ChevronLeftOutlined />} onClick={() => allerEtape(etapeAvant.cle)} sx={{ minHeight: 48 }}>{sansNumero(etapeAvant.libelle)}</Button>
      )}
      <Box sx={{ flex: 1 }} />
      <Typography variant="body2" color="text.secondary">Étape {iEtape + 1} sur {parties.length}</Typography>
      {etapeApres && (
        <Button variant="contained" endIcon={<ChevronRightOutlined />} onClick={() => allerEtape(etapeApres.cle)} sx={{ minHeight: 48 }}>
          Étape suivante : {sansNumero(etapeApres.libelle)}
        </Button>
      )}
    </Box>
  ) : null
  // Lot 38 (D2) : statut du budget de l'espace affiché (budget en préparation, ou budget de l'année suivie) et actions
  const ligneN = budgetsN.donnees?.magasins.find((l) => l.magasin === ligne.magasin)
  const statutEntete = espace === 'budget' ? { annee, statut: ligne.statut }
    : espace === 'suivi' && ligneN ? { annee: anneeEnCours, statut: ligneN.statut } : null
  const actionsEntete = espace === 'budget' && b ? (
    <Stack direction="row" useFlexGap spacing={1} className="pas-a-l-impression" aria-label="Exporter ou imprimer le budget">
      {/* Joseph (09/11/2026) : en pictos, pour tenir sur la ligne des onglets */}
      <Tooltip title="Exporter en Excel"><IconButton aria-label="Exporter en Excel" onClick={exporter} sx={{ width: 48, height: 48, border: 1, borderColor: 'divider' }}><FileDownloadOutlined /></IconButton></Tooltip>
      <Tooltip title="Imprimer"><IconButton aria-label="Imprimer" onClick={() => window.print()} sx={{ width: 48, height: 48, border: 1, borderColor: 'divider', display: { xs: 'none', md: 'inline-flex' } }}><PrintOutlined /></IconButton></Tooltip>
    </Stack>
  ) : null

  const etapes = (enLigne: boolean) => (
          <Tabs value={etapeDe(onglet)} onChange={(_, v: string) => allerEtape(v)} variant="scrollable" scrollButtons={false} className="pas-a-l-impression"
            aria-label={`Étapes du budget ${annee}`}
            sx={{ mt: enLigne ? 0 : 2, minHeight: enLigne ? 48 : 56, flex: enLigne ? '0 1 auto' : undefined, mr: enLigne ? 'auto' : undefined, '& .MuiTabs-indicator': { display: 'none' }, '& .MuiTabs-flexContainer': { gap: 0 },
              '& .MuiTab-root': { minHeight: enLigne ? 48 : 56, px: 1, py: 0.5, alignItems: 'center', textAlign: 'left', color: 'text.primary', opacity: 1, fontWeight: 400, textTransform: 'none',
                flexDirection: 'row', gap: 1.25, '&:not(:last-of-type)::after': { content: '""', width: { xs: 16, md: enLigne ? 20 : 40 }, height: 2, bgcolor: 'divider', ml: { xs: 0.5, md: enLigne ? 1 : 1.5 } } },
              '& .MuiTab-root.Mui-selected': { fontWeight: 800, color: 'text.primary' },
              '& .rond-etape': { width: enLigne ? 26 : 32, height: enLigne ? 26 : 32, fontSize: enLigne ? '0.8125rem' : undefined, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, fontWeight: 800, border: 2, borderColor: 'divider', bgcolor: 'background.paper' },
              '& .Mui-selected .rond-etape': { borderColor: 'text.primary', bgcolor: 'text.primary', color: 'background.paper' },
              // 341 (18/11/2026) : sur téléphone, seul le nom de l'étape ouverte s'écrit, les autres gardent leur rond (plus de « Env… » coupé)
              '& .MuiTab-root:not(.Mui-selected) .libelle-etape': { '@media (max-width: 599.95px)': visuellementCache } }}>
            {parties.map((x) => {
              const [numero, nomEtape] = x.libelle.split(' · ')
              return (
                <Tab key={x.cle} value={x.cle} aria-current={etapeDe(onglet) === x.cle ? 'step' : undefined}
                  onClick={themeOuvert && x.cle === 'budget' ? () => (onglet === 'equipe' ? garde(() => aller('budget')) : aller('budget')) : undefined}
                  label={<>
                    <Box component="span" className="rond-etape">{numero}<Box component="span" sx={visuellementCache}> · </Box></Box>
                    <Box component="span" className="libelle-etape"><LibelleOnglet texte={nomEtape ?? x.libelle} manque={!!manques[x.cle]} detail={manques[x.cle]?.detail ?? ''} marque={marquesMenu[x.cle]} /></Box>
                  </>} />
              )
            })}
          </Tabs>
  )

  return (
    <Box>
      {retour}
      <AvecCommentaires actif={espace === 'budget' && !!ligne.base} magasin={ligne.magasin} annee={annee} moi={profil}>
      {(commentaires, ouvertsC) => (<>
      {/* Option A (Joseph, 03/11/2026) : trois onglets (Suivi, Budget, Saisies) ; les étapes du budget en frise, les parties
          du suivi et les saisies en puces. Joseph (09/11/2026) : sur ordinateur, le statut du budget et ses actions sur la
          même ligne que les onglets, pour gagner de la hauteur */}
      {mode !== 'simulateurs' && <Box component="nav" aria-label="Pages du magasin" sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', columnGap: 2, rowGap: 1, flexWrap: 'wrap', borderBottom: 1, borderColor: 'divider', pb: { xs: 1, md: 0 } }}>
        {!mode && <Tabs value={espace} onChange={(_, v: Espace) => garde(() => aller(PARTIE_PAR_DEFAUT[v]), v === espace)} variant="scrollable" scrollButtons={false} className="pas-a-l-impression"
          aria-label="Espaces du magasin" sx={{ flex: '0 1 auto', mb: '-1px', '& .MuiTab-root': { minHeight: 48, fontWeight: 700, fontSize: '1rem', px: { xs: 2, md: 3 } } }}>
          {ESPACES.map((e) => {
            const manque = ESPACE_MANQUES[e.cle].map((k) => manques[k]).find(Boolean)
            return <Tab key={e.cle} value={e.cle} label={<LibelleOnglet texte={libelleEspace(e.cle, anneeEnCours, annee)} manque={!!manque} detail={manque?.detail ?? ''} />} />
          })}
        </Tabs>}
        {/* Lot 38 (D2) : un en-tête unique, budget et son statut, actions ; le statut ne se répète plus dans la page */}
        <Box component="header" sx={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', justifyContent: { md: 'flex-end' }, columnGap: 1.5, rowGap: 1, flexWrap: 'wrap', py: { md: 0.75 } }}>
          {statutEntete && (
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mr: { md: espace === 'budget' && etapesEnLigne ? 1 : 'auto' }, ml: { md: 1 } }}>
              <Typography variant="body1" color="text.secondary" component="span">Budget {statutEntete.annee}</Typography>
              <PastilleStatut statut={statutEntete.statut} />
              {espace === 'budget' && attention.length > 0 && (
                <Tooltip title="Points d’attention avant l’envoi">
                  <Chip color="warning" variant="outlined" icon={<ReportProblemOutlined />} clickable onClick={() => allerEtape('echanges')}
                    aria-label={attention.length > 1 ? `${attention.length} points d’attention` : '1 point d’attention'}
                    label={etapesEnLigne ? String(attention.length) : attention.length > 1 ? `${attention.length} points d’attention` : '1 point d’attention'} sx={{ height: { xs: 48, md: 32 }, fontWeight: 700 }} className="pas-a-l-impression" />
                </Tooltip>
              )}
              {espace === 'budget' && ligne.base && (
                <Typography variant="body2" color="text.secondary" component="span">
                  {`· ${nbEcarts === 0 ? 'aucun écart' : nbEcarts === 1 ? '1 écart' : `${nbEcarts} écarts`} aux cibles${etapesEnLigne ? '' : ' du siège'}`}
                  <Box component="span" className="impression-seule"> · imprimé le {new Date().toLocaleDateString('fr-FR')}</Box>
                </Typography>
              )}
            </Box>
          )}
          {espace === 'budget' && etapesEnLigne && etapes(true)}
          {espace === 'budget' && <BoutonCommentaires compact={etapesEnLigne} />}
          {actionsEntete}
        </Box>
        </Box>
        {espace === 'budget' && !etapesEnLigne && etapes(false)}
        {(espace === 'donnees' || espace === 'suivi') && (() => {
          // Onglet Chiffres de la fiche : le suivi et la santé en une seule sous-navigation (2 niveaux au plus).
          // Vague 6 (76A) : cinq puces ; le stock va avec les comptes, la santé avec l'analyse ; la clôture du mois est une
          // action, à droite
          const puces = mode === 'chiffres'
            ? [...partiesDe('suivi', anneeEnCours).filter((x) => x.cle !== 'stock' && x.cle !== 'simulateurs'), ...(anneesPassees.length ? [{ cle: 'passees', libelle: 'Années passées' }] : [])]
            : parties
          const valeur = mode === 'chiffres' ? (espace === 'donnees' ? false : onglet === 'stock' ? 'comptes' : onglet === 'sante' ? 'analyse' : onglet) : onglet
          const manqueSaisies = mode === 'chiffres' && (manques.reel || manques.frais)
          const moisClos = Math.max(1, dernierMoisClos(anneeEnCours))
          const onglets = (
            <Tabs value={valeur} onChange={(_, v: string) => allerEtape(v)} variant="scrollable" scrollButtons="auto" className="pas-a-l-impression"
              aria-label={mode === 'chiffres' ? 'Parties des chiffres' : espace === 'suivi' ? `Parties du suivi ${anneeEnCours}` : 'Saisies du magasin'}
              sx={{ mt: mode ? 0 : 1.5, ...styleSousNavigation, ...(mode === 'chiffres' ? { flex: '1 1 auto', minWidth: 0 } : {}) }}>
              {puces.map((x) => (
                <Tab key={x.cle} value={x.cle} aria-current={valeur === x.cle ? 'page' : undefined}
                  label={<LibelleOnglet texte={x.libelle} manque={!!manques[x.cle]} detail={manques[x.cle]?.detail ?? ''} />} />
              ))}
            </Tabs>
          )
          if (mode !== 'chiffres') return onglets
          return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
              {onglets}
              <Badge color="warning" variant="dot" invisible={!manqueSaisies} overlap="rectangular" className="pas-a-l-impression">
                <Button variant={espace === 'donnees' ? 'contained' : 'outlined'} startIcon={<TaskAltOutlined />} onClick={() => allerEtape('cloture')} aria-current={espace === 'donnees' ? 'page' : undefined}
                  aria-label={`Clôturer ${MOIS_LONGS[moisClos - 1]}${manqueSaisies ? ` : ${manques.reel?.detail ?? manques.frais?.detail ?? 'à faire'}` : ''}`} sx={{ minHeight: 48 }}>
                  Clôturer {MOIS_LONGS[moisClos - 1]}
                </Button>
              </Badge>
              {/* Joseph (23/11/2026) : la Fiche de visite (et les objectifs du mois) se rangent ici, sur la même ligne */}
              <Box ref={setCibleActions} sx={{ display: { xs: 'contents', md: 'flex' }, gap: 1, flexShrink: 0, '&:empty': { display: 'none' } }} />
            </Box>
          )
        })()}
        {/* Refonte vague 2 (12A) : une saisie s'ouvre depuis la clôture du mois et y revient ; plus de 3e niveau */}
        {mode === 'chiffres' && espace === 'donnees' && onglet !== 'cloture' && (
          <Button startIcon={<ArrowBack />} onClick={() => garde(() => aller('cloture'))} className="pas-a-l-impression" sx={{ mt: 1, minHeight: 48 }}>Clôture du mois</Button>
        )}
      </Box>}
      {commentaires}
      {themeOuvert && (
        <Box className="pas-a-l-impression" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
          <Button component={RouterLink} to={lienMagasin(ligne.magasin, 'budget')} data-sans-garde={onglet === 'equipe' ? undefined : ''} startIcon={<ArrowBack />} sx={{ minHeight: 48 }}>
            Toutes les hypothèses
          </Button>
          <Typography variant="h2">{themeOuvert.libelle} {annee}</Typography>
          <BoutonCommenter ancre={`theme/${themeOuvert.cle}`} libelle={themeOuvert.libelle} />
        </Box>
      )}

      <AvecImpact panneau={panneau} cote={impactACote} bandeau={bandeauImpact}>
      {espace === 'suivi' ? (
        <Stack spacing={3}>
        {/* Joseph (09/11/2026) : le Suivi en puces, une partie à la fois, au lieu d'une longue page à dérouler */}
        {(onglet === 'synthese' || onglet === 'analyse') && (
          <SyntheseMagasin key={`${ligne.magasin}-${onglet}`} magasin={ligne.magasin} d={d} annee={anneeEnCours} parametres={donnees.parametresN} allerA={aller}
            partie={onglet === 'synthese' ? 'ensemble' : 'analyse'} phrases={franchise} cibleActions={cibleActions}
            visiteEtActions={!franchise && profil?.role !== 'aucun'} proposerAction={!franchise && profil?.role !== 'aucun' ? (intitule) => { setProposition({ intitule, n: Date.now() }); aller('synthese') } : undefined}
            quoiFaire={<>
              {franchise && (
                <AFaireFranchise
                  key={`a-faire-${ligne.magasin}`} magasin={ligne.magasin} allerA={(o, a) => { if (a) setAnneeQuadri(a); aller(o) }}
                  moisRenseignes={reel.donnees ? syntheseReel(reel.donnees.lignes, reel.donnees.tickets).moisRenseignes : null}
                  budget={{ annee, statut: ligne.statut, avant: campagneDe(parametres, annee).validation }} aEquipe={!!d.equipes[ligne.magasin]?.length} aFrais={!!d.frais[ligne.magasin]?.length}
                />
              )}
              {/* Joseph (09/11/2026) : pour l'équipe, la liste des actions est dans l'onglet « Tâches et campagnes » de la fiche ;
                  ici, les alertes et le formulaire d'action qu'elles ouvrent. La fiche du franchisé n'a pas cet onglet : il
                  garde son plan d'action ici */}
              <AlertesEtActions key={`alertes-${ligne.magasin}`} magasin={ligne.magasin} equipe={!franchise && profil?.role !== 'aucun' && !profil?.apercu} proposition={proposition} sansListe={!franchise && !profil?.apercu} />
            </>}
            conclusion={<SuiviBudget key={`conclusion-${ligne.magasin}`} magasin={ligne.magasin} annee={anneeEnCours} allerA={aller} vue="conclusion" />}
            plusLoin={franchise ? undefined : <>
              <ComparaisonMagasin key={`comparaison-${ligne.magasin}`} magasin={ligne.magasin} directeur={directeur} />
              <FamillesReseau key={`familles-${ligne.magasin}`} magasin={ligne.magasin} directeur={directeur} />
            </>}
          />
        )}
        {onglet === 'synthese' && <ExplicationsEcarts key={`explications-${ligne.magasin}`} magasin={ligne.magasin} annee={anneeEnCours} />}
        {onglet === 'mois' && <SuiviBudget key={`detail-${ligne.magasin}`} magasin={ligne.magasin} annee={anneeEnCours} allerA={aller} vue="detail" ouvert />}
        {onglet === 'personnel' && <PersonnelMois key={`personnel-${ligne.magasin}`} magasin={ligne.magasin} annee={anneeEnCours} peutSaisir={peutSaisir} />}
        {(onglet === 'comptes' || (mode === 'chiffres' && onglet === 'stock')) && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant="h2" sx={{ flex: 1 }}>Comptes du quadrimestre</Typography>
              {anneeChoix(anneeQuadri, (v) => setAnneeQuadri(v), 'Année des comptes')}
            </Box>
            <QuadrimestresMagasin key={`${ligne.magasin}-${anneeQuadri}-compte`} magasin={ligne.magasin} annee={anneeQuadri} peutSaisir={peutSaisir} vue="compte" />
            <Typography variant="h2" id="partie-tresorerie" sx={{ scrollMarginTop: 200 }}>Trésorerie</Typography>
            <QuadrimestresMagasin key={`${ligne.magasin}-${anneeQuadri}-tresorerie`} magasin={ligne.magasin} annee={anneeQuadri} peutSaisir={peutSaisir} vue="tresorerie" />
            {mode === 'chiffres' && (
              <Stack spacing={2} id="partie-stock" sx={{ scrollMarginTop: 200 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                  <Typography variant="h2" sx={{ flex: 1 }}>Stock</Typography>
                  {anneeChoix(anneeReel, (v) => setAnneeReel(v), 'Année du stock')}
                </Box>
                <StockMagasin key={`${ligne.magasin}-${anneeReel}`} magasin={ligne.magasin} annee={anneeReel} peutSaisir={false} />
              </Stack>
            )}
          </>
        )}
        {onglet === 'atterrissage' && (
          <AtterrissageMagasin
            key={ligne.magasin} ligne={ligne} d={d} annee={anneeEnCours} anneeBudget={annee} parametres={donnees.parametresN}
            directeur={directeur && annees().campagne} construire={peutConstruire} peutSaisir={peutSaisir} allerA={aller} apresProposition={peutConstruire ? (texte) => { recharger(); aller('budget', texte) } : recharger} repartition={ligne.ajustements.poidsMois}
          />
        )}
        {onglet === 'stock' && mode !== 'chiffres' && (
          <>
            {anneeChoix(anneeReel, (v) => setAnneeReel(v), 'Année du stock')}
            <StockMagasin key={`${ligne.magasin}-${anneeReel}`} magasin={ligne.magasin} annee={anneeReel} peutSaisir={false} />
          </>
        )}
        {onglet === 'simulateurs' && (
          <Simulateurs key={`simulateurs-${ligne.magasin}`} magasin={ligne.magasin} budget={b} hypotheses={resolu?.hypotheses ?? null} parametres={parametres}
            depart={departDe(ligne.ajustements)} peutGarder={!!profil && profil.role !== 'aucun' && !profil.apercu}
            budgetValide={ligne.statut === 'valide'} mettreAuBudget={peutAjuster && resolu ? mettreAuBudget : null} />
        )}
        {onglet === 'sante' && sante}
        {mode === 'chiffres' && onglet === 'analyse' && sante && (
          <Stack spacing={2} component="section" aria-label={santeLibelle} id="partie-sante" sx={{ scrollMarginTop: 200 }}>
            <Typography variant="h2">{santeLibelle}</Typography>
            {sante}
          </Stack>
        )}
        {/* Passage d'année (0027) : les années encore à clore et les années closes, réel face au budget, en lecture */}
        {onglet === 'passees' && anneesPassees.map((a) => (
          <Stack key={`passee-${a}`} spacing={2} component="section" aria-label={`Suivi ${a}`}>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
              <Typography variant="h2">Suivi {a}</Typography>
              <Typography variant="body2" color="text.secondary">{annees().aClore.includes(a) ? 'À clore' : 'Année close'}</Typography>
            </Box>
            <SuiviBudget key={`${ligne.magasin}-${a}`} magasin={ligne.magasin} annee={a} allerA={aller} vue="complet" />
          </Stack>
        ))}
        {alerteMessage}
        </Stack>
      ) : onglet === 'cloture' ? (
        <ClotureMois key={`${ligne.magasin}-cloture`} magasin={ligne.magasin} annee={anneeEnCours} aller={aller} peutSaisir={peutSaisir && !profil?.apercu}
          reelMois={reel.donnees ? syntheseReel(reel.donnees.lignes, reel.donnees.tickets).parMois.filter((x) => x.caHT > 0).map((x) => x.mois) : []}
          fraisRenseignes={!!d.frais[ligne.magasin]?.length} quadrimestres={d.comptes?.[ligne.magasin]?.quadrimestres ?? []} />
      ) : onglet === 'saisieStock' ? (
        <Stack spacing={2}>
          {anneeChoix(anneeReel, (v) => setAnneeReel(v), 'Année du stock')}
          <StockMagasin key={`${ligne.magasin}-${anneeReel}-saisie`} magasin={ligne.magasin} annee={anneeReel} peutSaisir={peutSaisir} />
        </Stack>
      ) : onglet === 'reel' ? (
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive size="small" value={anneeReel} onChange={(_, v: number | null) => v && setAnneeReel(v)} aria-label="Année du réel">
            {anneesDeSaisie(annees()).map((a) => <ToggleButton key={a} value={a} sx={{ minHeight: 48, minWidth: 72 }}>{a}</ToggleButton>)}
          </ToggleButtonGroup>
          <ReelAnnee key={`${ligne.magasin}-${anneeReel}`} magasin={ligne.magasin} annee={anneeReel} peutSaisir={peutSaisir} apresEnregistrement={reel.recharger} />
        </Stack>
      ) : onglet === 'quadrimestres' ? (
        <Stack spacing={2} id="partie-quadrimestres" sx={{ scrollMarginTop: 80 }}>
          <Typography variant="h2">Quadrimestres comptables</Typography>
          {anneeChoix(anneeQuadri, (v) => garde(() => setAnneeQuadri(v)), 'Année des quadrimestres')}
          <QuadrimestresMagasin key={`${ligne.magasin}-${anneeQuadri}`} magasin={ligne.magasin} annee={anneeQuadri} peutSaisir={peutSaisir} />
        </Stack>
      ) : onglet === 'equipe' ? (
        <Stack spacing={3}>
        {alerteMessage}
        {/* Joseph (03/11/2026) : avec les cartes, la hausse générale des salaires se règle dans le thème Équipe */}
        {communHypotheses && resolu && b && (
          <Card component="section" aria-label="Hypothèse des salaires">
            <TableauHypotheses titre={`Hypothèses ${annee} : salaires`} annee={annee} effet>
              <HypotheseCle cle="hausseSalaires" nom="Hausse générale des salaires" libelle="Hausse générale des salaires" quoi="hausse générale des salaires" aide="hausseSalaires"
                apres={`${milliers(b.personnel)} · ${taux(b.ratios.pctFP)} de FP`} effet={<Effet ebe={b.ebe - ebeAvec('hausseSalaires', 0)} />} {...communHypotheses} />
            </TableauHypotheses>
          </Card>
        )}
        <EquipeMagasin
          key={ligne.magasin} magasin={ligne.magasin} equipe={d.equipes[ligne.magasin] ?? []} annee={anneeEnCours} anneeBudget={annee}
          hausse={resolu?.hypotheses.hausseSalaires ?? valeurHeritee(niveauxDe(ligne, d, brouillon), 'hausseSalaires')?.valeur ?? 0}
          charges={donnees.parametresN.charges} chargesBudget={parametres.charges}
          peutSaisir={peutSaisir} apresEnregistrement={recharger} caAnnee={b?.atterrissage} caBudget={b?.ca} ebeBudget={b?.ebe}
          caBarBudget={b ? b.familles.filter((f) => f.univers === 'bar').reduce((a, f) => a + f.objectif, 0) : undefined} grilleProductivite={parametresSimulateurs(parametres).productivite}
        />
        {barreBudget}
        </Stack>
      ) : onglet === 'frais' ? (
        <FraisMagasin key={ligne.magasin} magasin={ligne.magasin} lignes={d.frais[ligne.magasin] ?? []} annee={anneeEnCours} peutSaisir={peutSaisir} apresEnregistrement={recharger}
          prets={pretsValides(d.prets?.[ligne.magasin]).length ? pretsDeLAnnee(d.prets?.[ligne.magasin], anneeEnCours) : null}
          tauxSurCA={{ publicite: parametres.tauxPublicite, redevance: parametres.tauxRedevance }} grille={grilleDe(parametres)}
          budget={b ? { annee, ca: b.ca, ebe: b.ebe } : undefined} />
      ) : (<Stack spacing={3}>

      {alerteMessage}

      {b && !themeOuvert && (
        <>
          {/* Lot 42 (proposition 4) : le résultat reste en vue et se recalcule à chaque changement ; sur Construire, c'est le panneau Impact */}
          {!avecImpact && <ResultatDirect budget={b} ebeSiege={ebeSiege} tresorerie={tresorerie} annee={annee} collant={onglet !== 'visualiser'}
            infos={{ ca: <DetailCalcul quoi="ca" budget={b} annee={annee} />, marge: <DetailCalcul quoi="marge" budget={b} annee={annee} />, ebe: <DetailCalcul quoi="ebe" budget={b} annee={annee} /> }} />}

          {(peutValider && ligne.base) || (directeur && ligne.base && !copie) || (franchise && peutAjuster && onglet !== 'echanges') ? <Stack direction="row" useFlexGap spacing={1.5} className="pas-a-l-impression" sx={{ flexWrap: 'wrap' }} aria-label="Actions sur le budget">
            {/* Lot 41 : envoyer et valider se font à l'étape 3, après le résultat, devant les changements du magasin */}
            {franchise && peutAjuster && onglet !== 'echanges' && (
              <Button variant="contained" startIcon={<SendOutlined />} onClick={() => allerEtape('echanges')} sx={{ minHeight: 48 }}>
                {ligne.statut === 'en_discussion' ? 'Revoir mon envoi au siège' : 'Envoyer au siège'}
              </Button>
            )}
            {peutValider && ligne.base && ligne.statut !== 'valide' && onglet !== 'echanges' && (
              <Button variant="outlined" color="success" startIcon={<FactCheckOutlined />} onClick={() => allerEtape('echanges')} sx={{ minHeight: 48 }}>
                Revoir et valider
              </Button>
            )}
            {peutValider && ligne.statut === 'valide' && resolu && (
              <Button variant="outlined" startIcon={<LockOpenOutlined />} disabled={occupe} sx={{ minHeight: 48 }}
                onClick={() => void agir(() => changerStatut(ligne.magasin, annee, 'en_discussion', resolu.hypotheses), 'Budget rouvert : il est de nouveau en discussion.')}>
                Rouvrir la discussion
              </Button>
            )}
            {directeur && ligne.base && !copie && (
              <Button variant="outlined" startIcon={<ContentCopyOutlined />} disabled={occupe || modifie} onClick={() => setCopie(true)} sx={{ minHeight: 48 }}>
                Copier vers d’autres magasins
              </Button>
            )}
          </Stack> : null}
          {copie && (
            <CopieHypotheses source={ligne.magasin} occupe={occupe} onCopier={copier} onFermer={() => setCopie(false)} ebe={ebeCopie}
              destinations={destinations.map((l) => ({ magasin: l.magasin, statut: l.statut as 'propose' | 'en_discussion', groupe: l.groupeId ? groupesNoms.get(l.groupeId) ?? '' : '', tranche: trancheMillesime(d.ouvertures?.[l.magasin], annee) }))} />
          )}
        </>
      )}

      {onglet === 'echanges' ? (
        <>
          {attention.length > 0 && (
            <PointsAttention key={`attention-${ligne.magasin}`} magasin={ligne.magasin} annee={annee} points={attention} peutJustifier={!profil?.apercu && ligne.statut !== 'valide' && peutSaisir}
              aller={(partie) => allerEtape(partie)} onBloquants={setBloquants} />
          )}
          {revue && (
            <RevueChangements
              franchise={franchise} themes={revue.themes} total={revue.total} ebeSiege={revue.ebeSiege} ebeMagasin={revue.ebeMagasin}
              envoyeLe={ligne.envoyeLe} statut={ligne.statut} occupe={occupe} onEnvoyer={franchise && peutAjuster ? envoyer : undefined}
              envoiBloque={attention.length && bloquants ? (bloquants > 1 ? `${bloquants} points d’attention à justifier avant l’envoi.` : 'Un point d’attention à justifier avant l’envoi.') : undefined}
              validation={boutonValider ? {
                points: pointsAvantValidation({ tresorerieDepart: brouillon.tresorerieDepart, estimee: estimee ? milliers(estimee.montant) : undefined, pointBas: tresorerie?.pointBas ?? null, changementsNonEnvoyes: ligne.statut === 'propose' && revue.effets.length > 0, commentairesOuverts: ouvertsC }, MOIS_LONGS),
                bouton: boutonValider,
              } : undefined}
            />
          )}
          {profil && <HistoriqueBudget key={`historique-${ligne.magasin}`} ligne={ligne} d={d} annee={annee} parametres={parametres} />}
          {profil && ligne.base && b && (
            <VersionsBudget
              key={`versions-${ligne.magasin}`} ligne={ligne} d={d} annee={annee} parametres={parametres} budget={b} ajustements={brouillon}
              peutEnregistrer={directeur || profil.role === 'franchise'} peutReprendre={peutAjuster} moi={profil}
              onReprendre={(a) => { setBrouillon(a); setMessage({ gravite: 'warning', texte: 'Hypothèses de la version reprises. Enregistre les ajustements pour les garder.' }) }}
            />
          )}
        </>
      ) : !b ? (
        <EtatVide
          titre={`Pas encore de budget ${annee}`}
          texte={directeur
            ? `Le budget ${annee} se propose à partir de l’atterrissage ${anneeEnCours} du magasin.`
            : peutConstruire ? `Ton budget ${annee} part de l’atterrissage ${anneeEnCours} de ton magasin : tu l’ajustes, puis tu l’envoies au siège.`
            : `Le siège n’a pas encore proposé de budget ${annee} pour ce magasin. Il apparaîtra ici dès sa proposition.`}
          action={directeur ? <Button variant="contained" onClick={() => aller('atterrissage')} sx={{ minHeight: 48 }}>Voir l’atterrissage {anneeEnCours}</Button>
            : peutConstruire ? <Button variant="contained" onClick={() => aller('atterrissage')} sx={{ minHeight: 48 }}>Construire mon budget {annee}</Button> : undefined}
        />
      ) : (
        <>
          {/* Joseph (03/11/2026) : sur « Construire », toutes les hypothèses en cartes, les ventes de chaque univers comprises */}
          {onglet === 'budget' && resolu && (
            <Box className="pas-a-l-impression">
              <HypothesesCartes magasin={ligne.magasin} annee={annee} budget={b} cibles={brouillon} hausseSalaires={resolu.hypotheses.hausseSalaires ?? 0}
                inflation={inflation} sansEquipe={!d.equipes[ligne.magasin]?.length} sansFrais={!baseFrais?.frais.length} lectureSeule={!peutAjuster}
                reprise={resolu.hypotheses.reprise} accord={accordTheme ?? undefined}
                ventesPrete={franchise ? (brouillon.accords ?? []).includes('ventes') || themesChanges.has('ventes') : undefined}
                depart={{ annee: anneeEnCours, tresorerie: brouillon.tresorerieDepart ?? estimee?.montant ?? null, estimee: brouillon.tresorerieDepart === undefined && !!estimee, saisonnalite: !!brouillon.poidsMois }} />
            </Box>
          )}
          <Stack spacing={3} className={partie('ventes')} id="partie-ventes" sx={{ scrollMarginTop: 200 }}>
            {communHypotheses && (
              <Card component="section" aria-label="Hypothèses du magasin">
                <HypothesesUnivers familles={b.familles} flux={b.flux} annee={annee} surCA={resolu ? tauxSurCA(resolu.hypotheses.frais, parametres) : 0} {...communHypotheses} />
                {accordTheme && <Box className="pas-a-l-impression" sx={{ px: 2.5, pb: 2 }}>{accordTheme('ventes', 'Ventes et marge')}</Box>}
              </Card>
            )}
          </Stack>
          {ligne.base && (
            <Stack spacing={3} className={partie('depart')} id="partie-depart" sx={{ scrollMarginTop: 80 }}>
              {/* Joseph (03/11/2026) : le point de départ est une carte de « Construire » : trésorerie au 1er janvier,
                  saisonnalité et base du CA ; l'atterrissage de l'année en cours est dans le Suivi */}
              <TresorerieDepart annee={annee} depart={brouillon.tresorerieDepart} estimee={estimee} lectureSeule={!peutAjuster} tresorerie={tresorerie}
                accord={accordTheme?.('tresoBudget', 'Point de départ')}
                onDepart={(v) => setBrouillon(({ tresorerieDepart: _, ...reste }) => (v === undefined ? reste : { ...reste, tresorerieDepart: v }))} />
              <SaisonnaliteMagasin budget={b} poids={brouillon.poidsMois} lectureSeule={!peutAjuster}
                onChange={(p) => setBrouillon(({ poidsMois: _, ...reste }) => (p ? { ...reste, poidsMois: p } : reste))} />
              <BaseCAMagasin
                key={`base-${ligne.magasin}`}
                magasin={ligne.magasin} budget={b} annee={annee} ouverture={d.ouvertures?.[ligne.magasin]}
                rythme={brouillon.rythme} directeur={directeur} peutAjuster={peutAjuster} apresOuverture={recharger} seuilRythme={reglesDe(parametres).seuilRythme}
                onRythme={(r) => setBrouillon(({ rythme: _, ...reste }) => (r ? { ...reste, rythme: r } : reste))}
              />
              <Box className="pas-a-l-impression">
                <Button variant="text" onClick={() => aller('atterrissage')} sx={{ minHeight: 48 }}>{`Voir l’atterrissage ${anneeEnCours} mois par mois`}</Button>
              </Box>
            </Stack>
          )}
          {ligne.base && (
            <Stack spacing={3} className={partie('calendrier')} id="partie-calendrier" sx={{ scrollMarginTop: 80 }}>
              {/* Joseph (03/11/2026) : « Évènements & Temps forts », temps forts et clients extérieurs face à l'an passé */}
              <QuestionsCalendrier cibles={brouillon} annee={annee} lectureSeule={!peutAjuster} onChange={setBrouillon} questions={QUESTIONS_CALENDRIER} etat={etatCalendrier(brouillon)} />
              <Box id={ANCRES_QUESTIONS.tempsForts} sx={{ scrollMarginTop: 200 }}>
                <Box id={ANCRES_QUESTIONS.ajustementsCA} sx={{ scrollMarginTop: 200 }} />
                <EvenementsMagasin cibles={brouillon} onChange={setBrouillon} lectureSeule={!peutAjuster} annee={annee} />
              </Box>
            </Stack>
          )}
          {ligne.base && resolu && (
            <Stack spacing={3} className={partie('investissements')} id="partie-investissements" sx={{ scrollMarginTop: 80 }}>
              {/* Joseph (03/11/2026) : travaux, achats et emprunts, et ce qu'il reste de la capacité d'autofinancement */}
              <QuestionsCalendrier cibles={brouillon} annee={annee} lectureSeule={!peutAjuster} onChange={setBrouillon} questions={QUESTIONS_INVESTISSEMENTS} etat={etatInvestissements(brouillon)} />
              <Box id={ANCRES_QUESTIONS.travaux} sx={{ scrollMarginTop: 200 }}>
                <TravauxMagasin
                  key={`${ligne.magasin}-${!!brouillon.travaux}`}
                  travaux={brouillon.travaux} lectureSeule={!peutAjuster}
                  effetCA={sansTravaux ? b.ca - sansTravaux.ca : 0} dotation={effetTravaux(resolu.hypotheses.travaux).dotation}
                  onChange={(t) => setBrouillon(({ travaux: _, ...reste }) => (t ? { ...reste, travaux: t } : reste))}
                />
              </Box>
              <Box id={ANCRES_QUESTIONS.investissements} sx={{ scrollMarginTop: 200 }}>
                <AchatsMagasin cibles={brouillon} onChange={setBrouillon} lectureSeule={!peutAjuster} annee={annee} />
              </Box>
              <Box id={ANCRES_QUESTIONS.emprunts} sx={{ scrollMarginTop: 200 }}>
                <FinancementsMagasin cibles={brouillon} onChange={setBrouillon} lectureSeule={!peutAjuster} annee={annee} enCours={resolu.hypotheses}
                  avecPrets={pretsValides(d.prets?.[ligne.magasin]).length > 0}
                  prets={<PretsMagasin key={ligne.magasin} magasin={ligne.magasin} prets={d.prets?.[ligne.magasin] ?? []} annee={annee} peutSaisir={peutSaisir} apresEnregistrement={rechargerEnGardant} />} />
              </Box>
              <CapaciteAutofinancement budget={b} annee={annee} />
            </Stack>
          )}
          {ligne.base && baseFrais && (
            <Stack spacing={3} className={partie('fraisBudget')}>
              {/* Joseph (03/11/2026) : avec les cartes, l'inflation des frais se règle dans le thème Frais */}
              {communHypotheses && resolu && (
                <Card component="section" aria-label="Hypothèse des frais">
                  <TableauHypotheses titre={`Hypothèses ${annee} : frais`} annee={annee} effet>
                    <HypotheseCle cle="inflationFrais" nom="Inflation des frais" libelle="Inflation des frais" quoi="inflation des frais" aide="inflationFrais"
                      apres={`${milliers(b.chargesExternes + b.impotsTaxes - b.redevance - b.publicite)} de frais`} effet={<Effet ebe={b.ebe - ebeAvec('inflationFrais', 0)} />} {...communHypotheses} />
                  </TableauHypotheses>
                </Card>
              )}
              <FraisBudget base={baseFrais} choix={brouillon.fraisBudget} inflation={inflation} annee={annee} anneeEnCours={anneeEnCours} lectureSeule={!peutAjuster}
                tauxSurCA={{ publicite: parametres.tauxPublicite, redevance: parametres.tauxRedevance, communication: parametres.tauxCommunication }} grille={grilleDe(parametres)}
                prets={pretsDeuxAnnees(d.prets?.[ligne.magasin], anneeEnCours, annee)}
                onChange={(c) => setBrouillon(({ fraisBudget: _, ...reste }) => (c ? { ...reste, fraisBudget: c } : reste))} />
            </Stack>
          )}
          <Box className={partie('visualiser')} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', rowGap: 2 }}>
          {/* Vague 6 (75A) : un sommaire collant sur PC (en haut : le compte de résultat garde toute la largeur), le reste inchangé */}
          <SommaireVisualiser avecEconomie={!!resolu} avecTresorerie={!!tresorerie} />
          <Stack spacing={3} id="partie-resultat" sx={{ scrollMarginTop: 200, minWidth: 0 }}>
            {/* Joseph (03/11/2026) : le résultat et la trésorerie ont leur étape, « 2 · Visualiser » */}
            <Box className="pas-a-l-impression" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="h2">Résultat et trésorerie {annee}</Typography>
              <BoutonCommenter ancre="visualiser" libelle={`Résultat et trésorerie ${annee}`} />
            </Box>
            {resolu && <Box id="visualiser-resultat" sx={{ scrollMarginTop: 160 }}><CompteResultatMois lignes={compteResultat(b, resolu.hypotheses, parametres)} titre={`Compte de résultat ${annee}`} libelleTableau={`Budget ${annee} mois par mois`} /></Box>}
            <Box id="visualiser-caf" sx={{ scrollMarginTop: 160 }}><CapaciteAutofinancement budget={b} annee={annee} /></Box>
            {resolu && b && <Box id="visualiser-economie" sx={{ scrollMarginTop: 160 }}><EconomieFranchise budget={b} hypotheses={resolu.hypotheses} parametres={parametres} annee={annee} /></Box>}
            {/* Lot 41 (proposition 4), puis Joseph (03/11/2026) : un EBE ou une rémunération du gérant visés, et ce qu'il faudrait */}
            {resolu && b && (
              <Box className="pas-a-l-impression">
                <SimulateurObjectif budget={b} economie={economieFranchise(b, resolu.hypotheses, parametres)} lectureSeule={!peutAjuster || ligne.statut === 'valide'}
                  ebeAvec={ebeAvec}
                  onAppliquer={(cle, x) => { setBrouillon((c) => ecrireCible(c, cle, x)); setMessage({ gravite: 'warning', texte: 'Valeur reportée dans les hypothèses. Enregistre les ajustements pour la garder.' }) }}
                />
              </Box>
            )}
            {tresorerie && (
              <Box id="visualiser-tresorerie" sx={{ scrollMarginTop: 160 }}>
                <TresorerieBudget key={ligne.magasin} tresorerie={tresorerie} annee={annee} depart={brouillon.tresorerieDepart} estimee={estimee} replie
                  versDepart={() => allerEtape('depart')} />
              </Box>
            )}
          </Stack>
          </Box>
        </>
      )}

      {barreBudget}
      </Stack>)}
      </AvecImpact>
      {piedEtapes}
      </>)}
      </AvecCommentaires>
    </Box>
  )
}

// Sommaire de l'étape Visualiser (vague 6, 75A) : sur PC, reste en vue en haut et mène à chaque partie
function SommaireVisualiser({ avecEconomie, avecTresorerie }: { avecEconomie: boolean; avecTresorerie: boolean }) {
  const parties = [
    { id: 'visualiser-resultat', libelle: 'Résultat' },
    { id: 'visualiser-caf', libelle: 'Capacité d’autofinancement' },
    ...(avecEconomie ? [{ id: 'visualiser-economie', libelle: 'Économie du franchisé' }] : []),
    ...(avecTresorerie ? [{ id: 'visualiser-tresorerie', libelle: 'Trésorerie' }] : []),
  ]
  return (
    <Box component="nav" aria-label="Sommaire du budget" className="pas-a-l-impression"
      sx={{ display: { xs: 'none', lg: 'flex' }, gap: 0.5, flexWrap: 'wrap', position: 'sticky', zIndex: 2, top: `calc(${hautEntete.md}px + var(--onglets, 0px))`, bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider', py: 0.5 }}>
      {parties.map((p) => (
        <Button key={p.id} onClick={() => document.getElementById(p.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          sx={{ minHeight: 48, color: 'text.primary', fontWeight: 600 }}>{p.libelle}</Button>
      ))}
    </Box>
  )
}

// Panneau Impact (Joseph, 03/11/2026) : colonne de droite sur grand écran, sinon en barre en bas d'écran. Joseph (09/11/2026) :
// les commentaires n'y sont plus (volet à la demande) ; le panneau se colle sous les onglets de la fiche, sans les recouvrir
function AvecImpact({ panneau, cote, bandeau, children }: { panneau: ReactNode; cote: boolean; bandeau: boolean; children: ReactNode }) {
  if (!panneau) return <>{children}</>
  // Thème ouvert sur PC (Joseph, 10/11/2026) : l'Impact en bande collante au-dessus du détail, toute la largeur pour les tableaux
  if (bandeau) {
    return (
      <>
        <Box sx={{ position: 'sticky', top: `calc(${hautEntete.md}px + var(--onglets, 0px) + 8px)`, zIndex: 4, mb: 2 }}>{panneau}</Box>
        {children}
      </>
    )
  }
  if (!cote) return <>{children}{panneau}</>
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', columnGap: 3, alignItems: 'start' }}>
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      <Box sx={{ position: 'sticky', top: `calc(${hautEntete.md}px + var(--onglets, 0px) + 8px)`, zIndex: 3, maxHeight: `calc(100vh - ${hautEntete.md}px - var(--onglets, 0px) - 16px)`, overflowY: 'auto', pb: 0.5, px: 0.5, mx: -0.5 }}>
        {panneau}
      </Box>
    </Box>
  )
}
