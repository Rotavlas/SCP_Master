/**
 * Les rôles d'activité du Discord de la communauté (Habitué, Pilier, Vétéran, Légende), posés par le bot.
 *
 * Le bot ne reçoit que des interactions HTTP : il ne voit pas passer les messages. Toutes les 15 minutes,
 * pg_cron réveille la fonction Edge (action « discord_activite », migration 20261207090000_discord_activite.sql) :
 *  1. elle lit, salon par salon, les messages arrivés depuis le dernier passage (un curseur par salon) ;
 *  2. elle compte ceux des membres (ni bots, ni webhooks, ni messages système), 30 s au moins entre deux
 *     messages comptés d'un même membre dans un même salon, pour que le flood ne rapporte rien ;
 *  3. elle pose sur chaque membre le rôle de son palier, et retire les autres rôles d'activité.
 * Seuls les salons visibles par @everyone sont lus (salons texte, annonces, fils actifs des forums).
 * Au premier passage, l'historique est rattrapé petit à petit (PAGES_PAR_SALON pages de 100 messages par salon).
 * Les rôles sont retrouvés par leur nom (il finit par le nom du palier) : on peut les renommer ou les recolorer
 * dans Discord tant que la fin du nom reste la même. Le rôle du bot doit être au-dessus d'eux.
 */
import { Erreur, rpc, type Environnement } from './commun'
import { DISCORD, bot } from './discord'

type EnvDiscord = Environnement & { discord?: string }

/** Les paliers, du plus bas au plus haut : nombre de messages comptés pour obtenir le rôle */
export const PALIERS = [
  { nom: 'Habitué', seuil: 50 },
  { nom: 'Pilier', seuil: 250 },
  { nom: 'Vétéran', seuil: 1000 },
  { nom: 'Légende', seuil: 3000 },
] as const

/** Écart minimal entre deux messages comptés d'un même membre dans un même salon */
export const ECART_MS = 30_000
/** Pages de 100 messages lues au plus par salon et par passage */
const PAGES_PAR_SALON = 5
/** Permission « Voir le salon » */
const VOIR = 1n << 10n

export interface MessageDiscord {
  id: string
  timestamp: string
  type: number
  webhook_id?: string
  author: { id: string; bot?: boolean }
}

interface Salon {
  id: string
  type: number
  parent_id?: string | null
  last_message_id?: string | null
  permission_overwrites?: { id: string; type: number; deny: string }[]
}

/** Le palier atteint avec ce nombre de messages : 0 aucun, 1 Habitué… 4 Légende */
export function palierPour(messages: number): number {
  let palier = 0
  PALIERS.forEach((p, i) => {
    if (messages >= p.seuil) palier = i + 1
  })
  return palier
}

/** Les messages qui comptent dans un lot d'un même salon, par membre */
export function compter(messages: MessageDiscord[]): Map<string, number> {
  const comptes = new Map<string, number>()
  const derniers = new Map<string, number>()
  const tries = [...messages].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
  for (const m of tries) {
    // 0 : message ordinaire, 19 : réponse ; le reste (arrivées, épingles, boosts…) est écrit par Discord
    if (m.author?.bot || m.webhook_id || (m.type !== 0 && m.type !== 19)) continue
    const t = Date.parse(m.timestamp)
    const precedent = derniers.get(m.author.id)
    if (precedent !== undefined && t - precedent < ECART_MS) continue
    derniers.set(m.author.id, t)
    comptes.set(m.author.id, (comptes.get(m.author.id) ?? 0) + 1)
  }
  return comptes
}

/** @everyone voit-il ce salon ? (l'autorisation « Voir le salon » n'est pas refusée au rôle @everyone) */
function estPublic(s: Salon): boolean {
  const tous = s.permission_overwrites?.find((o) => o.id === DISCORD.serveur)
  return !tous || (BigInt(tous.deny) & VOIR) === 0n
}

const plusGrand = (a: string, b: string) => (BigInt(a) > BigInt(b) ? a : b)
const normaliser = (s: string) => s.normalize('NFC').trim().toLowerCase()

/** Un appel à l'API, en attendant une fois si Discord demande de ralentir (429) */
async function appeler(env: EnvDiscord, chemin: string, init: RequestInit = {}): Promise<Response> {
  const r = await bot(env, chemin, init)
  if (r.status !== 429) return r
  const { retry_after = 1 } = (await r.json().catch(() => ({}))) as { retry_after?: number }
  await new Promise((fin) => setTimeout(fin, Math.min(retry_after, 10) * 1000))
  return bot(env, chemin, init)
}

async function lire<T>(env: EnvDiscord, chemin: string): Promise<T> {
  const r = await appeler(env, chemin)
  if (!r.ok) throw new Erreur(502, `Discord ne répond pas (${r.status} sur ${chemin.split('?')[0]})`)
  return (await r.json()) as T
}

export interface BilanActivite {
  ignore?: string
  salons?: number
  messages?: number
  membres?: number
  roles?: number
}

/** Un passage : lit les nouveaux messages, met les compteurs à jour et pose les rôles qui ont changé */
export async function synchroniserActivite(env: EnvDiscord): Promise<BilanActivite> {
  if (!env.discord) throw new Erreur(503, 'Bot Discord non configuré (secret discordBotSecret absent)')
  // null : un passage a commencé il y a moins de deux minutes
  const etat = await rpc<{ curseurs: Record<string, string> } | null>(env, 'discord_activite_debut', {})
  if (!etat) return { ignore: 'Un passage est déjà en cours' }

  const g = DISCORD.serveur
  const salons = await lire<Salon[]>(env, `/guilds/${g}/channels`)
  const { threads } = await lire<{ threads: Salon[] }>(env, `/guilds/${g}/threads/active`)
  const publics = new Set(salons.filter(estPublic).map((s) => s.id))
  const lisibles = [
    // Salons texte et d'annonces
    ...salons.filter((s) => (s.type === 0 || s.type === 5) && publics.has(s.id)),
    // Fils actifs (posts des forums, fils des salons) dont le salon parent est public
    ...threads.filter((t) => t.parent_id && publics.has(t.parent_id)),
  ]

  const ajouts = new Map<string, number>()
  const curseurs: Record<string, string> = {}
  let lus = 0
  for (const s of lisibles) {
    let apres = etat.curseurs[s.id] ?? '0'
    if (!s.last_message_id || BigInt(s.last_message_id) <= BigInt(apres)) continue
    for (let page = 0; page < PAGES_PAR_SALON; page++) {
      const lot = await lire<MessageDiscord[]>(env, `/channels/${s.id}/messages?after=${apres}&limit=100`)
      if (!lot.length) break
      lus += lot.length
      for (const [id, n] of compter(lot)) ajouts.set(id, (ajouts.get(id) ?? 0) + n)
      apres = lot.reduce((max, m) => plusGrand(max, m.id), apres)
      if (lot.length < 100) break
    }
    curseurs[s.id] = apres
  }

  // Tous les membres comptés, avec le dernier palier posé
  const membres = await rpc<{ id: string; messages: number; palier: number | null }[]>(env, 'discord_activite_ajouter', {
    p_comptes: Object.fromEntries(ajouts),
    p_curseurs: curseurs,
  })

  const aChanger = membres.filter((m) => palierPour(m.messages) !== (m.palier ?? 0))
  let poses = 0
  if (aChanger.length) {
    const roles = await lire<{ id: string; name: string }[]>(env, `/guilds/${g}/roles`)
    const idsPaliers = PALIERS.map((p) => roles.find((r) => normaliser(r.name).endsWith(normaliser(p.nom)))?.id)
    const manquants = PALIERS.filter((_, i) => !idsPaliers[i]).map((p) => p.nom)
    if (manquants.length) throw new Erreur(500, `Rôles d’activité introuvables sur le serveur : ${manquants.join(', ')}`)
    for (const m of aChanger) {
      const cible = palierPour(m.messages)
      const r = await appeler(env, `/guilds/${g}/members/${m.id}`)
      if (r.status === 404) {
        // Parti du serveur : on note le palier pour ne pas le rechercher à chaque passage
        await rpc(env, 'discord_activite_palier', { p_id: m.id, p_palier: cible })
        continue
      }
      if (!r.ok) {
        console.error('Discord : membre illisible', m.id, r.status)
        continue
      }
      const membre = (await r.json()) as { roles: string[] }
      const nouveaux = [...membre.roles.filter((x) => !idsPaliers.includes(x)), ...(cible ? [idsPaliers[cible - 1]!] : [])]
      const p = await appeler(env, `/guilds/${g}/members/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ roles: nouveaux }),
        headers: { 'X-Audit-Log-Reason': encodeURIComponent('Rôle d’activité') },
      })
      if (!p.ok) {
        console.error('Discord : rôle d’activité refusé', m.id, p.status, (await p.text()).slice(0, 300))
        continue
      }
      poses++
      await rpc(env, 'discord_activite_palier', { p_id: m.id, p_palier: cible })
    }
  }
  return { salons: lisibles.length, messages: lus, membres: ajouts.size, roles: poses }
}

/** La réponse à /activite : messages comptés, rang, palier et ce qu'il manque pour le suivant */
export async function reponseActivite(env: EnvDiscord, discordId: string, soiMeme: boolean): Promise<Record<string, unknown>> {
  const a = await rpc<{ messages: number; rang: number; total: number } | null>(env, 'discord_activite_lire', { p_id: discordId })
  const qui = soiMeme ? 'Tu n’as' : `<@${discordId}> n’a`
  if (!a) return { content: `${qui} encore aucun message compté. Le décompte passe toutes les 15 minutes.` }
  const palier = palierPour(a.messages)
  const suivant = PALIERS[palier]
  return {
    embeds: [
      {
        title: 'Activité sur Nexus',
        color: 0x5b8def,
        description: soiMeme ? undefined : `<@${discordId}>`,
        fields: [
          { name: 'Messages comptés', value: a.messages.toLocaleString('fr-FR'), inline: true },
          { name: 'Rang', value: `${a.rang} sur ${a.total}`, inline: true },
          { name: 'Rôle', value: palier ? PALIERS[palier - 1].nom : 'Aucun pour l’instant', inline: true },
          {
            name: 'Prochain rôle',
            value: suivant ? `${suivant.nom} dans ${(suivant.seuil - a.messages).toLocaleString('fr-FR')} messages` : 'Tous les rôles sont atteints',
            inline: false,
          },
        ],
        footer: { text: 'Un message compte s’il arrive 30 s après le précédent dans le même salon · mis à jour toutes les 15 min' },
      },
    ],
  }
}
