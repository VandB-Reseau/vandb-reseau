// Les nombres et les durées de l'outil « Gamme », sans écran
const espaces = (t: string) => t.replace(/[\u202f ]/g, '\u00a0')
export const n0 = (x: number) => espaces(Math.round(x).toLocaleString('fr-FR')).replace(/^-0$/, '0')
export const n1 = (x: number) => (x < 10 ? x.toFixed(1).replace('.', ',') : n0(x))
export const eur = (x: number) => `${n0(x)}\u00a0€`
export const eur2 = (x: number) => `${x.toFixed(2).replace('.', ',')}\u00a0€`
export const pc = (x: number) => `${Math.round(x * 100)}\u00a0%`
export const signe = (x: number) => (Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : '') + eur(Math.abs(x))
// Le CA gagné, en euros et en part de ce que la même ligne vend aujourd'hui (Joseph, 31/12/2026, 16 h 10 : « à toi de me dire de combien »)
export const gainCa = (gain: number, ca: number) => { const t = ca > 0 ? (gain / ca) * 100 : 0; return `${signe(gain) || eur(0)} de CA${t >= 0.05 ? ` (+${t.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0%)` : ''}` }
export const s = (n: number) => (n > 1 ? 's' : '')

// « 13 vendus en 10 mois, 1,3 par mois » : le rythme, pas seulement un jugement (Joseph, 30/12/2026)
export const dureeVentes = (jours: number) => (jours < 46 ? `${n0(jours)} jour${s(jours)}` : `${n0(Math.round(jours / 30.4))} mois`)
export function rythmeVentes(q: number, jours: number) {
  const n = Math.max(1, Math.round(q)), mois = jours / 30.4, m = q / Math.max(1, mois)
  return `${n0(n)} vendu${s(n)} en ${mois < 1.5 ? `${n0(jours)} jours` : `${n0(Math.round(mois))} mois`}${mois < 1.5 ? '' : `, ${m < 0.1 ? 'moins de 0,1' : m.toLocaleString('fr-FR', { maximumFractionDigits: m < 10 ? 1 : 0 })} par mois`}`
}
