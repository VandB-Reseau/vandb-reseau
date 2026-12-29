import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { moteur as E, reglagesDeDepart, type Etat } from '../etat'
import type { Rayon } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Nombre, Repli } from '../ui'

const MOIS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
type Cle = 'franco' | 'delai' | 'seuil' | 'promoTx' | 'perte' | 'tamponFut' | 'maxBasc' | 'tolPrix' | 'elast' | 'objMx' | 'cible' | 'maxEntre' | 'destN' | 'report'
const COMMANDE: [Cle, string, number?][] = [['franco', 'Franco de la centrale, hors consignes (€)'], ['delai', 'Jours entre la commande et la livraison', 90], ['seuil', 'Sauter la commande si attendre coûte moins de (% de la marge d’une semaine)', 100],
  ['promoTx', 'Remise habituelle d’une promo de la centrale (%)', 100], ['perte', 'Perte au tirage des fûts (%)', 100], ['tamponFut', 'Stock minimum par style de fût (litres)']]
const COEUR: [Cle, string, number?][] = [['maxBasc', 'Remplacements au maximum par commande'], ['maxEntre', 'Références cœur de gamme à faire entrer par commande, au maximum'], ['tolPrix', 'Écart de prix accepté entre l’ancien et le nouveau (%)', 100],
  ['report', 'Part des ventes de l’ancien reprise par le nouveau (%)', 100], ['elast', 'Ventes gagnées pour 100 % de place en plus (%)', 100], ['objMx', 'Équilibre du mix visé à 6 mois (sur 100)', 100],
  ['cible', 'Taille visée du magasin, en références (0 = comme aujourd’hui, entre 1 000 et 1 300)'], ['destN', 'Produits à déstocker par mois (0 = calculé par le plan)', 200]]

function Ligne({ libelle, children }: { libelle: string; children: ReactNode }) {
  return <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 0.75, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}><Typography variant="body2" sx={{ flex: 1 }}>{libelle}</Typography>{children}</Box>
}

export function Reglages({ g }: { g: Gamme }) {
  const e = g.calcul.etat, non = !g.ecriture
  const poser = (f: (n: Etat) => void) => g.agir(f, { message: 'Réglage changé.' })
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
            <TableHead><TableRow><TableCell>Rayon</TableCell><TableCell align="right">Meilleures ventes</TableCell><TableCell align="right">Autres</TableCell><TableCell align="right">Carton de</TableCell><TableCell align="right">Stock maxi (jours)</TableCell></TableRow></TableHead>
            <TableBody>
              {rayons.map((k) => {
                const r = e.rayons[k]
                return (
                  <TableRow key={k}>
                    <TableCell>{r.n}</TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : minimum des meilleures ventes`} valeur={r.t[0]} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].t[0] = v; n.vol = 'perso' })} /></TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : minimum des autres`} valeur={r.t[1]} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].t[1] = v; n.vol = 'perso' })} /></TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : carton de`} valeur={r.lot} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].lot = Math.max(1, Math.round(v)) })} /></TableCell>
                    <TableCell align="right"><Nombre largeur={76} label={`${r.n} : stock maxi en jours`} valeur={r.max} desactive={non} onChange={(v) => poser((n) => { n.rayons[k].max = Math.max(1, v) })} /></TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <FormControlLabel sx={{ minHeight: 48 }} control={<Switch checked={e.lentSansTampon} disabled={non} onChange={(x) => { const v = x.target.checked; poser((n) => { n.lentSansTampon = v }) }} />} label="Pas de minimum pour les bières au sol trop lentes" />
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
      <Repli carte titre="Durée de vie en rayon, en mois">{Object.entries(E.VIE).map(([k, [nom]]) => <Ligne key={k} libelle={nom}><Nombre label={`Durée de vie : ${nom}`} valeur={e.vie[k]} desactive={non} onChange={(v) => poser((n) => { n.vie[k] = v })} /></Ligne>)}</Repli>
      {g.ecriture && <Box><Button onClick={() => g.agir(reglagesDeDepart, { message: 'Valeurs de départ remises.' })} sx={{ minHeight: 48 }}>Remettre les valeurs de départ</Button></Box>}
    </Stack>
  )
}
