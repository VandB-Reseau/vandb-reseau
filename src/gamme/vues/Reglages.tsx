import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { EmptyState } from '../../components/EmptyState'
import { PasActivee, chargerReferentiel, enregistrerReglages } from '../donnees'
import { moteur as E, reglagesDuReseau, type Referentiel, type ReglagesReseau } from '../etat'
import type { Rayon } from '../moteur/moteur'
import { Carte, Nombre, Repli } from '../ui'
import { Reseau, type MessageReseau } from './Reseau'

// Réglages de l'app, groupe « Gamme » (Joseph, 29/12/2026) : communs à tous les magasins, tenus par le Directeur

const MOIS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
type Cle = 'franco' | 'delai' | 'seuil' | 'promoTx' | 'perte' | 'tamponFut' | 'maxBasc' | 'tolPrix' | 'elast' | 'objMx' | 'maxEntre' | 'destN' | 'report'
const COMMANDE: [Cle, string, number?][] = [['franco', 'Franco de la centrale, hors consignes (€)'], ['delai', 'Jours entre la commande et la livraison', 90], ['seuil', 'Sauter la commande si attendre coûte moins de (% de la marge d’une semaine)', 100],
  ['promoTx', 'Remise habituelle d’une promo de la centrale (%)', 100], ['perte', 'Perte au tirage des fûts (%)', 100], ['tamponFut', 'Stock minimum par style de fût (litres)']]
const COEUR: [Cle, string, number?][] = [['maxBasc', 'Remplacements au maximum par commande'], ['maxEntre', 'Références cœur de gamme à faire entrer par commande, au maximum'], ['tolPrix', 'Écart de prix accepté entre l’ancien et le nouveau (%)', 100],
  ['report', 'Part des ventes de l’ancien reprise par le nouveau (%)', 100], ['elast', 'Ventes gagnées pour 100 % de place en plus (%)', 100], ['objMx', 'Équilibre du mix visé à 6 mois (sur 100)', 100],
  ['destN', 'Produits à déstocker par mois (0 = calculé par le plan)', 200]]

function Ligne({ libelle, children }: { libelle: string; children: ReactNode }) {
  return <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 0.75, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}><Typography variant="body2" sx={{ flex: 1 }}>{libelle}</Typography>{children}</Box>
}

export function ReglagesGamme({ rubrique, signaler }: { rubrique: 'coeur' | 'commandes'; signaler: (m: string) => void }) {
  const [lu, setLu] = useState<{ ref?: Referentiel | null; erreur?: unknown }>({})
  const [message, setMessage] = useState<MessageReseau>(null)
  const charger = useCallback(() => { chargerReferentiel().then((ref) => setLu({ ref }), (erreur: unknown) => setLu({ erreur: erreur ?? new Error() })) }, [])
  useEffect(charger, [charger])
  if (lu.erreur) {
    return lu.erreur instanceof PasActivee ? <EmptyState titre="Bientôt disponible" texte="La gamme n’est pas encore ouverte sur ton réseau." />
      : <EmptyState titre="Chargement impossible" texte="Vérifie ta connexion, puis réessaie." action={<Button variant="contained" onClick={() => { setLu({}); charger() }} sx={{ minHeight: 48 }}>Réessayer</Button>} />
  }
  if (lu.ref === undefined) return <Skeleton variant="rounded" height={320} aria-label="Chargement" />
  if (rubrique === 'coeur') return <Reseau referentiel={lu.ref} recharger={charger} message={message} setMessage={setMessage} />
  if (!lu.ref) return <EmptyState titre="Pas encore de cœur de gamme" texte="Dépose d’abord la liste dans « Cœur de gamme »." />
  return <ReglesCommande depart={lu.ref.reglages} signaler={signaler} />
}

function ReglesCommande({ depart, signaler }: { depart?: Partial<ReglagesReseau> | null; signaler: (m: string) => void }) {
  const [base, setBase] = useState(() => reglagesDuReseau(depart))
  const [e, setE] = useState(base)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const non = envoi, modifie = JSON.stringify(e) !== JSON.stringify(base)
  const poser = (f: (n: ReglagesReseau) => void) => setE((x) => { const n = structuredClone(x); f(n); return n })
  const enregistrer = async () => {
    setEnvoi(true); setErreur(null)
    try { await enregistrerReglages(e); setBase(e); signaler('Règles de commande enregistrées pour tous les magasins.') }
    catch (x) { setErreur(x instanceof PasActivee ? 'La mise à jour de la base n’est pas encore passée : les magasins gardent les valeurs de départ.' : 'Les réglages n’ont pas pu être enregistrés. Vérifie ta connexion et réessaie.') }
    finally { setEnvoi(false) }
  }
  const champs = (l: [Cle, string, number?][]) => l.map(([k, t, max]) => <Ligne key={k} libelle={t}><Nombre label={t} max={max} valeur={e[k]} desactive={non} onChange={(v) => poser((n) => { n[k] = v })} /></Ligne>)
  const rayons = (Object.keys(e.rayons) as Rayon[]).filter((k) => k !== 'cof')
  return (
    <Stack spacing={2}>
      <Carte titre="Commande" aide="gammeReglages">
        {champs(COMMANDE)}
        <Ligne libelle="Marge de sécurité sur les top ventes, la moitié du chiffre d’affaires (%)"><Nombre label="Marge de sécurité sur les top ventes" valeur={e.sec.A} desactive={non} onChange={(v) => poser((n) => { n.sec.A = v })} /></Ligne>
        <Ligne libelle="Marge de sécurité sur les bonnes ventes, jusqu’à 80 % du chiffre d’affaires (%)"><Nombre label="Marge de sécurité sur les bonnes ventes" valeur={e.sec.B} desactive={non} onChange={(v) => poser((n) => { n.sec.B = v })} /></Ligne>
      </Carte>
      <Carte titre="Cœur de gamme et plan">{champs(COEUR)}</Carte>
      <Carte titre="Stock minimum par rayon" aide="gammeReglages">
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow><TableCell>Rayon</TableCell><TableCell align="right">Meilleures ventes</TableCell><TableCell align="right">Autres</TableCell><TableCell align="right">Carton de</TableCell></TableRow></TableHead>
            <TableBody>
              {rayons.map((k) => {
                const r = e.rayons[k]
                return (
                  <TableRow key={k}>
                    <TableCell>{r.n}</TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : minimum des meilleures ventes`} valeur={r.t[0]} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].t[0] = v; n.vol = 'perso' })} /></TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : minimum des autres`} valeur={r.t[1]} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].t[1] = v; n.vol = 'perso' })} /></TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : carton de`} valeur={r.lot} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].lot = Math.max(1, Math.round(v)) })} /></TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <FormControlLabel sx={{ minHeight: 48 }} control={<Switch checked={e.lentSansTampon} disabled={non} onChange={(x) => { const v = x.target.checked; poser((n) => { n.lentSansTampon = v }) }} />} label="Pas de minimum pour les bières au sol trop lentes" />
      </Carte>
      <Carte titre="Durée de stock par famille, en mois" aide="gammeReglages">
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow><TableCell>Famille</TableCell><TableCell align="right">Stock au plus</TableCell><TableCell align="right">Durée de vie</TableCell></TableRow></TableHead>
            <TableBody>
              {Object.entries(E.VIE).map(([k, [nom]]) => (
                <TableRow key={k}>
                  <TableCell>{nom}</TableCell>
                  <TableCell align="right"><Nombre largeur={76} label={`Stock au plus : ${nom}`} valeur={e.stock[k]} desactive={non} onChange={(v) => poser((n) => { n.stock[k] = v })} /></TableCell>
                  <TableCell align="right"><Nombre largeur={76} label={`Durée de vie : ${nom}`} valeur={e.vie[k]} desactive={non} onChange={(v) => poser((n) => { n.vie[k] = v })} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Carte>
      <Repli carte titre="Saisonnalité, mois par mois">
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow><TableCell>Famille</TableCell>{MOIS.map((m) => <TableCell key={m} align="right">{m}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {Object.entries(E.SAISONS).map(([k, [nom, base]]) => <TableRow key={k}><TableCell>{nom}</TableCell>{(e.saisons?.[k] ?? base).map((v, i) => <TableCell key={i} align="right"><Nombre largeur={64} label={`${nom}, ${MOIS[i]}`} valeur={v} desactive={non} onChange={(x) => poser((n) => { n.saisons = { ...n.saisons, [k]: (n.saisons?.[k] ?? base).map((y, j) => (j === i ? Math.max(0.01, x) : y)) } })} /></TableCell>)}</TableRow>)}
            </TableBody>
          </Table>
        </TableContainer>
      </Repli>
      {erreur && <Alert severity="error">{erreur}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button disabled={envoi} onClick={() => setE(reglagesDuReseau())} sx={{ minHeight: 48, mr: 'auto' }}>Remettre les valeurs de départ</Button>
        <Button disabled={!modifie || envoi} onClick={() => setE(base)} sx={{ minHeight: 48 }}>Annuler</Button>
        <Button variant="contained" disabled={!modifie || envoi} onClick={() => void enregistrer()} sx={{ minHeight: 48 }}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</Button>
      </Box>
    </Stack>
  )
}
