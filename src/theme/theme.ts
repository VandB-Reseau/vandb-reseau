import { createTheme, type Theme, type ThemeOptions } from '@mui/material/styles'
import { styleCellule, styleTable } from './tableaux'

// Variables CSS du thème activées (cssVariables) : déclaré pour TypeScript, ce qui ouvre forceThemeRerender au ThemeProvider
declare module '@mui/material/styles' {
  interface CssThemeVariables { enabled: true }
}

// Charte graphique V and B (guideline officielle) : couleurs en duos, aucune autre teinte, pas de bleu
export const brand = {
  noir: '#1d1d1b',
  noirProfond: '#000000',
  anthracite: '#312e2e',
  or: '#f8bb09',
  jaune: '#f7d802',
  orange: '#ea6029',
  brique: '#c24119',
  creme: '#feedd8',
  beige: '#ede0c4',
  vert: '#3a8f8d',
  vertFonce: '#307672',
}

// Filet sous l'en-tête : deux aplats jaune-or et vert canard, sans dégradé (la charte travaille en aplats)
export const brandStripe = `linear-gradient(90deg, ${brand.or} 0 62%, ${brand.vert} 62% 100%)`

// Vague 8 (Joseph, 10/11/2026, 93A) : jetons communs. Couleurs par sens (à agir, à surveiller, bon, neutre) et trois
// arrondis seulement : 8 px champs et boutons, 12 px cartes, pilule pour les puces et la recherche.
// Mode sombre (29/12/2026) : chaque ton est une variable CSS, plus claire en sombre pour rester lisible sur le fond
// anthracite (valeurs dans MuiCssBaseline plus bas). En clair, les mêmes couleurs qu'avant.
export const ton = { agir: 'var(--vb-agir)', surveiller: 'var(--vb-surveiller)', bon: 'var(--vb-bon)', neutre: 'var(--vb-neutre)' } as const
// Valeurs de ces variables, en clair puis en sombre
export const tonClair = { agir: brand.brique, surveiller: '#b84a1e', bon: brand.vertFonce, neutre: '#5a5550' } as const
const tonSombre = { agir: brand.orange, surveiller: brand.or, bon: '#5fb3b0', neutre: '#b4b4ba' } as const
export type Ton = keyof typeof ton
export const rayon = { champ: 8, carte: 12, pilule: 999 } as const
// Couleurs autorisées pour un repère choisi par quelqu'un (événement d'agenda, zone…) : la charte, rien d'autre
export const couleursCharte = [brand.or, brand.jaune, brand.orange, brand.brique, brand.vert, brand.vertFonce, brand.anthracite, brand.noir] as const
export const dansCharte = (c: string | null | undefined, defaut: string) => (c && (couleursCharte as readonly string[]).includes(c.toLowerCase()) ? c.toLowerCase() : defaut)
// Couleur d'un événement d'agenda selon son type (vague 8 : plus de violet hors charte)
export const couleurEvenement = { event: brand.or, reunion: brand.vertFonce, formation: brand.brique } as const
// Texte lisible sur un aplat de la charte : noir sur les jaunes, blanc ailleurs
export const texteSur = (fond: string) => ([brand.or, brand.jaune, brand.creme, brand.beige] as string[]).includes(fond.toLowerCase()) ? brand.noir : '#ffffff'

// Vague 8 (92A) : une échelle de texte, et rien d'autre. Proportions revues (Joseph, 14/11/2026 : « que le choix établi
// soit le même partout ») : titre de page 26 (22 sur téléphone), chiffre clé 22 (20 sur téléphone), titre de section 18,
// titre de carte et sous-titre 16, texte et onglets 14, légende 13, mention 12. Un chiffre clé dépasse d'un cran le titre
// de section, jamais le titre de page. Les écrans n'écrivent plus de taille en dur hors de cette échelle.
export const echelle = { page: '1.625rem', chiffre: '1.375rem', section: '1.125rem', carte: '1rem', texte: '0.875rem', legende: '0.8125rem', mention: '0.75rem' } as const
// Chiffre clé d'une carte (indicateurs, simulateurs, fiche magasin, accueil) : partout le même
// Choix 5 (Joseph, 17/11/2026) : intertitre dans une carte ou un panneau, partout le même (taille carte, gras, marge 8 px)
export const styleIntertitre = { fontSize: echelle.carte, fontWeight: 700, lineHeight: 1.4, color: 'text.primary', mb: 1 } as const
export const styleChiffre = { fontSize: { xs: '1.25rem', md: echelle.chiffre }, fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' } as const

// Polices : Lato (charte) pour le texte ; Alegreya, police libre proche de Coline (titres de la charte, sans fichier web), pour les titres
const fontFamily = '"Lato", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'
const titres = `"Alegreya", Georgia, serif`

const base = createTheme()

// Une seule couleur forte par ligne (Joseph, 21/10/2026). 361 (Joseph, 23/11/2026, « tableaux type SaaS ») : les statuts
// deviennent des badges, une pilule teintée (fond pâle de la couleur, texte dans sa nuance foncée), rouge compris.
export type CouleurSignal = 'warning' | 'info' | 'success' | 'error'
export function styleSignal(theme: Theme, couleur: CouleurSignal) {
  const p = theme.vars!.palette[couleur]
  return {
    backgroundColor: `rgba(${p.mainChannel} / 0.14)`, color: couleur === 'error' ? p.main : p.dark, fontWeight: 600,
    '& .MuiChip-icon': { color: 'inherit' },
    '&.MuiChip-clickable:hover': { backgroundColor: `rgba(${p.mainChannel} / 0.24)` },
    ...theme.applyStyles('dark', { color: p.light ?? p.main, backgroundColor: `rgba(${p.mainChannel} / 0.22)` }),
  }
}
// 361 / 368 (23/11/2026) : gris chaud des en-têtes de tableau et du bac des vues (pastilles à compteur)
export const fondEnTete = 'var(--vb-entete)'
const telephone = base.breakpoints.down('sm')
const ordinateur = base.breakpoints.up('md')

const variablesTon = (t: Record<keyof typeof ton, string>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [`--vb-${k}`, v]))

// Options du thème, reprises telles quelles par le budget (vague 8, 94A : un seul thème)
export const optionsTheme: ThemeOptions = {
  // Aucune animation (choix de Joseph, 20/10/2026) : chaque écran, menu et fenêtre s'affiche aussitôt
  transitions: { create: () => 'none', duration: { shortest: 0, shorter: 0, short: 0, standard: 0, complex: 0, enteringScreen: 0, leavingScreen: 0 } },
  // Mode clair / sombre suivi automatiquement depuis le réglage de l'appareil
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: brand.noir, contrastText: '#ffffff' },
        secondary: { main: brand.or, contrastText: brand.noir },
        info: { main: brand.anthracite, dark: brand.anthracite },
        // Orange de la charte trop clair pour un texte sur blanc : sa nuance foncée sert au texte
        warning: { main: brand.orange, dark: '#b84a1e' },
        error: { main: brand.brique },
        success: { main: brand.vert, dark: brand.vertFonce },
        background: { default: '#fbf7f0', paper: '#ffffff' },
        text: { primary: brand.noir, secondary: '#5a5550' },
        divider: '#ebe3d6',
        action: { selected: 'rgba(248, 187, 9, 0.28)' },
      },
    },
    dark: {
      palette: {
        primary: { main: brand.or, contrastText: brand.noir },
        secondary: { main: brand.or, contrastText: brand.noir },
        // Nuances « dark » posées (29/12/2026) : un texte en success.dark ou warning.dark (écart, « 0,0 % »…) restait foncé
        // sur le fond anthracite ; en sombre, la nuance de texte est la couleur claire
        info: { main: '#e6e1da', light: '#e6e1da', dark: '#e6e1da' },
        warning: { main: brand.or, light: brand.or, dark: brand.or },
        error: { main: brand.orange, light: brand.orange, dark: brand.orange },
        success: { main: '#5fb3b0', light: '#5fb3b0', dark: '#5fb3b0' },
        background: { default: '#1d1d1b', paper: '#312e2e' },
        text: { primary: '#f2f2f0', secondary: '#b4b4ba' },
        divider: '#4a4545',
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily,
    // Aucune taille sous 12 px dans l'app
    // Titres de page compacts sur téléphone, pour laisser la place au contenu
    // Refonte (Joseph, 09/11/2026, 8C) : titre de page en casse normale ; capitales seulement dans les écrans « marque »
    h1: { fontFamily: titres, fontSize: '1.625rem', fontWeight: 800, letterSpacing: '0.005em', [telephone]: { fontSize: '1.375rem' } },
    h2: { fontSize: '1.125rem', fontWeight: 700 },
    h3: { fontSize: '1.125rem', fontWeight: 700 },
    h4: { fontSize: '1rem', fontWeight: 700 },
    h5: { fontSize: '1rem', fontWeight: 700 },
    h6: { fontSize: '1rem', fontWeight: 700 },
    subtitle1: { fontSize: '1rem', fontWeight: 500 },
    subtitle2: { fontSize: '0.875rem', fontWeight: 600 },
    body1: { fontSize: '1rem' },
    body2: { fontSize: '0.875rem' },
    button: { fontSize: '0.875rem', fontWeight: 600, textTransform: 'none' },
    caption: { fontSize: '0.75rem' },
    overline: { fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.06em' },
  },
  components: {
    // Puces : toujours en pilule (vague 8, 93A)
    MuiChip: {
      styleOverrides: { root: { borderRadius: rayon.pilule } },
      variants: (['warning', 'info', 'success', 'error'] as const).map((couleur) => ({
        props: { variant: 'filled' as const, color: couleur },
        style: ({ theme }: { theme: Theme }) => styleSignal(theme, couleur),
      })),
    },
    // Infobulles à 12 px au moins (11 px par défaut dans MUI)
    MuiTooltip: { styleOverrides: { tooltip: { fontSize: '0.75rem' } } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiSkeleton: { defaultProps: { animation: false } },
    // Liens sans soulignement, comme dans une app
    MuiLink: { defaultProps: { underline: 'hover' } },
    // Sur téléphone, les fenêtres montent du bas de l'écran
    // Ouvrir une fenêtre ne retire pas non plus la barre de défilement (le contenu derrière ne se décale pas)
    MuiDialog: {
      defaultProps: { disableScrollLock: true },
      styleOverrides: {
        // Refonte (Joseph, 09/11/2026, 9A) : sur ordinateur, créer ou modifier s'ouvre en panneau à droite, l'écran reste
        // visible ; les petites fenêtres de confirmation (largeur « xs ») restent au centre
        container: {
          [telephone]: { alignItems: 'flex-end' },
          [ordinateur]: { justifyContent: 'flex-end', alignItems: 'stretch', '&:has(> .MuiDialog-paperWidthXs), &:has(> .MuiDialog-paperFullScreen)': { justifyContent: 'center', alignItems: 'center' } },
        },
        paper: {
          [telephone]: { margin: 0, width: '100%', maxWidth: '100%', maxHeight: 'calc(100% - 24px)', borderRadius: '24px 24px 0 0' },
          [ordinateur]: {
            '&:not(.MuiDialog-paperWidthXs):not(.MuiDialog-paperFullScreen)': { margin: 0, height: '100%', maxHeight: '100%', borderRadius: 0, width: 560, maxWidth: '100%', borderLeft: '1px solid', borderColor: 'var(--mui-palette-divider)' },
            '&.MuiDialog-paperWidthMd:not(.MuiDialog-paperFullScreen), &.MuiDialog-paperWidthLg:not(.MuiDialog-paperFullScreen), &.MuiDialog-paperWidthXl:not(.MuiDialog-paperFullScreen)': { width: 'min(960px, 100%)' },
          },
        },
        paperFullScreen: { [telephone]: { height: 'auto', maxHeight: 'calc(100% - 24px)', borderRadius: '24px 24px 0 0' } },
      },
    },
    // Ouvrir un menu ou une liste ne doit pas retirer la barre de défilement (sinon la page se décale)
    MuiPopover: { defaultProps: { disableScrollLock: true } },
    // Colonne Magasin fixe au défilement horizontal : « colonne-fixe » (1re colonne) ou « deux-colonnes-fixes » (case à cocher + Magasin)
    // Tous les tableaux : première colonne figée, survol et sélection gardés (src/theme/tableaux.ts)
    MuiTable: { styleOverrides: { root: ({ theme }) => styleTable(theme) } },
    // Ligne des titres fixe au défilement vertical : le tableau défile dans sa carte, limitée à la hauteur de l'écran
    MuiTableContainer: {
      styleOverrides: {
        root: ({ theme }) => ({
          // Sous la barre du haut et les bandes collantes (onglets, filtres) : la ligne des titres reste visible
          maxHeight: 'calc(100dvh - 120px - var(--onglets, 0px) - var(--filtres, 0px))',
          // Une carte (Card, Paper) masque ce qui dépasse : le tableau doit pouvoir défiler dans sa hauteur
          '&.MuiTableContainer-root': { overflow: 'auto' },
          [theme.breakpoints.down('md')]: { maxHeight: 'calc(100dvh - 200px)' },
          '@media print': { maxHeight: 'none' },
        }),
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: ({ theme }) => ({
          position: 'sticky', top: 0, zIndex: 3,
          '& th': { backgroundColor: fondEnTete, fontSize: '0.8125rem' },
          '& tr:last-of-type > th': { boxShadow: `inset 0 -1px 0 ${theme.vars ? theme.vars.palette.divider : theme.palette.divider}` },
        }),
      },
    },
    // Titres de colonnes en gras gris, sur une ligne, comme la liste des magasins
    MuiTableCell: { styleOverrides: { root: ({ theme }) => styleCellule(theme).root, head: ({ theme }) => styleCellule(theme).head } },
    MuiMenu: { defaultProps: { disableScrollLock: true } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      // Boutons rectangulaires arrondis, plus de pilules (refonte, 8C)
      styleOverrides: { root: { borderRadius: rayon.champ, minHeight: 40, paddingInline: 16 } },
    },
    MuiAppBar: { defaultProps: { elevation: 0, color: 'inherit' } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: rayon.carte } },
    },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: rayon.champ } } },
    // Champs : un seul style, coins de 8 px (la recherche garde sa forme de pilule, posée par BarreFiltres)
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: rayon.champ } } },
    MuiToggleButtonGroup: { styleOverrides: { root: { borderRadius: rayon.champ } } },
    // 346 (18/11/2026) : le choix non retenu reste lisible, en noir, pas en gris pâle ; le choix retenu se distingue par son fond
    MuiToggleButton: { styleOverrides: { root: ({ theme }) => ({ color: theme.vars ? theme.vars.palette.text.primary : theme.palette.text.primary, textTransform: 'none', fontWeight: 600 }) } },
    // Écrans « marque » (Accueil, Infos réseau, compte rendu) : titres en capitales de la charte
    MuiCssBaseline: { styleOverrides: {
      // --vb-an-dernier : barres de l'an dernier (beige de la charte, atténué en sombre pour ne pas écraser l'année en cours)
      ':root': { '--vb-entete': '#f3eee6', '--vb-an-dernier': brand.beige, ...variablesTon(tonClair) },
      '@media (prefers-color-scheme: dark)': {
        ':root': { '--vb-entete': '#3a3636', '--vb-an-dernier': '#6b6458', ...variablesTon(tonSombre) },
        // Une feuille au format lettre (fiche avant visite, bilan, compte rendu) reste une page blanche : ses boutons et
        // ses textes gardent les couleurs du mode clair (sinon l'or du mode sombre sur blanc, illisible)
        '.feuille': {
          colorScheme: 'light', ...variablesTon(tonClair),
          '--mui-palette-primary-main': brand.noir, '--mui-palette-primary-mainChannel': '29 29 27', '--mui-palette-primary-contrastText': '#ffffff',
          '--mui-palette-text-primary': brand.noir, '--mui-palette-text-secondary': '#5a5550', '--mui-palette-divider': '#ebe3d6',
          '--mui-palette-background-paper': '#ffffff', '--mui-palette-action-hover': 'rgba(0, 0, 0, 0.04)',
        },
      },
      '.marque .MuiTypography-h1': { textTransform: 'uppercase', letterSpacing: '0.01em' },
    } },
    // Listes de choix (magasins, personnes…) : hauteur en pixels. En « vh », la liste s'écrase à une bande de 16 px sur iPhone
    // quand le clavier s'ouvre (Joseph, 30/12/2026). Sur téléphone, 4 lignes et demie tiennent au-dessus du clavier.
    MuiAutocomplete: { styleOverrides: { listbox: ({ theme }) => ({ maxHeight: 360, [theme.breakpoints.down('md')]: { maxHeight: 232 } }) } },
    MuiBottomNavigationAction: {
      styleOverrides: { label: { fontSize: '0.75rem', '&.Mui-selected': { fontSize: '0.75rem' } } },
    },
  },
}

export const theme = createTheme(optionsTheme)
