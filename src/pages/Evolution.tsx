import { styleBloc, styleEnteteBloc } from '../components/Section'
import { styleListe } from '../components/TableauTri'
import { useState, type ReactNode } from 'react'
import { BoutonPresenter, Presentation } from '../components/Visuel'
import { Indicateur, grilleIndicateurs } from '../components/Indicateur'
import { Aide } from '../pilotage/components/Aide'
import { ton } from '../theme/theme'
import { Link as RouterLink } from 'react-router-dom'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Snackbar from '@mui/material/Snackbar'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import Link from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined'
import CelebrationOutlined from '@mui/icons-material/CelebrationOutlined'
import ConstructionOutlined from '@mui/icons-material/ConstructionOutlined'
import EventOutlined from '@mui/icons-material/EventOutlined'
import ExpandLessOutlined from '@mui/icons-material/ExpandLessOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import TimelineOutlined from '@mui/icons-material/TimelineOutlined'
import DoNotDisturbOnOutlined from '@mui/icons-material/DoNotDisturbOnOutlined'
import HandshakeOutlined from '@mui/icons-material/HandshakeOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import { CarteLignes, ChoixAffichage, Initiales, LigneCompacte, useAffichage, cartouche } from '../components/Social'
import { DialogEtapes, DialogLancerReprise, LigneOuverture, LigneProjet, libelleEtat } from '../components/Ouverture'
import { Onglets } from '../components/Onglets'
import { useDroits } from '../auth/Droits'
import { etatReprise, projetsDuReseau, type EtatOuverture, type GenreParcours, type ProjetMagasin } from '../data/ouvertures'
import { useSearchParams } from 'react-router-dom'
import AddOutlined from '@mui/icons-material/AddOutlined'
import AssignmentTurnedInOutlined from '@mui/icons-material/AssignmentTurnedInOutlined'
import Tooltip from '@mui/material/Tooltip'
import { PageHeader } from '../components/PageHeader'
import { AvecReseau } from '../components/EtatDonnees'
import { dateCourte, dateLongue, lienFiche } from '../lib/format'
import { mandatsARenouveler } from '../data/associes'
import { texteSituation } from '../data/situations'
import type { Magasin, Reseau, TypeSituation } from '../data/modele'

// Année civile, de janvier à décembre
export const anneeDe = (iso: string) => Number(iso.slice(0, 4))

// Joseph (08/12/2026) : page jugée compliquée. Parc ancré sur les magasins ouverts aujourd'hui (le même chiffre partout),
// réalisé et prévu séparés, un seul graphe, à venir rangé par type, 5 dernières années puis tout l'historique.
const plusDouze = (jour: string) => {
  const d = new Date(`${jour}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + 12)
  return d.toISOString().slice(0, 10)
}
const parcOuvert = (reseau: Reseau) => reseau.magasins.filter((m) => m.ouverture && m.ouverture <= reseau.jour).length

function lignes(reseau: Reseau) {
  const tous = [...reseau.magasins, ...reseau.fermes]
  // Date d'ouverture posée par défaut à l'import : le magasin compte dans le parc, dans aucune année
  const datees = tous.filter((m) => m.ouvertureConnue)
  const sortis = tous.filter((m) => m.fermeture)
  const toutes = [...datees.map((m) => anneeDe(m.ouverture)), ...sortis.map((m) => anneeDe(m.fermeture!.date))]
  if (!toutes.length) return []
  const premiere = Math.min(...toutes)
  const annees = Array.from({ length: Math.max(...toutes) - premiere + 1 }, (_, i) => premiere + i)
  const { jour } = reseau
  const parc = parcOuvert(reseau)
  // Écart au parc d'aujourd'hui d'un événement daté, vu depuis le 31/12 de l'année
  const effet = (date: string, finAnnee: string) => (date > jour && date <= finAnnee ? 1 : date <= jour && date > finAnnee ? -1 : 0)
  return annees.map((a) => {
    const finAnnee = `${a}-12-31`
    const ouvertures = datees.filter((m) => anneeDe(m.ouverture) === a).sort((x, y) => x.ouverture.localeCompare(y.ouverture))
    const sorties = sortis.filter((m) => anneeDe(m.fermeture!.date) === a).sort((x, y) => x.fermeture!.date.localeCompare(y.fermeture!.date))
    const cumul = parc + datees.reduce((n, m) => n + effet(m.ouverture, finAnnee), 0) - sortis.reduce((n, m) => n + effet(m.fermeture!.date, finAnnee), 0)
    const ouverturesPrevues = ouvertures.filter((m) => m.ouverture > jour).length
    const sortiesPrevues = sorties.filter((m) => m.fermeture!.date > jour).length
    return { a, ouvertures, sorties, cumul, enCours: a === anneeDe(jour), futur: a > anneeDe(jour), ouverturesPrevues, sortiesPrevues, prevues: ouverturesPrevues + sortiesPrevues }
  })
}
type Annee = ReturnType<typeof lignes>[number]

// À venir sur 12 mois : ouvertures, inaugurations, fins de mandat, passages intégré ou franchisé, sorties, fermetures provisoires
type Genre = TypeSituation | 'ouverture' | 'mandat' | 'reprise'
const icones: Record<Genre, ReactNode> = {
  ouverture: <StorefrontOutlined />, reprise: <HandshakeOutlined />, inauguration: <CelebrationOutlined />, mandat: <HandshakeOutlined />, integre: <SwapHorizOutlined />,
  franchise: <SwapHorizOutlined />, sortie: <DoNotDisturbOnOutlined />, travaux: <ConstructionOutlined />,
}
function aVenir(reseau: Reseau) {
  const limite = plusDouze(reseau.jour)
  const l: { date: string; genre: Genre; m: Magasin; texte: string }[] = []
  for (const m of [...reseau.magasins, ...reseau.fermes]) {
    if (m.ouverture > reseau.jour && m.ouverture <= limite) l.push({ date: m.ouverture, genre: 'ouverture', m, texte: `Ouverture le ${dateLongue(m.ouverture)}` })
    const rp = reseau.ouvertures[m.nom]?.reprise
    if (rp && rp.date > reseau.jour && rp.date <= limite) l.push({ date: rp.date, genre: 'reprise', m, texte: `Reprise le ${dateLongue(rp.date)}` })
    for (const s of m.situations) {
      const enCours = s.type === 'travaux' && s.date <= reseau.jour && (s.fin ?? s.date) >= reseau.jour
      if ((s.date > reseau.jour || enCours) && s.date <= limite) l.push({ date: enCours ? reseau.jour : s.date, genre: s.type, m, texte: texteSituation(s) })
    }
  }
  for (const x of mandatsARenouveler(reseau, reseau.magasins)) {
    if (x.mandat.fin >= reseau.jour) l.push({ date: x.mandat.fin, genre: 'mandat', m: x.m, texte: `Fin de mandat de ${x.a.nom} le ${dateLongue(x.mandat.fin)}` })
  }
  return l.sort((a, b) => a.date.localeCompare(b.date) || a.m.nom.localeCompare(b.m.nom, 'fr'))
}

// 337 : pictos neutres, une couleur au hasard ne dit rien
const NEUTRE = '#6f6a64'
const pl = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`
const signe = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const detailAnnee = (x: Annee) => [
  x.ouvertures.length ? x.ouvertures.map((m) => m.nom).join(', ') : '',
  x.sorties.length ? `${x.sorties.length > 1 ? 'Sortis' : 'Sorti'} : ${x.sorties.map((m) => m.nom).join(', ')}` : '',
].filter(Boolean).join(' · ') || 'Aucun mouvement'
// « 4 + 2 prévues » : le fait d'abord, le prévu à part
function Compte({ total, prevues, couleur }: { total: number; prevues: number; couleur?: string }) {
  if (!prevues) return <>{total}</>
  return <>{total - prevues}<Box component="span" sx={{ color: couleur ?? 'text.secondary', fontWeight: 400 }}>{` + ${prevues} prévue${prevues > 1 ? 's' : ''}`}</Box></>
}

// Une barre empilée : la partie faite en plein, la partie prévue en clair
function Barre({ total, prevues, max, couleur }: { total: number; prevues: number; max: number; couleur: string }) {
  const h = (n: number) => `${(n / max) * 150}px`
  return (
    <Box sx={{ flex: 1, maxWidth: 28, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      {prevues > 0 && <Box sx={{ height: h(prevues), bgcolor: couleur, opacity: 0.35, borderRadius: '6px 6px 0 0' }} />}
      {total - prevues > 0 && <Box sx={{ height: h(total - prevues), bgcolor: couleur, borderRadius: prevues ? 0 : '6px 6px 0 0' }} />}
      {total === 0 && <Box sx={{ height: 3, bgcolor: 'divider', borderRadius: 1 }} />}
    </Box>
  )
}

const pastille = (couleur: string, clair = false) => <Box component="span" aria-hidden sx={{ width: 12, height: 12, borderRadius: '3px', bgcolor: couleur, opacity: clair ? 0.35 : 1, flexShrink: 0 }} />

function Contenu({ reseau, integre }: { reseau: Reseau; integre?: boolean }) {
  const [params, setParams] = useSearchParams()
  const vue = params.get('vue') === 'projets' ? 'projets' : 'parc'
  const [panneau, setPanneau] = useState<{ m: Magasin; genre: GenreParcours } | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const l = lignes(reseau)
  const recentes = l.slice(-8)
  const max = Math.max(1, ...recentes.map((x) => Math.max(x.ouvertures.length, x.sorties.length)))
  const avecSorties = l.some((x) => x.sorties.length)
  const avecPrevu = recentes.some((x) => x.prevues)
  // Sans date d'ouverture : déjà ouvert (compté dans le parc, dans aucune année) ou projet (pas encore compté)
  const sansDate = reseau.magasins.filter((m) => !m.ouvertureConnue && m.ouverture <= reseau.jour).length
  const projetsSansDate = reseau.magasins.filter((m) => !m.ouvertureConnue && m.ouverture > reseau.jour).length
  const ouverts = parcOuvert(reseau)
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [affichage, setAffichage] = useAffichage('evolution')
  const [historique, setHistorique] = useState(false)
  const prochains = aVenir(reseau)
  const [presenter, setPresenter] = useState(false)
  const enCours = l.find((x) => x.enCours)
  // Dans 12 mois : parc d'aujourd'hui + ouvertures − sorties prévues d'ici là
  const limite = plusDouze(reseau.jour)
  const tous = [...reseau.magasins, ...reseau.fermes]
  const ouvApres = tous.filter((m) => m.ouvertureConnue && m.ouverture > reseau.jour && m.ouverture <= limite).length
  const sortApres = tous.filter((m) => m.fermeture && m.fermeture.date > reseau.jour && m.fermeture.date <= limite).length
  const lecture = enCours
    ? `${enCours.a} : ${pl(enCours.ouvertures.length - enCours.ouverturesPrevues, 'ouverture')}${enCours.ouverturesPrevues ? ` et ${enCours.ouverturesPrevues} prévue${enCours.ouverturesPrevues > 1 ? 's' : ''}` : ''}, ${pl(enCours.sorties.length, 'sortie')}, ${enCours.cumul} magasins attendus au 31 décembre.`
    : null
  const couleurOuverture = ton.bon, couleurSortie = ton.agir

  const chiffres = (
    <Box sx={[grilleIndicateurs, { mb: 3 }]}>
      <Indicateur libelle="Magasins ouverts aujourd’hui" valeur={String(ouverts)} icone={<StorefrontOutlined />} />
      {enCours && (
        <Indicateur libelle={`Solde ${enCours.a}`} icone={<TimelineOutlined />}
          valeur={signe(enCours.ouvertures.length - enCours.ouverturesPrevues - (enCours.sorties.length - enCours.sortiesPrevues))}
          couleur={enCours.ouvertures.length - enCours.ouverturesPrevues - (enCours.sorties.length - enCours.sortiesPrevues) < 0 ? couleurSortie : undefined}
          detail={`${pl(enCours.ouvertures.length - enCours.ouverturesPrevues, 'ouverture')}, ${pl(enCours.sorties.length - enCours.sortiesPrevues, 'sortie')}${enCours.prevues ? ` · ${enCours.prevues} encore prévue${enCours.prevues > 1 ? 's' : ''}` : ''}`} />
      )}
      <Indicateur libelle="Dans 12 mois" valeur={String(ouverts + ouvApres - sortApres)} icone={<EventOutlined />}
        detail={ouvApres || sortApres ? [ouvApres ? `+${pl(ouvApres, 'ouverture')}` : '', sortApres ? `−${pl(sortApres, 'sortie')}` : ''].filter(Boolean).join(', ') + ' prévue' + (ouvApres + sortApres > 1 ? 's' : '') : 'aucun mouvement prévu'} />
    </Box>
  )

  const graphe = (
    <Card sx={{ mb: 3 }}>
      <Box sx={styleBloc}>
        <Box sx={[styleEnteteBloc, { display: 'flex', alignItems: 'center', gap: 1 }]}>
          <Typography component="h2" sx={cartouche}>{avecSorties ? 'Ouvertures et sorties par année' : 'Ouvertures par année'}</Typography>
          <Aide sujet="parc" />
          <Box sx={{ flex: 1 }} />
          {!presenter && <BoutonPresenter onClick={() => setPresenter(true)} />}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'flex-end', height: 210 }} role="img"
          aria-label={`Ouvertures : ${recentes.map((x) => `${x.a} ${x.ouvertures.length}${x.sorties.length ? `, ${x.sorties.length} sortie${x.sorties.length > 1 ? 's' : ''}` : ''}`).join(' ; ')}`}>
          {recentes.map((x) => (
            <Box key={x.a} data-annee={x.a} sx={{ flex: 1, minWidth: 0, px: { xs: 0.25, md: 1 }, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
              <Typography variant="body2" sx={{ fontWeight: 700, whiteSpace: 'nowrap', mb: 0.5 }}>
                {x.ouvertures.length > 0 && <Box component="span" sx={{ color: couleurOuverture }}>+{x.ouvertures.length}</Box>}
                {x.sorties.length > 0 && <Box component="span" sx={{ color: couleurSortie }}>{x.ouvertures.length ? ' ' : ''}−{x.sorties.length}</Box>}
                {!x.ouvertures.length && !x.sorties.length && <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>0</Box>}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: '3px', width: '100%', justifyContent: 'center' }}>
                <Barre total={x.ouvertures.length} prevues={x.ouverturesPrevues} max={max} couleur={couleurOuverture} />
                {avecSorties && <Barre total={x.sorties.length} prevues={x.sortiesPrevues} max={max} couleur={couleurSortie} />}
              </Box>
              <Typography variant="body2" sx={{ mt: 0.75, fontWeight: x.enCours ? 700 : 400, color: x.enCours ? 'text.primary' : 'text.secondary' }}>{x.a}</Typography>
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, mt: 1.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>{pastille(couleurOuverture)}Ouvertures</Typography>
          {avecSorties && <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>{pastille(couleurSortie)}Sorties</Typography>}
          {avecPrevu && <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>{pastille(couleurOuverture, true)}Prévu</Typography>}
        </Box>
      </Box>
    </Card>
  )

  const groupes = [
    { titre: 'Ouvertures', l: prochains.filter((x) => x.genre === 'ouverture' && x.m.ouvertureConnue) },
    { titre: 'Projets sans date d’ouverture', l: prochains.filter((x) => x.genre === 'ouverture' && !x.m.ouvertureConnue) },
    { titre: 'Reprises', l: prochains.filter((x) => x.genre === 'reprise') },
    { titre: 'Sorties', l: prochains.filter((x) => x.genre === 'sortie') },
    { titre: 'Autres changements', l: prochains.filter((x) => x.genre !== 'ouverture' && x.genre !== 'sortie' && x.genre !== 'reprise') },
  ].filter((g) => g.l.length)

  const visibles = [...l].reverse()
  const affichees = historique ? visibles : visibles.slice(0, 5)
  const cache = visibles.length - affichees.length

  const saisie = panneau && <DialogEtapes reseau={reseau} m={panneau.m} genre={panneau.genre} avecLien onFermer={(msg) => { setPanneau(null); if (msg) setConfirmation(msg) }} />
  const message = confirmation && <Snackbar open autoHideDuration={4000} onClose={() => setConfirmation('')} message={confirmation} />
  const onglets = integre ? null : (
    <Onglets valeur={vue} onChange={(v) => setParams(v === 'parc' ? {} : { vue: v }, { replace: true })} libelle="Évolution du parc" rubriques={[
      { vue: 'parc', libelle: 'Le parc', icone: <TimelineOutlined /> },
      { vue: 'projets', libelle: 'Ouvertures et reprises', court: 'Projets', icone: <AssignmentTurnedInOutlined /> },
    ]} />
  )
  if (vue === 'projets' && !integre) return (
    <>
      <PageHeader titre="Évolution du parc" />
      {onglets}
      <Box sx={{ mt: 2 }}><Projets reseau={reseau} ouvrir={(m, genre) => setPanneau({ m, genre })} signaler={setConfirmation} /></Box>
      {saisie}{message}
    </>
  )
  return (
    <>
      {integre ? null : <PageHeader titre="Évolution du parc" />}
      {onglets}
      {onglets && <Box sx={{ mt: 2 }} />}
      {saisie}{message}
      {presenter && <Presentation titre="Évolution du parc" periode={`${ouverts} magasins ouverts aujourd’hui`} lecture={lecture} fermer={() => setPresenter(false)}>{graphe}</Presentation>}
      {chiffres}
      {!presenter && graphe}
      {prochains.length > 0 && (
        <Box component="section" aria-label="À venir sur 12 mois" sx={{ mb: 3 }}>
          <Typography component="h2" sx={[cartouche, { mb: 1.5 }]}>À venir sur 12 mois</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(auto-fit, minmax(340px, 1fr))' }, gap: 2, alignItems: 'start' }}>
            {groupes.map((g) => (
              <Box key={g.titre}>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700, mb: 0.75 }}>{`${g.titre} · ${g.l.length}`}</Typography>
                <CarteLignes label={`${g.titre} à venir`}>
                  {g.l.map((x) => x.genre === 'ouverture'
                    ? <LigneOuverture key={`${x.genre}-${x.m.nom}-${x.date}`} reseau={reseau} m={x.m} lien={lienFiche(x.m.nom)} ouvrir={() => setPanneau({ m: x.m, genre: 'ouverture' })} avatar={<Initiales nom={x.m.nom} icone={icones[x.genre]} couleur={NEUTRE} />} />
                    : x.genre === 'reprise'
                    ? <LigneProjet key={`${x.genre}-${x.m.nom}-${x.date}`} reseau={reseau} m={x.m} e={etatReprise(reseau, x.m)!} lien={lienFiche(x.m.nom)} ouvrir={() => setPanneau({ m: x.m, genre: 'reprise' })} avatar={<Initiales nom={x.m.nom} icone={icones[x.genre]} couleur={NEUTRE} />} />
                    : <LigneCompacte key={`${x.genre}-${x.m.nom}-${x.date}-${x.texte}`} lien={lienFiche(x.m.nom)} avatar={<Initiales nom={x.m.nom} icone={icones[x.genre]} couleur={NEUTRE} />}
                      titre={x.m.nom} detail={x.texte} />)}
                </CarteLignes>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
        <Typography component="h2" sx={[cartouche, { flex: 1 }]}>Année par année</Typography>
        {surPC && <ChoixAffichage valeur={affichage} onChange={setAffichage} />}
      </Box>
      {(sansDate > 0 || projetsSansDate > 0) && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{[
        sansDate ? `${sansDate} magasin${sansDate > 1 ? 's' : ''} ouvert${sansDate > 1 ? 's' : ''} sans date d’ouverture : compté${sansDate > 1 ? 's' : ''} dans le parc, dans aucune année.` : '',
        projetsSansDate ? `${projetsSansDate} projet${projetsSansDate > 1 ? 's' : ''} sans date d’ouverture : pas encore compté${projetsSansDate > 1 ? 's' : ''}.` : '',
      ].filter(Boolean).join(' ')}</Typography>}
      {!surPC || affichage === 'lignes' ? (
        <CarteLignes label="Évolution par année">
          {affichees.map((x) => (
            <LigneCompacte key={x.a} avatar={<Initiales nom={String(x.a)} icone={<CalendarTodayOutlined />} couleur={NEUTRE} />}
              titre={`${x.a}${x.enCours ? ' (en cours)' : x.futur ? ' (prévu)' : ''}`}
              detail={detailAnnee(x)}
              fin={<Box sx={{ textAlign: 'right' }}>
                <Typography sx={{ fontWeight: 700, fontSize: '1.125rem', lineHeight: 1.2, whiteSpace: 'nowrap' }}>
                  +{x.ouvertures.length}{x.sorties.length > 0 && <Box component="span" sx={{ color: couleurSortie }}> −{x.sorties.length}</Box>}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{x.prevues ? `dont ${x.prevues} prévue${x.prevues > 1 ? 's' : ''} · ` : ''}{x.cumul} au 31/12</Typography>
              </Box>} />
          ))}
        </CarteLignes>
      ) : (
        <TableContainer component={Card}>
          <Table size="small" aria-label="Évolution par année" sx={styleListe}>
            <TableHead>
              <TableRow>
                <TableCell>Année</TableCell>
                <TableCell align="right">Ouvertures</TableCell>
                <TableCell align="right">Sorties</TableCell>
                <TableCell align="right">Solde net</TableCell>
                <TableCell align="right">Parc au 31/12</TableCell>
                <TableCell>Magasins</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {affichees.map((x) => (
                <TableRow key={x.a} selected={x.enCours}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{x.a}{x.enCours ? ' (en cours)' : x.futur ? ' (prévu)' : ''}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><Compte total={x.ouvertures.length} prevues={x.ouverturesPrevues} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}><Compte total={x.sorties.length} prevues={x.sortiesPrevues} /></TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: x.ouvertures.length - x.sorties.length < 0 ? couleurSortie : undefined }}>{signe(x.ouvertures.length - x.sorties.length)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>{x.cumul}</TableCell>
                  <TableCell>
                    {x.ouvertures.map((m: Magasin, i) => <span key={m.nom}>{i > 0 && ', '}<Link component={RouterLink} to={lienFiche(m.nom)}>{m.nom}</Link></span>)}
                    {x.sorties.length > 0 && <>{x.ouvertures.length > 0 && ' · '}Sortis : {x.sorties.map((m: Magasin, i) => <span key={m.nom}>{i > 0 && ', '}<Link component={RouterLink} to={lienFiche(m.nom)}>{m.nom}</Link></span>)}</>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {(cache > 0 || historique) && visibles.length > 5 && (
        <Button onClick={() => setHistorique((h) => !h)} startIcon={historique ? <ExpandLessOutlined /> : <ExpandMoreOutlined />} sx={{ mt: 1, minHeight: { xs: 48, md: 36 } }}>
          {historique ? 'Voir les 5 dernières années' : `Voir tout l’historique (depuis ${visibles[visibles.length - 1].a})`}
        </Button>
      )}
    </>
  )
}

// Ouvertures et reprises du réseau (Joseph, 08/12/2026) : rétroplanning de tous les projets, une colonne par étape,
// panneau de saisie au clic ; le Directeur lance une reprise
const couleurEtat = { faite: 'success.main', retard: 'error.main', prevue: 'text.secondary', vide: 'text.secondary' } as const
function CaseEtape({ x }: { x: EtatOuverture['etapes'][number] }) {
  const court = x.etat === 'faite' ? `Fait ${dateCourte(x.fait)}` : x.prevu ? dateCourte(x.prevu) : '—'
  return (
    <Tooltip title={[libelleEtat(x), x.nomQui, x.note].filter(Boolean).join(' · ')}>
      <Box component="span" sx={{ color: couleurEtat[x.etat], fontWeight: x.etat === 'retard' ? 700 : 400, whiteSpace: 'nowrap' }}>{court}</Box>
    </Tooltip>
  )
}

function TableauProjets({ titre, projets, ouvrir }: { titre: string; projets: ProjetMagasin[]; ouvrir: (p: ProjetMagasin) => void }) {
  const colonnes = projets[0].e.etapes.map((x) => ({ id: x.id, libelle: x.libelle }))
  return (
    <TableContainer component={Card}>
      <Table size="small" aria-label={titre} sx={styleListe}>
        <TableHead>
          <TableRow>
            <TableCell>Magasin</TableCell>
            {colonnes.map((c) => <TableCell key={c.id}>{c.libelle}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {projets.map((p) => (
            <TableRow key={p.m.nom} hover onClick={() => ouvrir(p)} sx={{ cursor: 'pointer' }}>
              <TableCell sx={{ fontWeight: 600 }}>
                <ButtonBase onClick={(ev) => { ev.stopPropagation(); ouvrir(p) }} aria-label={`${p.e.genre === 'ouverture' ? 'Ouverture' : 'Reprise'} de ${p.m.nom}`} sx={{ font: 'inherit', textAlign: 'left', minHeight: 36 }}>{p.m.nom}</ButtonBase>
                {p.e.retard && <Typography variant="body2" sx={{ color: 'error.main' }}>{`${p.e.retard.libelle} en retard`}</Typography>}
              </TableCell>
              {p.e.etapes.map((x) => <TableCell key={x.id}><CaseEtape x={x} /></TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

function Projets({ reseau, ouvrir, signaler }: { reseau: Reseau; ouvrir: (m: Magasin, genre: GenreParcours) => void; signaler: (m: string) => void }) {
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const { referentiels } = useDroits()
  const [lancer, setLancer] = useState(false)
  const { ouvertures, reprises } = projetsDuReseau(reseau)
  const bloc = (titre: string, genre: GenreParcours, l: ProjetMagasin[], videTexte: string, action?: ReactNode) => (
    <Box component="section" aria-label={titre} sx={{ mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
        <Typography component="h2" sx={[cartouche, { flex: 1 }]}>{`${titre} · ${l.length}`}</Typography>
        {action}
      </Box>
      {!l.length ? <Card><Typography color="text.secondary" sx={{ p: 2 }}>{videTexte}</Typography></Card>
        : surPC ? <TableauProjets titre={titre} projets={l} ouvrir={(p) => ouvrir(p.m, genre)} />
        : <CarteLignes label={`${titre}, magasins`}>
          {l.map((p) => <LigneProjet key={p.m.nom} reseau={reseau} m={p.m} e={p.e} lien={lienFiche(p.m.nom)} ouvrir={() => ouvrir(p.m, genre)} avatar={<Initiales nom={p.m.nom} icone={genre === 'ouverture' ? <StorefrontOutlined /> : <HandshakeOutlined />} couleur={NEUTRE} />} />)}
        </CarteLignes>}
    </Box>
  )
  return (
    <>
      {bloc('Ouvertures en préparation', 'ouverture', ouvertures, 'Aucune ouverture en préparation. Un magasin ajouté avec une date d’ouverture à venir arrive ici avec ses étapes.')}
      {bloc('Reprises', 'reprise', reprises, 'Aucune reprise en cours.',
        referentiels ? <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => setLancer(true)} sx={{ minHeight: 48 }}>Lancer une reprise</Button> : undefined)}
      {lancer && <DialogLancerReprise reseau={reseau} onFermer={(msg) => { setLancer(false); if (msg) signaler(msg) }} />}
    </>
  )
}

// integre : vue de la page Performance (refonte vague 2, 15A), sans titre ni retour
export function Evolution({ integre }: { integre?: boolean } = {}) {
  return <AvecReseau>{(reseau) => <Contenu reseau={reseau} integre={integre} />}</AvecReseau>
}
