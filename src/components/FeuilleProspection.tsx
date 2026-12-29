// Export PDF de la prospection d'un magasin (Joseph, 16/12/2026) : la matrice qui situe chaque cible, puis le plan d'action
// et les communes prospectées ; ou une fiche vierge à remplir en visite. Le PDF se fait par l'impression du navigateur,
// sans service externe, en A4 paysage.
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import GlobalStyles from '@mui/material/GlobalStyles'
import Typography from '@mui/material/Typography'
import CloseOutlined from '@mui/icons-material/CloseOutlined'
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined'
import { Bloc, FILET, GRIS, NOIR, ROUGE, VERT, tableau } from './Feuille'
import { formatEuros } from '../data/chiffres'
import { CRITERES, QUADRANTS, SEUIL, aLancerPlusTard, libelleMois, axes, estNotee, libelleCategorie, ordrePlan, quadrant, tachesDuPlan, type Cible, type CommuneProche, type PlanExterieur, type Quadrant } from '../data/marcheExterieur'
import type { Magasin, Reseau } from '../data/modele'

// ── Dessin de la matrice, commun à l'écran et au PDF ────────────────
export const MATRICE = { W: 560, H: 420, G: 52, D: 16 }
const sx = (v: number) => MATRICE.G + ((v - 1) / 4) * (MATRICE.W - MATRICE.G - MATRICE.D)
const sy = (v: number) => MATRICE.H - MATRICE.G - ((v - 1) / 4) * (MATRICE.H - MATRICE.G - MATRICE.D)
// Deux cibles au même point : décalées en cercle pour rester lisibles
function placer(cibles: Cible[]) {
  const groupes = new Map<string, Cible[]>()
  for (const c of cibles) { const a = axes(c); if (!a) continue; const k = `${a.relais}|${a.direct}`; groupes.set(k, [...(groupes.get(k) ?? []), c]) }
  return [...groupes.values()].flatMap((g) => g.map((c, i) => { const a = axes(c)!; const ang = (2 * Math.PI * i) / g.length; const r = g.length > 1 ? 12 : 0; return { c, x: sx(a.relais) + r * Math.cos(ang), y: sy(a.direct) + r * Math.sin(ang) } }))
}
export function MatriceDessin({ cibles, couleurs, texte, fond, filet, papier, longueur = 22 }: { cibles: Cible[]; couleurs: Record<Quadrant, string>; texte: string; fond: string; filet: string; papier: string; longueur?: number }) {
  const { W, H, G } = MATRICE
  return (
    <>
      <rect x={sx(SEUIL)} y={sy(5)} width={sx(5) - sx(SEUIL)} height={sy(SEUIL) - sy(5)} fill={fond} />
      <rect x={sx(1)} y={sy(5)} width={sx(5) - sx(1)} height={sy(1) - sy(5)} fill="none" stroke={filet} />
      <line x1={sx(SEUIL)} x2={sx(SEUIL)} y1={sy(1)} y2={sy(5)} stroke={filet} strokeWidth={2} />
      <line x1={sx(1)} x2={sx(5)} y1={sy(SEUIL)} y2={sy(SEUIL)} stroke={filet} strokeWidth={2} />
      {[1, 2, 3, 4, 5].map((v) => <g key={v}><text x={sx(v)} y={H - G + 18} fontSize={12} textAnchor="middle">{v}</text><text x={G - 10} y={sy(v) + 4} fontSize={12} textAnchor="end">{v}</text></g>)}
      <text x={(W + G) / 2} y={H - 8} fontSize={12} textAnchor="middle">Valeur relais : visibilité, prescription, cause</text>
      <text transform={`translate(14 ${(H - G) / 2}) rotate(-90)`} fontSize={12} textAnchor="middle">Valeur directe : potentiel, récurrence</text>
      <text x={sx(5) - 8} y={sy(5) + 18} fontSize={12} textAnchor="end" fontWeight={700} style={{ fill: texte }}>Priorité</text>
      <text x={sx(1) + 8} y={sy(5) + 18} fontSize={12} fontWeight={700}>Client à signer</text>
      <text x={sx(5) - 8} y={sy(1) - 8} fontSize={12} textAnchor="end" fontWeight={700}>Partenaire relais</text>
      <text x={sx(1) + 8} y={sy(1) - 8} fontSize={12} fontWeight={700}>Plus tard</text>
      {placer(cibles).map(({ c, x, y }) => (
        <g key={c.id}>
          <title>{c.nom}</title>
          <circle cx={x} cy={y} r={8} fill={couleurs[quadrant(c)!]} stroke={papier} strokeWidth={2} />
          <text x={x + 11} y={y + 4} fontSize={12} style={{ fill: texte }}>{c.nom.length > longueur ? `${c.nom.slice(0, longueur - 1)}…` : c.nom}</text>
        </g>
      ))}
    </>
  )
}

// ── Feuille à imprimer ──────────────────────────────────────────────
const COULEURS: Record<Quadrant, string> = { priorite: ROUGE, client: '#d18f00', relais: VERT, plus_tard: '#9e9e9e' }
const COURT: Record<string, string> = { potentiel: 'Pot.', visibilite: 'Vis.', prescription: 'Presc.', recurrence: 'Bén.', cause: 'Cause' }
const dateFr = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : '')
// Pendant l'impression, seule la feuille sort : le reste de l'app et la barre de la fenêtre sont masqués
const styleImpression = (
  <GlobalStyles styles={{
    '@media print': {
      '#root, .sans-impression, .MuiBackdrop-root': { display: 'none !important' },
      'body, html': { background: '#fff !important', overflow: 'visible !important', height: 'auto !important' },
      '.MuiDialog-root, .MuiDialog-container, .MuiDialog-paper': { position: 'static !important', overflow: 'visible !important', height: 'auto !important', maxHeight: 'none !important', boxShadow: 'none !important', display: 'block !important' },
      '@page': { size: 'A4 landscape', margin: '10mm' },
    },
  }} />
)

export function FeuilleProspection({ reseau, m, plan, vierge, communes, onFermer }: { reseau: Reseau; m: Magasin; plan: PlanExterieur; vierge: boolean; communes: CommuneProche[] | null; onFermer: () => void }) {
  const notees = plan.cibles.filter(estNotee)
  const taches = tachesDuPlan(reseau.actionsLibres?.[m.nom], plan)
  const cibles = ordrePlan(plan.cibles)
  const titre = vierge ? `Fiche de prospection à remplir · ${m.nom}` : `Prospection · ${m.nom}`
  const lignesVides = Math.max(0, (vierge ? 12 : 0) - cibles.length)
  return (
    <Dialog open fullScreen onClose={onFermer} aria-labelledby="titre-feuille-prospection">
      {styleImpression}
      <Box className="sans-impression" sx={{ display: 'flex', gap: 1, p: 1.5, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography id="titre-feuille-prospection" component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>{titre}</Typography>
        <Button variant="contained" startIcon={<PictureAsPdfOutlined />} onClick={() => window.print()} sx={{ minHeight: 48 }}>Télécharger en PDF</Button>
        <Button startIcon={<CloseOutlined />} onClick={onFermer} sx={{ minHeight: 48 }}>Fermer</Button>
      </Box>
      <Box className="feuille" sx={{ bgcolor: '#fff', color: NOIR, p: { xs: 2, md: 4 }, maxWidth: 1100, mx: 'auto', width: '100%', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact', '@media print': { p: 0, maxWidth: 'none' } }}>
        <Typography variant="h3" component="h1" sx={{ color: NOIR, mb: 0.5 }}>{titre}</Typography>
        <Typography sx={{ color: GRIS, mb: 3 }}>
          {[`Le ${dateFr(reseau.jour)}`, plan.centre ? `autour de ${plan.centre.adresse}` : 'autour du magasin', `rayon ${plan.rayon} km`,
            plan.objectif !== null && `objectif ${formatEuros(plan.objectif)} HT sur un an`, !vierge && `${plan.cibles.length} cible${plan.cibles.length > 1 ? 's' : ''}, ${notees.length} notée${notees.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
        </Typography>

        <Bloc titre="Matrice des opportunités">
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.5fr) minmax(0, 1fr)' }, '@media print': { gridTemplateColumns: '1.5fr 1fr' }, alignItems: 'start' }}>
            <Box component="svg" viewBox={`0 0 ${MATRICE.W} ${MATRICE.H}`} role="img" aria-label={vierge ? 'Matrice des opportunités vierge' : `Matrice des opportunités : ${notees.length} cible${notees.length > 1 ? 's' : ''} placée${notees.length > 1 ? 's' : ''}`}
              sx={{ width: '100%', display: 'block', '& text': { fill: GRIS, fontFamily: 'inherit' } }}>
              <MatriceDessin cibles={vierge ? [] : notees} couleurs={COULEURS} texte={NOIR} fond="#f3f1ec" filet="#c9c9c9" papier="#fff" longueur={30} />
            </Box>
            <Box sx={{ display: 'grid', gap: 1.25 }}>
              {QUADRANTS.map((q) => {
                const l = vierge ? [] : ordrePlan(notees).filter((c) => quadrant(c) === q.cle)
                return (
                  <Box key={q.cle} sx={{ borderLeft: `4px solid ${COULEURS[q.cle]}`, pl: 1.5 }}>
                    <Typography sx={{ fontWeight: 700, color: NOIR }}>{`${q.libelle}${vierge ? '' : ` · ${l.length}`}`}</Typography>
                    <Typography variant="body2" sx={{ color: GRIS }}>{q.sens}</Typography>
                    {l.length > 0 && <Typography variant="body2" sx={{ color: NOIR }}>{l.map((c) => c.nom).join(', ')}</Typography>}
                  </Box>
                )
              })}
              {!vierge && notees.length < plan.cibles.length && <Typography variant="body2" sx={{ color: GRIS }}>{`${plan.cibles.length - notees.length} cible${plan.cibles.length - notees.length > 1 ? 's' : ''} pas encore notée${plan.cibles.length - notees.length > 1 ? 's' : ''}, hors matrice.`}</Typography>}
            </Box>
          </Box>
        </Bloc>

        <Box sx={{ '@media print': { breakBefore: 'page' } }}>
          <Bloc titre={vierge ? 'Diagnostic et plan d’action' : 'Plan d’action'}>
            {vierge && <Typography variant="body2" sx={{ color: GRIS, mb: 1 }}>{CRITERES.map((k) => `${COURT[k.cle]} : ${k.question}`).join(' · ')} Note de 1 à 5.</Typography>}
            <Box component="table" sx={{ ...tableau, '& td.note, & th.note': { textAlign: 'center', width: 44 } }} aria-label={vierge ? 'Diagnostic à remplir' : 'Plan d’action'}>
              <thead><tr>
                <th>Cible</th><th>Type</th>
                {CRITERES.map((k) => <th key={k.cle} className="note">{COURT[k.cle]}</th>)}
                <th>Case</th><th>Actions</th><th>Qui, quand</th><th className="nombre">CA visé</th>
              </tr></thead>
              <tbody>
                {cibles.map((c) => {
                  const siennes = taches.filter((t) => t.exterieur?.cible === c.id)
                  const q = quadrant(c)
                  return (
                    <tr key={c.id}>
                      <td><strong>{c.nom}</strong>{!vierge && [c.dirigeant, c.telephone, c.email, c.contact].some(Boolean) ? <><br /><span style={{ color: GRIS }}>{[c.dirigeant, c.telephone, c.email, c.contact].filter(Boolean).join(' · ')}</span></> : null}</td>
                      <td>{libelleCategorie(c.categorie)}</td>
                      {CRITERES.map((k) => <td key={k.cle} className="note">{vierge ? '' : c.notes[k.cle] ?? '–'}</td>)}
                      <td>{vierge || !q ? '' : <span style={{ color: COULEURS[q], fontWeight: 700 }}>{QUADRANTS.find((x) => x.cle === q)!.libelle}</span>}{!vierge && aLancerPlusTard(c, reseau.jour) && <><br /><span style={{ color: GRIS }}>{`À lancer en ${libelleMois(c.lancement)}`}</span></>}</td>
                      <td>{vierge ? '' : siennes.length ? siennes.map((t) => <div key={t.id}>{`${t.faite ? 'Fait : ' : ''}${t.action}`}</div>) : <span style={{ color: GRIS }}>Aucune action</span>}</td>
                      <td>{vierge ? '' : siennes.map((t) => <div key={t.id}>{[t.porteur, t.echeance && dateFr(t.echeance)].filter(Boolean).join(', ') || '–'}</div>)}</td>
                      <td className="nombre">{vierge || c.caVise === null ? '' : formatEuros(c.caVise)}</td>
                    </tr>
                  )
                })}
                {Array.from({ length: lignesVides }, (_, i) => <tr key={`vide-${i}`} style={{ height: 40 }}>{Array.from({ length: 6 + CRITERES.length }, (_x, k) => <td key={k} />)}</tr>)}
              </tbody>
            </Box>
            {!cibles.length && !vierge && <Typography sx={{ color: GRIS, mt: 1 }}>Aucune cible retenue pour l’instant.</Typography>}
          </Bloc>
          {communes && (
            <Bloc titre={`Communes prospectées · ${communes.length}`}>
              <Typography sx={{ color: communes.length ? NOIR : GRIS, borderTop: `1px solid ${FILET}`, pt: 1 }}>
                {communes.length ? communes.map((c) => c.nom).join(', ') : 'Aucune commune cochée.'}
              </Typography>
            </Bloc>
          )}
        </Box>
      </Box>
    </Dialog>
  )
}
