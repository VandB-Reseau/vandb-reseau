// Réglages de la concurrence (Joseph, 11/12/2026) : l'ancien onglet « Repères » de la page Concurrence vient dans les
// Paramètres, réglé par le Directeur seul. Trois cartes, chacune avec son propre enregistrement : le CA moyen par salarié
// (estimations), les enseignes et leur CA moyen d'une boutique, le panier de référence rangé par univers avec le prix
// conseillé V and B. Tout reste dans la clé « concurrence_reperes » d'app_config.
import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import { styleBloc, styleEnteteBloc, LigneVide } from './Section'
import { Pastille, cartouche } from './Social'
import { useReseau } from '../data/ReseauContext'
import { enregistrerReperesConcurrence } from '../data/chargement'
import {
  FAMILLES, MAX_PRODUITS_UNIVERS, REPERES_DEFAUT, UNIVERS_PANIER, enseigneDefautDe, nouvelId,
  type Enseigne, type Famille, type ProduitPanier, type Reperes, type UniversPanier,
} from '../data/concurrence'
import type { Reseau } from '../data/modele'

type Props = { reseau: Reseau; signaler: (m: string) => void }
const ligne = { display: 'flex', gap: 1.5, alignItems: 'center', py: 1.25, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap' } as const
const entier = (v: string) => (v.trim() && Number(v) > 0 ? Math.round(Number(v)) : null)
const montant = (v: string) => { const n = Number(v.replace(/\s/g, '').replace(',', '.')); return v.trim() && Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null }
const texteMontant = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

function Pied({ modifie, envoi, valide = true, annuler, enregistrer }: { modifie: boolean; envoi: boolean; valide?: boolean; annuler: () => void; enregistrer: () => void }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, mt: 3, justifyContent: 'flex-end' }}>
      <Button disabled={!modifie || envoi} onClick={annuler} sx={{ minHeight: 48 }}>Annuler</Button>
      <Button variant="contained" disabled={!modifie || envoi || !valide} onClick={enregistrer} sx={{ minHeight: 48 }}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</Button>
    </Box>
  )
}

// Chaque carte n'enregistre que sa partie, sur les repères relus à l'instant (une autre carte a pu changer entre-temps)
function useEnregistrer({ reseau, signaler }: Props) {
  const { recharger } = useReseau()
  const [envoi, setEnvoi] = useState(false)
  const enregistrer = async (partie: Partial<Reperes>, ok: string) => {
    setEnvoi(true)
    try {
      await enregistrerReperesConcurrence({ ...(reseau.reperesConcurrence ?? REPERES_DEFAUT), ...partie })
      await recharger(); signaler(ok)
    } catch { signaler('Les réglages de la concurrence n’ont pas pu être enregistrés. Vérifie ta connexion et réessaie.') }
    finally { setEnvoi(false) }
  }
  return { envoi, enregistrer }
}

export function ReglagesConcurrence(p: Props) {
  return <><RegleCaSalarie {...p} /><RegleEnseignes {...p} /><ReglePanier {...p} /></>
}

function RegleCaSalarie(p: Props) {
  const reperes = p.reseau.reperesConcurrence ?? REPERES_DEFAUT
  const initiaux = () => Object.fromEntries(FAMILLES.map((f) => [f.cle, String(reperes.caParSalarie[f.cle])])) as Record<Famille, string>
  const [ratios, setRatios] = useState(initiaux)
  const { envoi, enregistrer } = useEnregistrer(p)
  const modifie = JSON.stringify(ratios) !== JSON.stringify(initiaux())
  const valide = FAMILLES.every((f) => entier(ratios[f.cle]) !== null)
  return (
    <Card component="section" aria-label="CA moyen par salarié">
      <Box sx={styleBloc}>
        <Box sx={styleEnteteBloc}><Typography component="h2" sx={cartouche}>CA moyen par salarié</Typography></Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
          {FAMILLES.map((f) => <TextField key={f.cle} label={`${f.libelle} (€ HT)`} value={ratios[f.cle]} onChange={(e) => setRatios((r) => ({ ...r, [f.cle]: e.target.value.replace(/[^\d]/g, '') }))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }} />)}
        </Box>
        <Pied modifie={modifie} envoi={envoi} valide={valide} annuler={() => setRatios(initiaux())}
          enregistrer={() => void enregistrer({ caParSalarie: Object.fromEntries(FAMILLES.map((f) => [f.cle, entier(ratios[f.cle])!])) as Record<Famille, number> }, 'CA moyen par salarié enregistré.')} />
      </Box>
    </Card>
  )
}

type LigneEnseigne = { nom: string; famille: Famille; caMoyen: string; source: string }
function RegleEnseignes(p: Props) {
  const reperes = p.reseau.reperesConcurrence ?? REPERES_DEFAUT
  const initiaux = (): LigneEnseigne[] => reperes.enseignes.map((e) => ({ nom: e.nom, famille: e.famille, caMoyen: e.caMoyen ? String(e.caMoyen) : '', source: e.source ?? '' }))
  const [enseignes, setEnseignes] = useState(initiaux)
  // Une enseigne proposée par défaut et retirée ici ne revient pas à la prochaine mise à jour de la liste
  const [retirees, setRetirees] = useState<string[]>(() => reperes.retirees ?? [])
  const { envoi, enregistrer } = useEnregistrer(p)
  const modifie = JSON.stringify(enseignes) !== JSON.stringify(initiaux())
  const aRenseigner = enseignes.filter((e) => e.nom.trim() && !entier(e.caMoyen)).length
  // Un CA corrigé à la main n'a plus la source du chiffre proposé
  const changer = (i: number, x: Partial<LigneEnseigne>) => setEnseignes((l) => l.map((e, j) => (j === i ? { ...e, ...x, ...('caMoyen' in x ? { source: '' } : {}) } : e)))
  const retirer = (i: number) => {
    const d = enseigneDefautDe(enseignes[i].nom)
    if (d) setRetirees((r) => [...r, d.nom])
    setEnseignes((l) => l.filter((_, j) => j !== i))
  }
  const valider = () => {
    const vus = new Set<string>()
    const liste: Enseigne[] = enseignes.map((e) => ({ nom: e.nom.trim().slice(0, 80), famille: e.famille, caMoyen: entier(e.caMoyen), ...(e.source && entier(e.caMoyen) ? { source: e.source } : {}) }))
      .filter((e) => e.nom && !vus.has(e.nom.toLowerCase()) && (vus.add(e.nom.toLowerCase()), true))
    const gardees = new Set(liste.map((e) => (enseigneDefautDe(e.nom)?.nom ?? e.nom).toLowerCase()))
    void enregistrer({ enseignes: liste, retirees: [...new Set(retirees)].filter((n) => !gardees.has(n.toLowerCase())) }, 'Enseignes enregistrées.')
  }
  return (
    <Card component="section" aria-label="Enseignes concurrentes" sx={{ mt: 2 }}>
      <Box sx={styleBloc}>
        <Box sx={styleEnteteBloc}>
          <Typography component="h2" sx={cartouche}>Enseignes concurrentes</Typography>
          {aRenseigner > 0 && <Pastille ton="orange">{`${aRenseigner} CA moyen à renseigner`}</Pastille>}
        </Box>
        {!enseignes.length && <LigneVide>Aucune enseigne.</LigneVide>}
        {enseignes.map((e, i) => (
          <Box key={i} sx={ligne}>
            <TextField label="Enseigne" value={e.nom} onChange={(x) => changer(i, { nom: x.target.value })} sx={{ flex: '2 1 180px' }} slotProps={{ htmlInput: { maxLength: 80 } }} />
            <TextField select label="Famille" value={e.famille} onChange={(x) => changer(i, { famille: x.target.value as Famille })} sx={{ flex: '1 1 150px' }}>
              {FAMILLES.filter((f) => f.cle === 'reseau' || f.cle === 'bar').map((f) => <MenuItem key={f.cle} value={f.cle} sx={{ minHeight: 48 }}>{f.libelle}</MenuItem>)}
            </TextField>
            <TextField label="CA moyen d’une boutique (€ HT)" value={e.caMoyen} onChange={(x) => changer(i, { caMoyen: x.target.value.replace(/[^\d]/g, '') })}
              helperText={e.source || (!entier(e.caMoyen) ? 'À renseigner' : 'Réglé par le Directeur')} sx={{ flex: '1 1 200px' }} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 10 } }} />
            <IconButton onClick={() => retirer(i)} aria-label={`Retirer ${e.nom || 'cette enseigne'}`} sx={{ width: 48, height: 48 }}><DeleteOutlineOutlined /></IconButton>
          </Box>
        ))}
        <Button startIcon={<AddOutlined />} onClick={() => setEnseignes((l) => [...l, { nom: '', famille: 'reseau', caMoyen: '', source: '' }])} sx={{ minHeight: 48, mt: 1 }}>Ajouter une enseigne</Button>
        <Pied modifie={modifie} envoi={envoi} annuler={() => { setEnseignes(initiaux()); setRetirees(reperes.retirees ?? []) }} enregistrer={valider} />
      </Box>
    </Card>
  )
}

type LigneProduit = { id: string; libelle: string; univers: UniversPanier; prix: string }
function ReglePanier(p: Props) {
  const reperes = p.reseau.reperesConcurrence ?? REPERES_DEFAUT
  const initiaux = (): LigneProduit[] => reperes.panier.map((x) => ({ id: x.id, libelle: x.libelle, univers: x.univers, prix: texteMontant(x.prixConseille) }))
  const [liste, setListe] = useState(initiaux)
  const { envoi, enregistrer } = useEnregistrer(p)
  const modifie = JSON.stringify(liste) !== JSON.stringify(initiaux())
  const valide = liste.every((x) => !x.prix.trim() || montant(x.prix) !== null)
  const changer = (id: string, x: Partial<LigneProduit>) => setListe((l) => l.map((y) => (y.id === id ? { ...y, ...x } : y)))
  const valider = () => {
    const panier: ProduitPanier[] = liste.map((x) => ({ id: x.id, libelle: x.libelle.trim().slice(0, 120), univers: x.univers, prixConseille: montant(x.prix) })).filter((x) => x.libelle)
    void enregistrer({ panier }, 'Panier de référence enregistré.')
  }
  return (
    <Card component="section" aria-label="Panier de référence" sx={{ mt: 2 }}>
      <Box sx={styleBloc}>
        <Box sx={styleEnteteBloc}><Typography component="h2" sx={cartouche}>Panier de référence</Typography></Box>
        {UNIVERS_PANIER.map((u) => {
          const produits = liste.filter((x) => x.univers === u.cle)
          return (
            <Box key={u.cle} role="group" aria-label={u.libelle} sx={{ mt: 1.5 }}>
              <Typography component="h3" sx={{ fontWeight: 700 }}>{`${u.libelle} · ${produits.length} produit${produits.length > 1 ? 's' : ''}`}</Typography>
              {!produits.length && <LigneVide>Aucun produit à relever.</LigneVide>}
              {produits.map((x, i) => (
                <Box key={x.id} sx={ligne}>
                  <TextField label={`Produit ${i + 1} (marque, format)`} value={x.libelle} onChange={(e) => changer(x.id, { libelle: e.target.value })} sx={{ flex: '3 1 240px' }} slotProps={{ htmlInput: { maxLength: 120 } }} />
                  <TextField label="Prix conseillé V and B (€ TTC)" value={x.prix} onChange={(e) => changer(x.id, { prix: e.target.value.replace(/[^\d,.]/g, '') })}
                    error={!!x.prix.trim() && montant(x.prix) === null} sx={{ flex: '1 1 180px' }} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 9 } }} />
                  <IconButton onClick={() => setListe((l) => l.filter((y) => y.id !== x.id))} aria-label={`Retirer ${x.libelle || 'ce produit'}`} sx={{ width: 48, height: 48 }}><DeleteOutlineOutlined /></IconButton>
                </Box>
              ))}
              {produits.length < MAX_PRODUITS_UNIVERS && (
                <Button startIcon={<AddOutlined />} onClick={() => setListe((l) => [...l, { id: nouvelId(), libelle: '', univers: u.cle, prix: '' }])} sx={{ minHeight: 48, mt: 0.5 }}>{`Ajouter un produit ${u.cle === 'cave' ? 'de cave' : u.cle === 'bar' ? 'de bar' : 'pour l’extérieur'}`}</Button>
              )}
            </Box>
          )
        })}
        <Pied modifie={modifie} envoi={envoi} valide={valide} annuler={() => setListe(initiaux())} enregistrer={valider} />
      </Box>
    </Card>
  )
}
