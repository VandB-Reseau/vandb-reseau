import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import GlobalStyles from '@mui/material/GlobalStyles'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CloseOutlined from '@mui/icons-material/CloseOutlined'
import CloudDoneOutlined from '@mui/icons-material/CloudDoneOutlined'
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined'
import LiquorOutlined from '@mui/icons-material/LiquorOutlined'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import { useAuth } from '../auth/AuthContext'
import { BandeCollante } from '../components/Collant'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { ContenuOnglet, Onglets, type Rubrique } from '../components/Onglets'
import { PageHeader } from '../components/PageHeader'
import { ZonePilotage } from '../pilotage/ZonePilotage'
import { PasActivee, chargerEtats, chargerExemple, chargerMagasin, chargerReferentiel, type Exemple } from './donnees'
import { categoriesManquantes, deIso, etatAnterieur, etatNeuf, etatSuivant, iso, manque, moteur as E, type Exports, type Referentiel } from './etat'
import { useGamme, type Depart, type Gamme } from './useGamme'
import type { Vue } from './vues/AFaire'
import { Commande } from './vues/Commande'
import { Fichiers } from './vues/Fichiers'
import { EtatsDates } from './vues/EtatsDates'
import { MaGamme, Reglages } from './vues/MaGamme'
import { Recap } from './vues/Recap'

// Gamme (Joseph, 29/12/2026) : l'outil HTML des franchisés, dans l'app. Un magasin, ses exports de caisse, et
// tout se calcule sur l'appareil ; le suivi s'enregistre seul en base (migration 0065). Les réglages et la liste du cœur de
// gamme sont communs au réseau, dans les Réglages de l'app (0068).
// Joseph (29/12/2026) : le travail de la gamme d'abord, la commande à la fin
// et (30/12/2026) le dépôt des fichiers en tête : c'est l'accueil tant qu'il en manque un
const RUBRIQUES: Rubrique<Vue>[] = [
  { vue: 'fichiers', libelle: 'Mes fichiers', court: 'Fichiers', icone: <FolderOpenOutlined /> },
  { vue: 'place', libelle: 'Place et réglages', court: 'Place', icone: <ViewModuleOutlined /> },
  { vue: 'gamme', libelle: 'Ma gamme', court: 'Gamme', icone: <LiquorOutlined /> },
  { vue: 'suivi', libelle: 'Mon récap', court: 'Récap', icone: <FactCheckOutlined /> },
  { vue: 'commande', libelle: 'Ma commande', court: 'Commande', icone: <ShoppingCartOutlined /> },
]
const CLE = 'vandb-gamme-magasin'
const dernier = () => { try { return localStorage.getItem(CLE) } catch { return null } }
const retenir = (nom: string) => { try { localStorage.setItem(CLE, nom) } catch { /* stockage indisponible */ } }

const Silhouette = () => <Stack spacing={1.5} aria-busy="true" aria-label="Chargement">{[48, 120, 160].map((h) => <Skeleton key={h} variant="rounded" height={h} />)}</Stack>

const impression = { '@media print': { 'header, nav, .sans-impression, .MuiSelect-icon': { display: 'none !important' } } }

export function PageGamme() {
  return (
    <Box>
      <GlobalStyles styles={impression} />
      <Box className="pas-a-l-impression"><PageHeader titre="Gamme" /></Box>
      <AvecReseau>{(reseau) => <ZonePilotage>{(p) => <Contenu noms={reseau.magasins.filter((m) => m.statut !== 'avenir').map((m) => m.nom)} apercu={!!p.apercu} />}</ZonePilotage>}</AvecReseau>
    </Box>
  )
}

function useLecture<T>(lire: () => Promise<T>) {
  const [r, setR] = useState<{ v?: T; erreur?: unknown }>({})
  useEffect(() => {
    let actif = true
    setR({})
    lire().then((v) => { if (actif) setR({ v }) }, (erreur: unknown) => { if (actif) setR({ erreur: erreur ?? new Error() }) })
    return () => { actif = false }
  }, [lire])
  return r
}
function Panne({ erreur, reessayer }: { erreur: unknown; reessayer: () => void }) {
  if (erreur instanceof PasActivee) return <EmptyState titre="Bientôt disponible" texte="La gamme n’est pas encore ouverte sur ton réseau." />
  return <EmptyState titre="Chargement impossible" texte="Vérifie ta connexion, puis réessaie. Rien n’est perdu." action={<Button variant="contained" onClick={reessayer} sx={{ minHeight: 48 }}>Réessayer</Button>} />
}

function Contenu({ noms: tous, apercu }: { noms: string[]; apercu: boolean }) {
  const { profil } = useAuth()
  const [params, setParams] = useSearchParams()
  const [tour, setTour] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lire = useCallback(() => chargerReferentiel(), [tour])
  const ref = useLecture(lire), recharger = () => setTour((t) => t + 1)
  const noms = useMemo(() => [...tous].sort((a, b) => a.localeCompare(b, 'fr')), [tous])
  const directeur = profil?.role === 'directeur' && !apercu, ecriture = !apercu && profil?.role !== 'direction'

  const referentiel = ref.v
  if (ref.erreur) return <Panne erreur={ref.erreur} reessayer={recharger} />
  if (!referentiel) {
    if (referentiel !== null) return <Silhouette />
    return directeur ? <EmptyState titre="Pas encore de cœur de gamme" texte="La liste du cœur de gamme n’est pas encore chargée." action={<Button component={Link} to="/parametres/reglages?rubrique=coeur" variant="contained" sx={{ minHeight: 48 }}>Déposer la liste</Button>} /> : <EmptyState titre="Bientôt disponible" texte="Le Directeur de réseau doit d’abord charger la liste du cœur de gamme." />
  }
  const exemple = params.get('exemple') === '1'
  // L'exemple s'ouvre comme une page : le bouton retour du téléphone en sort aussi
  const changer = (m: Record<string, string | null>) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(m)) { if (v === null) n.delete(k); else n.set(k, v) } return n }, { replace: m.exemple !== '1' })
  if (exemple) return <Magasin key="exemple" nom={null} referentiel={referentiel} ecriture changer={changer} />
  if (!noms.length) return <EmptyState icone={<StorefrontOutlined />} titre="Aucun magasin rattaché" texte="La direction du réseau peut rattacher des magasins à ton accès." action={<Button variant="outlined" onClick={() => changer({ exemple: '1', vue: null })} sx={{ minHeight: 48 }}>Voir un exemple</Button>} />
  const nom = [params.get('magasin'), dernier()].find((n) => n && noms.includes(n)) ?? noms[0]
  const choisir = (n: string) => { retenir(n); changer({ magasin: n, vue: null, etat: null }) }
  return (
    <>
      {noms.length > 1 && (
        <Autocomplete className="pas-a-l-impression" options={noms} value={nom} disableClearable onChange={(_, n) => choisir(n)} openText="Ouvrir la liste" closeText="Fermer la liste" noOptionsText="Aucun magasin de ce nom"
          slotProps={{ popupIndicator: { sx: { width: 48, height: 48 } } }} sx={{ maxWidth: 400, mb: 2 }}
          renderInput={(x) => <TextField {...x} label="Magasin" sx={{ '& .MuiInputBase-root': { py: 0 }, '& input': { height: 48, boxSizing: 'border-box' } }} />} />
      )}
      <Magasin key={nom} nom={nom} referentiel={referentiel} ecriture={ecriture} changer={changer} />
    </>
  )
}

interface PropsMagasin { nom: string | null; referentiel: Referentiel; ecriture: boolean; changer: (m: Record<string, string | null>) => void }

function depuisExemple(x: Exemple): Depart {
  const ligne = (cles: string[]) => (l: unknown[]) => Object.fromEntries(cles.map((k, i) => [k, l[i]]))
  const stock = x.stock.map(ligne(['code', 'nom', 'stk', 'val', 'pr', 'cat', 'sc'])), ventes = (l: unknown[][]) => l.map(ligne(['code', 'nom', 'q', 'v', 'ca', 'mb']))
  const fichier = (fam: string, sig: string, rows: unknown[]) => [{ nom: 'exemple', fam, sig, n: rows.length, rows }]
  const exports = { stock: fichier('Stock', 'e1', stock), cave: fichier('Ventes de la cave', 'e2', ventes(x.cave)), bar: fichier('Ventes du bar', 'e3', ventes(x.bar)) } as unknown as Exports
  return { etat: { ...etatNeuf(), deb: x.deb, fin: x.fin }, exports, version: 0, majLe: null, majNom: null, jour: deIso(x.jour), le: null }
}

// L'état demandé, sinon le plus récent. Une date qui n'existe pas encore prépare un nouvel état : il s'enregistre au premier geste
async function ouvrirEtat(nom: string, voulu: string | null, ecriture: boolean): Promise<{ depart: Depart; etats: string[] | null }> {
  const etats = await chargerEtats(nom), auj = iso(new Date())
  if (!etats) return { depart: { ...(await chargerMagasin(nom, null)), jour: new Date(), le: null }, etats }
  const neuf = ecriture && !!voulu && /^20\d\d-\d\d-\d\d$/.test(voulu) && voulu <= auj && !etats.includes(voulu)
  const le = voulu && (neuf || etats.includes(voulu)) ? voulu : etats[0] ?? auj, avant = etats.find((d) => d < le), base = neuf ? avant ?? etats.at(-1) : undefined
  const m = await chargerMagasin(nom, le), b = base ? await chargerMagasin(nom, base) : null
  return { depart: { ...m, ...(b && { etat: avant ? etatSuivant(b.etat) : etatAnterieur(b.etat) }), ...(b && avant && { precedent: b.exports }), jour: deIso(le), le }, etats: etats.includes(le) ? etats : [...etats, le].sort().reverse() }
}

function Magasin(p: PropsMagasin) {
  const [tour, setTour] = useState(0)
  const { nom } = p
  const [params] = useSearchParams(), voulu = params.get('etat')
  const lire = useCallback(async (): Promise<{ depart: Depart; etats: string[] | null } | null> => {
    if (nom) return ouvrirEtat(nom, voulu, p.ecriture)
    const x = await chargerExemple()
    return x && { depart: depuisExemple(x), etats: null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nom, tour, voulu, p.ecriture])
  const r = useLecture(lire), recharger = () => setTour((t) => t + 1)
  if (r.erreur) return <Panne erreur={r.erreur} reessayer={recharger} />
  if (r.v === undefined) return <Silhouette />
  if (!r.v) return <EmptyState titre="Pas encore d’exemple" texte="Le Directeur de réseau n’a pas encore chargé le magasin d’exemple." action={<Button variant="outlined" onClick={() => p.changer({ exemple: null, vue: 'fichiers' })} sx={{ minHeight: 48 }}>Revenir à mon magasin</Button>} />
  return <Outil key={r.v.depart.le} {...p} {...r.v} recharger={recharger} />
}

function Outil({ nom, referentiel, ecriture, changer, depart, etats, recharger }: PropsMagasin & { depart: Depart; etats: string[] | null; recharger: () => void }) {
  const [params] = useSearchParams()
  const { g, bandeau } = useGamme(nom, depart, referentiel, ecriture, recharger)
  const { A, etat } = g.calcul
  const pret = !!A && (!nom || !manque(etat, g.exports))
  // Arrivée sans tous les fichiers : on reste sur « Mes fichiers » quand le dernier manque arrive, jusqu'au choix d'un onglet
  const [depot, setDepot] = useState(!pret)
  const demandee = RUBRIQUES.find((r) => r.vue === params.get('vue'))?.vue ?? (depot ? 'fichiers' : 'gamme')
  const vue: Vue = pret ? demandee : 'fichiers'
  const aller = (v: Vue) => { setDepot(false); changer({ vue: v === 'gamme' ? null : v, univers: null }); window.scrollTo({ top: 0 }) }
  const verdict = useMemo(() => (A && vue === 'commande' ? E.verdict(A, etat.n) : null), [A, etat.n, vue])
  const magasin = nom ?? 'Magasin d’exemple'
  // Tant qu'il manque un fichier, seuls les fichiers ont quelque chose à montrer
  const rubriques = RUBRIQUES.filter((r) => (nom || r.vue !== 'fichiers') && (pret || r.vue === 'fichiers'))
  return (
    <>
      {nom && depart.le && etats && <EtatsDates g={g} nom={nom} le={depart.le} etats={etats} ouvrir={(d) => changer({ etat: d, univers: null })} />}
      <Etat g={g} nom={nom} />
      <Typography component="p" className="impression-seule" sx={{ fontWeight: 700 }}>{magasin}</Typography>
      {rubriques.length > 1 && <Onglets libelle="Gamme" rubriques={rubriques} valeur={vue} onChange={aller} />}
      {!nom && (
        <BandeCollante sx={{ '@media print': { display: 'none' } }}>
          <Alert severity="info" sx={{ py: 0, alignItems: 'center', '& .MuiAlert-action': { pt: 0, alignItems: 'center' } }}
            action={<Button variant="contained" startIcon={<CloseOutlined />} onClick={() => { changer({ exemple: null, vue: null, univers: null }); window.scrollTo({ top: 0 }) }} sx={{ minHeight: 48, whiteSpace: 'nowrap' }}>Quitter l’exemple</Button>}>Exemple. Rien n’est enregistré.</Alert>
        </BandeCollante>
      )}
      <ContenuOnglet>
        {nom && <Incomplet g={g} ouvrir={vue === 'fichiers' ? undefined : () => aller('fichiers')} />}
        {vue === 'gamme' && A && <MaGamme g={g} A={A} univers={params.get('univers')} ouvrir={(u) => { changer({ vue: null, univers: u }); window.scrollTo({ top: 0 }) }} aller={aller} />}
        {vue === 'place' && A && <Reglages g={g} A={A} referentiel={referentiel} aller={aller} />}
        {vue === 'suivi' && A && <Recap g={g} A={A} magasin={magasin} />}
        {vue === 'fichiers' && <Fichiers g={g} classement={referentiel.classement} aller={aller} accueil={pret ? null : magasin} exemple={() => { changer({ exemple: '1', vue: null, univers: null }); window.scrollTo({ top: 0 }) }} />}
        {vue === 'commande' && A && verdict && <Commande g={g} A={A} verdict={verdict} aller={aller} magasin={magasin} />}
      </ContenuOnglet>
      {bandeau}
    </>
  )
}

function Incomplet({ g, ouvrir }: { g: Gamme; ouvrir?: () => void }) {
  const m = categoriesManquantes(g.exports)
  if (!m.stock.length && !m.ventes.length) return null
  const l = (x: string[]) => x.join(', ').toLowerCase()
  return (
    <Alert severity="warning" sx={{ mb: 2, alignItems: 'center' }} action={ouvrir && <Button color="inherit" onClick={ouvrir} sx={{ minHeight: 48 }}>Mes fichiers</Button>}>
      {m.stock.length > 0 && <>Il manque le stock : {l(m.stock)}. Ces produits passent pour épuisés. </>}
      {m.ventes.length > 0 && <>Il manque les ventes : {l(m.ventes)}. Rien ne sort de ces familles en attendant.</>}
    </Alert>
  )
}

function Etat({ g, nom }: { g: Gamme; nom: string | null }) {
  if (!nom) return null
  if (g.enregistrement === 'conflit') return <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={g.reessayer} sx={{ minHeight: 48 }}>Recharger</Button>}>Ce magasin a été modifié depuis un autre écran. Ta dernière action n’est pas enregistrée.</Alert>
  if (g.enregistrement === 'erreur') return <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={g.reessayer} sx={{ minHeight: 48 }}>Réessayer</Button>}>L’enregistrement n’a pas abouti. Garde cette page ouverte.</Alert>
  const quand = g.majLe ? new Date(g.majLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : null
  return (
    <Box role="status" className="pas-a-l-impression" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, minHeight: 24, color: 'text.secondary' }}>
      {g.ecriture ? (g.enregistrement === 'en_cours' ? <Typography variant="body2">Enregistrement…</Typography> : quand && <><CloudDoneOutlined fontSize="small" /><Typography variant="body2">Enregistré{g.majNom ? `, ouvert depuis la version de ${g.majNom} du ${quand}` : ''}</Typography></>)
        : <Typography variant="body2">Lecture seule{quand ? `, version du ${quand}` : ''}</Typography>}
    </Box>
  )
}
