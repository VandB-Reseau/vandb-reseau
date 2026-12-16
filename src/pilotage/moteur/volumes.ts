// Volumes d'un tableau « selon les fûts vendus » ou « selon les clients » (Joseph, 16/12/2026 : « dès qu'on est au-dessus
// de l'équilibre, ça se bloque ») : des paliers réguliers jusqu'à 1,5 fois le plus grand du volume prévu et de
// l'équilibre, au pas rond qui donne au plus 8 lignes, plus le volume prévu et l'équilibre eux-mêmes.
const PAS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1_000, 2_000, 2_500, 5_000, 10_000]
export function paliersVolume(prevu: number, seuil: number | null, lignes = 8): number[] {
  const n = Number.isFinite(prevu) ? Math.max(0, Math.round(prevu)) : 0
  const s = seuil !== null && Number.isFinite(seuil) && seuil > 0 ? Math.ceil(seuil - 1e-9) : 0
  const haut = Math.max(n, s) * 1.5
  if (haut <= 0) return []
  const pas = PAS.find((x) => x >= haut / lignes) ?? Math.ceil(haut / lignes)
  const l: number[] = []
  for (let f = pas; f <= haut + 1e-9; f += pas) l.push(f)
  return [...new Set([...l, n, s])].filter((f) => f > 0).sort((a, b) => a - b)
}
