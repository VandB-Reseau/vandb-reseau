// Lecture des exports de la caisse. Le stock sort en .xls (ancien format binaire d'Excel, que read-excel-file ne lit pas),
// les ventes en .xlsx. Seule la première feuille compte ; les formules sont lues par leur valeur.

export async function lireTableau(f: File): Promise<unknown[][]> {
  const octets = new Uint8Array(await f.arrayBuffer())
  if (octets[0] === 0xd0 && octets[1] === 0xcf) return lireXls(octets)
  if (octets[0] === 0x50 && octets[1] === 0x4b) {
    const { default: lire } = await import('read-excel-file/browser')
    return ((await lire(f))[0]?.data ?? []) as unknown[][]
  }
  return lireTexte(octets)
}

// CSV : séparateur le plus fréquent de la première ligne, accents en UTF-8 ou à la française (Windows)
function lireTexte(octets: Uint8Array): string[][] {
  let t: string
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(octets) } catch { t = new TextDecoder('windows-1252').decode(octets) }
  const entete = t.split(/\r?\n/, 1)[0]
  const sep = [';', '\t', ','].sort((a, b) => entete.split(b).length - entete.split(a).length)[0]
  const lignes: string[][] = [[]]
  let champ = '', dansGuillemets = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (dansGuillemets) {
      if (c !== '"') champ += c
      else if (t[i + 1] === '"') { champ += '"'; i++ } else dansGuillemets = false
    } else if (c === '"') dansGuillemets = true
    else if (c === sep) { lignes[lignes.length - 1].push(champ); champ = '' }
    else if (c === '\n') { lignes[lignes.length - 1].push(champ.replace(/\r$/, '')); champ = ''; lignes.push([]) }
    else champ += c
  }
  lignes[lignes.length - 1].push(champ)
  return lignes.filter((l) => l.some((c) => c !== ''))
}

// ── .xls (BIFF8) : le flux « Workbook » d'un fichier composé, puis ses enregistrements
function fluxClasseur(o: Uint8Array): Uint8Array {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength)
  const taille = 1 << v.getUint16(30, true), mini = 1 << v.getUint16(32, true)
  const FIN = 0xfffffffa // au-delà : marqueurs de fin ou de secteur libre
  const secteur = (n: number) => (n + 1) * taille
  const fat: number[] = []
  const lireFat = (s: number) => { for (let i = 0; i < taille / 4; i++) fat.push(v.getUint32(secteur(s) + i * 4, true)) }
  for (let i = 0; i < 109; i++) { const s = v.getUint32(76 + i * 4, true); if (s < FIN) lireFat(s) }
  for (let s = v.getUint32(68, true), k = v.getUint32(72, true); s < FIN && k > 0; k--) {
    for (let i = 0; i < taille / 4 - 1; i++) { const x = v.getUint32(secteur(s) + i * 4, true); if (x < FIN) lireFat(x) }
    s = v.getUint32(secteur(s) + taille - 4, true)
  }
  const chaine = (debut: number, table: number[]) => {
    const l: number[] = []
    for (let s = debut; s < FIN && l.length <= table.length; s = table[s]) l.push(s)
    return l
  }
  const assembler = (morceaux: Uint8Array[]) => {
    const r = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0))
    let p = 0
    for (const m of morceaux) { r.set(m, p); p += m.length }
    return r
  }
  const lire = (debut: number) => assembler(chaine(debut, fat).map((s) => o.subarray(secteur(s), secteur(s) + taille)))
  const dossier = lire(v.getUint32(48, true)), d = new DataView(dossier.buffer)
  let racine = 0
  for (let p = 0; p + 128 <= dossier.length; p += 128) {
    const nom = String.fromCharCode(...Array.from({ length: Math.max(0, d.getUint16(p + 64, true) / 2 - 1) }, (_, i) => d.getUint16(p + i * 2, true)))
    const debut = d.getUint32(p + 116, true), long = d.getUint32(p + 120, true)
    if (dossier[p + 66] === 5) racine = debut
    if (nom !== 'Workbook' && nom !== 'Book') continue
    if (long >= v.getUint32(56, true)) return lire(debut).subarray(0, long)
    const petitFat: number[] = [], tf = lire(v.getUint32(60, true)), tv = new DataView(tf.buffer)
    for (let i = 0; i + 4 <= tf.length; i += 4) petitFat.push(tv.getUint32(i, true))
    const boite = lire(racine)
    return assembler(chaine(debut, petitFat).map((s) => boite.subarray(s * mini, (s + 1) * mini))).subarray(0, long)
  }
  throw new Error('classeur illisible')
}

export function lireXls(octets: Uint8Array): unknown[][] {
  const o = fluxClasseur(octets), v = new DataView(o.buffer, o.byteOffset, o.byteLength)
  const lignes: unknown[][] = [], poser = (l: number, c: number, x: unknown) => { (lignes[l] ??= [])[c] = x }
  const rk = (p: number) => {
    const n = v.getUint32(p, true)
    let x: number
    if (n & 2) x = v.getInt32(p, true) >> 2
    else { const b = new DataView(new ArrayBuffer(8)); b.setUint32(4, (n & 0xfffffffc) >>> 0, true); x = b.getFloat64(0, true) }
    return n & 1 ? x / 100 : x
  }
  // Texte : 1 octet d'options, puis 1 ou 2 octets par caractère
  const texte = (p: number, n: number, large: boolean) => {
    let t = ''
    for (let i = 0; i < n; i++) t += String.fromCharCode(large ? v.getUint16(p + i * 2, true) : o[p + i])
    return t
  }
  let partages: string[] = [], feuille = 0, formule: [number, number] | null = null
  for (let p = 0; p + 4 <= o.length;) {
    const type = v.getUint16(p, true), long = v.getUint16(p + 2, true), d = p + 4
    if (type === 0x0809 && v.getUint16(d, true) !== 0x0600) throw new Error('version d’Excel trop ancienne')
    if (type === 0x0809 && v.getUint16(d + 2, true) === 0x0010) feuille++
    if (type === 0x000a && feuille === 1) break
    if (type === 0x00fc) {
      // Textes partagés, coupés en plusieurs enregistrements « suite » (0x003c)
      const blocs: [number, number][] = [[d, d + long]]
      let q = d + long
      while (q + 4 <= o.length && v.getUint16(q, true) === 0x003c) { const l = v.getUint16(q + 2, true); blocs.push([q + 4, q + 4 + l]); q += 4 + l }
      partages = textesPartages(o, v, blocs)
      p = q
      continue
    }
    if (feuille === 1) {
      const l = v.getUint16(d, true), c = v.getUint16(d + 2, true)
      if (type === 0x00fd) poser(l, c, partages[v.getUint32(d + 6, true)] ?? '')
      else if (type === 0x0203) poser(l, c, v.getFloat64(d + 6, true))
      else if (type === 0x027e) poser(l, c, rk(d + 6))
      else if (type === 0x00bd) for (let i = 0; i < (long - 6) / 6; i++) poser(l, c + i, rk(d + 6 + i * 6))
      else if (type === 0x0204) poser(l, c, texte(d + 9, v.getUint16(d + 6, true), (o[d + 8] & 1) === 1))
      else if (type === 0x0006) {
        if (v.getUint16(d + 12, true) !== 0xffff) poser(l, c, v.getFloat64(d + 6, true))
        else if (o[d + 6] === 0) formule = [l, c]
      } else if (type === 0x0207 && formule) { poser(...formule, texte(d + 3, l, (o[d + 2] & 1) === 1)); formule = null }
    }
    p = d + long
  }
  return Array.from(lignes, (l) => Array.from(l ?? [])).filter((l) => l.some((c) => c !== undefined && c !== ''))
}

function textesPartages(o: Uint8Array, v: DataView, blocs: [number, number][]): string[] {
  let b = 0, p = blocs[0][0]
  // Une valeur n'est jamais coupée ; seuls les caractères d'un texte passent d'un bloc à l'autre
  const calage = () => { while (b < blocs.length - 1 && p >= blocs[b][1]) { p = blocs[++b][0] + (p - blocs[b - 1][1]) } }
  const mot = () => { calage(); const x = v.getUint16(p, true); p += 2; return x }
  const nombre = v.getUint32(p + 4, true), sortie: string[] = []
  p += 8
  for (let i = 0; i < nombre; i++) {
    let reste = mot()
    const options = o[p++]
    let large = (options & 1) === 1, t = ''
    const styles = options & 8 ? mot() : 0
    let suite = styles * 4
    if (options & 4) { calage(); suite += v.getUint32(p, true); p += 4 }
    while (reste > 0) {
      if (p >= blocs[b][1]) {
        if (b >= blocs.length - 1) throw new Error('fichier incomplet')
        p = blocs[++b][0]
        large = (o[p++] & 1) === 1 // la suite d'un texte redit sa largeur
      }
      const n = Math.min(reste, Math.floor((blocs[b][1] - p) / (large ? 2 : 1)))
      if (n <= 0) throw new Error('fichier incomplet')
      for (let k = 0; k < n; k++) { t += String.fromCharCode(large ? v.getUint16(p, true) : o[p]); p += large ? 2 : 1 }
      reste -= n
    }
    p += suite
    sortie.push(t)
  }
  return sortie
}
