import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined'
import { Pastille } from '../../components/Social'
import { garderAncien, nomRef, type Analyse, type Bascule } from '../etat'
import type { Gamme } from '../useGamme'
import { Motif, Petit, eur2, jourMois, n0, plusJours, rythmeVentes, signe } from '../ui'

export const MOTIFS = ['Mes clients le demandent', 'Équivalent pas comparable', 'Ma marge ou mon prix est meilleur', 'Produit local', 'Autre raison']

// Une ligne : l'ancien produit, son remplaçant (modifiable), et le choix de garder l'ancien
export function Remplacement({ b, g, A, fin, proposer, garder }: { b: Bascule; g: Gamme; A: Analyse; fin?: boolean; proposer?: boolean; garder?: string }) {
  const p = b.p, choix = b.e ? [b.e, ...b.autres] : []
  const choisir = (code: string) => g.agir((e) => { e.garde[p.key] = code; delete e.refus[p.key] }, { message: 'Remplaçant choisi.' })
  const gain = b.g && p.q > 0 ? b.g : null
  return (
    <Box component="li" sx={{ py: 1.5, display: 'grid', gap: { xs: 1, md: 2 }, alignItems: 'center', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1.2fr) auto' } }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</Typography>
        <Petit>{n0(p.stk)} en stock{p.pvc ? `, vendu ${eur2(p.pvc)}` : ''}{fin ? `, ${b.j >= 360 ? 'plus d’un an de stock' : `jusqu’au ${jourMois(plusJours(A.auj, b.j), true)}`}` : ''}{b.why ? `. ${b.why}` : ''}</Petit>
        {['now', 'tour', 'avis'].includes(b.st) && !b.choisi && <Petit>Pourquoi : {p.q > 0 ? `se vend peu (${rythmeVentes(p.q, A.jours)})` : 'aucune vente'}, et son équivalent du cœur de gamme manque dans ton magasin</Petit>}
      </Box>
      {b.e ? (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
          <ArrowForwardOutlined aria-label="remplacé par" fontSize="small" sx={{ mt: 0.5, color: 'text.secondary' }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {choix.length > 1 && b.st !== 'fait' && g.ecriture && !b.frais ? (
              <TextField select fullWidth size="small" value={b.e.code} onChange={(x) => choisir(x.target.value)} slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Remplaçant de ${p.nom}` } } }} sx={{ '& .MuiInputBase-root': { minHeight: { xs: 48, md: 40 } } }}>
                {choix.map((c) => <MenuItem key={c.code} value={c.code} sx={{ minHeight: 48, whiteSpace: 'normal' }}>{nomRef(c)}</MenuItem>)}
              </TextField>
            ) : <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{nomRef(b.e)}</Typography>}
            <Petit>{b.e.p && b.e.p.stk > 0 ? `${n0(b.e.p.stk)} en stock` : b.e.p ? 'Déjà vendu ici, épuisé' : 'Nouveau dans ton magasin'}, conseillé {eur2(b.e.pvc)}</Petit>
            {gain && (
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mt: 0.5 }}>
                <Pastille ton={gain.m > 5 ? 'vert' : gain.m < -5 ? 'orange' : 'gris'}>{Math.abs(gain.m) <= 5 ? 'Marge stable' : `${signe(gain.m)} de marge par an`}</Pastille>
                <Petit>{gain.m > 5 || g.calcul.etat.report >= 100 ? `CA : ${signe(gain.ca)}` : gain.seuil > 1 ? 'Coûte même si tous les clients suivent' : `Rentable si ${Math.round(gain.seuil * 100)} % des clients suivent`}</Petit>
              </Box>
            )}
          </Box>
        </Box>
      ) : <span />}
      <Box className="pas-a-l-impression" sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', justifyContent: { md: 'flex-end' } }}>
        {b.frais ? <Pastille ton="vert">Commande passée</Pastille> : g.ecriture && (
          <>
            {proposer && <Button size="small" variant="outlined" onClick={() => choisir(b.e.code)} sx={{ minHeight: { xs: 48, md: 36 } }}>Remplacer</Button>}
            {b.st === 'garde' ? <Button size="small" onClick={() => g.agir((e) => { delete e.garde[p.key]; delete e.refus[p.key] })} sx={{ minHeight: { xs: 48, md: 36 } }}>Reproposer un équivalent</Button>
              : garder && <Motif libelle={garder} nom={p.nom} motifs={MOTIFS} onChoisir={(m) => g.agir((e) => garderAncien(A, e, b, m), { message: `${p.nom} : l’ancien reste.` })} />}
          </>
        )}
      </Box>
    </Box>
  )
}
