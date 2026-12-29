import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import { ChampDate } from '../../components/ChampDate'
import { lireTableau } from '../lecture'
import { lireSauvegarde, manque, moteur as E, ranger, type ZoneExport } from '../etat'
import type { Lecture } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Petit, n0, s } from '../ui'
import type { Vue } from './AFaire'

const ZONES: [ZoneExport, string, string][] = [['stock', 'Stock du jour', '1 fichier'], ['cave', 'Ventes de la cave', 'Bières, vins, spiritueux, sans alcool, softs, épicerie'], ['bar', 'Ventes du bar', 'Fûts, bières, vins, spiritueux, softs, snacking']]
const cache = { position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' } as const

// Une date au clavier passe par des années comme 0002 : elle n'est prise en compte qu'une fois entière
function Jour({ label, valeur, desactive, onChange }: { label: string; valeur: string; desactive: boolean; onChange: (v: string) => void }) {
  const [v, setV] = useState(valeur)
  useEffect(() => setV(valeur), [valeur])
  return <ChampDate label={label} value={v} disabled={desactive} onChange={(ev) => { const x = ev.target.value; setV(x); if (x >= '2000' && x !== valeur) onChange(x) }} onBlur={() => { if (v < '2000') setV(valeur) }} />
}

export function Fichiers({ g, aller, exemple }: { g: Gamme; aller: (v: Vue) => void; exemple?: () => void }) {
  const [messages, setMessages] = useState<string[]>([])
  const [lecture, setLecture] = useState(false)
  const [survol, setSurvol] = useState<ZoneExport | null>(null)
  const e = g.calcul.etat, x = g.exports, il = manque(e, x)

  const deposer = async (zone: ZoneExport, fichiers: File[]) => {
    if (!fichiers.length || !g.ecriture) return
    setLecture(true)
    const lus: { nom: string; lu: Lecture }[] = []
    for (const f of fichiers) {
      let lu: Lecture = { type: null }
      try { lu = E.lire(await lireTableau(f)) } catch { /* dit plus bas : fichier non reconnu */ }
      lus.push({ nom: f.name, lu })
    }
    setLecture(false)
    const dits: string[] = []
    g.agir((n, exports) => { for (const l of lus) { const m = ranger(n, exports, zone, l.nom, l.lu); if (m) dits.push(m) } }, { fichiers: true })
    setMessages(dits)
  }
  const restaurer = async (f: File | undefined) => {
    if (!f) return
    try { const r = lireSauvegarde(await f.text()); g.remplacer(r.etat, r.exports); setMessages([]); g.signaler('Sauvegarde reprise.') } catch { setMessages(['Ce fichier n’est pas une sauvegarde de l’outil.']) }
  }
  return (
    <Stack spacing={2}>
      {messages.map((m) => <Alert key={m} severity="info" onClose={() => setMessages((l) => l.filter((y) => y !== m))}>{m}</Alert>)}
      <Carte titre="Mes exports de caisse" aide="gammeFichiers">
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))' } }}>
          {ZONES.map(([k, titre, detail]) => (
            <Box key={k}>
              <Box component={g.ecriture ? 'label' : 'div'} onDragOver={(ev: React.DragEvent) => { ev.preventDefault(); if (g.ecriture) setSurvol(k) }} onDragLeave={() => setSurvol(null)}
                onDrop={(ev: React.DragEvent) => { ev.preventDefault(); setSurvol(null); void deposer(k, [...ev.dataTransfer.files]) }}
                sx={{ position: 'relative', display: 'block', p: 2, borderRadius: 2, border: '2px dashed', borderColor: survol === k ? 'success.main' : 'divider', textAlign: 'center', cursor: g.ecriture ? 'pointer' : 'default', '&:focus-within': { borderColor: 'text.primary' } }}>
                {g.ecriture && <Box component="input" type="file" multiple accept=".xls,.xlsx,.csv" aria-label={titre} onChange={(ev: React.ChangeEvent<HTMLInputElement>) => { const l = [...(ev.target.files ?? [])]; ev.target.value = ''; void deposer(k, l) }} sx={cache} />}
                <Typography sx={{ fontWeight: 700 }}>{titre}</Typography>
                <Petit>{detail}</Petit>
                {g.ecriture && <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 48, fontWeight: 600 }}><UploadFileOutlined fontSize="small" />{lecture ? 'Lecture…' : x[k].length ? 'Ajouter ou remplacer' : 'Choisir les fichiers'}</Box>}
              </Box>
              {x[k].map((f, i) => (
                <Box key={f.sig} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 48 }}>
                  <CheckCircleOutlined color="success" fontSize="small" />
                  <Typography variant="body2" sx={{ flex: 1 }}><b>{f.fam}</b>, {n0(f.n)} produit{s(f.n)}</Typography>
                  {g.ecriture && <Button size="small" aria-label={`Retirer ${f.fam}, ${titre}`} onClick={() => g.agir((_n, exports) => { exports[k].splice(i, 1) }, { fichiers: true, message: `${f.fam} retiré.` })} sx={{ minHeight: 48 }}>Retirer</Button>}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'grid', gap: 2, mt: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: '2fr 1fr 1fr' } }}>
          <TextField select label="Région du magasin" value={e.region} disabled={!g.ecriture} onChange={(ev) => { const v = ev.target.value; g.agir((n) => { n.region = v }) }} sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}>
            {Object.keys(E.REGIONS).map((r) => <MenuItem key={r} value={r} sx={{ minHeight: 48 }}>{r}</MenuItem>)}
          </TextField>
          <Jour label="Ventes du" valeur={e.deb} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { n.deb = v })} />
          <Jour label="au" valeur={e.fin} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { n.fin = v })} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mt: 3 }}>
          {il ? <Typography color="text.secondary">Il manque {il}.</Typography> : <Button variant="contained" onClick={() => aller('faire')} sx={{ minHeight: 48 }}>Voir ce que je dois faire</Button>}
          {exemple && <Button onClick={exemple} sx={{ minHeight: 48 }}>Voir l’exemple d’un magasin</Button>}
          {g.ecriture && (
            <Button component="label" sx={{ minHeight: 48 }}>Reprendre une sauvegarde de l’outil HTML
              <Box component="input" type="file" accept=".json" aria-label="Reprendre une sauvegarde" onChange={(ev: React.ChangeEvent<HTMLInputElement>) => { const f = ev.target.files?.[0]; ev.target.value = ''; void restaurer(f) }} sx={cache} />
            </Button>
          )}
        </Box>
      </Carte>
    </Stack>
  )
}
