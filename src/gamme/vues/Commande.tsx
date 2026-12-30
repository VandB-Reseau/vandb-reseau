import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import PrintOutlined from '@mui/icons-material/PrintOutlined'
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined'
import { Pastille } from '../../components/Social'
import { styleBloc } from '../../components/Section'
import { RAYONS_COMMANDE, dejaPassee, lignesCommande, moteur as E, passerCommande, type Analyse, type LigneCommande, type Verdict } from '../etat'
import { telechargerCommande } from '../exportsExcel'
import type { Gamme } from '../useGamme'
import { Carte, Jauge, Liste, Petit, Quantite, Repli, eur, jourEntier, n0, n1, plusJours, s } from '../ui'
import { Actions, CarteVerdict, type Vue } from './AFaire'
import { Remplacement } from './Remplacement'

const PERIODES = [21, 28, 35, 42]
const sansConsigne = (nom: string) => nom.replace(/^F[uû]t /i, '').replace(/\(CONSIGNE.*/i, '').trim()

export function Commande({ g, A, verdict, aller, magasin }: { g: Gamme; A: Analyse; verdict: Verdict; aller: (v: Vue) => void; magasin: string }) {
  const e = g.calcul.etat, surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const B = verdict.B
  const L = lignesCommande(B, g.quantites)
  const total = (f: (l: LigneCommande) => boolean) => L.filter(f).reduce((t, l) => t + l.q * l.cu, 0)
  const centrale = total((l) => !l.direct), direct = total((l) => l.direct), passee = dejaPassee(e)
  const besoins = useMemo(() => PERIODES.map((n) => ({ n, vente: E.besoin(A, n).vente })), [A])
  const fin = plusJours(A.auj, e.n), janvier = new Date(A.auj).getMonth() === 0 || new Date(fin).getMonth() === 0
  // Impression : toutes les parties ouvertes, puis la fenêtre d'impression
  const [impression, setImpression] = useState(false)
  useEffect(() => {
    if (!impression) return
    const id = window.setTimeout(() => { window.print(); setImpression(false) }, 100)
    return () => window.clearTimeout(id)
  }, [impression])

  const maintenant = e.bascule ? A.C.L.filter((b) => b.nv) : [], tour = e.bascule ? A.C.L.filter((b) => b.st === 'tour').length : 0, ecoule = e.bascule ? A.C.L.filter((b) => b.st === 'ecoule').length : 0
  const saisie = (l: LigneCommande) => <Quantite valeur={l.q} pas={l.pas} nom={l.n} desactive={!g.ecriture} onChange={(q) => g.saisir(l.k, q)} />

  const etiquettes = (l: LigneCommande) => {
    const p = l.x!.p
    return (
      <Box component="span" sx={{ display: 'inline-flex', gap: 0.5, flexWrap: 'wrap' }}>
        {p.cdg && <Pastille ton="type">Cœur de gamme</Pastille>}
        {p.entre && e.bascule ? <Pastille ton="orange">À faire entrer</Pastille> : p.neuf ? <Pastille ton="orange">Nouveau</Pastille> : p.stk <= 0 ? <Pastille ton="rouge">Épuisé</Pastille> : null}
        {!!l.x!.tp && <Pastille ton="gris">Stock minimum</Pastille>}
        {p.tm0 !== null && p.tm0 < 0.12 && !p.promo && <Pastille ton="orange">Marge basse</Pastille>}
        {p.lent && <Pastille ton="orange">Lente</Pastille>}
      </Box>
    )
  }
  const sousTitre = (l: LigneCommande) => {
    const p = l.x!.p, remplaces = e.bascule ? (p.rep ?? []).filter((o) => o.bas?.nv).map((o) => o.nom) : []
    return `${p.ub}${remplaces.length ? `. Remplace ${remplaces.join(', ')}` : ''}${p.neuf ? '. Prix d’achat estimé, à vérifier' : ''}`
  }
  const retirer = (l: LigneCommande) => g.ecriture && (
    <Button size="small" aria-label={`Retirer : ${l.n}`} className="pas-a-l-impression" onClick={() => g.agir((n) => { n.stop[l.k] = 1 }, { message: `${l.n} n’est plus proposé.` })} sx={{ minHeight: { xs: 48, md: 32 } }}>Retirer</Button>
  )
  const tableau = (lignes: LigneCommande[]) => surPC || impression ? (
    <TableContainer>
      <Table size="small">
        <TableHead><TableRow>
          <TableCell>Produit</TableCell><TableCell align="right">Stock</TableCell><TableCell align="right">Ventes prévues</TableCell><TableCell align="right">Minimum</TableCell>
          <TableCell align="center">À commander</TableCell><TableCell align="right">Montant</TableCell><TableCell className="pas-a-l-impression" />
        </TableRow></TableHead>
        <TableBody>
          {lignes.map((l) => (
            <TableRow key={l.k}>
              <TableCell sx={{ minWidth: 260 }}><Box sx={{ fontWeight: 600 }}>{l.n} {etiquettes(l)}</Box><Petit>{sousTitre(l)}</Petit></TableCell>
              <TableCell align="right">{n0(l.x!.p.stk)}</TableCell>
              <TableCell align="right">{n1(l.x!.f)}{l.x!.sec > 0 && <Petit>+ {Math.round(l.x!.sec * 100)} %</Petit>}</TableCell>
              <TableCell align="right">{l.x!.p.tampon || 0}</TableCell>
              <TableCell align="center">{saisie(l)}</TableCell>
              <TableCell align="right">{eur(l.q * l.cu)}</TableCell>
              <TableCell className="pas-a-l-impression">{retirer(l)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  ) : (
    <Liste>
      {lignes.map((l) => (
        <Box component="li" key={l.k} sx={{ py: 1.5 }}>
          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{l.n}</Typography>
          {etiquettes(l)}
          <Petit>{sousTitre(l)}</Petit>
          <Petit>{n0(l.x!.p.stk)} en stock, {n1(l.x!.f)} ventes prévues{l.x!.sec > 0 ? ` (+ ${Math.round(l.x!.sec * 100)} %)` : ''}, minimum {l.x!.p.tampon || 0}</Petit>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>{saisie(l)}<Typography sx={{ fontWeight: 600, ml: 'auto' }}>{eur(l.q * l.cu)}</Typography>{retirer(l)}</Box>
        </Box>
      ))}
    </Liste>
  )
  const groupe = (cle: string, titre: string, lignes: LigneCommande[], corps: ReactNode) => {
    const m = lignes.reduce((t, l) => t + l.q * l.cu, 0)
    return <Repli key={cle} carte force={impression} ouvert={cle === 'fut' || cle === 'sol'} titre={titre} fin={m ? eur(m) : 'Rien'}>{corps}</Repli>
  }
  const futs = L.filter((l) => l.fut)

  return (
    <Stack spacing={2}>
      <CarteVerdict v={verdict} A={A} franco={e.franco} />
      <Box className="pas-a-l-impression"><Actions g={g} A={A} pour="commande" aller={aller} /></Box>
      <Card component="section" aria-label="Période à couvrir" className="pas-a-l-impression" sx={styleBloc}>
        <Typography component="h2" sx={{ fontWeight: 700, mb: 1 }}>Livraison prévue {jourEntier(plusJours(A.auj, e.delai))}</Typography>
        <ToggleButtonGroup exclusive size="small" value={e.n} disabled={!g.ecriture} onChange={(_, n: number | null) => n && g.agir((x) => { x.n = n })} aria-label="Jours à couvrir" sx={{ flexWrap: 'wrap' }}>
          {besoins.map((b) => (
            <ToggleButton key={b.n} value={b.n} sx={{ minHeight: 56, px: 2, flexDirection: 'column', textTransform: 'none' }}>
              <Box component="span" sx={{ fontWeight: 700 }}>{b.n} jours</Box><Box component="span" sx={{ fontSize: '0.75rem' }}>{eur(b.vente)}</Box>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <Typography variant="body2" sx={{ mt: 2, mb: 0.5, fontWeight: 600 }}>Dans cette commande</Typography>
        <Box role="group" aria-label="Rayons dans cette commande" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {[['fut', 'Fûts'], ...RAYONS_COMMANDE].map(([k, t]) => {
            const dedans = !e.sans[k]
            return <Chip key={k} label={t} disabled={!g.ecriture} aria-pressed={dedans} color={dedans ? 'primary' : 'default'} variant={dedans ? 'filled' : 'outlined'} onClick={() => g.agir((x) => { if (dedans) x.sans[k] = true; else delete x.sans[k] })} sx={{ minHeight: { xs: 48, md: 36 }, borderRadius: 999 }} />
          })}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, mt: 1 }}>
          <FormControlLabel sx={{ minHeight: 48 }} control={<Switch checked={e.bascule} disabled={!g.ecriture} onChange={(x) => { const v = x.target.checked; g.agir((n) => { n.bascule = v }) }} />} label="Remplacer peu à peu par le cœur de gamme" />
          <FormControlLabel sx={{ minHeight: 48 }} control={<Switch checked={e.toutTampon} disabled={!g.ecriture} onChange={(x) => { const v = x.target.checked; g.agir((n) => { n.toutTampon = v }) }} />} label="Refaire tout le stock minimum" />
          {janvier && <FormControlLabel sx={{ minHeight: 48 }} control={<Switch checked={e.dry} disabled={!g.ecriture} onChange={(x) => { const v = x.target.checked; g.agir((n) => { n.dry = v }) }} />} label="Tenir compte du Dry January" />}
        </Box>
      </Card>

      <Carte titre={`${eur(centrale)} à la centrale`} aide="gammeCommande">
        <Jauge part={centrale / Math.max(1, e.franco)} alerte={centrale < e.franco} libelle="Commande rapportée au franco" />
        <Typography variant="body2">{centrale >= e.franco ? `Franco de ${eur(e.franco)} atteint` : `Il manque ${eur(e.franco - centrale)} pour le franco`}, hors consignes.</Typography>
        <Petit>{eur(B.vente)} pour couvrir les ventes{B.tamp > 0 ? `, complétés par ${eur(B.tamp)} de stock minimum` : ''}.{B.reste > 1 ? ` Il reste ${eur(B.reste)} de stock minimum à refaire sur les prochaines commandes.` : ''}{direct > 0 ? ` En plus : ${eur(direct)} d’achats directs, hors franco.` : ''}</Petit>
      </Carte>

      {e.bascule && (
        <Carte titre={maintenant.length ? `${maintenant.length} remplacement${s(maintenant.length)} vers le cœur de gamme` : 'Aucun remplacement dans cette commande'} aide="gammeRemplacements">
          {maintenant.length > 0 && <Liste label="Remplacements de cette commande">{maintenant.map((b) => <Remplacement key={b.p.key} b={b} g={g} A={A} garder="Garder l’ancien" />)}</Liste>}
          {(ecoule > 0 || tour > 0) && <Petit>{ecoule > 0 && `${ecoule} autres produits ont encore du stock : laisse-les s’écouler, ils ne sont pas dans la commande. `}{tour > 0 && `${tour} attendent leur tour et sont recommandés normalement.`}</Petit>}
          <Button className="pas-a-l-impression" onClick={() => aller('gamme')} sx={{ minHeight: 48, mt: 0.5 }}>Voir tout dans Ma gamme</Button>
        </Carte>
      )}

      {!e.sans.fut && futs.length > 0 && groupe('fut', 'Fûts du bar, par style', futs, (
        <>
          <Liste label="Fûts par style">
            {futs.map((l) => {
              const o = l.fut!.o, reserve = o.L.filter((f) => f.stk > 0)
              return (
                <Box component="li" key={l.k} sx={{ py: 1.25, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }}>{l.n}</Typography>
                    <Petit>{reserve.length ? `En réserve : ${reserve.map((f) => `${f.stk.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} × ${sansConsigne(f.nom)}`).join(', ')}` : 'Aucun fût en réserve'}</Petit>
                    <Petit>{n0(o.stk)} L en réserve, besoin de {n0(l.fut!.f + o.tampon)} L</Petit>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{saisie(l)}<Petit>fûts de 20 L</Petit></Box>
                  <Typography sx={{ fontWeight: 600, minWidth: 72, textAlign: 'right' }}>{eur(l.q * l.cu)}</Typography>
                </Box>
              )
            })}
          </Liste>
          {A.mega.stk > 0 && <Petit>Megapils à part, pour l’extérieur : {A.mega.stk} fûts en stock ({n0(A.mega.L)} L), non comptés dans les pils du bar.</Petit>}
        </>
      ))}
      {RAYONS_COMMANDE.filter(([k]) => !e.sans[k]).map(([k, t]) => {
        const lignes = L.filter((l) => l.g === k && !l.fut)
        if (!lignes.length) return null
        const libres = lignes.filter((l) => l.pool), produits = lignes.filter((l) => l.x && !l.plusTard).sort((a, b) => Number(a.x!.p.stk > 0) - Number(b.x!.p.stk > 0) || b.x!.q * b.cu - a.x!.q * a.cu), plus = lignes.filter((l) => l.plusTard)
        return groupe(k, `${t}${produits.length ? ` (${produits.length})` : ''}`, lignes, (
          <>
            {libres.map((l) => (
              <Box key={l.k} sx={{ py: 1.25, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{l.n}</Typography>
                  <Petit>{n0(l.pool!.stk)} en stock, {n0(l.pool!.f)} ventes prévues, minimum {l.pool!.tampon}. {l.pool!.q ? 'Prends des nouveautés, les anciennes ne reviennent pas toujours.' : 'Écoule avant de rentrer des nouveautés.'}</Petit>
                </Box>
                {saisie(l)}
                <Typography sx={{ fontWeight: 600, minWidth: 72, textAlign: 'right' }}>{eur(l.q * l.cu)}</Typography>
              </Box>
            ))}
            {produits.length > 0 && tableau(produits)}
            {plus.length > 0 && <Repli titre={`Stock minimum à refaire plus tard (${plus.length})`}>{tableau(plus)}</Repli>}
          </>
        ))
      })}

      <Card className="pas-a-l-impression" sx={{ position: { md: 'sticky' }, bottom: 16, zIndex: 6, px: { xs: 2, md: 3 }, py: 1.5, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', boxShadow: 6 }}>
        <Typography sx={{ fontWeight: 700, mr: 'auto' }}>{eur(centrale)} à la centrale{direct > 0 ? ` + ${eur(direct)} en direct` : ''}</Typography>
        <Button startIcon={<PrintOutlined />} onClick={() => setImpression(true)} sx={{ minHeight: 48 }}>Imprimer</Button>
        <Button startIcon={<DownloadOutlined />} variant="outlined" onClick={() => telechargerCommande(A, e, L, magasin)} sx={{ minHeight: 48 }}>Télécharger en Excel</Button>
        {passee ? <Alert severity="success" sx={{ py: 0 }}>Commande passée</Alert>
          : g.ecriture && <Button startIcon={<TaskAltOutlined />} variant="contained" onClick={() => g.agir((n) => passerCommande(A, n), { message: 'Commande passée.' })} sx={{ minHeight: 48 }}>Commande passée</Button>}
      </Card>
    </Stack>
  )
}
