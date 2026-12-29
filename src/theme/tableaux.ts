import { alpha, type Theme } from '@mui/material/styles'

// Rendu commun de tous les tableaux de l'app (Joseph, 10/11/2026 : « harmoniser les tableaux » sur le modèle de la
// liste des magasins). Partagé par le thème du réseau et celui du pilotage.
// - Ligne des titres collée en haut (MuiTableHead), titres en gras gris, sur une ligne.
// - Première colonne figée au défilement horizontal, dans tous les tableaux (classe « sans-colonne-fixe » pour s'en
//   passer) ; quand la première colonne est une case à cocher, la colonne suivante est figée avec elle.
//   Une cellule qui couvre plusieurs colonnes (titre de groupe) ne se fige pas, elle masquerait ses voisines.
// - La cellule figée garde le survol et la sélection de sa ligne (fond opaque teinté, pas transparent).
// Mode sombre (Joseph, 29/12/2026, colonne Nom de la Prospection restée blanche) : les couleurs passent par les
// variables CSS du thème (theme.vars), qui suivent le réglage de l'appareil sans attendre le JavaScript.
export function styleTable(theme: Theme) {
  const v = theme.vars?.palette
  const fond = v ? v.background.paper : theme.palette.background.paper
  const filet = `inset -1px 0 0 ${v ? v.divider : theme.palette.divider}`
  const teinte = (c: string) => `linear-gradient(${c}, ${c})`
  const survol = teinte(v ? v.action.hover : theme.palette.action.hover)
  const choisi = teinte(v ? `rgba(${v.primary.mainChannel} / ${v.action.selectedOpacity})` : alpha(theme.palette.primary.main, theme.palette.action.selectedOpacity))
  const fige = '&:not(.sans-colonne-fixe) tr > :first-of-type:not([colspan]):not(.MuiTableCell-paddingCheckbox), &:not(.sans-colonne-fixe) tr > .MuiTableCell-paddingCheckbox:first-of-type + :not([colspan])'
  return {
    // Anciennes classes gardées : elles disent la même chose que le rendu par défaut
    '&.colonne-fixe tr > :first-of-type, &.deux-colonnes-fixes tr > :nth-of-type(-n+2)': { position: 'sticky', left: 0, zIndex: 2, backgroundColor: fond },
    '&.colonne-fixe tr > :first-of-type': { boxShadow: filet },
    '&.deux-colonnes-fixes tr > :first-of-type': { width: 52, minWidth: 52, maxWidth: 52 },
    '&.deux-colonnes-fixes tr > :nth-of-type(2)': { left: 52, boxShadow: filet },
    [fige]: { position: 'sticky', left: 0, zIndex: 2, backgroundColor: fond, boxShadow: filet },
    '&:not(.sans-colonne-fixe) tr > .MuiTableCell-paddingCheckbox:first-of-type': { position: 'sticky', left: 0, zIndex: 2, backgroundColor: fond, width: 52, minWidth: 52, maxWidth: 52 },
    '&:not(.sans-colonne-fixe) tr > .MuiTableCell-paddingCheckbox:first-of-type + :not([colspan])': { left: 52 },
    // Titres à 3 ; un titre survolé monte à 4 pour que son entonnoir de filtre ne soit pas rogné par la colonne voisine
    // (Entete, TableauTri.tsx) ; titres figés à 5, toujours au-dessus
    '& thead tr > th': { zIndex: 3 },
    // Titres figés au-dessus des autres titres, qui glissent dessous au défilement horizontal (Joseph, 11/11/2026 : ils
    // passaient par-dessus « Magasin ») : sélecteurs plus précis que ceux qui figent la colonne (zIndex 2)
    // 361 (23/11/2026) : la ligne des titres sur fond gris chaud, colonne figée comprise
    [`${fige.replace(/tr > /g, 'thead tr > ')}, &:not(.sans-colonne-fixe) thead tr > .MuiTableCell-paddingCheckbox:first-of-type, &.colonne-fixe thead tr > th:first-of-type, &.deux-colonnes-fixes thead tr > th:nth-of-type(-n+2)`]: { zIndex: 5, backgroundColor: 'var(--vb-entete, #f3eee6)' },
    '& tbody tr.MuiTableRow-hover:hover > :first-of-type, & tbody tr.MuiTableRow-hover:hover > .MuiTableCell-paddingCheckbox:first-of-type + *': { backgroundImage: survol },
    '& tbody tr.Mui-selected > :first-of-type, & tbody tr.Mui-selected > .MuiTableCell-paddingCheckbox:first-of-type + *': { backgroundImage: choisi },
    '@media print': { '& tr > *': { position: 'static !important', boxShadow: 'none !important' } },
  }
}

export function styleCellule(theme: Theme) {
  return {
    root: { borderColor: theme.vars ? theme.vars.palette.divider : theme.palette.divider, fontVariantNumeric: 'tabular-nums' },
    head: { color: theme.vars ? theme.vars.palette.text.secondary : theme.palette.text.secondary, fontWeight: 700, whiteSpace: 'nowrap' as const },
  }
}
