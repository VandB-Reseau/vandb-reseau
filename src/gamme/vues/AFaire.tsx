import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import { Pastille } from '../../components/Social'
import { styleBloc } from '../../components/Section'
import { moteur as E, periode, type Analyse, type Etat, type Verdict } from '../etat'
import type { Action } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Element, Liste, Petit, Repli, eur, jourEntier, plusJours } from '../ui'

export type Vue = 'gamme' | 'suivi' | 'fichiers' | 'commande'

const titreVerdict = (v: Verdict) => ({ ok: 'Passe ta commande cette semaine', allonge: `Commande, mais pour ${v.next} jours`, saute: 'Saute la commande cette semaine', sous: 'Petite commande : à toi de voir' })[v.k]
function phraseVerdict(v: Verdict, A: Analyse, franco: number) {
  const perte = eur(v.W.perte), manquants = v.W.T.slice(0, 3).map((x) => x.n).join(', '), surtout = manquants ? ` Surtout : ${manquants}.` : ''
  const prochaine = jourEntier(plusJours(A.auj, 7))
  return {
    ok: `Attendre une semaine te ferait perdre environ ${perte} de marge.${surtout} La commande atteint le franco : ${eur(v.B.cen)}${v.B.tamp > 0 ? `, dont ${eur(v.B.vente)} pour couvrir ${v.B.n} jours et ${eur(v.B.tamp)} pour refaire le stock minimum` : ` pour couvrir ${v.B.n} jours`}.`,
    allonge: `Attendre te coûterait environ ${perte} de marge.${surtout} Mais ${v.B.n} jours de ventes ne font que ${eur(v.B.cen)}, sous le franco de ${eur(franco)}. Passe à ${v.next} jours pour l’atteindre.`,
    saute: `Ton stock tient. Attendre une semaine ne te coûte qu’environ ${perte} de marge. Refais le point ${prochaine} et vise 28 ou 35 jours.`,
    sous: `Attendre te coûterait environ ${perte} de marge.${surtout} Mais le franco n’est pas atteint, même sur 8 semaines. Complète avec les fûts de ton choix, ou attends ${prochaine}.`,
  }[v.k]
}
export function CarteVerdict({ v, A, franco, action }: { v: Verdict; A: Analyse; franco: number; action?: React.ReactNode }) {
  const couleur = v.k === 'saute' ? 'warning.main' : v.k === 'sous' ? 'text.secondary' : 'success.main'
  return (
    <Card component="section" aria-label="Commander ou attendre" sx={{ ...styleBloc, borderLeft: '6px solid', borderLeftColor: couleur }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 0.5 }}>{titreVerdict(v)}</Typography>
      <Typography>{phraseVerdict(v, A, franco)}</Typography>
      {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
    </Card>
  )
}

export const cleFait = (e: Etat, g: Gamme) => `${periode(e)}|${g.exports.stock.map((f) => f.sig).join()}`

// Les actions les plus rentables : celles de la gamme en tête de « Ma gamme », ruptures et fûts dans « Ma commande »
export function Actions({ g, A, pour, aller }: { g: Gamme; A: Analyse; pour: 'gamme' | 'commande'; aller: (v: Vue) => void }) {
  const e = g.calcul.etat, cle = cleFait(e, g)
  const actions = E.actions(A).filter((a) => (a.go === 'cmd') === (pour === 'commande'))
  if (!actions.length) return null
  const details = (a: Action) => (
    <>
      <Repli titre="Voir la liste">
        <Liste label={a.t}>
          {a.l.map((x, i) => (
            <Element key={x.key ?? i} titre={x.n} detail={x.t}
              fin={x.promo && x.key && g.ecriture ? <Button size="small" onClick={() => g.agir((n) => { n.promo[x.key!] = 1 }, { message: 'Noté : acheté en promo.' })} sx={{ minHeight: { xs: 48, md: 36 } }}>C’était une promo</Button> : undefined} />
          ))}
        </Liste>
      </Repli>
    </>
  )
  return (
    <Stack spacing={2}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{pour === 'gamme' ? 'À faire en premier' : 'À ne pas oublier dans la commande'}</Typography>
      {actions.slice(0, 5).map((a, i) => {
        const fait = e.fait[a.id] === cle
        return (
          <Card key={a.id} component="section" aria-label={a.t} sx={{ ...styleBloc, opacity: fait ? 0.7 : 1 }}>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
              <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: fait ? 'success.main' : 'text.primary', color: 'background.paper', display: 'grid', placeItems: 'center', fontWeight: 700, flexShrink: 0 }}>{fait ? <CheckOutlined fontSize="small" /> : i + 1}</Box>
              <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                <Pastille ton="type">{a.ic}</Pastille>
                <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.0625rem', mt: 0.5 }}>{a.t}</Typography>
                <Typography variant="body2">{a.d}</Typography>
              </Box>
              <Box sx={{ textAlign: { md: 'right' }, width: { xs: '100%', md: 200 }, flexShrink: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '1.25rem' }}>{eur(a.e)}</Typography>
                <Petit>{a.g}</Petit>
              </Box>
            </Box>
            {details(a)}
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {g.ecriture && <Button variant={fait ? 'text' : 'outlined'} onClick={() => g.agir((n) => { if (fait) delete n.fait[a.id]; else n.fait[a.id] = cle })} sx={{ minHeight: 48 }}>{fait ? 'Remettre à faire' : 'C’est fait'}</Button>}
              {a.go === 'suivi' && <Button onClick={() => aller('suivi')} sx={{ minHeight: 48 }}>Mon suivi</Button>}
            </Box>
          </Card>
        )
      })}
      {actions.length > 5 && (
        <Repli carte titre={`Plus tard, quand ces 5 points sont réglés (${actions.length - 5})`}>
          {actions.slice(5).map((a) => (
            <Box key={a.id} sx={{ py: 1.5 }}>
              <Typography component="h3" sx={{ fontWeight: 700 }}>{a.t}</Typography>
              <Petit>{a.d} Enjeu : {eur(a.e)} {a.g}.</Petit>
              {details(a)}
            </Box>
          ))}
        </Repli>
      )}
    </Stack>
  )
}
