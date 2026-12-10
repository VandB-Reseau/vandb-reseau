import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import ArrowBack from '@mui/icons-material/ArrowBack'
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { EnTeteLettre, PiedLettre } from '../components/Lettre'
import { Bloc, Champ, FILET, GRIS, NOIR, ORANGE, ROUGE, VERT, Vide, styleImpression, tableau } from '../components/Feuille'
import { dateCourte, dateLongue } from '../lib/format'
import { libelleTypeVisite, nomsVisiteurs, visiteFaite, type Magasin, type Reseau, type Visite } from '../data/modele'
import { PARTIES } from '../data/compteRendu'
import { analyser, caDe, chiffresDuMagasin, decalerMois, dernierAudit, formatEuros, formatPourcent, formatValeur, libelleAlerte, libelleAudit, libelleMois, type ChampChiffre } from '../data/chiffres'
import { caseDe } from '../data/sante'
import { anneeDe, libellePasVu, lienCompteRendu, suiviRythme } from '../data/visites'
import { preparationDe } from '../data/semaine'
import { avancement, formatIndicateur, libelleAvancement, objectifsDu, phraseObjectif } from '../data/objectifs'
import { actionsDuMagasin, tacheLue, echeanceDate, enRetard } from '../data/actions'
import { campagnesDuMagasin } from '../data/campagnes'
import { associesEnPlace } from '../data/associes'
import { ecarts } from '../data/grilles'
import { horodatage, messagesDu } from '../data/messagerie'
import { useMessagerie } from '../data/MessagerieContext'
import { chargerReperesEquipe, type IndicateurRepere, type Reperes } from '../data/espaceFranchise'
import { motDe, partiesMot, prochaineVisite } from '../data/motFranchise'
import { styleChiffre } from '../theme/theme'
import { etatReleves, ordreMenace } from '../data/concurrence'
import { enregistrerActionLibre } from '../data/chargement'
import { useAuth } from '../auth/AuthContext'
import { useApercu } from '../auth/Apercu'
import { useReseau } from '../data/ReseauContext'

// Fiche avant visite : tout ce qu'il faut savoir d'un magasin sur une page, lisible au téléphone
// et téléchargeable en PDF (même feuille que le compte rendu de visite)
const couleurStatut = { decroche: ROUGE, surveiller: ORANGE, ok: VERT } as const

// Trois derniers mois connus : une ligne par indicateur, une colonne par mois (lisible à 390 px)
function Chiffres({ reseau, m }: { reseau: Reseau; m: Magasin }) {
  const a = analyser(reseau, m.nom)
  if (!a) return <Vide>Aucun chiffre enregistré pour ce magasin.</Vide>
  const liste = chiffresDuMagasin(reseau, m.nom)
  const mois = [decalerMois(a.mois, -2), decalerMois(a.mois, -1), a.mois]
  const du = (mo: string) => liste.find((c) => c.mois === mo)
  const ecart = (mo: string) => { const ca = caDe(du(mo)), ref = caDe(du(decalerMois(mo, -12))); return ca !== null && ref ? ((ca - ref) / ref) * 100 : null }
  const lignes: { libelle: string; valeur: (mo: string) => string }[] = [
    { libelle: 'CA cumulé', valeur: (mo) => formatEuros(caDe(du(mo))) },
    { libelle: 'Écart vs N-1', valeur: (mo) => formatPourcent(ecart(mo)) },
    ...([['pmCave', 'Panier moyen HT cave'], ['fluxCave', 'Flux cave'], ['pmBar', 'Panier moyen HT bar'], ['fluxBar', 'Flux bar'], ['marge', 'Marge']] as [ChampChiffre, string][])
      .map(([id, libelle]) => ({ libelle, valeur: (mo: string) => formatValeur(id, du(mo)?.[id] ?? null) })),
  ]
  return (
    <>
      {a.statut && (
        <Typography variant="body1" sx={{ color: couleurStatut[a.statut], fontWeight: 600, mb: 1 }}>
          {libelleAlerte[a.statut]} · CA de {libelleMois(a.mois)} {formatPourcent(a.ecart)} vs {libelleMois(a.reference)}
        </Typography>
      )}
      {/* Téléphone : le dernier mois en tuiles, les deux précédents en lignes (sprint 24, S2) ; PC et PDF : le tableau */}
      <Box sx={{ display: { xs: 'block', sm: 'none' }, '@media print': { display: 'none' } }} role="group" aria-label={`Chiffres de ${libelleMois(a.mois)}`}>
        <Typography variant="body1" sx={{ color: NOIR, fontWeight: 700, mb: 1 }}>{libelleMois(a.mois)}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mb: 1.5 }}>
          {[
            { libelle: 'CA cumulé', valeur: formatEuros(caDe(du(a.mois))), detail: ecart(a.mois) !== null ? `${formatPourcent(ecart(a.mois))} vs N-1` : '', rouge: (ecart(a.mois) ?? 0) < 0 },
            { libelle: 'Marge', valeur: formatValeur('marge', du(a.mois)?.marge ?? null), detail: '' },
            { libelle: 'Panier moyen HT cave', valeur: formatValeur('pmCave', du(a.mois)?.pmCave ?? null), detail: du(a.mois)?.fluxCave != null ? `flux ${formatValeur('fluxCave', du(a.mois)!.fluxCave)}` : '' },
            { libelle: 'Panier moyen HT bar', valeur: formatValeur('pmBar', du(a.mois)?.pmBar ?? null), detail: du(a.mois)?.fluxBar != null ? `flux ${formatValeur('fluxBar', du(a.mois)!.fluxBar)}` : '' },
          ].map((t) => (
            <Box key={t.libelle} sx={{ border: `1px solid ${FILET}`, borderRadius: 2, p: 1.25, minWidth: 0 }}>
              <Typography variant="body2" sx={{ color: GRIS }}>{t.libelle}</Typography>
              <Typography sx={{ ...styleChiffre, color: NOIR, whiteSpace: 'nowrap' }}>{t.valeur}</Typography>
              {t.detail && <Typography variant="body2" sx={{ color: t.rouge ? ROUGE : GRIS, fontWeight: t.rouge ? 700 : 400 }}>{t.detail}</Typography>}
            </Box>
          ))}
        </Box>
        {mois.slice(0, 2).reverse().map((mo) => (
          <Box key={mo} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, py: 1, borderTop: `1px solid ${FILET}` }}>
            <Typography variant="body1" sx={{ color: NOIR, fontWeight: 600 }}>{libelleMois(mo)}</Typography>
            <Typography variant="body1" sx={{ color: NOIR, whiteSpace: 'nowrap' }}>{formatEuros(caDe(du(mo)))} · {formatPourcent(ecart(mo))}</Typography>
          </Box>
        ))}
      </Box>
      <Box component="table" sx={{ ...tableau, display: { xs: 'none', sm: 'table' }, '@media print': { display: 'table' } }} aria-label={`Chiffres de ${m.nom}`}>
        <thead><tr><th /> {mois.map((mo) => <th key={mo} className="nombre">{libelleMois(mo)}</th>)}</tr></thead>
        <tbody>{lignes.map((l) => <tr key={l.libelle}><td>{l.libelle}</td>{mois.map((mo) => <td key={mo} className="nombre">{l.valeur(mo)}</td>)}</tr>)}</tbody>
      </Box>
    </>
  )
}

const libellesReperes: Record<IndicateurRepere, string> = {
  evolution: 'Évolution du CA vs N-1', pmCave: 'Panier moyen HT cave', pmBar: 'Panier moyen HT bar',
  fluxCave: 'Flux cave', fluxBar: 'Flux bar', panier: 'Panier moyen', marge: 'Marge',
}
const ordreReperes: IndicateurRepere[] = ['evolution', 'pmCave', 'pmBar', 'fluxCave', 'fluxBar', 'panier', 'marge']
const formatRepere = (i: IndicateurRepere, n: number | null) => (i === 'evolution' ? formatPourcent(n) : formatValeur(i as ChampChiffre, n))

// Mot du franchisé pour la prochaine visite (sprint 27, F4)
function MotDuFranchise({ reseau, m }: { reseau: Reseau; m: Magasin }) {
  const v = prochaineVisite(reseau, m.nom)
  const mot = v ? motDe(reseau, m.nom, v.id) : undefined
  if (!v || !mot) return null
  return (
    <Bloc titre="Le mot du franchisé">
      <Typography variant="body2" sx={{ color: GRIS, mb: 1 }}>{[`Pour la visite du ${dateCourte(v.date)}`, mot.par, mot.le && `écrit le ${dateCourte(mot.le.slice(0, 10))}`].filter(Boolean).join(' · ')}</Typography>
      {partiesMot.filter((p) => mot[p.cle]).map((p) => (
        <Box key={p.cle} sx={{ mb: 1.5 }}>
          <Typography variant="body2" sx={{ color: GRIS }}>{p.libelle}</Typography>
          <Typography variant="body1" sx={{ color: NOIR, whiteSpace: 'pre-wrap' }}>{mot[p.cle]}</Typography>
        </Box>
      ))}
    </Bloc>
  )
}

function Reperes({ reseau, m, r }: { reseau: Reseau; m: Magasin; r: Reperes | null | undefined }) {
  if (r === undefined) return <Vide>Chargement des repères…</Vide>
  const indicateurs = r ? ordreReperes.filter((i) => r.indicateurs[i]) : []
  if (!r || !indicateurs.length) return <Vide>Pas encore assez de magasins avec des chiffres pour comparer.</Vide>
  const liste = chiffresDuMagasin(reseau, m.nom)
  const valeur = (i: IndicateurRepere) => {
    const c = liste.find((x) => x.mois === r.mois)
    if (i !== 'evolution') return c?.[i] ?? null
    const ca = caDe(c), ref = caDe(liste.find((x) => x.mois === decalerMois(r.mois, -12)))
    return ca !== null && ref ? ((ca - ref) / ref) * 100 : null
  }
  return (
    <>
      <Typography variant="body2" sx={{ color: GRIS, mb: 1 }}>{libelleMois(r.mois)}</Typography>
      <Box component="table" sx={tableau} aria-label="Repères réseau">
        <thead><tr><th>Indicateur</th><th className="nombre">Magasin</th><th className="nombre">Médiane</th><th className="nombre">Quart sup.</th></tr></thead>
        <tbody>{indicateurs.map((i) => {
          const x = r.indicateurs[i]!, v = valeur(i)
          const couleur = v === null ? NOIR : v >= x.quartHaut ? VERT : v >= x.mediane ? NOIR : ORANGE
          return <tr key={i}><td>{libellesReperes[i]}</td><td className="nombre" style={{ color: couleur, fontWeight: 600 }}>{formatRepere(i, v)}</td><td className="nombre">{formatRepere(i, x.mediane)}</td><td className="nombre">{formatRepere(i, x.quartHaut)}</td></tr>
        })}</tbody>
      </Box>
    </>
  )
}

export function Fiche({ reseau, m, integre = false }: { reseau: Reseau; m: Magasin; integre?: boolean }) {
  const naviguer = useNavigate()
  const { messagerie } = useMessagerie()
  const [reperes, setReperes] = useState<Reperes | null | undefined>(undefined)
  useEffect(() => {
    let actif = true
    chargerReperesEquipe([m.nom]).then((r) => { if (actif) setReperes(r) }, () => { if (actif) setReperes(null) })
    return () => { actif = false }
  }, [m.nom])

  const rythme = suiviRythme(reseau, anneeDe(reseau.jour)).find((l) => l.magasin.nom === m.nom)
  const prevue = reseau.visites.filter((v) => v.magasin === m.nom && v.date > reseau.jour).sort((a, b) => a.date.localeCompare(b.date))[0]
  const preparation = preparationDe(reseau, m.nom)
  const c = caseDe(reseau.evaluations[m.nom])
  const associes = associesEnPlace(reseau, m).map((a) => a.nom)
  const actions = actionsDuMagasin(reseau, m.nom).filter((x) => !x.a.faite && !tacheLue(x))
    .sort((x, y) => Number(enRetard(y.a, reseau.jour)) - Number(enRetard(x.a, reseau.jour)) || (echeanceDate(x.a) || '9999').localeCompare(echeanceDate(y.a) || '9999'))
  const audits = (['hygiene', 'excellence'] as const).map((t) => ({ t, r: dernierAudit(reseau, m.nom, t) }))
  const campagnes = campagnesDuMagasin(reseau, m.nom, reseau.jour)
    .map((cp) => ({ cp, points: cp.points.filter((p) => !reseau.campagnes.constats[cp.id]?.[m.nom]?.[p.id]) }))
    .filter((x) => x.points.length)
  const messages = messagesDu(messagerie, m.nom).slice().sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 3)

  return (
    <>
      {styleImpression}
      <Box className="sans-impression" sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        {!integre && <Button startIcon={<ArrowBack />} onClick={() => naviguer(-1)} sx={{ ml: -1, minHeight: 48 }}>Retour</Button>}
        <Box sx={{ flex: 1 }} />
        <Button variant={integre ? 'outlined' : 'contained'} startIcon={<PictureAsPdfOutlined />} onClick={() => window.print()} sx={{ minHeight: 48 }}>Télécharger en PDF</Button>
      </Box>
      <Box className="feuille" sx={{ bgcolor: '#fff', color: NOIR, maxWidth: 820, mx: 'auto', borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: 'divider', printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
        <EnTeteLettre objet="Objet : fiche avant visite" date={`${m.franchise ? 'Franchisé' : 'Intégré'} · préparée le ${dateLongue(reseau.jour)}`} />
        <Box sx={{ p: { xs: 2, sm: 4 } }}>
          <Typography variant="h2" component="h1" sx={{ color: NOIR, mb: 2 }}>{m.nom}</Typography>

          <Bloc titre="En bref">
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 4 }}>
              <Champ libelle={m.franchise ? 'Franchisés associés' : 'Associés'}>{associes.join(', ')}</Champ>
              <Champ libelle="Coach">{m.coach}</Champ>
              <Champ libelle={m.rr?.integres ? 'Responsable Magasins Intégrés' : 'Responsable Régional'}>{m.rr?.nom}</Champ>
              <Champ libelle="Nine box">{c ? `${c.libelle} · ${c.rythme}` : 'Non classé'}</Champ>
              <Champ libelle="Dernière visite">{rythme?.derniere ? `${dateCourte(rythme.derniere.date)} · ${libelleTypeVisite(rythme.derniere.type)}${rythme.derniere.visiteurs.length ? ` · ${nomsVisiteurs(rythme.derniere)}` : ''}` : 'Jamais visité'}</Champ>
              <Champ libelle="Prochaine visite">{prevue ? `Prévue le ${dateCourte(prevue.date)}` : 'Non planifiée'}</Champ>
              <Champ libelle="Visites de l’année">{rythme ? `${rythme.faites} · référence nine box ${rythme.reference}${rythme.alerte ? ` · ${libellePasVu(rythme).toLowerCase()}` : ''}` : null}</Champ>
              <Champ libelle="Adresse">{[m.adresse, m.pays].filter(Boolean).join(', ')}</Champ>
              <Champ libelle="Téléphone du magasin">{m.telephone}</Champ>
            </Box>
          </Bloc>

          <MotDuFranchise reseau={reseau} m={m} />
          <DerniereFois reseau={reseau} m={m} />

          {preparation?.notes && (
            <Bloc titre="Notes de préparation">
              <Typography variant="body1" sx={{ color: NOIR, whiteSpace: 'pre-wrap' }}>{preparation.notes}</Typography>
              <Typography variant="body2" sx={{ color: GRIS, mt: 0.5 }}>{preparation.par} · {dateCourte(preparation.maj)}</Typography>
            </Bloc>
          )}

          <Bloc titre="Chiffres"><Chiffres reseau={reseau} m={m} /></Bloc>
          {objectifsDu(reseau, m.nom).length > 0 && (
            <Bloc titre="Objectifs">
              <Box component="table" sx={tableau} aria-label="Objectifs du magasin">
                <thead><tr><th>Objectif</th><th className="nombre">Dernier mois</th><th>Avancement</th></tr></thead>
                <tbody>{objectifsDu(reseau, m.nom).map((o) => {
                  const a = avancement(reseau, m.nom, o)
                  return <tr key={o.id}><td>{phraseObjectif(o)}</td><td className="nombre">{o.nature === 'qualitatif' ? (a.progression === null ? '—' : `${Math.round(a.progression * 100)} % des tâches`) : formatIndicateur(o.indicateur, o.mode, a.actuel)}</td><td style={{ color: a.statut === 'retard' || a.statut === 'manque' ? ROUGE : a.statut === 'attente' ? GRIS : VERT, fontWeight: 600 }}>{libelleAvancement(o, a.statut)}</td></tr>
                })}</tbody>
              </Box>
            </Bloc>
          )}
          <Bloc titre="Repères réseau"><Reperes reseau={reseau} m={m} r={reperes} /></Bloc>

          <RelevesARefaire reseau={reseau} m={m} visite={prevue?.date ?? ''} />

          <Bloc titre={`Tâches en cours (${actions.length})`}>
            {!actions.length ? <Vide>Aucune tâche en cours.</Vide> : (
              <Box component="table" sx={tableau} aria-label="Tâches en cours">
                <thead><tr><th>Tâche</th><th>Porteur</th><th>Échéance</th></tr></thead>
                <tbody>{actions.map((x) => {
                  const retard = enRetard(x.a, reseau.jour)
                  return <tr key={x.cle}><td>{x.a.action}</td><td>{x.a.porteur || 'Non précisé'}</td><td style={{ whiteSpace: 'nowrap', color: retard ? ROUGE : NOIR, fontWeight: retard ? 600 : 400 }}>{echeanceDate(x.a) ? `${dateCourte(echeanceDate(x.a))}${retard ? ' · en retard' : ''}` : x.a.echeance || 'Non précisée'}</td></tr>
                })}</tbody>
              </Box>
            )}
          </Bloc>

          <Bloc titre="Audits">
            {audits.map(({ t, r }) => (
              <Box key={t} sx={{ mb: 1.5 }}>
                <Typography variant="body1" sx={{ color: NOIR, fontWeight: 600 }}>{t === 'hygiene' ? 'Hygiène' : 'Excellence opérationnelle'}</Typography>
                <Typography variant="body1" sx={{ color: r?.conforme === false ? ROUGE : NOIR }}>{r ? `${libelleAudit(r)} · ${dateCourte(r.date)}` : 'Aucun audit enregistré'}</Typography>
                {ecarts(r?.reponses).map((e, i) => (
                  <Typography key={i} variant="body2" sx={{ color: NOIR, pl: 2 }}>
                    <Box component="span" sx={{ color: ROUGE, fontWeight: 600 }}>{e.critique ? 'Critique · ' : 'Écart · '}</Box>{e.libelle}{e.commentaire ? ` : ${e.commentaire}` : ''}
                  </Typography>
                ))}
              </Box>
            ))}
          </Bloc>

          <Bloc titre="Campagnes à constater">
            {!campagnes.length ? <Vide>Aucun point de campagne à constater dans ce magasin.</Vide> : campagnes.map(({ cp, points }) => (
              <Box key={cp.id} sx={{ mb: 1.5 }}>
                <Typography variant="body1" sx={{ color: NOIR, fontWeight: 600 }}>{cp.nom} · jusqu’au {dateCourte(cp.fin)}</Typography>
                <Box component="ul" sx={{ m: 0, pl: 3, color: NOIR }}>{points.map((p) => <li key={p.id}><Typography variant="body1">{p.libelle}</Typography></li>)}</Box>
              </Box>
            ))}
          </Bloc>

          <Bloc titre="Derniers messages">
            {!messages.length ? <Vide>Aucun message sur ce magasin.</Vide> : messages.map((x) => (
              <Box key={x.id} sx={{ py: 1, borderBottom: `1px solid ${FILET}`, '&:last-of-type': { borderBottom: 0 } }}>
                <Typography variant="body2" sx={{ color: GRIS }}>{x.auteurNom} · {horodatage(x.creeLe)}</Typography>
                <Typography variant="body1" sx={{ color: NOIR, whiteSpace: 'pre-wrap' }}>{x.texte}</Typography>
              </Box>
            ))}
          </Bloc>
        </Box>
        <PiedLettre />
      </Box>
    </>
  )
}

// Relevés de prix à faire chez les concurrents suivis (Joseph, 10/12/2026) : jamais relevés ou relevés de plus de 6 mois,
// avec la tâche à créer pour la visite
const tacheReleve = (concurrent: string) => `Relevé de prix chez ${concurrent} : produits du panier de référence`
function RelevesARefaire({ reseau, m, visite }: { reseau: Reseau; m: Magasin; visite: string }) {
  const { profil } = useAuth()
  const { apercu } = useApercu()
  const { recharger } = useReseau()
  const [creees, setCreees] = useState<string[]>([])
  const equipe = !apercu && (profil?.role === 'directeur' || profil?.role === 'rr' || profil?.role === 'coach')
  const l = ordreMenace((reseau.concurrence[m.nom]?.concurrents ?? []).filter((c) => !c.complementaire), reseau.jour)
    .map((c) => ({ c, ...etatReleves(c, reseau.jour) })).filter((x) => x.etat !== 'a_jour')
  if (!l.length) return null
  const ouvertes = new Set([...(reseau.actionsLibres?.[m.nom] ?? []).filter((t) => !t.faite).map((t) => t.action), ...creees])
  const creer = async (nom: string) => {
    try {
      await enregistrerActionLibre(m.nom, { action: tacheReleve(nom), porteur: '', echeance: visite, creeLe: reseau.jour, ...(profil?.nom ? { auteur: profil.nom } : {}) })
      setCreees((x) => [...x, tacheReleve(nom)]); void recharger()
    } catch { /* la tâche reste à créer : le bouton reste proposé */ }
  }
  return (
    <Bloc titre="Relevés de prix à faire">
      <Box component="table" sx={tableau} aria-label="Relevés de prix à faire">
        <thead><tr><th>Concurrent</th><th>Dernier relevé</th><th className="sans-impression" /></tr></thead>
        <tbody>{l.map(({ c, etat, dernier }) => (
          <tr key={c.id}>
            <td>{c.nom}</td>
            <td style={{ color: etat === 'jamais' ? GRIS : ORANGE }}>{etat === 'jamais' ? 'Jamais relevé' : `${dateCourte(dernier)} · à refaire`}</td>
            <td className="sans-impression" style={{ textAlign: 'right' }}>
              {ouvertes.has(tacheReleve(c.nom)) ? <Typography component="span" variant="body2" sx={{ color: GRIS }}>Dans les tâches</Typography>
                : equipe ? <Button size="small" onClick={() => void creer(c.nom)} sx={{ minHeight: 48 }}>Ajouter aux tâches</Button> : null}
            </td>
          </tr>
        ))}</tbody>
      </Box>
    </Bloc>
  )
}

// Ce qui s'est dit à la dernière visite (sprint 26, S2) : note, parties remplies et plan d'action du dernier compte
// rendu ; trois lignes par partie à l'écran, tout dans le PDF
const troisLignes = { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', '@media print': { display: 'block', overflow: 'visible' } } as const
function DerniereFois({ reseau, m }: { reseau: Reseau; m: Magasin }) {
  const v = reseau.visites
    .filter((x) => x.magasin === m.nom && visiteFaite(x, reseau.jour) && (x.notes.trim() || x.parties.some((p) => p.trim()) || x.plan.length))
    .reduce<Visite | null>((d, x) => (!d || x.date > d.date ? x : d), null)
  if (!v) return null
  const parties = PARTIES.map((p, i) => ({ titre: p.titre, texte: v.parties[i]?.trim() ?? '' })).filter((p) => p.texte)
  return (
    <Bloc titre="La dernière fois">
      <Typography variant="body2" sx={{ color: GRIS }}>{[dateCourte(v.date), libelleTypeVisite(v.type), nomsVisiteurs(v)].filter(Boolean).join(' · ')}</Typography>
      {v.notes.trim() && <Typography variant="body1" sx={{ color: NOIR, mt: 0.5, whiteSpace: 'pre-wrap', ...troisLignes }}>{v.notes}</Typography>}
      {parties.map((p) => (
        <Box key={p.titre} sx={{ mt: 1.5 }}>
          <Typography variant="caption" sx={{ color: GRIS, display: 'block' }}>{p.titre}</Typography>
          <Typography variant="body1" sx={{ color: NOIR, whiteSpace: 'pre-wrap', ...troisLignes }}>{p.texte}</Typography>
        </Box>
      ))}
      {!!v.plan.length && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="caption" sx={{ color: GRIS, display: 'block' }}>Plan d’action</Typography>
          {v.plan.map((a, i) => (
            <Typography key={a.id ?? i} variant="body1" sx={{ color: NOIR }}>
              {[a.action, a.porteur, a.echeance && (echeanceDate(a) ? dateCourte(echeanceDate(a)) : a.echeance)].filter(Boolean).join(' · ')}
              <Box component="span" sx={{ color: a.faite ? VERT : GRIS, fontWeight: 600 }}>{a.faite ? ` · faite le ${dateCourte(a.faite)}` : ' · en cours'}</Box>
            </Typography>
          ))}
        </Box>
      )}
      <Link component={RouterLink} to={lienCompteRendu(v)} className="sans-impression" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48, fontWeight: 600 }}>Ouvrir le compte rendu</Link>
    </Bloc>
  )
}

export function PreparationVisite() {
  const { nom = '' } = useParams()
  const naviguer = useNavigate()
  return (
    <AvecReseau>
      {(reseau) => {
        const m = reseau.magasins.find((x) => x.nom === nom)
        if (!m) return <EmptyState icone={<StorefrontOutlined />} titre="Magasin introuvable" texte="Ce magasin a peut-être été renommé ou retiré du réseau." action={<Button variant="contained" onClick={() => naviguer('/magasins')} sx={{ minHeight: 48 }}>Voir les magasins</Button>} />
        return <Fiche reseau={reseau} m={m} />
      }}
    </AvecReseau>
  )
}
