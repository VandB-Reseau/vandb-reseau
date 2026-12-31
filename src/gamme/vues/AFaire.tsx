import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Typography from '@mui/material/Typography'
import AcUnitOutlined from '@mui/icons-material/AcUnitOutlined'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined'
import EuroOutlined from '@mui/icons-material/EuroOutlined'
import HourglassBottomOutlined from '@mui/icons-material/HourglassBottomOutlined'
import InsightsOutlined from '@mui/icons-material/InsightsOutlined'
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined'
import PercentOutlined from '@mui/icons-material/PercentOutlined'
import SavingsOutlined from '@mui/icons-material/SavingsOutlined'
import SellOutlined from '@mui/icons-material/SellOutlined'
import SportsBarOutlined from '@mui/icons-material/SportsBarOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined'
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined'
import { styleBloc } from '../../components/Section'
import { moteur as E, periode, type Analyse, type Etat, type Verdict } from '../etat'
import type { Action } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Element, Liste, Petit, Repli, Rond, Tuile, eur, grilleTuiles, jourEntier, plusJours, type TonIcone } from '../ui'

export type Vue = 'fichiers' | 'place' | 'gamme' | 'suivi' | 'commande'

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
export function CarteVerdict({ v, A, franco, action }: { v: Verdict; A: Analyse; franco: number; action?: ReactNode }) {
  const couleur = v.k === 'saute' ? 'warning.main' : v.k === 'sous' ? 'text.secondary' : 'success.main'
  return (
    <Card component="section" aria-label="Commander ou attendre" sx={{ ...styleBloc, borderLeft: '6px solid', borderLeftColor: couleur }}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 0.5 }}>{titreVerdict(v)}</Typography>
      <Box sx={{ ...grilleTuiles, my: 1.5 }}>
        <Tuile icone={<WarningAmberOutlined />} ton="orange" valeur={eur(v.W.perte)} libelle="de marge perdue si tu attends" />
        <Tuile icone={<EuroOutlined />} valeur={eur(v.B.cen)} libelle="à commander" />
        <Tuile icone={<LocalShippingOutlined />} ton={v.B.cen >= franco ? 'vert' : 'orange'} valeur={eur(franco)} libelle={v.B.cen >= franco ? 'franco atteint' : 'franco pas atteint'} />
        <Tuile icone={<EventRepeatOutlined />} valeur={`${v.B.n} jours`} libelle="à couvrir" />
      </Box>
      <Repli titre="Pourquoi"><Typography>{phraseVerdict(v, A, franco)}</Typography></Repli>
      {action && <Box sx={{ mt: 1.5 }}>{action}</Box>}
    </Card>
  )
}

const ICONES: Record<string, ReactNode> = { rupture: <WarningAmberOutlined />, futs: <SportsBarOutlined />, noel: <AcUnitOutlined />, rose: <HourglassBottomOutlined />, dest: <SellOutlined />, exces: <SavingsOutlined />, jamais: <HourglassBottomOutlined />, marge: <PercentOutlined />, ub: <ViewModuleOutlined />, lent: <HourglassBottomOutlined />, coeur: <SwapHorizOutlined /> }
const TONS: Record<string, TonIcone> = { rupture: 'orange', futs: 'orange', noel: 'orange', rose: 'orange', dest: 'orange', exces: 'orange', jamais: 'orange', marge: 'orange', ub: 'vert', lent: 'orange', coeur: 'neutre' }
export const cleFait = (e: Etat, g: Gamme) => `${periode(e)}|${g.exports.stock.map((f) => f.sig).join()}`

// Les actions les plus rentables : celles de la gamme en tête de « Ma gamme », ruptures et fûts dans « Ma commande »
export function Actions({ g, A, pour, aller }: { g: Gamme; A: Analyse; pour: 'gamme' | 'commande'; aller: (v: Vue) => void }) {
  const e = g.calcul.etat, cle = cleFait(e, g)
  const actions = E.actions(A).filter((a) => (a.go === 'cmd') === (pour === 'commande'))
  if (!actions.length) return null
  const ligne = (a: Action) => {
    const fait = e.fait[a.id] === cle
    return (
      <Box component="li" key={a.id} aria-label={a.t} sx={{ py: 1, opacity: fait ? 0.65 : 1 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
          <Rond icone={fait ? <CheckOutlined /> : ICONES[a.id] ?? <InsightsOutlined />} ton={fait ? 'vert' : TONS[a.id]} />
          <Typography component="h3" sx={{ fontWeight: 700, flex: '1 1 220px', minWidth: 0 }}>{a.t}</Typography>
          <Box sx={{ textAlign: { md: 'right' }, flex: { xs: '1 1 100%', md: '0 0 220px' }, pl: { xs: 6, md: 0 } }}><Typography component="span" sx={{ fontWeight: 700, fontSize: '1.125rem' }}>{eur(a.e)}</Typography><Petit>{a.g}</Petit></Box>
          {g.ecriture && pour === 'commande' && <Button variant={fait ? 'text' : 'outlined'} onClick={() => g.agir((n) => { if (fait) delete n.fait[a.id]; else n.fait[a.id] = cle })} sx={{ minHeight: 48, ml: { xs: 6, md: 1 }, minWidth: 132 }}>{fait ? 'Remettre à faire' : 'C’est fait'}</Button>}
        </Box>
        <Box sx={{ pl: { md: 5 } }}>
          <Repli titre={`Voir la liste (${a.l.length})`}>
            <Petit>{a.d}</Petit>
            <Liste label={a.t}>
              {a.l.map((x, i) => (
                <Element key={x.key ?? i} titre={x.n} detail={x.t}
                  fin={x.promo && x.key && g.ecriture ? <Button size="small" onClick={() => g.agir((n) => { n.promo[x.key!] = 1 }, { message: 'Noté : acheté en promo.' })} sx={{ minHeight: { xs: 48, md: 36 } }}>C’était une promo</Button> : undefined} />
              ))}
            </Liste>
            {a.go === 'suivi' && <Button onClick={() => aller('suivi')} sx={{ minHeight: 48 }}>Mon récap</Button>}
          </Repli>
        </Box>
      </Box>
    )
  }
  return (
    <Carte titre={pour === 'gamme' ? 'Autres actions' : 'À ne pas oublier dans la commande'}>
      <Liste label="Actions">{actions.slice(0, 5).map(ligne)}</Liste>
      {actions.length > 5 && <Repli titre={`Plus tard (${actions.length - 5})`}><Liste label="Actions pour plus tard">{actions.slice(5).map(ligne)}</Liste></Repli>}
    </Carte>
  )
}
