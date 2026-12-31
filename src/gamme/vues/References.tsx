import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import { REPERE_BOISSONS, boissons, referencesEnStock, referencesParFamille, stockReel } from '../etat'
import type { Gamme } from '../useGamme'
import { Barre, Carte, Jauge, Repli, Rond, n0 } from '../ui'

// Combien de références aujourd'hui, par famille, d'après les stocks déposés (Joseph, 30/12/2026)
export function References({ g, classement }: { g: Gamme; classement: Record<string, string> }) {
  const reel = stockReel(g.exports, g.calcul.etat), l = referencesParFamille(reel, classement, g.calcul.etat.over)
  if (!l.length) return null
  const b = boissons(l)
  const ligne = (nom: string, n: number, max: number, fort?: boolean) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1.2fr) minmax(0, 1fr)', md: '280px minmax(0, 1fr)' }, gap: 1.5, alignItems: 'center', width: '100%', textAlign: 'left' }}>
      <Typography component="span" variant={fort ? 'body1' : 'body2'} sx={{ fontWeight: fort ? 700 : 400 }}>{nom}</Typography><Barre part={n} max={max} ton="gris" texte={n0(n)} />
    </Box>
  )
  return (
    <Carte titre="Mes références en stock" icone={<Rond icone={<Inventory2Outlined />} />} action={<Typography sx={{ fontWeight: 700 }}>{n0(referencesEnStock(reel))} références</Typography>}>
      <Box sx={{ mb: 1 }}>
        <Typography><b>{n0(b)}</b> boissons, repère {n0(REPERE_BOISSONS)}</Typography>
        <Jauge part={b / REPERE_BOISSONS} libelle="Boissons en stock, sur le repère" alerte={b > REPERE_BOISSONS} />
      </Box>
      {l.map((f) => (
        <Repli key={f.nom} titre={ligne(f.nom, f.refs, l[0].refs, true)}>
          <Box component="ul" aria-label={`Références en stock : ${f.nom}`} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
            {f.sous.map((x) => <li key={x.nom}>{ligne(x.nom, x.refs, f.sous[0].refs)}</li>)}
          </Box>
        </Repli>
      ))}
    </Carte>
  )
}
