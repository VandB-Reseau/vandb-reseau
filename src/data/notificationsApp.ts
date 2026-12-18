// Notifications dans l'app (refonte vague 2, Joseph 09/11/2026, 10A) : ce qui doit arriver sans qu'on aille le chercher.
// Calculées à partir des données déjà lues (tâches, visites) et des commentaires récents des budgets ; aucune table en
// plus. Les notifications lues sont gardées sur l'appareil et, pour l'équipe, recopiées dans les préférences du compte.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { Reseau } from './modele'
import type { Profil } from '../auth/roles'
import { actionsDes, echeanceDate, monNomPorteur, portePar } from './actions'
import { anneeDe, libellePasVu, lienCompteRendu, suiviRythme, visitesDuMagasin } from './visites'
import { caDe, decalerMois, libelleMois, typesContact } from './chiffres'
import { tendance } from './sante'
import { brancher, preferenceChangee } from '../lib/preferences'
import { pilotage } from '../pilotage/lib/supabase'
import { evenementsCarnet } from './carnet'
import { etapesAFaire, libelleEtape } from './deploiements'
import { projetsDuReseau } from './ouvertures'
import { PROCESS_DEFAUT, prevenu, type ReglagesProcess } from './process'

export type GenreNotification = 'commentaire' | 'tache' | 'retard' | 'compteRendu' | 'rapport' | 'cloture' | 'note' | 'alerte' | 'sante'
export interface NotificationApp { id: string; genre: GenreNotification; titre: string; detail: string; quand: string; lien: string }

const CLE = 'vandb-notifications-lues'
const MAX = 400
const abonnes = new Set<() => void>()
let actuel: string[] | null | undefined

function lire(): string[] | null {
  if (actuel !== undefined) return actuel
  try {
    const v = JSON.parse(localStorage.getItem(CLE) ?? 'null') as unknown
    actuel = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null
  } catch { actuel = null }
  return actuel
}
function ecrireIci(l: string[]) {
  actuel = l.slice(-MAX)
  try { localStorage.setItem(CLE, JSON.stringify(actuel)) } catch { /* gardé pour la session */ }
  abonnes.forEach((f) => f())
}
brancher('notificationsLues', { lire: () => lire() ?? [], appliquer: (v) => {
  if (!Array.isArray(v)) return
  const l = lire() ?? []
  const ajout = v.filter((x): x is string => typeof x === 'string' && !l.includes(x))
  if (ajout.length || lire() === null) ecrireIci([...l, ...ajout])
} })
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }

export function marquerLues(ids: string[]) {
  const l = lire() ?? []
  const ajout = ids.filter((i) => !l.includes(i))
  if (!ajout.length) return
  ecrireIci([...l, ...ajout])
  preferenceChangee()
}

const JOURS = 21
const ilYA = (jour: string, n: number) => { const d = new Date(`${jour}T12:00:00`); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }

// Événements tirés des données du réseau déjà chargées
export function notificationsDuReseau(reseau: Reseau, profil: Profil | null): NotificationApp[] {
  const moi = monNomPorteur(reseau, profil)
  const depuis = ilYA(reseau.jour, JOURS)
  const r: NotificationApp[] = []
  const process = reseau.process ?? PROCESS_DEFAUT
  const role = profil?.role
  const voit = (e: Parameters<typeof prevenu>[1]) => prevenu(process, e, role, profil?.administrateur)
  // Tâche en retard (process, 0061) : son porteur et/ou les rôles cochés, sur leur périmètre ; personne par défaut
  if (voit('tacheRetard') || (moi && prevenu(process, 'tacheRetard', 'porteur'))) {
    for (const x of actionsDes(reseau, null)) {
      const e = echeanceDate(x.a)
      if (x.a.faite || !e || e >= reseau.jour || e < depuis) continue
      if (!voit('tacheRetard') && !portePar(x.a, moi)) continue
      r.push({ id: `tr:${x.cle}:${e}`, genre: 'retard', titre: 'Tâche en retard', detail: `${x.a.action} · ${x.magasin}${x.a.porteur ? ` · ${x.a.porteur}` : ''}`, quand: e, lien: '/taches' })
    }
  }
  if (moi) {
    for (const x of actionsDes(reseau, null)) {
      if (x.a.faite || !portePar(x.a, moi)) continue
      const confiee = x.libre ? !!x.libre.auteur && x.libre.auteur !== moi : !x.visite?.visiteurs.includes(moi)
      const date = x.libre?.creeLe ?? x.visite?.date ?? x.date
      if (confiee && date >= depuis) r.push({ id: `t:${x.cle}`, genre: 'tache', titre: 'Tâche confiée', detail: `${x.libre?.auteur ? `${x.libre.auteur} · ` : ''}${x.a.action} · ${x.magasin}`, quand: date, lien: '/taches' })
      // Refonte vague 4 (38B) : la cloche dit ce qui s'est passé ; une tâche en retard est à faire, elle vit dans À traiter
    }
    // Déploiements (Joseph, 07/12/2026) : une étape que je porte vient de dépasser sa date prévue ; les rôles prévenus
    // en plus du porteur se règlent dans les process (0060)
    if (!reseau.espace) {
      const aussi = (process.deploiements.prevenus as string[]).includes(profil?.role ?? '')
      for (const x of etapesAFaire(reseau, null)) {
        if ((x.porteur !== moi && !aussi) || !x.prevu || x.prevu >= reseau.jour || x.prevu < depuis) continue
        r.push({ id: `dep:${x.t.id}:${x.m.nom}:${x.e.id}`, genre: 'retard', titre: 'Étape de déploiement en retard', detail: `${x.t.libelle} : ${libelleEtape(x.e)} · ${x.m.nom}`, quand: x.prevu, lien: `/deploiements?chantier=${encodeURIComponent(x.t.id)}` })
      }
    }
  }
  // Ouvertures et reprises (Joseph, 08/12/2026) : une étape vient de dépasser sa date prévue, pour les rôles prévenus
  // (process, 0060 ; par défaut le RR et le Directeur). La base ne renvoie au RR et au Coach que leurs magasins.
  if ((process.ouvertures.prevenus as string[]).includes(profil?.role ?? '') && !reseau.espace) {
    const { ouvertures, reprises } = projetsDuReseau(reseau)
    for (const p of [...ouvertures, ...reprises]) {
      for (const x of p.e.etapes) {
        if (x.etat !== 'retard' || x.prevu < depuis) continue
        const genre = p.e.genre === 'ouverture' ? 'd’ouverture' : 'de reprise'
        r.push({ id: `ouv:${p.e.genre}:${p.m.nom}:${x.id}:${x.prevu}`, genre: 'retard', titre: `Étape ${genre} en retard`, detail: `${x.libelle} · ${p.m.nom}`, quand: x.prevu,
          lien: profil?.role === 'directeur' ? '/evolution?vue=projets' : `/magasins/${encodeURIComponent(p.m.nom)}` })
      }
    }
  }
  if (profil?.role !== 'franchise' && !reseau.espace) {
    // Carnet du magasin (Joseph, 24/11/2026) : mentions, réponses, et les nouvelles alertes pour les rôles prévenus (0061)
    for (const e of evenementsCarnet(reseau, moi, depuis, voit('alerteCarnet'))) r.push({ ...e, genre: 'note', quand: e.quand.slice(0, 10) })
    // Visite en retard (0061) : le délai de la nine box vient d'être dépassé ; la base ne renvoie au Coach et au RR que leurs magasins
    if (voit('visiteRetard')) {
      for (const l of suiviRythme(reseau, anneeDe(reseau.jour))) {
        if (!l.alerte || !l.echeance || l.echeance < depuis || l.echeance > reseau.jour) continue
        r.push({ id: `vr:${l.magasin.nom}:${l.echeance}`, genre: 'retard', titre: 'Visite en retard', detail: `${libellePasVu(l)} · ${l.magasin.nom}`, quand: l.echeance, lien: `/magasins/${encodeURIComponent(l.magasin.nom)}` })
      }
    }
    // Nine box mise à jour (0061) : le magasin vient de changer de case
    if (voit('nineBox')) {
      for (const m of reseau.magasins) {
        const t = tendance(reseau.evaluations, m.nom)
        if (!t?.precedente || t.depuis < depuis || t.depuis > reseau.jour) continue
        r.push({ id: `nb:${m.nom}:${t.depuis}`, genre: 'sante', titre: `Nine box à jour · ${m.nom}`, detail: `${t.precedente.libelle} → ${t.actuelle.libelle}`, quand: t.depuis, lien: `/magasins/${encodeURIComponent(m.nom)}` })
      }
    }
  }
  if (profil?.role !== 'franchise' && voit('rapportMois')) {
    // Vague 3 (29A) : un nouveau mois de caisse, un nouveau rapport du mois
    const mois = Object.values(reseau.chiffres).map((l) => l.filter((c) => caDe(c) !== null).at(-1)?.mois ?? '').sort().at(-1)
    if (mois) r.push({ id: `rapport:${mois}`, genre: 'rapport', titre: `Rapport de ${libelleMois(mois)}`, detail: 'Chiffres, visites, tâches et objectifs du mois sur ton périmètre', quand: `${decalerMois(mois, 1)}-01`, lien: '/performance?vue=rapports' })
  }
  // Comptes rendus de visite et d'échange (appel, point), réglés séparément (0061). Le franchisé lit les deux (visites
  // depuis toujours, échanges depuis 0055) : il est prévenu de ceux de ses magasins si son rôle est coché (0064)
  const visite = voit('compteRenduVisite'), echange = voit('compteRenduEchange')
  if (visite || echange) {
    for (const m of reseau.magasins) {
      for (const v of visitesDuMagasin(reseau, m.nom)) {
        if (!v.id || v.prevue || v.date < depuis || v.date > reseau.jour || (moi && v.visiteurs.includes(moi))) continue
        const estEchange = typesContact.includes(v.type)
        if (estEchange ? !echange : !visite) continue
        r.push({ id: `v:${v.id}`, genre: 'compteRendu', titre: estEchange ? 'Compte rendu d’échange publié' : 'Compte rendu de visite publié', detail: `${v.visiteurs.join(', ') || 'Visite'} · ${m.nom}`, quand: v.date, lien: lienCompteRendu(v) })
      }
    }
  }
  return r
}

// Commentaires des budgets écrits par d'autres ces dernières semaines (la base ne renvoie que les magasins du compte)
interface CommentaireRecent { id: number; store_name: string; ancre_libelle: string | null; texte: string; auteur: string | null; auteur_nom: string | null; cree_le: string; mentions?: string[] | null }
async function commentairesRecents(depuis: string, moi: string | undefined, monNom: string): Promise<NotificationApp[]> {
  try {
    const lire = (colonnes: string) => pilotage().from('echanges_budget').select(colonnes).gte('cree_le', depuis).order('cree_le', { ascending: false }).limit(40)
    // Mentions (migration pilotage 0037) ; sans elle, on relit sans
    let lu = await lire('id, store_name, ancre_libelle, texte, auteur, auteur_nom, cree_le, mentions')
    if (lu.error) lu = await lire('id, store_name, ancre_libelle, texte, auteur, auteur_nom, cree_le')
    const { data, error } = lu
    if (error || !Array.isArray(data)) return []
    return (data as unknown as CommentaireRecent[]).filter((c) => !moi || c.auteur !== moi).map((c) => {
      const mentionne = !!monNom && !!c.mentions?.includes(monNom)
      return {
        id: `c:${c.id}`, genre: 'commentaire' as const, titre: mentionne ? `${c.auteur_nom ?? 'Un collègue'} te mentionne · Budget ${c.store_name}` : `${c.store_name} · Budget`,
        detail: `${c.auteur_nom ?? 'Quelqu’un'} a commenté${c.ancre_libelle ? ` « ${c.ancre_libelle} »` : ''} : « ${c.texte.length > 120 ? `${c.texte.slice(0, 117)}…` : c.texte} »`,
        quand: c.cree_le.slice(0, 10), lien: `/magasins/${encodeURIComponent(c.store_name)}?vue=budget&partie=budget&commentaires=1`,
      }
    })
  } catch { return [] }
}

// Clôture du mois (choix 120, Joseph 13/11/2026) : le franchisé est prévenu le 2 du mois, puis relancé le 7, tant que le
// stock de fin du mois précédent de son magasin n'est pas saisi
export function rappelsCloture(jour: string, magasins: string[], stockSaisi: (magasin: string) => boolean): NotificationApp[] {
  const j = Number(jour.slice(8, 10))
  if (j < 2) return []
  const mois = decalerMois(jour.slice(0, 7), -1)
  const nomMois = libelleMois(mois).split(' ')[0]
  return magasins.filter((m) => !stockSaisi(m)).flatMap((m) => {
    const lien = `/magasins/${encodeURIComponent(m)}?vue=chiffres&partie=cloture`
    const r: NotificationApp[] = [{ id: `cloture:${mois}:${m}`, genre: 'cloture', titre: `Clôture de ${nomMois} à faire`, detail: `${m} · stock de fin de mois, deux minutes sur le téléphone`, quand: `${jour.slice(0, 7)}-02`, lien }]
    if (j >= 7) r.push({ id: `cloture-relance:${mois}:${m}`, genre: 'cloture', titre: `Relance : clôture de ${nomMois}`, detail: `${m} · le stock de fin ${nomMois} n’est pas encore saisi`, quand: `${jour.slice(0, 7)}-07`, lien })
    return r
  })
}
async function rappelsClotureFranchise(jour: string, magasins: string[]): Promise<NotificationApp[]> {
  if (!magasins.length || Number(jour.slice(8, 10)) < 2) return []
  const mois = decalerMois(jour.slice(0, 7), -1)
  try {
    const { data, error } = await pilotage().from('stocks').select('store_name').eq('annee', Number(mois.slice(0, 4))).eq('mois', Number(mois.slice(5, 7)))
    if (error || !Array.isArray(data)) return []
    const saisis = new Set((data as { store_name: string }[]).map((x) => x.store_name))
    return rappelsCloture(jour, magasins, (m) => saisis.has(m))
  } catch { return [] }
}

// Alertes du budget (0061) : seulement pour les rôles prévenus (personne par défaut, le budget se suit dans Budgets).
// Le calcul du pilotage n'est chargé qu'à ce moment-là.
async function alertesBudget(jour: string): Promise<NotificationApp[]> {
  try {
    const [{ chargerAlertes }, { texteAlerte }] = await Promise.all([import('../pilotage/data/pilotage'), import('../pilotage/components/AlertesMagasins')])
    return (await chargerAlertes()).map((a) => ({
      id: `ab:${a.type}:${a.magasin}:${'univers' in a ? a.univers : ''}:${'mois' in a ? a.mois : 'quadrimestre' in a ? a.quadrimestre : jour.slice(0, 7)}`,
      genre: 'alerte' as const, titre: `Alerte du budget · ${a.magasin}`, detail: texteAlerte(a), quand: jour,
      lien: `/magasins/${encodeURIComponent(a.magasin)}?vue=budget`,
    }))
  } catch { return [] }
}

export function useNotificationsApp(reseau: Reseau | null, profil: Profil | null, actif: boolean) {
  const lues = useSyncExternalStore(abonner, lire, () => null)
  const [commentaires, setCommentaires] = useState<NotificationApp[] | null>(null)
  const jour = reseau?.jour
  const monNom = reseau ? monNomPorteur(reseau, profil) : ''
  const process: ReglagesProcess = reseau?.process ?? PROCESS_DEFAUT
  const role = profil?.role
  const admin = profil?.administrateur
  const avecCommentaires = prevenu(process, 'commentaireBudget', role, admin), avecAlertes = prevenu(process, 'alerteBudget', role, admin)
  // Clôture du mois : les magasins ouverts du compte, pour les rôles prévenus (le franchisé par défaut)
  const sesMagasins = prevenu(process, 'clotureMois', role) && reseau ? reseau.magasins.filter((m) => !m.fermeture || m.fermeture.date > reseau.jour).map((m) => m.nom).join('|') : ''
  useEffect(() => {
    if (!actif || !jour) return
    let vivant = true
    void Promise.all([avecCommentaires ? commentairesRecents(ilYA(jour, JOURS), profil?.id, monNom) : Promise.resolve([]),
      sesMagasins ? rappelsClotureFranchise(jour, sesMagasins.split('|')) : Promise.resolve([]), avecAlertes ? alertesBudget(jour) : Promise.resolve([])])
      .then(([c, r, a]) => vivant && setCommentaires([...c, ...r, ...a]))
    return () => { vivant = false }
  }, [actif, jour, profil?.id, sesMagasins, monNom, avecCommentaires, avecAlertes])
  const toutes = useMemo(() => (reseau && actif ? [...(commentaires ?? []), ...notificationsDuReseau(reseau, profil)] : [])
    .sort((a, b) => b.quand.localeCompare(a.quand) || a.id.localeCompare(b.id)), [reseau, profil, actif, commentaires])
  // Première fois sur cet appareil : ce qui existe déjà n'est pas signalé comme nouveau
  useEffect(() => { if (actif && lues === null && reseau && commentaires) marquerLues(toutes.map((n) => n.id)) }, [actif, lues, reseau, toutes, commentaires])
  const nonLues = toutes.filter((n) => !(lues ?? []).includes(n.id))
  return { toutes, nonLues, lues: new Set(lues ?? []) }
}
