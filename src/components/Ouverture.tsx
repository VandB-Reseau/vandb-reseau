import { useState, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { Section } from './Section'
import { Fenetre } from './EditionEquipe'
import { useAuth } from '../auth/AuthContext'
import { useApercu } from '../auth/Apercu'
import { useDroits } from '../auth/Droits'
import { enregistrerOuverture } from '../data/chargement'
import { etapesStockees, etatOuverture, etatReprise, libellesGenre, modeleDe, prevuAGarder, prevuCalcule, type EtatEtape, type EtatOuverture, type GenreParcours } from '../data/ouvertures'
import { libellesResponsable, type ResponsableEtape } from '../data/integration'
import type { EtapeOuverture, Magasin, Reseau, SuiviOuverture } from '../data/modele'
import { dateCourte, dateLongue, lienFiche } from '../lib/format'
import { ChampDate } from './ChampDate'

// Ouvertures suivies par étapes (sprint 25, F3), rétroplanning, responsable, commentaire et reprises (Joseph, 08/12/2026) :
// barre des étapes, carte de la fiche du magasin, panneau de saisie ouvert aussi depuis Évolution du parc. Le Directeur,
// le Responsable Régional et le Coach du magasin saisissent les étapes ; le Directeur lance ou retire une reprise.
const couleurEtape: Record<EtatEtape, string> = { faite: 'success.main', retard: 'error.main', prevue: 'divider', vide: 'divider' }

export function BarreEtapes({ e }: { e: EtatOuverture }) {
  return (
    <Box role="img" aria-label={`${e.faites} étapes sur ${e.total}`} sx={{ display: 'flex', gap: 0.5, mt: 0.75 }}>
      {e.etapes.map((x) => <Box key={x.id} sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: couleurEtape[x.etat] }} />)}
    </Box>
  )
}

// Saisie des étapes : l'équipe du magasin (Directeur, Responsable Régional, Coach), jamais en aperçu
export function usePeutSuivre() {
  const { profil } = useAuth()
  const { apercu } = useApercu()
  return !apercu && (profil?.role === 'directeur' || profil?.role === 'rr' || profil?.role === 'coach')
}

// Où en est le projet, en une ligne : l'étape qui vient est dite « prochaine » (sprint 26, S3) ; à moins de 60 jours
// de la date visée sans aucune étape faite, la ligne passe en alerte
export function resumeOuverture(e: EtatOuverture, jour: string, cible: string): { texte: string; retard: boolean } {
  if (e.retard) return { texte: `${e.retard.libelle} en retard (prévu le ${dateCourte(e.retard.prevu)})`, retard: true }
  const p = e.prochaine
  const suite = p && p.libelle !== libellesGenre[e.genre] ? ` · prochaine : ${p.libelle.charAt(0).toLowerCase()}${p.libelle.slice(1)}${p.prevu ? ` le ${dateCourte(p.prevu)}` : ''}` : ''
  const proche = !!cible && cible > jour && joursEntre(jour, cible) < 60
  return { texte: `${e.faites} étape${e.faites > 1 ? 's' : ''} sur ${e.total}${suite}`, retard: proche && e.faites === 0 }
}

const joursEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

// Ligne d'un projet (ouverture ou reprise) : lien vers la fiche, ou panneau de saisie quand ouvrir est donné
export function LigneProjet({ reseau, m, e, lien, ouvrir, avatar }: { reseau: Reseau; m: Magasin; e: EtatOuverture; lien: string; ouvrir?: () => void; avatar: ReactNode }) {
  const r = resumeOuverture(e, reseau.jour, e.cible)
  const repreneur = e.genre === 'reprise' ? reseau.ouvertures[m.nom]?.reprise?.repreneur : ''
  const quand = e.cible ? dateLongue(e.cible) : 'date à fixer'
  const sx = { display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1, minHeight: 64, width: '100%', textAlign: 'left', justifyContent: 'flex-start', color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }
  const contenu = <>
    {avatar}
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600 }}>{m.nom} · {e.genre === 'reprise' ? `reprise le ${quand}${repreneur ? ` par ${repreneur}` : ''}` : quand}</Typography>
      <Typography variant="body2" sx={{ color: r.retard ? 'error.main' : 'text.secondary', fontWeight: r.retard ? 600 : 400 }}>{r.texte}</Typography>
      <BarreEtapes e={e} />
    </Box>
  </>
  return ouvrir
    ? <ButtonBase onClick={ouvrir} aria-label={`${libellesGenre[e.genre]} de ${m.nom}`} sx={sx}>{contenu}</ButtonBase>
    : <ButtonBase component={RouterLink} to={lien} sx={sx}>{contenu}</ButtonBase>
}

// Ligne de « À venir sur 12 mois » pour une ouverture
export function LigneOuverture({ reseau, m, lien, avatar, ouvrir }: { reseau: Reseau; m: Magasin; lien: string; avatar: ReactNode; ouvrir?: () => void }) {
  return <LigneProjet reseau={reseau} m={m} e={etatOuverture(reseau, m)} lien={lien} avatar={avatar} ouvrir={ouvrir} />
}

export const libelleEtat = (x: EtatOuverture['etapes'][number]) =>
  x.etat === 'faite' ? `Fait le ${dateCourte(x.fait)}` : x.etat === 'retard' ? `En retard, prévu le ${dateCourte(x.prevu)}` : x.prevu ? `Prévu le ${dateCourte(x.prevu)}` : 'À planifier'

// Carte de la fiche d'un magasin à ouvrir ou en reprise
export function SectionOuverture({ reseau, m, signaler, genre = 'ouverture' }: { reseau: Reseau; m: Magasin; signaler: (msg: string) => void; genre?: GenreParcours }) {
  const peut = usePeutSuivre()
  const [edition, setEdition] = useState(false)
  const e = genre === 'ouverture' ? etatOuverture(reseau, m) : etatReprise(reseau, m)
  if (!e) return null
  const repreneur = genre === 'reprise' ? reseau.ouvertures[m.nom]?.reprise?.repreneur : ''
  return (
    <Section titre={libellesGenre[genre]} action={peut ? <Button startIcon={<EditOutlined />} onClick={() => setEdition(true)} sx={{ minHeight: 48 }}>Modifier</Button> : undefined}>
      {genre === 'reprise' && <Typography sx={{ mb: 0.5 }}>{`Le ${e.cible ? dateLongue(e.cible) : '…'}${repreneur ? `, par ${repreneur}` : ''}`}</Typography>}
      <Typography sx={{ fontWeight: 600 }}>{e.faites} étape{e.faites > 1 ? 's' : ''} sur {e.total}</Typography>
      <BarreEtapes e={e} />
      <ListeEtapes e={e} />
      {edition && <DialogEtapes reseau={reseau} m={m} genre={genre} onFermer={(msg) => { setEdition(false); if (msg) signaler(msg) }} />}
    </Section>
  )
}

export function ListeEtapes({ e }: { e: EtatOuverture }) {
  return (
    <Box component="ol" aria-label={e.genre === 'ouverture' ? 'Étapes de l’ouverture' : 'Étapes de la reprise'} sx={{ listStyle: 'none', p: 0, m: 0, mt: 2 }}>
      {e.etapes.map((x) => (
        <Box component="li" key={x.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, py: 1, borderTop: '1px solid', borderColor: 'divider' }}>
          <Box sx={{ width: 12, height: 12, mt: 0.75, borderRadius: '50%', bgcolor: x.etat === 'faite' ? 'success.main' : x.etat === 'retard' ? 'error.main' : 'transparent', border: '2px solid', borderColor: x.etat === 'faite' ? 'success.main' : x.etat === 'retard' ? 'error.main' : 'text.secondary', flexShrink: 0 }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }}>{x.libelle}</Typography>
            {(x.nomQui || x.note) && <Typography variant="body2" color="text.secondary">{[x.nomQui, x.note].filter(Boolean).join(' · ')}</Typography>}
          </Box>
          <Typography variant="body2" sx={{ color: x.etat === 'retard' ? 'error.main' : 'text.secondary', textAlign: 'right' }}>{libelleEtat(x)}</Typography>
        </Box>
      ))}
    </Box>
  )
}

const vide: EtapeOuverture = { prevu: '', fait: '' }

// Panneau de saisie : date prévue (calculée depuis le délai type tant qu'on ne la change pas), faite le, qui, commentaire
export function DialogEtapes({ reseau, m, genre, onFermer, avecLien }: { reseau: Reseau; m: Magasin; genre: GenreParcours; onFermer: (msg?: string) => void; avecLien?: boolean }) {
  const { profil } = useAuth()
  const { referentiels } = useDroits()
  const suivi = reseau.ouvertures[m.nom]
  const modele = modeleDe(reseau, genre)
  const repriseAvant = suivi?.reprise
  const [date, setDate] = useState(repriseAvant?.date ?? '')
  const [repreneur, setRepreneur] = useState(repriseAvant?.repreneur ?? '')
  const cible = genre === 'reprise' ? date : m.ouverture && m.ouvertureConnue ? m.ouverture : ''
  const stockees = etapesStockees(reseau, m, genre)
  // Une date prévue non changée suit la date visée ; elle n'est gardée que si quelqu'un l'a fixée
  const [etapes, setEtapes] = useState<Record<string, EtapeOuverture>>(() => ({ ...stockees }))
  const prevuVu = (id: string, avant: number) => etapes[id]?.prevu || prevuCalcule(cible, avant)
  const changer = (id: string, f: Partial<EtapeOuverture>) => setEtapes((x) => ({ ...x, [id]: { ...vide, ...x[id], ...f } }))
  const enregistrer = async () => {
    const propres: Record<string, EtapeOuverture> = {}
    for (const e of modele) {
      const x = etapes[e.id]
      if (!x) continue
      const prevu = x.prevu && (x.prevu !== prevuCalcule(cible, e.avant) || prevuAGarder(m, genre, e.id)) ? x.prevu : ''
      const qui = x.qui && x.qui !== e.responsable ? x.qui : undefined
      const note = (x.note ?? '').trim()
      if (prevu || x.fait || qui || note) propres[e.id] = { prevu, fait: x.fait, ...(qui ? { qui } : {}), ...(note ? { note } : {}) }
    }
    const base: SuiviOuverture = { etapes: suivi?.etapes ?? {}, ...(suivi?.reprise ? { reprise: suivi.reprise } : {}), par: profil?.nom ?? '', maj: new Date().toISOString() }
    if (genre === 'reprise') base.reprise = { date, repreneur: repreneur.trim(), etapes: propres }
    else base.etapes = propres
    await enregistrerOuverture(m.nom, base)
    return genre === 'reprise' ? 'Étapes de la reprise enregistrées.' : 'Étapes de l’ouverture enregistrées.'
  }
  const retirer = async () => {
    const { reprise: _r, ...reste } = suivi ?? { etapes: {}, par: '', maj: '' }
    void _r
    await enregistrerOuverture(m.nom, { ...reste, par: profil?.nom ?? '', maj: new Date().toISOString() })
    return 'Reprise retirée.'
  }
  return (
    <Fenetre titre={`${libellesGenre[genre]} de ${m.nom}`} ouvert onFermer={onFermer} valide={genre === 'ouverture' || !!date} enregistrer={enregistrer}
      supprimer={genre === 'reprise' && referentiels ? retirer : undefined} libelleSuppression="Retirer la reprise et toutes ses étapes ?">
      {avecLien && <Link component={RouterLink} to={lienFiche(m.nom)} sx={{ alignSelf: 'flex-start', minHeight: 48, display: 'inline-flex', alignItems: 'center' }}>Voir la fiche de {m.nom}</Link>}
      {genre === 'reprise'
        ? <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <ChampDate label="Date de reprise" value={date} onChange={(ev) => setDate(ev.target.value)} disabled={!referentiels} required />
          <TextField label="Repreneur" value={repreneur} onChange={(ev) => setRepreneur(ev.target.value)} disabled={!referentiels} slotProps={{ htmlInput: { maxLength: 120 } }} />
        </Box>
        : <Typography color="text.secondary">Ouverture : {cible ? dateLongue(cible) : 'date à fixer'}</Typography>}
      {modele.map((e) => {
        const x = etapes[e.id] ?? vide
        return (
          <Box key={e.id} role="group" aria-label={e.libelle} sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
            <Typography sx={{ fontWeight: 600, mb: 1 }}>{e.libelle}</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' }, gap: 2 }}>
              <ChampDate label="Prévu le" value={prevuVu(e.id, e.avant)} onChange={(ev) => changer(e.id, { prevu: ev.target.value })} />
              <ChampDate label="Fait le" value={x.fait} onChange={(ev) => changer(e.id, { fait: ev.target.value })} />
              <TextField select label="Qui" value={x.qui ?? e.responsable} onChange={(ev) => changer(e.id, { qui: ev.target.value as ResponsableEtape })} sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                {(Object.keys(libellesResponsable) as ResponsableEtape[]).map((r) => <MenuItem key={r} value={r}>{genre === 'reprise' && r === 'franchise' ? 'Repreneur' : libellesResponsable[r]}</MenuItem>)}
              </TextField>
            </Box>
            <TextField label="Commentaire" value={x.note ?? ''} onChange={(ev) => changer(e.id, { note: ev.target.value })} fullWidth sx={{ mt: 2 }} slotProps={{ htmlInput: { maxLength: 300 } }} />
          </Box>
        )
      })}
    </Fenetre>
  )
}

// Lancer une reprise (Directeur) : magasin ouvert, date et repreneur ; les étapes suivent le modèle de reprise
export function DialogLancerReprise({ reseau, onFermer }: { reseau: Reseau; onFermer: (msg?: string) => void }) {
  const { profil } = useAuth()
  const choix = reseau.magasins.filter((m) => m.ouverture && m.ouverture <= reseau.jour && !reseau.ouvertures[m.nom]?.reprise).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
  const [nom, setNom] = useState('')
  const [date, setDate] = useState('')
  const [repreneur, setRepreneur] = useState('')
  const enregistrer = async () => {
    const suivi = reseau.ouvertures[nom]
    await enregistrerOuverture(nom, { etapes: suivi?.etapes ?? {}, reprise: { date, repreneur: repreneur.trim(), etapes: {} }, par: profil?.nom ?? '', maj: new Date().toISOString() })
    return `Reprise de ${nom} lancée.`
  }
  return (
    <Fenetre titre="Lancer une reprise" ouvert onFermer={onFermer} valide={!!nom && !!date} enregistrer={enregistrer}>
      <TextField select label="Magasin" value={nom} onChange={(ev) => setNom(ev.target.value)} required>
        {choix.map((m) => <MenuItem key={m.nom} value={m.nom}>{m.nom}</MenuItem>)}
      </TextField>
      <ChampDate label="Date de reprise" value={date} onChange={(ev) => setDate(ev.target.value)} required />
      <TextField label="Repreneur" value={repreneur} onChange={(ev) => setRepreneur(ev.target.value)} slotProps={{ htmlInput: { maxLength: 120 } }} />
    </Fenetre>
  )
}
