import { useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import { enregistrerReferentiel } from '../donnees'
import type { Referentiel } from '../etat'
import { lireTableau } from '../lecture'
import { lireListeCoeur, lireReferentiel, telechargerCoeur } from '../referentielFichier'
import { Carte, n0 } from '../ui'

// Directeur : la liste du cœur de gamme et le classement des produits, communs à tous les magasins
export type MessageReseau = { ton: 'success' | 'error'; texte: string } | null
export function Reseau({ referentiel, recharger, message, setMessage }: { referentiel: Referentiel | null; recharger: () => void; message: MessageReseau; setMessage: (m: MessageReseau) => void }) {
  const [occupe, setOccupe] = useState(false)
  const deposer = async (f: File | undefined) => {
    if (!f) return
    setOccupe(true)
    setMessage(null)
    try {
      if (/\.json$/i.test(f.name)) {
        await enregistrerReferentiel(lireReferentiel(await f.text()))
        setMessage({ ton: 'success', texte: 'Fichier du réseau enregistré.' })
      } else {
        const { coeur, ecartes } = lireListeCoeur(await lireTableau(f), referentiel?.coeur ?? null, new Date().toLocaleDateString('fr-FR'))
        await enregistrerReferentiel([{ cle: 'coeur', valeur: coeur }])
        setMessage({ ton: 'success', texte: `${n0(coeur.l.length)} références enregistrées.${ecartes ? ` ${ecartes} lignes laissées de côté : code, produit, unité de besoin ou prix manquant, ou code en double.` : ''}` })
      }
      recharger()
    } catch (e) {
      const colonnes = e instanceof Error && ['colonnes', 'vide', 'format'].includes(e.message) || e instanceof SyntaxError
      setMessage({ ton: 'error', texte: colonnes ? 'Fichier non reconnu. La liste a besoin des colonnes Code, Produit, Unité de besoin et Prix conseillé.' : 'L’enregistrement n’a pas abouti. Rien n’a changé, tu peux réessayer.' })
    } finally { setOccupe(false) }
  }
  return (
    <Carte titre="Cœur de gamme du réseau">
      <Typography>{referentiel ? <><b>{n0(referentiel.coeur.l.length)} références</b> au {referentiel.coeur.maj}, communes à tous les magasins.</> : 'La liste du cœur de gamme n’est pas encore chargée.'}</Typography>
      {message && <Alert severity={message.ton} sx={{ mt: 1.5 }}>{message.texte}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
        <Button component="label" variant="outlined" startIcon={<UploadFileOutlined />} disabled={occupe} sx={{ minHeight: 48, position: 'relative' }}>{occupe ? 'Enregistrement…' : 'Déposer un fichier du réseau'}
          <Box component="input" type="file" accept=".json,.xlsx,.xls,.csv" aria-label="Fichier du réseau" onChange={(ev: React.ChangeEvent<HTMLInputElement>) => { const f = ev.target.files?.[0]; ev.target.value = ''; void deposer(f) }} sx={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }} />
        </Button>
        {referentiel && <Button startIcon={<DownloadOutlined />} onClick={() => telechargerCoeur(referentiel.coeur)} sx={{ minHeight: 48 }}>Télécharger la liste en Excel</Button>}
      </Box>
    </Carte>
  )
}
