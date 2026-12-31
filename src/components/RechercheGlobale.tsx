import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import AddOutlined from '@mui/icons-material/AddOutlined'
import { useCreer, type Choix } from './Creer'
import { useAuth } from '../auth/AuthContext'
import { useNavigate } from 'react-router-dom'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import InputBase from '@mui/material/InputBase'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import PersonOutline from '@mui/icons-material/PersonOutlineOutlined'
import SupervisorAccountOutlined from '@mui/icons-material/SupervisorAccountOutlined'
import { useReseau } from '../data/ReseauContext'
import { normaliser } from '../data/filtres'
import { lienCoach, lienDirecteur, lienFiche, lienFranchise, lienRR, lienSimulateurs } from '../lib/format'
import { franchises } from '../data/personnes'
import HandshakeOutlined from '@mui/icons-material/HandshakeOutlined'
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined'
import StarOutlined from '@mui/icons-material/StarOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import { magasinsSuivis, useSuivis } from '../lib/suivis'
import ForumOutlined from '@mui/icons-material/ForumOutlined'
import { useMessagerie } from '../data/MessagerieContext'
import { filDe, lienFil, nomDe } from '../data/messagerie'
import { useApercu } from '../auth/Apercu'
import CalculateOutlined from '@mui/icons-material/CalculateOutlined'
import ArticleOutlined from '@mui/icons-material/ArticleOutlined'
import { parametres as pagesReglages, rubriquesMenu } from '../navigation/destinations'
import { LISTE_SIMULATEURS } from '../pilotage/lib/listeSimulateurs'
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined'
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined'
import SaveOutlined from '@mui/icons-material/SaveOutlined'
import TravelExploreOutlined from '@mui/icons-material/TravelExploreOutlined'
import { espaceFranchise } from '../navigation/destinations'
import { resultatsFranchise, useSimulationsFranchise } from './rechercheFranchise'
import { usePageVisible } from '../navigation/visibilite'

export interface Resultat { type: 'Messages' | 'Actions' | 'Favoris' | 'Consultés récemment' | 'Magasins' | 'Coachs' | 'Responsables Régionaux' | 'Franchisés' | 'Direction' | 'Pages' | 'Simulateurs' | 'Tâches' | 'Comptes rendus' | 'Simulations enregistrées' | 'Prospection'; libelle: string; detail: string; cible: string; cle: string; faire?: { choix: Choix | 'message'; magasin?: string } }

const icones = { Messages: <ForumOutlined />, Actions: <AddOutlined />, Favoris: <StarOutlined />, 'Consultés récemment': <HistoryOutlined />, Magasins: <StorefrontOutlined />, Coachs: <PersonOutline />, 'Responsables Régionaux': <SupervisorAccountOutlined />, Franchisés: <HandshakeOutlined />, Direction: <AdminPanelSettingsOutlined />, Pages: <ArticleOutlined />, Simulateurs: <CalculateOutlined />,
  Tâches: <TaskAltOutlined />, 'Comptes rendus': <DescriptionOutlined />, 'Simulations enregistrées': <SaveOutlined />, Prospection: <TravelExploreOutlined /> }

// 232 (Joseph, 16/11/2026) : les pages du menu et chaque simulateur se trouvent aussi en deux touches
const ordreTypes: Resultat['type'][] = ['Coachs', 'Responsables Régionaux', 'Direction', 'Franchisés', 'Magasins', 'Pages', 'Simulateurs']

// Actions proposées par la recherche (refonte, Joseph 09/11/2026, choix 9A) : créer sans quitter l'écran
const ACTIONS: { choix: Choix | 'message'; libelle: string; avecMagasin: string; mots: string }[] = [
  { choix: 'visite', libelle: 'Saisir une visite', avecMagasin: 'Saisir une visite à', mots: 'visite compte rendu planifier' },
  { choix: 'appel', libelle: 'Noter un appel', avecMagasin: 'Noter un appel à', mots: 'appel téléphone telephone' },
  { choix: 'tache', libelle: 'Ajouter une tâche', avecMagasin: 'Ajouter une tâche à', mots: 'tâche tache action' },
  { choix: 'message', libelle: 'Écrire un message', avecMagasin: 'Écrire à', mots: 'message écrire ecrire' },
  { choix: 'pratique', libelle: 'Partager une bonne pratique', avecMagasin: '', mots: 'bonne pratique photo' },
  { choix: 'evenement', libelle: 'Ajouter un événement', avecMagasin: '', mots: 'événement evenement agenda formation' },
]

// Geste et magasin tapés ensemble (Joseph, 29/11/2026, proposition 5 de la navigation) : « visite agde »,
// « tache manosque », « carnet sete », « budget sete ». Le premier mot reconnu donne le geste, le reste cherche le magasin.
type Geste = { mots: string[]; libelle: (m: string) => string; faire?: Choix | 'message'; vue?: string; lien?: (m: string) => string }
const GESTES: Geste[] = [
  { mots: ['visite', 'visiter'], libelle: (m) => `Saisir une visite à ${m}`, faire: 'visite' },
  { mots: ['appel', 'appeler', 'telephone'], libelle: (m) => `Noter un appel à ${m}`, faire: 'appel' },
  { mots: ['tache', 'action'], libelle: (m) => `Ajouter une tâche à ${m}`, faire: 'tache' },
  { mots: ['carnet', 'note'], libelle: (m) => `Carnet de ${m}`, vue: 'carnet' },
  { mots: ['budget'], libelle: (m) => `Budget de ${m}`, vue: 'budget' },
  { mots: ['chiffres', 'ca'], libelle: (m) => `Chiffres de ${m}`, vue: 'chiffres' },
  { mots: ['simuler', 'simulateur', 'simulateurs'], libelle: (m) => `Simuler pour ${m}`, lien: (m) => lienSimulateurs(m) },
]
// Un mot tapé désigne un geste s'il en est le début (trois lettres au moins, « ca » mis à part)
const gesteDu = (mot: string) => GESTES.find((g) => g.mots.some((x) => x === mot || (mot.length >= 3 && x.startsWith(mot))))
function lireGeste(t: string): { geste: Geste; reste: string } | null {
  const mots = t.split(/\s+/).filter(Boolean)
  if (mots.length < 2) return null
  for (let i = 0; i < mots.length; i++) {
    const geste = gesteDu(mots[i])
    if (geste) return { geste, reste: mots.filter((_, j) => j !== i).join(' ') }
  }
  return null
}

// court : téléphone, champ étroit entre le logo et les icônes ; la liste des résultats prend toute la largeur
// menu : PC, en haut du menu latéral, avec le raccourci Ctrl K (ou Cmd K) qui place le curseur dans le champ
export function RechercheGlobale({ surFonce, court, menu }: { surFonce?: boolean; court?: boolean; menu?: boolean }) {
  const { reseau } = useReseau()
  const naviguer = useNavigate()
  const creer = useCreer()
  const { profil } = useAuth()
  // Espace franchisé (Joseph, 29/12/2026) : la recherche ne lit que ce que la base lui renvoie, ses magasins seulement ;
  // pas d'actions ni de messages. En « Voir comme » du Directeur, la même recherche que le franchisé.
  const franchise = !!reseau?.espace
  const avecActions = !!profil && profil.role !== 'franchise' && !franchise
  const simulations = useSimulationsFranchise(franchise ? reseau : null)
  const champ = useRef<HTMLInputElement | null>(null)
  // Téléphone (Joseph, 31/12/2026, « bizarre visuellement ») : la liste couvre tout l'écran sous l'en-tête, sans laisser voir
  // la page, la barre du bas ni le « + » ; elle s'arrête au-dessus du clavier (zone visible de l'iPhone) pour défiler jusqu'au bout
  const [hauteurVisible, setHauteurVisible] = useState<number | null>(null)
  useEffect(() => {
    if (!court) return
    const vv = window.visualViewport
    const lire = () => setHauteurVisible(vv ? vv.height : window.innerHeight)
    lire()
    vv?.addEventListener('resize', lire)
    window.addEventListener('resize', lire)
    return () => { vv?.removeEventListener('resize', lire); window.removeEventListener('resize', lire) }
  }, [court])
  // Messages retrouvés par leur texte (63A) ; en « Voir comme », jamais les échanges privés
  const { messagerie } = useMessagerie()
  const apercu = useApercu()
  const enApercu = !!apercu.apercu || !!apercu.equipe
  useEffect(() => {
    if (!menu) return
    const raccourci = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); champ.current?.focus() }
    }
    document.addEventListener('keydown', raccourci)
    return () => document.removeEventListener('keydown', raccourci)
  }, [menu])
  // Pages cachées par le Directeur (0069) : ni la page, ni ce qu'elle contient (simulateurs, tâches…) dans la recherche
  const visible = usePageVisible(franchise)
  const toutes = useMemo<Resultat[]>(() => {
    if (!reseau) return []
    if (franchise) {
      const seul = reseau.magasins.length === 1 ? reseau.magasins[0].nom : null
      return [
        ...reseau.magasins.map((m) => ({ type: 'Magasins' as const, libelle: m.nom, detail: [m.ville, m.departement && `Dépt ${m.departement}`].filter(Boolean).join(' · '), cible: lienFiche(m.nom), cle: `m-${m.nom}` })),
        ...espaceFranchise.map((d) => ({ type: 'Pages' as const, libelle: d.libelle, detail: d.description, cible: d.chemin, cle: `p-${d.chemin}` })),
        ...LISTE_SIMULATEURS.map((x) => ({ type: 'Simulateurs' as const, libelle: x.titre, detail: x.question, cible: seul ? lienSimulateurs(seul, x.cle) : `/simulateurs?sim=${x.cle}`, cle: `s-${x.cle}` })),
      ]
    }
    const nbCoach = (c: string) => reseau.magasins.filter((m) => m.coach === c).length
    return [
      ...reseau.magasins.map((m) => ({ type: 'Magasins' as const, libelle: m.nom, detail: [m.ville, m.departement && `Dépt ${m.departement}`, m.coach].filter(Boolean).join(' · '), cible: lienFiche(m.nom), cle: `m-${m.nom}` })),
      ...Object.keys(reseau.coachs).filter((c) => nbCoach(c) > 0).sort((a, b) => a.localeCompare(b, 'fr')).map((c) => ({ type: 'Coachs' as const, libelle: c, detail: `${nbCoach(c)} magasins`, cible: lienCoach(c), cle: `c-${c}` })),
      ...reseau.rrs.map((r) => ({ type: 'Responsables Régionaux' as const, libelle: r.nom, detail: `${reseau.magasins.filter((m) => m.rr?.id === r.id).length} magasins`, cible: lienRR(r.id), cle: `r-${r.id}` })),
      ...franchises(reseau).map((f) => ({ type: 'Franchisés' as const, libelle: f.nom, detail: f.magasins.map((m) => m.nom).join(', '), cible: lienFranchise(f.nom), cle: `f-${f.nom}` })),
      ...(reseau.directeur.nom !== 'Direction du réseau' ? [{ type: 'Direction' as const, libelle: reseau.directeur.nom, detail: reseau.directeur.titre, cible: lienDirecteur(), cle: 'directeur' }] : []),
      ...[...rubriquesMenu(true).flatMap((r) => r.destinations), ...(profil?.role === 'directeur' ? pagesReglages : [])]
        .map((d) => ({ type: 'Pages' as const, libelle: d.libelle, detail: d.description, cible: d.chemin, cle: `p-${d.chemin}` })),
      ...LISTE_SIMULATEURS.map((x) => ({ type: 'Simulateurs' as const, libelle: x.titre, detail: x.question, cible: `/simulateurs?sim=${x.cle}`, cle: `s-${x.cle}` })),
    ]
  }, [reseau, profil?.role, franchise])
  const permis = useCallback((o: Resultat) => !o.cible || visible(o.cible.split('?')[0]), [visible])
  const options = useMemo<Resultat[]>(() => toutes.filter(permis), [toutes, permis])
  // Champ vide : favoris puis dernières fiches ouvertes
  const suivis = useSuivis()
  const enTete = useMemo<Resultat[]>(() => {
    if (franchise) return []
    const magasins = new Map(options.filter((o) => o.type === 'Magasins').map((o) => [o.libelle, o]))
    const s = magasinsSuivis(suivis, new Set(magasins.keys()))
    return [
      ...s.favoris.map((n) => ({ ...magasins.get(n)!, type: 'Favoris' as const, cle: `fav-${n}` })),
      ...s.recents.map((n) => ({ ...magasins.get(n)!, type: 'Consultés récemment' as const, cle: `rec-${n}` })),
    ]
  }, [options, suivis, franchise])

  return (
    <Autocomplete
      options={[...enTete, ...options]}
      openOnFocus={enTete.length > 0 || (!!menu && avecActions)}
      onOpen={simulations.charger}
      groupBy={(o) => o.type}
      getOptionLabel={(o) => o.libelle}
      getOptionKey={(o) => o.cle}
      filterOptions={(opts, { inputValue }) => {
        const t = normaliser(inputValue)
        const actions: Resultat[] = !avecActions ? [] : ACTIONS.filter((a) => !t || normaliser(`${a.libelle} ${a.mots}`).includes(t))
          .map((a) => ({ type: 'Actions' as const, libelle: a.libelle, detail: '', cible: '', cle: `a-${a.choix}`, faire: { choix: a.choix } }))
        if (!t) return [...enTete, ...actions.slice(0, 3)]
        // « visite agde » : le geste sur les magasins trouvés, puis ce que la recherche trouve pour « agde »
        const lu = avecActions ? lireGeste(t) : null
        if (lu) {
          const magasins = opts.filter((o) => o.type === 'Magasins' && normaliser(`${o.libelle} ${o.detail}`).includes(lu.reste))
            .sort((a, b) => Number(!normaliser(a.libelle).includes(lu.reste)) - Number(!normaliser(b.libelle).includes(lu.reste))).slice(0, 3)
          if (magasins.length) {
            return magasins.map((m) => ({ type: 'Actions' as const, libelle: lu.geste.libelle(m.libelle), detail: m.detail, cible: lu.geste.lien ? lu.geste.lien(m.libelle) : lu.geste.vue ? `${lienFiche(m.libelle)}?vue=${lu.geste.vue}` : '',
              cle: `g-${lu.geste.mots[0]}-${m.libelle}`, faire: lu.geste.faire ? { choix: lu.geste.faire, magasin: m.libelle } : undefined }))
          }
        }
        // Le nom trouvé passe avant ce qui ne le cite qu'en détail : la fiche d'un Coach avant ses magasins
        const rang = (o: Resultat) => (normaliser(o.libelle).includes(t) ? 0 : 1)
        const trouves = opts.filter((o) => o.type !== 'Favoris' && o.type !== 'Consultés récemment' && normaliser(`${o.libelle} ${o.detail}`).includes(t))
        const meilleur = new Map<Resultat['type'], number>()
        for (const o of trouves) meilleur.set(o.type, Math.min(meilleur.get(o.type) ?? 1, rang(o)))
        const ordre = (o: Resultat) => meilleur.get(o.type)! * 10 + ordreTypes.indexOf(o.type)
        const tries = trouves.sort((a, b) => ordre(a) - ordre(b) || rang(a) - rang(b)).slice(0, 12)
        // Un magasin trouvé : ses actions directes (« Saisir une visite à Annecy »)
        const premier = tries.find((o) => o.type === 'Magasins')
        const surMagasin: Resultat[] = avecActions && premier ? [...ACTIONS.filter((a) => a.avecMagasin)
          .map((a) => ({ type: 'Actions' as const, libelle: `${a.avecMagasin} ${premier.libelle}`, detail: '', cible: '', cle: `a-${a.choix}-${premier.libelle}`, faire: { choix: a.choix, magasin: premier.libelle } })),
          { type: 'Actions' as const, libelle: `Carnet de ${premier.libelle}`, detail: '', cible: `${lienFiche(premier.libelle)}?vue=carnet`, cle: `a-carnet-${premier.libelle}` },
          { type: 'Actions' as const, libelle: `Simuler pour ${premier.libelle}`, detail: '', cible: lienSimulateurs(premier.libelle), cle: `a-simuler-${premier.libelle}` }] : []
        // Franchisé : ses tâches, comptes rendus, simulations enregistrées et cibles de prospection, retrouvés par leur texte
        if (franchise) return [...tries, ...(reseau && t.length >= 3 ? resultatsFranchise(reseau, profil, simulations, t) : [])].filter(permis)
        const messages: Resultat[] = []
        if (reseau && messagerie && t.length >= 3) {
          for (const x of [...messagerie.messages].reverse()) {
            if (!x.texte || (enApercu && x.destinataire) || !normaliser(x.texte).includes(t)) continue
            const f = filDe(x, messagerie)
            if (!f) continue
            const titre = f.genre === 'magasin' ? f.magasin : f.genre === 'groupe' ? (messagerie.groupes.find((g) => g.id === f.id)?.nom ?? 'Groupe') : nomDe(reseau, f.cle)
            const lien = lienFil(f)
            const texte = x.texte.replace(/\s+/g, ' ')
            messages.push({ type: 'Messages', libelle: texte.length > 90 ? `${texte.slice(0, 90)}…` : texte, detail: `${titre} · ${x.auteurNom}`, cible: `${lien}${lien.includes('?') ? '&' : '?'}message=${x.id}`, cle: `msg-${x.id}` })
            if (messages.length >= 5) break
          }
        }
        return [...tries, ...surMagasin, ...messages, ...actions].filter(permis)
      }}
      noOptionsText="Aucun résultat"
      value={null}
      blurOnSelect
      clearOnBlur
      onChange={(_e, o) => { if (!o) return; if (o.faire) creer(o.faire.choix, o.faire.magasin); else naviguer(o.cible) }}
      renderOption={({ key, ...props }, o) => (
        <Box component="li" key={key} {...props} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', minHeight: 48 }}>
          <Box sx={{ color: 'text.secondary', display: 'flex' }}>{icones[o.type]}</Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>{o.libelle}</Typography>
            <Typography variant="caption" color="text.secondary">{o.detail}</Typography>
          </Box>
        </Box>
      )}
      sx={{ width: '100%', maxWidth: 560 }}
      slotProps={court ? {
        // Collée sous l'en-tête noir (64 px), bord à bord, jusqu'en bas de l'écran
        popper: { sx: { width: '100vw !important' }, modifiers: [{ name: 'offset', options: { offset: [0, 12] } }] },
        paper: { 'data-recherche-telephone': '', sx: { mt: 0, borderRadius: 0, boxShadow: 'none', height: 'calc(100dvh - 64px)',
          '& .MuiAutocomplete-listbox': { maxHeight: hauteurVisible ? `${Math.max(hauteurVisible - 64, 200)}px` : 'calc(100dvh - 64px)', py: 1 } } } as object,
      } : { paper: { sx: { mt: 1 } }, popper: menu ? { placement: 'bottom-start', sx: { width: '420px !important' } } : undefined }}
      renderInput={(p) => (
        <Box ref={p.slotProps.input.ref} data-recherche-telephone={court ? '' : undefined} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: court || menu ? 1.25 : 2, height: menu ? 40 : 44, borderRadius: 2, bgcolor: surFonce ? 'rgba(255,255,255,0.12)' : 'action.hover', border: menu && !surFonce ? '1px solid' : 0, borderColor: 'divider' }}>
          <SearchIcon sx={{ color: surFonce ? '#ffffff' : 'text.secondary', fontSize: menu ? 20 : 24 }} />
          <InputBase
            inputRef={champ}
            inputProps={{ ...p.slotProps.htmlInput, 'aria-label': 'Recherche globale', 'aria-keyshortcuts': menu ? 'Control+K' : undefined }}
            placeholder={court ? 'Rechercher' : menu ? (franchise ? 'Rechercher' : 'Rechercher ou agir') : 'Rechercher un magasin, une personne, une ville'}
            sx={{ flex: 1, fontSize: menu ? '0.875rem' : '1rem' /* sous 16 px, l'iPhone agrandit la page */, color: surFonce ? '#ffffff' : 'text.primary', '& input::placeholder': { color: surFonce ? 'rgba(255,255,255,0.78)' : 'text.secondary', opacity: 1 } }}
          />
          {menu && <Box component="kbd" aria-hidden sx={{ fontFamily: 'inherit', fontSize: '0.75rem', color: surFonce ? 'rgba(255,255,255,0.78)' : 'text.secondary', border: '1px solid', borderColor: surFonce ? 'rgba(255,255,255,0.3)' : 'divider', borderRadius: 1, px: 0.5, whiteSpace: 'nowrap' }}>Ctrl K</Box>}
        </Box>
      )}
    />
  )
}
