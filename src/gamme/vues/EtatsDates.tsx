import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import AddOutlined from '@mui/icons-material/AddOutlined'
import { ChampDate } from '../../components/ChampDate'
import { changerDate } from '../donnees'
import { deIso, iso } from '../etat'
import type { Gamme } from '../useGamme'

// Les états datés d'un magasin (Joseph, 31/12/2026, 16 h 04) : « un état à l'instant t, mais qu'on puisse modifier ou en faire un autre à
// une autre date ». Chacun garde ses fichiers, sa place et ses choix ; tous se rouvrent et se modifient.
const jourLong = (d: string) => deIso(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')

export function EtatsDates({ g, nom, le, etats, ouvrir }: { g: Gamme; nom: string; le: string; etats: string[]; ouvrir: (le: string) => void }) {
  const [saisie, setSaisie] = useState<'nouveau' | 'date' | null>(null)
  // Ce qui attend part d'abord : rien ne se perd en passant d'un état à l'autre
  const passer = async (d: string) => { if (d !== le && await g.finir()) ouvrir(d) }
  const corriger = async (d: string) => {
    if (d === le) return true
    if (!await g.finir()) return false
    if (g.version() && !await changerDate(nom, le, g.version(), d)) return false
    ouvrir(d)
    return true
  }
  return (
    <Box className="pas-a-l-impression" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
      <TextField select label="État du" value={le} onChange={(e) => void passer(e.target.value)} sx={{ width: { xs: '100%', sm: 240 }, '& .MuiSelect-select': { py: 0, height: 48, minHeight: '48px !important', lineHeight: '48px' }, '& .MuiSelect-nativeInput': { height: 48 } }}>
        {etats.map((d) => <MenuItem key={d} value={d} sx={{ minHeight: 48 }}>{jourLong(d)}</MenuItem>)}
      </TextField>
      {g.ecriture && <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => setSaisie('nouveau')} sx={{ minHeight: 48 }}>Nouvel état</Button>}
      {g.ecriture && <Button onClick={() => setSaisie('date')} sx={{ minHeight: 48 }}>Changer la date</Button>}
      {saisie && <Saisie key={saisie} nouveau={saisie === 'nouveau'} le={le} etats={etats} fermer={() => setSaisie(null)} valider={saisie === 'nouveau' ? async (d) => { if (!await g.finir()) return false; ouvrir(d); return true } : corriger} />}
    </Box>
  )
}

function Saisie({ nouveau, le, etats, fermer, valider }: { nouveau: boolean; le: string; etats: string[]; fermer: () => void; valider: (d: string) => Promise<boolean> }) {
  const auj = iso(new Date()), [d, setD] = useState(nouveau ? (etats.includes(auj) ? '' : auj) : le), [envoi, setEnvoi] = useState(false), [echec, setEchec] = useState(false)
  const faux = d > auj ? 'Cette date n’est pas encore passée.' : d && (nouveau || d !== le) && etats.includes(d) ? 'Il y a déjà un état à cette date.' : ''
  const envoyer = async () => {
    setEnvoi(true)
    if (await valider(d).catch(() => false)) fermer()
    else { setEchec(true); setEnvoi(false) }
  }
  return (
    <Dialog open onClose={fermer} maxWidth="xs" fullWidth aria-labelledby="etat-titre">
      <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); if (!faux && d >= '2000' && !envoi) void envoyer() }}>
        <DialogTitle id="etat-titre">{nouveau ? 'Nouvel état du magasin' : 'Date de cet état'}</DialogTitle>
        <DialogContent>
          <ChampDate fullWidth autoFocus label="Date" value={d} onChange={(e) => { setD(e.target.value); setEchec(false) }} error={!!faux || echec} helperText={faux || (echec ? 'L’enregistrement n’a pas abouti. Réessaie.' : ' ')} slotProps={{ htmlInput: { max: auj } }} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={fermer} sx={{ minHeight: 48 }}>Annuler</Button>
          <Button type="submit" variant="contained" disabled={!!faux || d < '2000' || envoi} sx={{ minHeight: 48 }}>{nouveau ? 'Créer' : 'Enregistrer'}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
