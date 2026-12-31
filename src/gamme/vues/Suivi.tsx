import type { ReactNode } from 'react'
import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import EuroOutlined from '@mui/icons-material/EuroOutlined'
import LiquorOutlined from '@mui/icons-material/LiquorOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import SavingsOutlined from '@mui/icons-material/SavingsOutlined'
import SellOutlined from '@mui/icons-material/SellOutlined'
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined'
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined'
import { LigneVide } from '../../components/Section'
import { Pastille } from '../../components/Social'
import { boissons, deIso, estSignature, libere, moisRestants, moteur as E, parCle, parSemaine, referencesParFamille, remettreAncien, semaine, stockReel, vendu, volumeActuel, type Analyse, type ProduitDestock } from '../etat'
import { telechargerSuivi } from '../exportsExcel'
import type { FamilleVolume, Mesure, NiveauVolume, Simulation, Tresorerie } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Anneau, Carte, Compare, Element, Jauge, Legende, Liste, Motif, Petit, Repli, Tableau, Tuile, grilleTuiles, eur, eur2, jourMois, n0, plusJours, s, signe } from '../ui'

const MOTIFS_RETRAIT = ['Vient d’arriver', 'Je veux le garder', 'Déjà en promo', 'Erreur de stock']
const NIVEAUX: [NiveauVolume, string, string][] = [['normal', 'Minimum', '24 par bière au sol'], ['fort', 'Plein', '48 par bonne bière'], ['plein', 'Très plein', '72 par bonne bière'], ['maxi', 'Maxi bière', '96 par bonne bière']]
const dizaine = (x: number) => n0(Math.round(x / 10) * 10)

export function Suivi({ g, A, magasin, classement }: { g: Gamme; A: Analyse; magasin: string; classement: Record<string, string> }) {
  const e = g.calcul.etat, M = E.mesure(A, e.suivi, e.photos), t = E.treso(A), r = E.simule(A, e.report / 100, e.elast / 100)
  const m6 = moisRestants(A, e, 182), m12 = moisRestants(A, e, 365), projection = E.projette(A, e.dest!.l.length, [...new Set([m6, m12])])
  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}><Button startIcon={<DownloadOutlined />} variant="outlined" onClick={() => telechargerSuivi(A, e, M, magasin)} sx={{ minHeight: 48 }}>Télécharger le suivi en Excel</Button></Box>
      <Plan g={g} A={A} classement={classement} mi={projection[m6]} fin={projection[m12]} />
      <Gains g={g} t={t} r={r} remise={projection[m12].rem} />
      <TresorerieStock g={g} t={t} />
      <Volume t={t} />
      <Destockage g={g} A={A} />
      <Suivent g={g} A={A} M={M} />
      <Refus g={g} />
    </Stack>
  )
}

function Plan({ g, A, classement, mi, fin }: { g: Gamme; A: Analyse; classement: Record<string, string>; mi: { mix: number }; fin: { reste: number; rem: number } }) {
  const e = g.calcul.etat, PL = A.plan, coeur = A.C.liste.filter((c) => !c.hors), en = coeur.filter((c) => c.p && c.p.stk > 0).length, refs = boissons(referencesParFamille(stockReel(g.exports, e), classement, e.over))
  const depart = Math.max(1, e.plan!.n0 ?? 1), attendu = Math.round(depart * Math.max(0, 1 - (A.auj - e.plan!.d) / (365 * 864e5))), retard = PL.X.length - attendu, nb = e.dest!.l.length
  const libre = PL.V.filter((p) => !p.cdg && p.note?.[0] === 'garder').length
  return (
    <Carte titre="Mon plan sur un an" aide="gammePlan">
      <Box sx={{ display: 'grid', gap: 2, mb: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
        <Anneau part={PL.mix / 100} titre="Équilibre du mix" detail={<>Objectif {e.objMx} %<br />le {jourMois(plusJours(e.plan!.d, 182))}</>} />
        <Anneau part={en / Math.max(1, en + PL.aj.length)} titre="Cœur de gamme en rayon" detail={<>{en} sur {en + PL.aj.length} selon ta place<br />le {jourMois(plusJours(e.plan!.d, 365))}</>} />
      </Box>
      <Box sx={grilleTuiles}>
        <Tuile icone={<AddCircleOutlineOutlined />} ton="vert" valeur={n0(PL.aj.length)} libelle="à faire entrer" />
        <Tuile icone={<LogoutOutlined />} ton="orange" valeur={n0(PL.X.length)} libelle="à sortir" />
        <Tuile icone={<SellOutlined />} valeur={`${nb} par mois`} libelle="rythme de sortie" />
        <Tuile icone={<LiquorOutlined />} valeur={`${n0(refs)} → ${n0(refs - PL.X.length + PL.aj.length + (PL.libres ?? 0))}`} libelle="boissons en stock" />
      </Box>
      {Math.abs(retard) > 5 && <Box sx={{ mt: 1.5 }}>{retard > 0 ? <Pastille ton="orange">En retard de {retard} références</Pastille> : <Pastille ton="vert">En avance de {-retard} références</Pastille>}</Box>}
      <Repli titre="Le détail du plan">
        <Typography variant="body2">{n0(libre)} références hors cœur de gamme restent, à ton choix. Le cœur de gamme du réseau compte {n0(coeur.length)} références. Faire entrer celles qui ont leur place coûte environ {eur(PL.aj.reduce((x, a) => x + a.cout, 0))}{e.maxEntre ? `, à raison de ${e.maxEntre} par commande au plus` : ''}. À ce rythme, {parSemaine(e)} sortie{s(parSemaine(e))} par semaine : {Math.round(mi.mix)} sur 100 à mi-parcours, et {fin.reste} produit{s(fin.reste)} encore à sortir au bout d’un an. Si tout partait avec 25 % de remise, cela coûterait environ {eur(fin.rem)} de ventes, pour {eur(PL.X.reduce((x, p) => x + p.val, 0))} de stock sorti.</Typography>
      </Repli>
    </Carte>
  )
}

// Tableau à trois ou quatre colonnes de montants
function Montants({ titres, lignes, total }: { titres: string[]; lignes: ReactNode[][]; total?: ReactNode[] }) {
  return (
    <TableContainer>
      <Table size="small" sx={{ '& td, & th': { px: { xs: 0.5, md: 2 } } }}>
        <TableHead><TableRow>{titres.map((t, i) => <TableCell key={t} align={i ? 'right' : 'left'}>{t}</TableCell>)}</TableRow></TableHead>
        <TableBody>
          {lignes.map((l, i) => <TableRow key={i}>{l.map((c, j) => <TableCell key={j} align={j ? 'right' : 'left'} sx={{ whiteSpace: j ? 'nowrap' : 'normal', minWidth: j ? undefined : { xs: 100, md: 150 } }}>{c}</TableCell>)}</TableRow>)}
          {total && <TableRow>{total.map((c, j) => <TableCell key={j} align={j ? 'right' : 'left'} sx={{ fontWeight: 700, whiteSpace: j ? 'nowrap' : 'normal' }}>{c}</TableCell>)}</TableRow>}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

function Gains({ g, t, r, remise }: { g: Gamme; t: Tresorerie; r: Simulation; remise: number }) {
  const e = g.calcul.etat, stock = t.st - t.ut
  return (
    <Carte titre="Ce que ça change dans tes comptes" aide="gammeGains">
      <Box sx={{ ...grilleTuiles, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
        <Tuile icone={<TrendingUpOutlined />} ton={r.tot.ca >= 0 ? 'vert' : 'orange'} valeur={signe(r.tot.ca)} libelle="de CA par an" />
        <Tuile icone={<EuroOutlined />} ton={r.tot.m >= 0 ? 'vert' : 'orange'} valeur={signe(r.tot.m)} libelle="de marge par an" />
        <Tuile icone={<SavingsOutlined />} ton={stock >= 0 ? 'vert' : 'orange'} valeur={signe(stock)} libelle="de trésorerie, une fois" />
      </Box>
      <Repli titre="D’où ça vient">
      <Montants titres={['Sur un an, hors taxes', 'CA', 'Marge', 'Trésorerie']} lignes={[
        [<>Mieux partager la place<Petit>Plus de place aux unités de besoin qui vendent</Petit></>, signe(r.place.ca), signe(r.place.m), ''],
        [<>Faire entrer le cœur de gamme<Petit>{r.swap.n} remplacement{s(r.swap.n)}, dont {r.swap.ok ?? 0} qui rapportent</Petit></>, signe(r.swap.ca), signe(r.swap.m), ''],
        [<>Sortir les produits qui ne se vendent pas<Petit>{r.stop.n} référence{s(r.stop.n)}</Petit></>, signe(r.stop.ca), signe(r.stop.m), ''],
        [<>Ramener le stock au niveau utile<Petit>Une seule fois, avant remises (jusqu’à {eur(remise)} si tout part à −25 %)</Petit></>, '', '', signe(stock)],
      ]} total={['Total', signe(r.tot.ca), signe(r.tot.m), signe(stock)]} />
      <Typography sx={{ mt: 1 }}>Soit {r.tot.m >= 0 ? '+' : '−'}{(Math.abs(r.tot.m / Math.max(1, r.an.m)) * 100).toFixed(1).replace('.', ',')} % de ta marge annuelle, {e.report >= 100 ? 'si tous les clients passent au nouveau produit' : `si ${e.report} % des clients passent au nouveau produit`}. C’est une estimation.</Typography>
      </Repli>
    </Carte>
  )
}

function TresorerieStock({ g, t }: { g: Gamme; t: Tresorerie }) {
  type Famille = Tresorerie['l'][number]
  const conseil = (x: Famille) => (x.ps > x.pc * 1.25 && x.d > 0 ? <Pastille ton="orange">Achète moins</Pastille> : x.ps < x.pc * 0.8 && x.j <= x.ju * 1.5 ? <Pastille ton="vert">Priorité d’achat</Pastille> : null)
  const jours = (x: Famille) => (x.j > 720 ? 'plus de 720' : n0(x.j)), argent = (x: Famille) => (x.d >= 0 ? eur(x.d) : `Manque ${eur(-x.d)}`)
  return (
    <Carte titre="Où dort ta trésorerie" aide="gammeTresorerie">
      <Box role="img" aria-label={`${eur(t.st)} de stock, dont ${eur(t.ut)} utiles`} sx={{ display: 'flex', gap: '2px', height: 28, mb: 0.75 }}>
        <Box sx={{ width: `${Math.min(100, (t.ut / Math.max(1, t.st)) * 100)}%`, bgcolor: 'success.main', borderRadius: '4px 0 0 4px' }} />
        <Box sx={{ flex: 1, bgcolor: 'text.disabled', borderRadius: '0 4px 4px 0' }} />
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, mb: 1.5 }}>{([['success.main', 'Stock utile', t.ut], ['text.disabled', 'En trop', Math.max(0, t.st - t.ut)]] as const).map(([c, nom, v]) => <Box key={nom} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box aria-hidden sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: c }} /><Typography variant="body2">{nom} : <b>{eur(v)}</b></Typography></Box>)}</Box>
      <ToggleButtonGroup className="pas-a-l-impression" exclusive size="small" value={volumeActuel(g.calcul.etat)} disabled={!g.ecriture} aria-label="Volume en rayon" sx={{ flexWrap: 'wrap', mb: 1.5 }}
        onChange={(_, k: NiveauVolume | null) => k && g.agir((e) => { e.volMagasin = k }, { message: 'Stock minimum changé.' })}>
        {NIVEAUX.map(([k, nom, detail]) => <ToggleButton key={k} value={k} sx={{ minHeight: 56, px: 2, flexDirection: 'column', textTransform: 'none' }}><Box component="span" sx={{ fontWeight: 700 }}>{nom}</Box><Box component="span" sx={{ fontSize: '0.75rem' }}>{detail}</Box></ToggleButton>)}
      </ToggleButtonGroup>
      <Legende pris="Part du stock" />
      <Tableau label="Stock par famille" colonnes={['Famille', 'Place et ventes', 'Jours de stock', 'À libérer']} titres={{ 1: 'Stock et ventes' }} lignes={t.l.map((x) => ({ cle: x.u, cases: [
        <><b>{x.u}</b> {conseil(x)}</>, <Compare key="c" pris={x.ps} vendu={x.pc} max={Math.max(...t.l.map((y) => Math.max(y.ps, y.pc)))} />, `${jours(x)} (utile ${n0(x.ju)})`, argent(x),
      ] }))} />
    </Carte>
  )
}

function Volume({ t }: { t: Tresorerie }) {
  const T = (k: Exclude<keyof FamilleVolume, 'u'>) => t.vol.reduce((x, v) => x + v[k], 0), q0 = T('q0'), q1 = T('q1'), e0 = T('e0'), e1 = T('e1'), sol = t.vol.find((x) => x.u === 'Bière au sol')
  const jours = sol ? sol.q1 / Math.max(0.01, sol.vj) : 0
  const ligne = (u: string, a: number, b: number, c: number, d: number): ReactNode[] => [u, <>{dizaine(a)} → {dizaine(b)}<Petit>{b >= a ? '+' : '−'}{dizaine(Math.abs(b - a))}</Petit></>, <>{eur(c)} → {eur(d)}<Petit>{signe(d - c)}</Petit></>]
  return (
    <Carte titre="Moins d’argent en stock, est-ce que ça fait vide ?" aide="gammeTresorerie">
      <Box sx={{ ...grilleTuiles, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
        <Tuile icone={<LiquorOutlined />} ton={q1 >= q0 * 0.98 ? 'vert' : 'orange'} valeur={`${dizaine(q0)} → ${dizaine(q1)}`} libelle="bouteilles en magasin" />
        {sol && <Tuile icone={<ViewModuleOutlined />} ton={sol.q1 >= sol.q0 ? 'vert' : 'orange'} valeur={`${dizaine(sol.q0)} → ${dizaine(sol.q1)}`} libelle={`bières au sol, ${n0(jours)} jours de ventes`} />}
        <Tuile icone={<SavingsOutlined />} ton={e1 <= e0 ? 'vert' : 'orange'} valeur={signe(e1 - e0)} libelle="d’argent en stock" />
      </Box>
      {jours > 90 && <Box sx={{ mt: 1.5 }}><Pastille ton="orange">Surveille les dates, surtout sur les IPA</Pastille></Box>}
      <Repli titre="Famille par famille">
      <Montants titres={['Famille', 'Bouteilles', 'Argent en stock']} lignes={t.vol.map((x) => ligne(x.u, x.q0, x.q1, x.e0, x.e1))} total={ligne('Total', q0, q1, e0, e1)} />
      </Repli>
    </Carte>
  )
}

function Destockage({ g, A }: { g: Gamme; A: Analyse }) {
  const [confirmer, setConfirmer] = useState(false)
  const e = g.calcul.etat, D = e.dest!, P = parCle(A), objectif = D.l.reduce((x, p) => x + p.q * p.c, 0), fait = D.l.reduce((x, p) => x + vendu(p, P) * p.c, 0), encours = semaine(A, e), par = parSemaine(e), retires = Object.keys(e.destNon).length
  const ligne = (x: ProduitDestock) => {
    const v = vendu(x, P)
    return (
      <Box component="li" key={x.k} sx={{ py: 1.5, display: 'grid', gap: { xs: 0.75, md: 2 }, alignItems: 'center', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.1fr) minmax(0, 1.3fr) 110px auto' } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{x.n}</Typography>
          <Petit>{n0(x.s0)} en stock au départ, {x.jam ? 'jamais vendu' : (x.mois ?? 0) > 24 ? 'plus de 2 ans de vente' : `${Math.max(1, Math.round(x.mois ?? 0))} mois de vente`}</Petit>
          {x.tard && <Typography variant="body2" color="error">Trop de stock pour sa durée de vie : regarde la date</Typography>}
          {!x.sort && <Petit>Garde la référence, vends l’excédent</Petit>}
        </Box>
        <Box><Typography variant="body2">{x.a}</Typography><Petit>{x.prix ? `Ensuite : ${eur2(x.prix)} au lieu de ${eur2(x.pvc)}` : x.prix === 0 ? 'Pas de remise possible' : `Ensuite : ${Math.round(x.x * 100)} % de remise au plus`}. Jamais sous {eur2(x.pl)}</Petit></Box>
        <Box>{v >= x.q ? <Pastille ton="vert">Fait</Pastille> : <Typography sx={{ fontWeight: 700 }}>{v} sur {x.q}</Typography>}<Petit>{eur(x.q * x.c)}</Petit></Box>
        {g.ecriture ? <Box><Motif libelle="Retirer" nom={x.n} motifs={MOTIFS_RETRAIT} onChoisir={(m) => g.agir((n) => { n.destNon[x.k] = { m, d: A.auj } }, { message: `${x.n} est retiré de la liste.` })} /></Box> : <span />}
      </Box>
    )
  }
  return (
    <Carte titre={`À déstocker avant le ${jourMois(plusJours(D.d, 30))}`} aide="gammeDestock">
      <Jauge part={objectif ? fait / objectif : 0} libelle="Stock libéré ce mois-ci" />
      <Typography><b>{eur(fait)}</b> de stock libéré sur {eur(objectif)} visés.{e.destH.length ? ` Depuis le début : ${eur(libere(A, e))}.` : ''}</Typography>
      {!D.l.length && <LigneVide>Rien à déstocker ce mois-ci.</LigneVide>}
      {[0, 1, 2, 3].map((w) => {
        const l = D.l.slice(w * par, (w + 1) * par)
        return l.length > 0 && <Repli key={`${D.d}-${w}`} ouvert={w === encours} titre={`Semaine ${w + 1}${w === encours ? ', en cours' : ''} (${l.filter((x) => vendu(x, P) >= x.q).length} sur ${l.length} faits)`}><Liste label={`Semaine ${w + 1}`}>{l.map(ligne)}</Liste></Repli>
      })}
      {g.ecriture && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button onClick={() => setConfirmer(true)} sx={{ minHeight: 48 }}>Faire une nouvelle liste</Button>
          {retires > 0 && <Button onClick={() => g.agir((n) => { n.destNon = Object.fromEntries(Object.entries(n.destNon).filter(([k]) => estSignature(n, k))) }, { message: 'Produits reproposés.' })} sx={{ minHeight: 48 }}>Reproposer {retires} produit{s(retires)} retiré{s(retires)}</Button>}
        </Box>
      )}
      <Dialog open={confirmer} onClose={() => setConfirmer(false)} maxWidth="xs">
        <DialogTitle>Clore cette liste et en faire une autre ?</DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirmer(false)} sx={{ minHeight: 48 }}>Annuler</Button>
          <Button variant="contained" onClick={() => { setConfirmer(false); g.agir(() => undefined, { nouvelleListe: true, message: 'Nouvelle liste prête.' }) }} sx={{ minHeight: 48 }}>Faire une nouvelle liste</Button>
        </DialogActions>
      </Dialog>
    </Carte>
  )
}

function Suivent({ g, A, M }: { g: Gamme; A: Analyse; M: Mesure }) {
  const e = g.calcul.etat, suivis = Object.entries(e.suivi), part = (x: number) => `${Math.max(0, Math.round(x * 100))} %`, taux = M.taux ?? 0
  const baisses = M.G.filter((x) => x.ubA >= 100 && x.ubR < x.ubA * 0.85)
  const debuts = [...new Set(suivis.map(([, x]) => jourMois(deIso(x.ph.split('|')[0]))))].join(', ')
  return (
    <Carte titre="Les clients suivent-ils les remplacements ?" aide="gammeMesure">
      {!suivis.length ? <LigneVide>Aucun remplacement enregistré. La mesure démarre à ta prochaine « Commande passée ».</LigneVide>
        : !M.G.length ? <Typography>{suivis.length} remplacement{s(suivis.length)} en cours. {M.pb.includes('dates') ? `Les dates de tes exports ne permettent pas la comparaison : garde la même date de début qu’avant le remplacement (${debuts}) et change seulement la date de fin.` : 'Premier résultat au prochain dépôt des ventes, après la livraison.'}</Typography>
          : M.pe < 20 ? <Typography>Trop peu de ventes concernées pour mesurer quelque chose. Continue à déposer tes ventes chaque semaine.</Typography>
            : (
              <>
                <Typography>{M.sur ? <><b>{part(taux)}</b> des ventes des anciens produits sont reprises par leur remplaçant.</> : <><b>Trop tôt pour conclure.</b> Premier relevé : {taux - M.se >= 1 ? '100 % ou plus' : `entre ${part(taux - M.se)} et ${part(Math.min(1, taux + M.se))}`} des ventes reprises, sur {M.j} jours.</>}</Typography>
                <Petit>{eur(M.pe)} de ventes en moins sur les anciens, {eur(Math.max(0, M.re))} en plus sur les remplaçants.</Petit>
              </>
            )}
      {baisses.length > 0 && <Typography sx={{ mt: 1 }}><b>À regarder :</b> {baisses.map((x) => `${x.ub} (${part(1 - x.ubR / x.ubA)} de moins que prévu)`).join(', ')}. Si des clients demandent l’ancien produit, remets-le.</Typography>}
      {suivis.length > 0 && (
        <Repli titre={`Les remplacements faits (${suivis.length})`}>
          <Liste label="Remplacements faits">
            {suivis.map(([k, x]) => {
              const m = M.G.find((y) => y.ks.includes(k))
              return <Element key={k} titre={`${x.nom} → ${x.eqN}`} detail={`Remplacé le ${jourMois(x.d)}. ${m ? `${x.ub} : ${eur(m.ubR)} vendus, ${eur(m.ubA)} attendus` : 'Pas encore de mesure'}`}
                fin={g.ecriture && <Button size="small" aria-label={`Remettre l’ancien : ${x.nom}`} onClick={() => g.agir((n) => remettreAncien(A, n, k), { message: `${x.nom} est remis.` })} sx={{ minHeight: { xs: 48, md: 36 } }}>Remettre l’ancien</Button>} />
            })}
          </Liste>
        </Repli>
      )}
    </Carte>
  )
}

function Refus({ g }: { g: Gamme }) {
  const l = Object.entries(g.calcul.etat.refus).sort((a, b) => b[1].d - a[1].d)
  if (!l.length) return null
  return (
    <Repli carte titre={`Remplacements refusés (${l.length})`}>
      <Liste label="Remplacements refusés">
        {l.map(([k, r]) => <Element key={k} titre={r.n} detail={`${r.m}, le ${jourMois(r.d)}${r.eq ? `. Équivalent proposé : ${r.eq}` : ''}`}
          fin={g.ecriture && <Button size="small" aria-label={`Reproposer : ${r.n}`} onClick={() => g.agir((n) => { delete n.garde[k]; delete n.refus[k] })} sx={{ minHeight: { xs: 48, md: 36 } }}>Reproposer</Button>} />)}
      </Liste>
    </Repli>
  )
}
