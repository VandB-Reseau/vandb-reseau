import { useNavigate } from 'react-router-dom'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import GridViewOutlined from '@mui/icons-material/GridViewOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import TimelineOutlined from '@mui/icons-material/TimelineOutlined'
import { Onglets, styleSousNavigation } from './Onglets'

// Joseph (29/12/2026) : les Déploiements deviennent un onglet de la Santé du parc, l'Évolution du parc un onglet des
// Magasins ; les deux quittent le menu. Chaque page garde son adresse, les onglets passent de l'une à l'autre.
export type OngletSante = 'ninebox' | 'evaluer' | 'deploiements'
export function OngletsSante({ valeur, aller }: { valeur: OngletSante; aller?: (v: 'ninebox' | 'evaluer') => void }) {
  const naviguer = useNavigate()
  return (
    <Onglets valeur={valeur} libelle="Rubriques de la santé du parc"
      onChange={(v) => { if (v === 'deploiements') naviguer('/deploiements'); else if (aller) aller(v); else naviguer(v === 'ninebox' ? '/plus/sante' : `/plus/sante?vue=${v}`) }}
      rubriques={[
        { vue: 'ninebox', libelle: 'Nine box', icone: <GridViewOutlined /> },
        { vue: 'evaluer', libelle: 'Évaluer', icone: <FactCheckOutlined /> },
        { vue: 'deploiements', libelle: 'Déploiements', icone: <RocketLaunchOutlined /> },
      ]} />
  )
}

export type OngletMagasins = 'magasins' | 'evolution'
export function OngletsMagasins({ valeur }: { valeur: OngletMagasins }) {
  const naviguer = useNavigate()
  return (
    <Onglets valeur={valeur} libelle="Rubriques des magasins" serre={valeur === 'magasins'} onChange={(v) => { if (v !== valeur) naviguer(v === 'evolution' ? '/evolution' : '/magasins') }}
      rubriques={[
        { vue: 'magasins', libelle: 'Magasins', icone: <StorefrontOutlined /> },
        { vue: 'evolution', libelle: 'Évolution du parc', court: 'Évolution', icone: <TimelineOutlined /> },
      ]} />
  )
}

// Deuxième et dernier niveau sous ces onglets (Chantiers / Par magasin, Le parc / Ouvertures et reprises)
export function SousOnglets<V extends string>({ valeur, onChange, rubriques, libelle }: { valeur: V; onChange: (v: V) => void; rubriques: { vue: V; libelle: string }[]; libelle: string }) {
  return (
    <Tabs value={valeur} onChange={(_, v: V) => onChange(v)} variant="scrollable" scrollButtons="auto" aria-label={libelle} sx={{ mt: 1.5, ...styleSousNavigation }}>
      {rubriques.map((r) => <Tab key={r.vue} value={r.vue} label={r.libelle} aria-current={valeur === r.vue ? 'page' : undefined} />)}
    </Tabs>
  )
}
