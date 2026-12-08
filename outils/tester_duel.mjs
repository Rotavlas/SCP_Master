// Teste la fonction Edge « duel » de bout en bout, sans Supabase : la logique regroupée par
// outils/construire_duel.mjs tourne sous Node, les fonctions SQL duel_* dans un Postgres embarqué (PGlite)
// avec toutes les migrations, et un faux fetch joue le rôle de l'authentification, de l'API REST et du site.
// Usage : npm run test-duel
import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const racine = fileURLToPath(new URL('..', import.meta.url))
const { traiter } = await import('./.cache/duel.mjs')
const R = await import('./.cache/breche.mjs')
const RC = await import('./.cache/reconfinement.mjs')
const E = await import('./.cache/effets.mjs')

const db = new PGlite()
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`)
for (const f of readdirSync(`${racine}supabase/migrations`).sort()) {
  await db.exec(readFileSync(`${racine}supabase/migrations/${f}`, 'utf8'))
}
await db.exec(readFileSync(`${racine}supabase/catalogue.sql`, 'utf8'))

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
await db.exec(`insert into auth.users (id) values ('${A}'), ('${B}')`)
const JETONS = { 'jeton-A': A, 'jeton-B': B }

// ---------- Faux Supabase et faux site ----------
const URL_SUPABASE = 'https://projet.supabase.co'
const SITE = 'https://jeu.example'
const fichiers = {
  [`${SITE}/data/cards.json`]: readFileSync(`${racine}public/data/cards.json`, 'utf8'),
  [`${SITE}/data/cards.fr.json`]: readFileSync(`${racine}public/data/cards.fr.json`, 'utf8'),
}
const json = (statut, donnees) => new Response(JSON.stringify(donnees), { status: statut, headers: { 'Content-Type': 'application/json' } })

globalThis.fetch = async (url, options = {}) => {
  url = String(url)
  if (fichiers[url]) return new Response(fichiers[url].replace(/^﻿/, ''), { status: 200 })
  const entetes = new Headers(options.headers)
  if (url === `${URL_SUPABASE}/auth/v1/user`) {
    const id = JETONS[entetes.get('Authorization')?.replace('Bearer ', '')]
    return id ? json(200, { id }) : json(401, { message: 'invalid JWT' })
  }
  const rpc = url.match(new RegExp(`^${URL_SUPABASE}/rest/v1/rpc/(\\w+)$`))
  if (rpc) {
    assert.equal(entetes.get('apikey'), 'cle-service', 'les fonctions duel_* sont appelées avec la clé de service')
    const params = JSON.parse(options.body)
    const noms = Object.keys(params)
    const sql = `select public.${rpc[1]}(${noms.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`
    const valeurs = noms.map((n) => (params[n] !== null && typeof params[n] === 'object' ? JSON.stringify(params[n]) : params[n]))
    try {
      const r = await db.transaction(async (tx) => {
        await tx.exec('set local role service_role')
        return tx.query(sql, valeurs)
      })
      return json(200, r.rows[0].r)
    } catch (e) {
      return json(400, { message: e.message })
    }
  }
  if (url.startsWith('https://discord.com/api/v10/webhooks/')) {
    discordEnvoyes.push({ url, methode: options.method, corps: JSON.parse(options.body) })
    return json(200, {})
  }
  if (url.startsWith('https://discord.com/api/v10/') && fauxDiscord) return fauxDiscord(url, options)
  throw new Error(`fetch inattendu : ${url}`)
}
const discordEnvoyes = []
/** L'API du bot Discord (salons, messages, rôles, membres), branchée par les tests des rôles d'activité */
let fauxDiscord = null

let horloge = 1_000_000
const env = { url: URL_SUPABASE, cleService: 'cle-service', site: SITE, origines: [SITE], maintenant: () => horloge }

async function appel(jeton, corps) {
  const req = new Request(`${URL_SUPABASE}/functions/v1/duel`, {
    method: 'POST',
    headers: jeton ? { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json', Origin: SITE } : { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  })
  const r = await traiter(req, env)
  const texte = await r.text()
  return { statut: r.status, corps: JSON.parse(texte), texte, entetes: r.headers }
}
const admin = (sql, params) => db.query(sql, params)
const etatServeur = async (id) => (await admin('select etat from prive.duels_ia where id = $1', [id])).rows[0].etat

let reussis = 0
async function test(nom, f) {
  try {
    await f()
    reussis++
    console.log(`  ok  ${nom}`)
  } catch (e) {
    console.log(`  ÉCHEC  ${nom}\n        ${e.message}`)
    process.exitCode = 1
  }
}

// Une équipe de 5 cartes possédées pour A et B
async function equiper(joueur) {
  const ids = (await admin("select id from public.cartes where k = 's' and ra = 2 order by random() limit 5")).rows.map((r) => r.id)
  for (const id of ids)
    await admin(`insert into public.exemplaires (proprietaire, carte_id, numero_serie, origine) values ($1, $2, null, 'booster')`, [joueur, id])
  await admin('update public.profils set equipe = $2 where id = $1', [joueur, ids])
  return ids
}

/** Joue une manche ; `bien` : répondre juste (en lisant la réponse dans la base, comme un tricheur ne le peut pas). */
async function manche(jeton, id, carte, bien, delai = 3) {
  const q = await appel(jeton, { action: 'jouer', id, carte })
  assert.equal(q.statut, 200, q.texte)
  const bonne = (await etatServeur(id)).question.bonne
  horloge += delai * 1000
  const choix = bien ? bonne : (bonne + 1) % q.corps.question.options.length
  const r = await appel(jeton, { action: 'repondre', id, choix })
  assert.equal(r.statut, 200, r.texte)
  return { q, r, bonne }
}

console.log('Accès')
await test('sans connexion : refusé', async () => {
  const r = await appel(null, { action: 'debuter', niveau: 1 })
  assert.equal(r.statut, 401)
})
await test('jeton inconnu : refusé', async () => {
  assert.equal((await appel('jeton-faux', { action: 'debuter', niveau: 1 })).statut, 401)
})
await test('les fonctions duel_* sont réservées à la clé de service', async () => {
  for (const sql of [`select public.duel_preparer('${A}', 1)`, `select public.duel_lire(gen_random_uuid(), '${A}')`]) {
    for (const role of ['authenticated', 'anon']) {
      await assert.rejects(
        db.transaction(async (tx) => {
          await tx.exec(`set local role ${role}`)
          await tx.query(sql)
        }),
        /permission denied/,
      )
    }
  }
})
await test("les anciennes fonctions qui croyaient le navigateur n'existent plus", async () => {
  const n = (await admin("select count(*)::int as n from pg_proc where proname in ('debuter_duel', 'terminer_duel')")).rows[0].n
  assert.equal(n, 0)
})

console.log('Préparation')
await test('sans équipe de 5 cartes : refusé', async () => {
  const r = await appel('jeton-A', { action: 'debuter', niveau: 1 })
  assert.equal(r.statut, 409)
  assert.match(r.corps.message, /équipe/)
})
const equipeA = await equiper(A)
await equiper(B)
await test('adversaire au-dessus de son accréditation : refusé', async () => {
  const r = await appel('jeton-A', { action: 'debuter', niveau: 5 })
  assert.equal(r.statut, 409)
  assert.match(r.corps.message, /Accréditation/)
})
await test('adversaire inexistant : refusé', async () => {
  assert.equal((await appel('jeton-A', { action: 'debuter', niveau: 42 })).statut, 400)
})

console.log('Déroulement')
let duel
await test("le duel s'ouvre avec l'équipe enregistrée sur le serveur", async () => {
  const r = await appel('jeton-A', { action: 'debuter', niveau: 1 })
  assert.equal(r.statut, 200, r.texte)
  assert.deepEqual(r.corps.main, equipeA)
  assert.equal(r.corps.cartesIA, 5)
  assert.ok(!('mainIA' in r.corps), "le deck de l'IA reste secret")
  duel = r.corps.id
})
await test("une carte qui n'est pas dans la main est refusée", async () => {
  const r = await appel('jeton-A', { action: 'jouer', id: duel, carte: 'scp-173' })
  assert.equal(r.statut, 400)
})
await test("la question n'envoie ni la bonne réponse ni le choix de l'IA", async () => {
  const r = await appel('jeton-A', { action: 'jouer', id: duel, carte: equipeA[0] })
  assert.equal(r.statut, 200, r.texte)
  // Quatre réponses, ou trois si l'équipe (tirée au hasard) a la synergie Contre-feu (Thaumiel et Keter)
  assert.ok([3, 4].includes(r.corps.question.options.length), r.texte)
  assert.ok(!/"bonne"|"choix"|"carteIA"|"mainIA"/.test(r.texte), r.texte)
})
await test("pas de deuxième question tant qu'on n'a pas répondu", async () => {
  assert.equal((await appel('jeton-A', { action: 'jouer', id: duel, carte: equipeA[1] })).statut, 409)
})
await test('un autre joueur ne peut ni lire ni répondre au duel', async () => {
  assert.equal((await appel('jeton-B', { action: 'repondre', id: duel, choix: 0 })).statut, 404)
})
await test('une bonne réponse inflige des dégâts calculés par le serveur', async () => {
  const bonne = (await etatServeur(duel)).question.bonne
  horloge += 4000
  const r = await appel('jeton-A', { action: 'repondre', id: duel, choix: bonne })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.bonne, bonne)
  assert.equal(r.corps.choix, bonne)
  assert.ok(r.corps.degatsInfliges >= 8)
  assert.equal(r.corps.pvIA, 100 - r.corps.degatsInfliges)
  assert.equal(r.corps.temps, 4)
})
await test('répondre deux fois à la même question : refusé', async () => {
  assert.equal((await appel('jeton-A', { action: 'repondre', id: duel, choix: 0 })).statut, 409)
})
await test('une carte déjà jouée ne revient pas', async () => {
  assert.equal((await appel('jeton-A', { action: 'jouer', id: duel, carte: equipeA[0] })).statut, 400)
})
await test('réponse après le délai : comptée comme temps écoulé', async () => {
  const q = await appel('jeton-A', { action: 'jouer', id: duel, carte: equipeA[1] })
  const bonne = (await etatServeur(duel)).question.bonne
  horloge += 30_000
  const r = await appel('jeton-A', { action: 'repondre', id: duel, choix: bonne })
  assert.equal(r.corps.choix, null)
  assert.equal(r.corps.degatsInfliges, 0)
  // 20 s, ou 12 si la carte adverse est temporelle
  assert.equal(r.corps.temps, q.corps.duree)
})
await test('réponse mal formée : comptée comme temps écoulé', async () => {
  await appel('jeton-A', { action: 'jouer', id: duel, carte: equipeA[2] })
  horloge += 2000
  const r = await appel('jeton-A', { action: 'repondre', id: duel, choix: '1; drop table public.profils' })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.choix, null)
})

console.log('Fin et récompense')
await test("la récompense découle de l'issue calculée par le serveur", async () => {
  // Nouveau duel, toutes les réponses justes et rapides : l'issue dépend des dégâts, pas d'une déclaration
  const avant = Number((await admin('select credits from public.profils where id = $1', [A])).rows[0].credits)
  const d = (await appel('jeton-A', { action: 'debuter', niveau: 1 })).corps
  let r
  for (const carte of d.main) {
    ;({ r } = await manche('jeton-A', d.id, carte, true, 2))
    if (r.corps.fin) break
  }
  const fin = r.corps.fin
  assert.ok(fin, 'le duel se termine')
  const attendu = r.corps.pv > r.corps.pvIA ? 'victoire' : r.corps.pv < r.corps.pvIA ? 'defaite' : 'nul'
  assert.equal(fin.issue, attendu)
  const credits = { victoire: 40 + r.corps.bonnes * 5, nul: 13, defaite: 10 }[attendu]
  assert.equal(fin.credits, credits)
  assert.equal(Number(fin.profil.credits), avant + credits)
  const ligne = (await admin('select fin, issue, bonnes from prive.duels_ia where id = $1', [d.id])).rows[0]
  assert.ok(ligne.fin)
  assert.equal(ligne.issue, attendu)
  assert.equal((await appel('jeton-A', { action: 'jouer', id: d.id, carte: d.main[0] })).statut, 404, 'duel clos')
})
await test('commencer un duel abandonne le précédent, sans gain', async () => {
  const premier = (await appel('jeton-A', { action: 'debuter', niveau: 1 })).corps
  await appel('jeton-A', { action: 'jouer', id: premier.id, carte: premier.main[0] })
  await appel('jeton-A', { action: 'debuter', niveau: 1 })
  assert.equal((await appel('jeton-A', { action: 'repondre', id: premier.id, choix: 0 })).statut, 404)
  const l = (await admin('select issue, credits from prive.duels_ia where id = $1', [premier.id])).rows[0]
  assert.deepEqual(l, { issue: 'defaite', credits: 0 })
})
await test('au-delà de 10 duels récompensés par jour, plus de gains', async () => {
  await admin(`insert into prive.duels_ia (joueur, niveau, debut, fin, credits) select $1, 1, now(), now(), 40 from generate_series(1, 10)`, [B])
  const d = (await appel('jeton-B', { action: 'debuter', niveau: 1 })).corps
  let r
  for (const carte of d.main) {
    ;({ r } = await manche('jeton-B', d.id, carte, true, 2))
    if (r.corps.fin) break
  }
  assert.equal(r.corps.fin.credits, 0)
})
await test('les questions existent aussi en VF', async () => {
  await admin("update public.profils set langue = 'vf' where id = $1", [B])
  const d = (await appel('jeton-B', { action: 'debuter', niveau: 1 })).corps
  const q = await appel('jeton-B', { action: 'jouer', id: d.id, carte: d.main[0] })
  assert.equal(q.statut, 200, q.texte)
  assert.equal((await etatServeur(d.id)).langue, 'vf')
})
await test("CORS : seule l'origine du jeu est autorisée", async () => {
  const r = await traiter(new Request(`${URL_SUPABASE}/functions/v1/duel`, { method: 'OPTIONS', headers: { Origin: 'https://pirate.example' } }), env)
  assert.equal(r.status, 204)
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE)
})

console.log('Brèche de confinement : règles')
const carteTest = (k, atk, def, extra = {}) => ({ id: `t-${k}-${atk}-${def}`, k, nm: 'Test', ra: 1, p: 1, atk, def, ...extra })
const coup = (carte, cible = 0, juste = true) => ({ carte, cible, juste })
const neuf = () => R.campNeuf()
const I = R.INTEGRITE_CELLULE
await test('chaque type a son rôle', async () => {
  assert.deepEqual(
    ['s', 'g', 'c', 'n', 'd', 'f', 'p', 'e', 'l', 'o'].map((k) => R.role({ k })),
    ['attaque', 'attaque', 'attaque', 'attaque', 'attaque', 'defense', 'defense', 'defense', 'fortification', 'protocole'],
  )
  assert.equal(R.role({ k: 'p', id: 'entite:scarlet-king' }), 'attaque', 'les grandes entités font brèche')
})
await test('une brèche frappe la cellule visée, plus fort pour un Keter', async () => {
  const safe = R.resoudre(neuf(), neuf(), coup(carteTest('s', 50, 0, { c: 'safe' }), 1), coup(carteTest('l', 0, 0)))
  const keter = R.resoudre(neuf(), neuf(), coup(carteTest('s', 50, 0, { c: 'keter' }), 1), coup(carteTest('l', 0, 0)))
  assert.equal(safe.ia.cellules[1], I - 45)
  assert.equal(keter.ia.cellules[1], I - 60)
  assert.equal(safe.ia.cellules[0], I, 'les autres cellules ne bougent pas')
})
await test("une mauvaise réponse ne donne que la moitié de l'effet", async () => {
  const r = R.resoudre(neuf(), neuf(), coup(carteTest('s', 40, 0), 0, false), coup(carteTest('l', 0, 0)))
  assert.equal(r.ia.cellules[0], I - 20)
})
await test('une garde absorbe, une FIM riposte avec ce qui reste', async () => {
  const r = R.resoudre(neuf(), neuf(), coup(carteTest('s', 30, 0), 2), coup(carteTest('f', 0, 50), 2))
  assert.equal(r.ia.cellules[2], I, 'garde plus forte que la brèche')
  assert.equal(r.joueur.cellules[2], I - 10, 'riposte : (50 − 30) / 2')
})
await test("le personnel répare la cellule qu'il garde", async () => {
  const camp = { cellules: [30, I, I], ultime: false }
  const r = R.resoudre(neuf(), camp, coup(carteTest('s', 20, 0), 1), coup(carteTest('p', 0, 40), 0))
  assert.equal(r.ia.cellules[0], 40)
})
await test("une FIM reconfine un SCP qu'elle a confiné dans le wiki", async () => {
  const scp = carteTest('s', 99, 0, { c: 'keter', num: 'SCP-682' })
  const fim = carteTest('f', 0, 10, { lie: ['SCP-096', 'SCP-682'] })
  const r = R.resoudre(neuf(), neuf(), coup(scp, 0), coup(fim, 0))
  assert.equal(r.ia.cellules[0], I)
  assert.ok(r.evenements.some((e) => e.type === 'reconfinement'))
})
await test('un Site ouvre une quatrième cellule, pas une cinquième', async () => {
  const r = R.resoudre(neuf(), neuf(), coup(carteTest('l', 0, 50)), coup(carteTest('l', 0, 50)))
  assert.deepEqual(r.joueur.cellules, [I, I, I, 30])
  const plein = { cellules: [10, I, I, I], ultime: false }
  assert.equal(R.resoudre(plein, neuf(), coup(carteTest('l', 0, 50)), coup(carteTest('l', 0, 0))).joueur.cellules.length, 4)
})
await test('un Protocole affaiblit de moitié la carte adverse', async () => {
  const r = R.resoudre(neuf(), neuf(), coup(carteTest('o', 0, 0)), coup(carteTest('s', 40, 0), 0))
  assert.equal(r.joueur.cellules[0], I - 20)
})
await test('une cellule tombée ne se vise plus : la brèche va sur la plus abîmée', async () => {
  const camp = { cellules: [0, 25, 50], ultime: false }
  const r = R.resoudre(neuf(), camp, coup(carteTest('s', 10, 0), 0), coup(carteTest('l', 0, 0)))
  assert.deepEqual(r.ia.cellules.slice(0, 3), [0, 15, 50])
})
await test("l'ultime d'une Mythique ignore la garde, une seule fois", async () => {
  const mythique = carteTest('s', 40, 0, { ra: 5 })
  const r = R.resoudre(neuf(), neuf(), coup(mythique, 0), coup(carteTest('f', 0, 90), 0))
  assert.equal(r.ia.cellules[0], I - 60, '40 × 1,5 sans garde')
  assert.equal(r.joueur.ultime, true)
  const encore = R.resoudre(r.joueur, neuf(), coup(mythique, 0), coup(carteTest('l', 0, 0)))
  assert.equal(encore.ia.cellules[0], I - 40)
})
await test("initiative : juste et en moins de 7 s, le plus rapide l'emporte", async () => {
  assert.equal(R.initiative({ juste: true, temps: 3 }, { juste: true, temps: 5 }), 'joueur')
  assert.equal(R.initiative({ juste: true, temps: 6 }, { juste: true, temps: 2 }), 'ia')
  assert.equal(R.initiative({ juste: true, temps: 9 }, { juste: false, temps: 1 }), null)
})
await test("avec l'initiative, l'IA garde la cellule que le joueur attaque", async () => {
  const scp = carteTest('s', 50, 0)
  const main = [carteTest('f', 0, 60), carteTest('s', 30, 0)]
  const c = R.choisirIA(main, neuf(), neuf(), { carte: scp, cible: 2 }, 1)
  assert.equal(c.carte.k, 'f')
  assert.equal(c.cible, 2)
})

console.log('Brèche de confinement : serveur')
await admin(`update public.profils set langue = 'vo' where id = $1`, [B])
await admin('delete from prive.duels_ia where joueur = $1', [B])
await test("la partie s'ouvre sans montrer la main de l'IA", async () => {
  const r = await appel('jeton-B', { action: 'breche_debuter', niveau: 1 })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.cartesIA, 5)
  assert.deepEqual(r.corps.joueur.cellules, [80, 80, 80])
  assert.ok(!/mainIA/.test(r.texte), r.texte)
})
await test('les actions classiques refusent une Brèche, et inversement', async () => {
  const d = (await appel('jeton-B', { action: 'breche_debuter', niveau: 1 })).corps
  assert.equal((await appel('jeton-B', { action: 'jouer', id: d.id, carte: d.main[0] })).statut, 404)
  const classique = (await appel('jeton-B', { action: 'debuter', niveau: 1 })).corps
  assert.equal((await appel('jeton-B', { action: 'breche_jouer', id: classique.id, carte: classique.main[0] })).statut, 404)
})
await test('une partie complète : la question porte sur sa carte, le serveur résout et récompense', async () => {
  const d = (await appel('jeton-B', { action: 'breche_debuter', niveau: 1 })).corps
  let r
  for (const carte of d.main) {
    const q = await appel('jeton-B', { action: 'breche_jouer', id: d.id, carte, cible: 0 })
    assert.equal(q.statut, 200, q.texte)
    assert.ok(!/"bonne"|"coupIA"|"mainIA"/.test(q.texte), "ni la réponse ni la carte de l'IA")
    const etat = await etatServeur(d.id)
    horloge += 2000
    r = await appel('jeton-B', { action: 'breche_repondre', id: d.id, choix: etat.question.bonne })
    assert.equal(r.statut, 200, r.texte)
    assert.equal(r.corps.choix, r.corps.bonne)
    // Juste en 2 s : l'initiative, sauf si l'IA a été plus rapide
    if (!r.corps.fin && r.corps.initiative === 'joueur') assert.ok(r.corps.revele, "avec l'initiative, la carte de l'IA est montrée")
    if (r.corps.fin) break
  }
  assert.ok(r.corps.fin, 'la partie se termine')
  const j = r.corps.joueur.cellules.reduce((a, b) => a + b, 0)
  const ia = r.corps.ia.cellules.reduce((a, b) => a + b, 0)
  const attendu = r.corps.ia.cellules.every((x) => x <= 0) ? 'victoire' : j > ia ? 'victoire' : j < ia ? 'defaite' : 'nul'
  assert.equal(r.corps.fin.issue, attendu)
  assert.equal((await admin('select bonnes from prive.duels_ia where id = $1', [d.id])).rows[0].bonnes, r.corps.bonnes)
})
await test("avec l'initiative, la carte montrée est bien celle que l'IA joue", async () => {
  for (let essai = 0; essai < 8; essai++) {
    const d = (await appel('jeton-B', { action: 'breche_debuter', niveau: 1 })).corps
    await appel('jeton-B', { action: 'breche_jouer', id: d.id, carte: d.main[0], cible: 0 })
    horloge += 1000
    const r = await appel('jeton-B', { action: 'breche_repondre', id: d.id, choix: (await etatServeur(d.id)).question.bonne })
    if (r.corps.initiative !== 'joueur') continue
    const montre = r.corps.revele.carte
    await appel('jeton-B', { action: 'breche_jouer', id: d.id, carte: d.main[1], cible: 0 })
    horloge += 1000
    const r2 = await appel('jeton-B', { action: 'breche_repondre', id: d.id, choix: 0 })
    assert.equal(r2.corps.coupIA.carte, montre)
    return
  }
  assert.fail("l'initiative n'a jamais été prise en 8 parties")
})

console.log('Reconfinement : effets et règles')
const carteR = (k, atk, def, extra = {}) => ({ id: `r-${k}-${atk}-${def}`, k, nm: 'Test', ra: 1, p: 1, atk, def, ...extra })
await test('les effets viennent du lore : signatures, puis familles de tags', async () => {
  assert.equal(E.effetDe({ id: 'scp-173', t: ['sculpture'] }).alteration, 'clignement')
  assert.equal(E.effetDe({ id: 'scp-x', t: ['humanoid', 'memetic'] }).alteration, 'memetique')
  assert.equal(E.effetDe({ id: 'scp-x', t: ['hostile'] }).force, 1.5)
  assert.equal(E.effetDe({ id: 'scp-x', t: ['humanoid'] }).id, 'aucun')
})
await test('une part sensible des SCP a un effet', async () => {
  const scp = JSON.parse(readFileSync(`${racine}public/data/cards.json`, 'utf8')).cartes.filter((c) => c.k === 's')
  const avec = scp.filter((c) => E.effetDe(c).id !== 'aucun').length
  assert.ok(avec / scp.length > 0.4, `${avec}/${scp.length}`)
})
await test('anomalies et soutiens', async () => {
  assert.equal(RC.nature({ k: 's', id: 'scp-1' }), 'anomalie')
  assert.equal(RC.nature({ k: 'p', id: 'entite:scarlet-king' }), 'anomalie')
  assert.equal(RC.nature({ k: 'f', id: 'fim:x' }), 'soutien')
})
await test('un Protocole neutralise l’effet et divise la brèche', async () => {
  const a = carteR('s', 60, 0, { id: 'scp-x', t: ['hostile'] })
  const sans = RC.preparerReconfinement(a, RC.campReco(), null)
  const avec = RC.preparerReconfinement(a, RC.campReco(), carteR('o', 0, 0))
  assert.equal(RC.degatsAnomalie(a, sans, { reconfinee: false, temps: 5 }), 45)
  assert.equal(RC.degatsAnomalie(a, avec, { reconfinee: false, temps: 5 }), 15)
})
await test('expertise : plus de temps, et l’altération est dissipée', async () => {
  const a = carteR('s', 40, 0, { id: 'scp-x', t: ['temporal'] })
  assert.equal(RC.preparerReconfinement(a, RC.campReco(), null).duree, 12)
  const r = RC.preparerReconfinement(a, RC.campReco(), carteR('p', 0, 30))
  assert.equal(r.duree, 28)
  assert.equal(r.alteree, false)
})
await test('une FIM reconfine d’office un SCP qu’elle a confiné', async () => {
  const a = carteR('s', 40, 0, { id: 'scp-682', num: 'SCP-682' })
  const r = RC.preparerReconfinement(a, RC.campReco(), carteR('f', 0, 30, { lie: ['SCP-682'] }))
  assert.equal(r.auto, 'reussite')
})
await test('SCP-173 frappe plus fort quand on tarde, SCP-682 inflige même reconfiné', async () => {
  const s173 = carteR('s', 50, 0, { id: 'scp-173' })
  const r = RC.preparerReconfinement(s173, RC.campReco(), null)
  assert.ok(RC.degatsAnomalie(s173, r, { reconfinee: false, temps: 18 }) > RC.degatsAnomalie(s173, r, { reconfinee: false, temps: 2 }))
  const s682 = carteR('s', 50, 0, { id: 'scp-682' })
  assert.equal(RC.degatsAnomalie(s682, RC.preparerReconfinement(s682, RC.campReco(), null), { reconfinee: true, temps: 3 }), Math.round(50 * 0.5 * 1.3 * 0.6))
})
await test('SCP-096 : l’avoir regardé triple une brèche', async () => {
  const s096 = carteR('s', 40, 0, { id: 'scp-096' })
  const r = RC.preparerReconfinement(s096, RC.campReco(), null)
  assert.equal(RC.degatsAnomalie(s096, r, { reconfinee: false, temps: 3, regarde: true }), 60)
  assert.equal(RC.degatsAnomalie(s096, r, { reconfinee: false, temps: 3 }), 20)
})
await test('la Manifestation suit la Mythique de l’équipe, sinon le Protocole d’urgence', async () => {
  assert.equal(RC.manifestationDe([carteR('s', 1, 1), { ...carteR('p', 1, 1), id: 'entite:scarlet-king', ra: 5 }]).id, 'chaines')
  assert.equal(RC.manifestationDe([carteR('s', 1, 1)]).id, 'urgence')
  const camps = { joueur: RC.campReco(), ia: RC.campReco() }
  const mains = { joueur: ['a'], ia: ['x', 'y', 'z'] }
  RC.manifester(RC.manifestationDe([{ ...carteR('p', 1, 1), id: 'entite:scarlet-king', ra: 5 }]), 'joueur', camps, mains)
  assert.equal(mains.ia.length, 1, 'deux cartes enchaînées')
  assert.equal(camps.joueur.manifeste, true)
})

await test('SCP-939 imite la bonne réponse, à une lettre près', async () => {
  const options = ['The Sculpture', 'Mr. Baseball', 'Cash or Ash', 'The Squeaky Wheel']
  const echo = E.appliquerEcho(options, 0, [1])
  const imitee = echo.findIndex((o, i) => i !== 0 && o !== options[i])
  assert.ok(imitee > 0 && imitee !== 1, 'une fausse réponse, jamais une retirée, imite la bonne')
  assert.notEqual(echo[imitee], options[0])
  assert.equal(echo[imitee].length, options[0].length)
  assert.equal(echo[0], options[0], 'la bonne réponse ne bouge pas')
})
await test('les propositions pour SCP-001 et les grandes figures ont leur effet', async () => {
  assert.equal(E.effetDe({ id: 'scp-x', t: [], s: 0, k: 's' }).id, 'proposition-001')
  assert.equal(E.effetDe({ id: 'scp-087', t: [] }).alteration, 'obscurite')
  assert.equal(E.effetDe({ id: 'scp-2521', t: [] }).alteration, 'pictogrammes')
})
await test('les Protocoles ont leur pouvoir : IRA-5 reconfine d’office, CODE RED divise par quatre', async () => {
  const a = carteR('s', 60, 0, { id: 'scp-x', t: [] })
  assert.equal(RC.preparerReconfinement(a, RC.campReco(), carteR('o', 0, 0, { id: 'proto:ira-5' })).auto, 'reussite')
  const rouge = RC.preparerReconfinement(a, RC.campReco(), carteR('o', 0, 0, { id: 'proto:code-red' }))
  assert.equal(RC.degatsAnomalie(a, rouge, { reconfinee: false, temps: 3 }), Math.round(60 * 0.5 * 0.25))
  const camps = { joueur: { ...RC.campReco(), poison: 4, integrite: 100 }, ia: { ...RC.campReco(), manifestation: 80 } }
  const ev = []
  RC.appliquerProtocole(carteR('o', 0, 0, { id: 'proto:code-green' }), 'joueur', camps, ev)
  RC.appliquerProtocole(carteR('o', 0, 0, { id: 'proto:110-montauk' }), 'joueur', camps, ev)
  RC.appliquerProtocole(carteR('o', 0, 0, { id: 'proto:ck' }), 'joueur', camps, ev)
  RC.appliquerProtocole(carteR('o', 0, 0, { id: 'proto:patmos' }), 'joueur', camps, ev)
  assert.equal(camps.joueur.poison, 0)
  assert.equal(camps.ia.manifestation, 30)
  assert.equal(camps.joueur.integrite, 125)
  assert.equal(camps.joueur.reconfinementsAuto, 2)
})

console.log('Reconfinement : serveur')
await admin('delete from prive.duels_ia where joueur = $1', [B])
await test('une partie complète, arbitrée et récompensée par le serveur', async () => {
  const d = (await appel('jeton-B', { action: 'reco_debuter', niveau: 1 })).corps
  assert.ok(d.id, JSON.stringify(d))
  assert.equal(d.joueur.integrite, 150)
  assert.equal(d.mainIA.length, 5, 'la main de l’IA est sur la table')
  let fin = null
  let main = d.main
  // Jusqu'à 8 tours : les anomalies reconfinées reviennent en main
  for (let tour = 0; tour < 12 && main.length; tour++) {
    const j = await appel('jeton-B', { action: 'reco_jouer', id: d.id, carte: main[0] })
    assert.equal(j.statut, 200, j.texte)
    assert.ok(j.corps.carteIA, 'la carte de l’IA est montrée')
    let r = j.corps.resultat
    if (j.corps.question) {
      assert.ok(!/"bonne"/.test(j.texte), 'la bonne réponse reste sur le serveur')
      const etat = await etatServeur(d.id)
      assert.ok(!j.corps.question.retirees.includes(etat.question.bonne), 'on ne retire jamais la bonne réponse')
      horloge += 2000
      r = (await appel('jeton-B', { action: 'reco_repondre', id: d.id, choix: etat.question.bonne })).corps
      assert.equal(r.choix, r.bonne)
    }
    assert.ok(r && Array.isArray(r.evenements), JSON.stringify(r))
    if (r.fin) {
      fin = r.fin
      break
    }
    main = r.main
  }
  assert.ok(fin, 'la partie se termine')
  assert.ok(['victoire', 'defaite', 'nul'].includes(fin.issue))
})
await test('une anomalie reconfinée retourne dans la main de son propriétaire', async () => {
  for (let essai = 0; essai < 6; essai++) {
    const d = (await appel('jeton-B', { action: 'reco_debuter', niveau: 1 })).corps
    const j = await appel('jeton-B', { action: 'reco_jouer', id: d.id, carte: d.main[0] })
    if (!j.corps.question) continue
    horloge += 2000
    const r = await appel('jeton-B', { action: 'reco_repondre', id: d.id, choix: (await etatServeur(d.id)).question.bonne })
    assert.ok(r.corps.mainIA.includes(j.corps.carteIA), 'l’anomalie reconfinée est revenue dans la main de l’IA')
    return
  }
  assert.fail('aucune anomalie de l’IA en 6 parties')
})
await test('une réponse retirée par la FIM ne compte pas', async () => {
  // Réponse invalide : comme un temps écoulé
  const d = (await appel('jeton-B', { action: 'reco_debuter', niveau: 1 })).corps
  for (const carte of d.main) {
    const j = await appel('jeton-B', { action: 'reco_jouer', id: d.id, carte })
    if (!j.corps.question) {
      if (j.corps.resultat?.fin) break
      continue
    }
    horloge += 1000
    const r = await appel('jeton-B', { action: 'reco_repondre', id: d.id, choix: 7 })
    assert.equal(r.corps.choix, null)
    return
  }
})
await test('pas de Manifestation avant que la jauge soit pleine', async () => {
  const d = (await appel('jeton-B', { action: 'reco_debuter', niveau: 1 })).corps
  const r = await appel('jeton-B', { action: 'reco_manifester', id: d.id })
  assert.equal(r.statut, 409)
})
await test('la Manifestation se déclenche une fois la jauge pleine', async () => {
  const d = (await appel('jeton-B', { action: 'reco_debuter', niveau: 1 })).corps
  const etat = await etatServeur(d.id)
  etat.joueur.manifestation = 100
  await admin('update prive.duels_ia set etat = $2 where id = $1', [d.id, JSON.stringify(etat)])
  const r = await appel('jeton-B', { action: 'reco_manifester', id: d.id })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.joueur.manifeste, true)
  assert.equal(r.corps.joueur.manifestation, 0)
  assert.equal((await appel('jeton-B', { action: 'reco_manifester', id: d.id })).statut, 409, 'une seule fois')
})

console.log('Duels entre joueurs (Reconfinement)')
const C = '00000000-0000-0000-0000-00000000000c'
await db.exec(`insert into auth.users (id) values ('${C}')`)
JETONS['jeton-C'] = C
await admin(`update public.profils set pseudo = 'Alpha', langue = 'vo' where id = '${A}'`)
await admin(`update public.profils set pseudo = 'Bravo', langue = 'vo' where id = '${B}'`)
await admin(`update public.profils set pseudo = 'Charlie' where id = '${C}'`)
const secretJcj = async (id) => (await admin('select etat from prive.duels_jcj_secret where duel = $1', [id])).rows[0].etat
const ligneJcj = async (id) => (await admin('select statut, etat, issue, classe from public.duels_jcj where id = $1', [id])).rows[0]
const elo = async (j) => (await admin('select elo from public.profils where id = $1', [j])).rows[0].elo
const JETON = { a: 'jeton-A', b: 'jeton-B' }

/**
 * Un tour complet : chacun joue la première carte de sa main, puis répond à son reconfinement s'il en a un
 * (juste ou non). Renvoie la vue du dernier à avoir agi.
 */
async function tourJcj(id, justeA, justeB) {
  const a = (await appel('jeton-A', { action: 'jcj_etat', id })).corps
  if (a.etat.phase === 'fin') return a
  const b = (await appel('jeton-B', { action: 'jcj_etat', id })).corps
  assert.equal((await appel('jeton-A', { action: 'jcj_jouer', id, carte: a.main[0] })).statut, 200)
  let v = (await appel('jeton-B', { action: 'jcj_jouer', id, carte: b.main[0] })).corps
  if (v.etat.phase !== 'question') return v
  const secret = await secretJcj(id)
  horloge += 2000
  for (const [c, juste] of [
    ['a', justeA],
    ['b', justeB],
  ]) {
    const q = v.etat.recos?.[c]?.question
    if (!q) continue
    const bonne = secret.bonnes[c]
    const faux = q.options.map((_, i) => i).find((i) => i !== bonne && !q.retirees.includes(i))
    const r = await appel(JETON[c], { action: 'jcj_repondre', id, choix: juste ? bonne : faux })
    assert.equal(r.statut, 200, r.texte)
    v = r.corps
  }
  return v
}

let jcj
await test('la file classée apparie deux joueurs et ouvre un Reconfinement', async () => {
  const a = await appel('jeton-A', { action: 'jcj_file' })
  assert.equal(a.statut, 200, a.texte)
  assert.equal(a.corps.attente, true)
  const b = await appel('jeton-B', { action: 'jcj_file' })
  assert.equal(b.statut, 200, b.texte)
  jcj = b.corps.duel.id
  assert.equal(b.corps.duel.cote, 'b')
  assert.equal(b.corps.duel.classe, true)
  assert.equal(b.corps.duel.adversaire.pseudo, 'Alpha')
  assert.equal(b.corps.duel.etat.mode, 'reco')
  assert.equal(b.corps.duel.etat.phase, 'choix')
  assert.equal(b.corps.duel.main.length, 5)
  assert.equal(b.corps.duel.etat.camps.a.integrite, 150)
  assert.equal(b.corps.duel.etat.mains.a.length, 5, 'la main adverse est sur la table')
  const a2 = await appel('jeton-A', { action: 'jcj_file' })
  assert.equal(a2.corps.duel.id, jcj, 'A retrouve le duel en relançant la file')
  assert.deepEqual(a2.corps.duel.main, equipeA)
})
await test('un troisième joueur ne peut ni lire ni jouer le duel', async () => {
  assert.equal((await appel('jeton-C', { action: 'jcj_etat', id: jcj })).statut, 404)
  assert.equal((await appel('jeton-C', { action: 'jcj_jouer', id: jcj, carte: equipeA[0] })).statut, 404)
})
await test('la carte choisie reste secrète jusqu’à ce que les deux aient joué ; jamais la bonne réponse', async () => {
  const a = await appel('jeton-A', { action: 'jcj_jouer', id: jcj, carte: equipeA[0] })
  assert.equal(a.corps.etat.phase, 'choix')
  assert.equal(a.corps.etat.choisi.a, true)
  assert.equal(a.corps.maCarte, equipeA[0])
  assert.ok(!JSON.stringify((await ligneJcj(jcj)).etat).includes('"cartes"'), 'rien de révélé tant que B n’a pas joué')
  assert.equal((await appel('jeton-A', { action: 'jcj_jouer', id: jcj, carte: equipeA[1] })).statut, 409, 'une seule carte par tour')
  const mainB = (await appel('jeton-B', { action: 'jcj_etat', id: jcj })).corps.main
  assert.equal((await appel('jeton-B', { action: 'jcj_jouer', id: jcj, carte: 'scp-000' })).statut, 400, 'carte hors de sa main')
  const b = await appel('jeton-B', { action: 'jcj_jouer', id: jcj, carte: mainB[0] })
  assert.deepEqual(b.corps.etat.cartes, { a: equipeA[0], b: mainB[0] }, 'les deux cartes sont révélées ensemble')
  assert.ok(!b.texte.includes('"bonne"'), 'la bonne réponse ne quitte pas le serveur')
  assert.ok(!JSON.stringify((await ligneJcj(jcj)).etat).includes('"bonne"'), "ni l'état diffusé aux joueurs")
  // Deux SCP : chacun reconfine celui de l'autre
  assert.ok(b.corps.etat.recos.a?.question && b.corps.etat.recos.b?.question, JSON.stringify(b.corps.etat.recos))
})
await test('chacun répond à son reconfinement : le serveur corrige et applique les brèches', async () => {
  const secret = await secretJcj(jcj)
  horloge += 2000
  const a = await appel('jeton-A', { action: 'jcj_repondre', id: jcj, choix: secret.bonnes.a })
  assert.equal(a.corps.etat.repondu.a, true)
  assert.equal((await appel('jeton-A', { action: 'jcj_repondre', id: jcj, choix: secret.bonnes.a })).statut, 409, 'une seule réponse')
  const q = a.corps.etat.recos.b.question
  const faux = q.options.map((_, i) => i).find((i) => i !== secret.bonnes.b && !q.retirees.includes(i))
  horloge += 2000
  const b = await appel('jeton-B', { action: 'jcj_repondre', id: jcj, choix: faux })
  const d = b.corps.etat.dernier
  assert.equal(d.reponses.a.choix, d.reponses.a.bonne)
  assert.notEqual(d.reponses.b.choix, d.reponses.b.bonne)
  assert.ok(b.corps.etat.camps.b.integrite < 150, 'la brèche de A a touché B')
  assert.ok(
    d.evenements.some((e) => e.type === 'reconfinement' && e.cote === 'a'),
    'A a reconfiné',
  )
  assert.equal(b.corps.etat.tour, 2)
  assert.equal(b.corps.etat.phase, 'choix')
  assert.ok(b.corps.etat.mains.b.includes(d.cartes.b), 'l’anomalie reconfinée de B est revenue dans sa main')
  assert.ok(b.corps.etat.camps.a.manifestation > 0, 'la bonne réponse de A remplit sa jauge')
})
await test("délai de choix dépassé : la carte est jouée d'office", async () => {
  horloge += 40_000
  const r = await appel('jeton-A', { action: 'jcj_etat', id: jcj })
  assert.ok(r.corps.etat.cartes || r.corps.etat.tour === 3, 'les cartes ont été jouées')
})
await test('délai de réponse dépassé : le reconfinement échoue', async () => {
  const avant = (await ligneJcj(jcj)).etat
  horloge += 40_000
  const r = await appel('jeton-B', { action: 'jcj_etat', id: jcj })
  if (avant.phase === 'question') {
    assert.ok(r.corps.etat.tour > avant.tour || r.corps.etat.phase === 'fin')
    for (const c of ['a', 'b']) if (r.corps.etat.dernier.reponses[c]) assert.equal(r.corps.etat.dernier.reponses[c].choix, null)
  }
})
await test('pas de Manifestation avant que la jauge soit pleine, puis une seule, visible des deux', async () => {
  assert.equal((await appel('jeton-A', { action: 'jcj_manifester', id: jcj })).statut, 409)
  const l = await ligneJcj(jcj)
  if (l.etat.phase !== 'choix') return
  l.etat.camps.a.manifestation = 100
  await admin('update public.duels_jcj set etat = $2 where id = $1', [jcj, JSON.stringify(l.etat)])
  const r = await appel('jeton-A', { action: 'jcj_manifester', id: jcj })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.etat.camps.a.manifeste, true)
  assert.equal(r.corps.etat.manifestee.cote, 'a')
  assert.equal((await appel('jeton-B', { action: 'jcj_etat', id: jcj })).corps.etat.manifestee.n, 1)
  assert.equal((await appel('jeton-A', { action: 'jcj_manifester', id: jcj })).statut, 409, 'une seule fois')
})
await test("fin du duel : l'issue vient des Sites, Elo et gains appliqués", async () => {
  const [eloA, eloB] = [await elo(A), await elo(B)]
  let r
  for (let i = 0; i < 14 && r?.etat.phase !== 'fin'; i++) r = await tourJcj(jcj, true, false)
  assert.equal(r.etat.phase, 'fin')
  const attendu = r.etat.camps.a.integrite > r.etat.camps.b.integrite ? 'a' : r.etat.camps.a.integrite < r.etat.camps.b.integrite ? 'b' : 'nul'
  assert.equal(r.etat.fin.issue, attendu)
  const l = await ligneJcj(jcj)
  assert.equal(l.statut, 'termine')
  assert.equal(l.issue, attendu)
  if (attendu === 'a') {
    assert.equal(await elo(A), eloA + 16)
    assert.equal(await elo(B), eloB - 16)
  }
  const a = (await appel('jeton-A', { action: 'jcj_etat', id: jcj })).corps
  assert.ok(a.gains, 'les gains sont enregistrés')
  assert.equal((await appel('jeton-A', { action: 'jcj_jouer', id: jcj, carte: equipeA[4] })).corps.statut, 'termine', 'plus rien ne se joue')
})
await test("abandonner donne la victoire à l'adversaire", async () => {
  await appel('jeton-A', { action: 'jcj_file' })
  const id = (await appel('jeton-B', { action: 'jcj_file' })).corps.duel.id
  const r = await appel('jeton-B', { action: 'jcj_abandonner', id })
  assert.equal(r.corps.etat.fin.issue, 'a')
  assert.equal(r.corps.etat.fin.abandon, 'b')
  assert.equal((await ligneJcj(id)).statut, 'termine')
})
await test('défi amical entre amis : sans Elo', async () => {
  await admin(`insert into prive.amities (de, vers, statut) values ('${A}', '${B}', 'ami')`)
  assert.equal((await appel('jeton-A', { action: 'jcj_defier', pseudo: 'Charlie' })).statut, 409, 'pas ami avec Charlie')
  const { id } = (await appel('jeton-A', { action: 'jcj_defier', pseudo: 'Bravo' })).corps
  const r = await appel('jeton-B', { action: 'jcj_repondre_defi', id, accepter: true })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.duel.classe, false)
  assert.equal(r.corps.duel.etat.mode, 'reco')
  const [eloA, eloB] = [await elo(A), await elo(B)]
  let fin
  for (let i = 0; i < 14 && !fin?.etat.fin; i++) fin = await tourJcj(id, true, false)
  assert.equal(fin.etat.phase, 'fin')
  assert.deepEqual([await elo(A), await elo(B)], [eloA, eloB])
  const g = (await appel('jeton-B', { action: 'jcj_etat', id })).corps.gains
  assert.deepEqual([g.credits, g.elo, g.xp], [0, 0, 15])
})
await test('défi refusé : annulé', async () => {
  const { id } = (await appel('jeton-A', { action: 'jcj_defier', pseudo: 'Bravo' })).corps
  assert.equal((await appel('jeton-B', { action: 'jcj_repondre_defi', id, accepter: false })).corps.refuse, true)
  assert.equal((await ligneJcj(id)).statut, 'annule')
})
await test('un duel classique commencé avant le Reconfinement se termine avec ses règles', async () => {
  const { etatInitial } = await import('./.cache/jcj.mjs')
  const prep = {
    id: null,
    joueurA: A,
    joueurB: B,
    classe: false,
    equipeA,
    equipeB: (await appel('jeton-B', { action: 'jcj_file' })).corps.duel?.main ?? equipeA,
    langue: 'vo',
  }
  await appel('jeton-B', { action: 'jcj_quitter' })
  await appel('jeton-A', { action: 'jcj_quitter' })
  const { etat, secret } = etatInitial({ ...prep, equipeB: equipeA }, horloge)
  const id = (
    await admin(`insert into public.duels_jcj (joueur_a, joueur_b, classe, statut, etat, version) values ($1, $2, false, 'en_cours', $3, 1) returning id`, [
      A,
      B,
      JSON.stringify(etat),
    ])
  ).rows[0].id
  await admin('insert into prive.duels_jcj_secret (duel, etat) values ($1, $2)', [id, JSON.stringify(secret)])
  const r = await appel('jeton-A', { action: 'jcj_jouer', id, carte: equipeA[0] })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.etat.choisi.a, true)
  assert.ok(!r.corps.etat.mode, 'toujours un duel classique')
  await appel('jeton-A', { action: 'jcj_abandonner', id })
})
await test('deux joueurs qui ouvrent le même duel en préparation au même instant : aucune erreur', async () => {
  const id = (await admin(`insert into public.duels_jcj (joueur_a, joueur_b, classe, statut) values ($1, $2, false, 'preparation') returning id`, [A, B]))
    .rows[0].id
  const [a, b] = await Promise.all([appel('jeton-A', { action: 'jcj_etat', id }), appel('jeton-B', { action: 'jcj_etat', id })])
  assert.equal(a.statut, 200, a.texte)
  assert.equal(b.statut, 200, b.texte)
  assert.equal(a.corps.etat.phase, 'choix')
  assert.equal(b.corps.etat.phase, 'choix')
  assert.deepEqual(a.corps.etat.camps, b.corps.etat.camps)
  await appel('jeton-A', { action: 'jcj_abandonner', id })
})
await test('quitter la file', async () => {
  await appel('jeton-A', { action: 'jcj_file' })
  assert.equal((await appel('jeton-A', { action: 'jcj_quitter' })).corps.ok, true)
  assert.equal((await admin('select count(*)::int as n from prive.file_jcj')).rows[0].n, 0)
})

console.log('Épreuve de la semaine')
const tentative = async (joueur) => (await admin('select * from prive.epreuves where joueur = $1', [joueur])).rows[0]
await test('les fonctions epreuve_* sont réservées à la clé de service', async () => {
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec('set local role authenticated')
      await tx.query(`select public.epreuve_preparer('${A}')`)
    }),
  )
})
await test('mêmes questions pour tous, dans le même ordre', async () => {
  const a = await appel('jeton-A', { action: 'epreuve_debuter' })
  const b = await appel('jeton-B', { action: 'epreuve_debuter' })
  assert.equal(a.statut, 200, a.texte)
  assert.equal(b.statut, 200, b.texte)
  assert.deepEqual(a.corps, { index: 0, total: 10, score: 0, bonnes: 0, termine: false })
  const [ea, eb] = [(await tentative(A)).etat, (await tentative(B)).etat]
  assert.equal(ea.questions.length, 10)
  // Mêmes sujets et mêmes réponses, mais rangées dans un ordre propre à chacun
  assert.deepEqual(
    ea.questions.map((q) => [q.sujet, q.intitule, q.options[q.bonne], [...q.options].sort()]),
    eb.questions.map((q) => [q.sujet, q.intitule, q.options[q.bonne], [...q.options].sort()]),
  )
  assert.ok(
    ea.questions.some((q, i) => q.options.join() !== eb.questions[i].options.join()),
    'l’ordre des réponses diffère d’un agent à l’autre',
  )
  assert.equal(new Set(ea.questions.map((q) => q.sujet)).size, 10, 'dix sujets différents')
  // Recommencer ne retire pas de nouvelles questions
  await appel('jeton-A', { action: 'epreuve_debuter' })
  assert.deepEqual((await tentative(A)).etat.questions, ea.questions)
})
await test('la question ne livre pas sa réponse ; points selon la vitesse', async () => {
  const q = await appel('jeton-A', { action: 'epreuve_question' })
  assert.equal(q.statut, 200, q.texte)
  assert.ok(!q.texte.includes('"bonne"'))
  assert.equal(q.corps.question.options.length, 4)
  const bonne = (await tentative(A)).etat.questions[0].bonne
  horloge += 4000
  const ok = await appel('jeton-A', { action: 'epreuve_repondre', choix: bonne })
  assert.equal(ok.statut, 200, ok.texte)
  assert.equal(ok.corps.points, 100 + Math.round(50 * (1 - 4 / 20)))
  assert.equal(ok.corps.index, 1)
  // Répondre deux fois à la même question : refusé
  assert.equal((await appel('jeton-A', { action: 'epreuve_repondre', choix: bonne })).statut, 409)
})
await test('revenir sur une question affichée garde son chronomètre ; partir trop longtemps la perd', async () => {
  await appel('jeton-A', { action: 'epreuve_question' })
  horloge += 5000
  const encore = await appel('jeton-A', { action: 'epreuve_question' })
  assert.equal(encore.corps.index, 1)
  assert.equal(Math.round(encore.corps.ecoule), 5)
  horloge += 60_000
  const suite = await appel('jeton-A', { action: 'epreuve_question' })
  assert.equal(suite.corps.manquee, true)
  assert.equal(suite.corps.index, 2)
})
await test('dix réponses : terminée, une seule tentative par semaine', async () => {
  for (let i = 2; i < 10; i++) {
    if (i > 2) await appel('jeton-A', { action: 'epreuve_question' })
    const bonne = (await tentative(A)).etat.questions[i].bonne
    horloge += 2000
    const r = await appel('jeton-A', { action: 'epreuve_repondre', choix: i % 2 ? bonne : (bonne + 1) % 4 })
    assert.equal(r.statut, 200, r.texte)
  }
  const t = await tentative(A)
  assert.equal(t.termine, true)
  assert.equal(t.bonnes, 1 + 4)
  assert.equal(
    t.score,
    t.etat.reponses.reduce((s, r) => s + r.points, 0),
  )
  assert.equal((await appel('jeton-A', { action: 'epreuve_debuter' })).statut, 409)
  assert.equal((await appel('jeton-A', { action: 'epreuve_question' })).statut, 409)
})

console.log('Discord : grades et commandes')
const paireDiscord = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])
env.discordClePublique = Buffer.from(await crypto.subtle.exportKey('raw', paireDiscord.publicKey)).toString('hex')
async function interaction(corps, { signer = true } = {}) {
  const texte = JSON.stringify(corps)
  const horodatage = String(Math.floor(horloge / 1000))
  const signature = signer
    ? Buffer.from(await crypto.subtle.sign('Ed25519', paireDiscord.privateKey, new TextEncoder().encode(horodatage + texte))).toString('hex')
    : '00'.repeat(64)
  const req = new Request(`${URL_SUPABASE}/functions/v1/duel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Signature-Ed25519': signature, 'X-Signature-Timestamp': horodatage },
    body: texte,
  })
  const r = await traiter(req, env)
  const t = await r.text()
  return { statut: r.status, texte: t, corps: t.startsWith('{') ? JSON.parse(t) : null }
}
await test('interaction mal signée : refusée', async () => {
  assert.equal((await interaction({ type: 1 }, { signer: false })).statut, 401)
})
await test('PING signé : PONG', async () => {
  const r = await interaction({ type: 1 })
  assert.equal(r.statut, 200, r.texte)
  assert.deepEqual(r.corps, { type: 1 })
})
await test('/carte : la fiche part directement quand elle est prête, sans mention', async () => {
  discordEnvoyes.length = 0
  const r = await interaction({ type: 2, token: 'jeton-interaction', data: { name: 'carte', options: [{ name: 'nom', value: '2747' }] } })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.type, 4)
  assert.equal(discordEnvoyes.length, 0)
  assert.deepEqual(r.corps.data.allowed_mentions, { parse: [] })
  assert.ok(r.corps.data.embeds[0].title.startsWith('SCP-2747'), r.corps.data.embeds[0].title)
})
await test('/carte trop lente : « réfléchit », puis le message est complété', async () => {
  env.discordDiffere = true
  discordEnvoyes.length = 0
  const r = await interaction({ type: 2, token: 'jeton-interaction', data: { name: 'carte', options: [{ name: 'nom', value: '173' }] } })
  delete env.discordDiffere
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.type, 5)
  assert.equal(discordEnvoyes.length, 1)
  const envoi = discordEnvoyes[0]
  assert.equal(envoi.methode, 'PATCH')
  assert.ok(envoi.url.endsWith('/jeton-interaction/messages/@original'), envoi.url)
  assert.deepEqual(envoi.corps.allowed_mentions, { parse: [] })
  assert.ok(JSON.stringify(envoi.corps).includes('173'), JSON.stringify(envoi.corps).slice(0, 200))
})
await test('/profil et /podium répondent même sans résultat', async () => {
  for (const data of [{ name: 'profil', options: [{ name: 'pseudo', value: 'personne-de-ce-nom' }] }, { name: 'podium' }]) {
    const r = await interaction({ type: 2, token: 't2', data })
    assert.equal(r.corps.type, 4, r.texte)
    assert.ok(r.corps.data.content || r.corps.data.embeds?.length, r.texte)
  }
})
await test('grade : un agent sans Discord lié n’appelle pas Discord', async () => {
  const r = await appel('jeton-A', { action: 'discord_grade' })
  assert.equal(r.statut, 200, r.texte)
  assert.equal(r.corps.lie, false)
})
await test('commandes : réservées au créateur', async () => {
  assert.equal((await appel('jeton-A', { action: 'discord_commandes' })).statut, 403)
})

console.log('Discord : rôles d’activité')
{
  const G = '1569271113001865256'
  const VOIR = String(1 << 10)
  const ROLES = [
    { id: 'r-habitue', name: '⟨💬⟩Habitué' },
    { id: 'r-pilier', name: '⟨🔥⟩Pilier' },
    { id: 'r-veteran', name: '⟨🏛️⟩Vétéran' },
    { id: 'r-legende', name: '⟨💎⟩Légende' },
    { id: 'r-autre', name: 'Pionnier' },
  ]
  // Des identifiants de messages croissants, comme les snowflakes de Discord
  let prochainId = 1000n
  const messages = { '11': [], '14': [] }
  let t0 = Date.parse('2026-12-01T10:00:00Z')
  function poster(salon, auteur, ecartSecondes, extra = {}) {
    t0 += ecartSecondes * 1000
    const id = String(prochainId++)
    messages[salon].push({ id, timestamp: new Date(t0).toISOString(), type: 0, author: { id: auteur }, ...extra })
  }
  const membres = { '111': { roles: ['r-autre'] }, '222': { roles: [] } }
  const lus = []
  const patchs = []
  fauxDiscord = async (url, options) => {
    assert.equal(new Headers(options.headers).get('Authorization'), 'Bot jeton-bot')
    const chemin = url.replace('https://discord.com/api/v10', '')
    const dernier = (s) => messages[s].at(-1)?.id ?? null
    if (chemin === `/guilds/${G}/channels`)
      return json(200, [
        { id: '11', type: 0, last_message_id: dernier('11'), permission_overwrites: [] },
        // Salon privé : jamais lu
        { id: '12', type: 0, last_message_id: '999999', permission_overwrites: [{ id: G, type: 0, deny: VOIR }] },
        { id: '13', type: 15, permission_overwrites: [] },
      ])
    if (chemin === `/guilds/${G}/threads/active`) return json(200, { threads: [{ id: '14', type: 11, parent_id: '13', last_message_id: dernier('14') }] })
    if (chemin === `/guilds/${G}/roles`) return json(200, ROLES)
    const m = chemin.match(/^\/channels\/(\d+)\/messages\?after=(\d+)&limit=100$/)
    if (m) {
      assert.ok(messages[m[1]], `salon lu sans être public : ${m[1]}`)
      lus.push(m[1])
      // Comme Discord : les 100 messages qui suivent « after », du plus récent au plus ancien
      return json(200, messages[m[1]].filter((x) => BigInt(x.id) > BigInt(m[2])).slice(0, 100).reverse())
    }
    const mm = chemin.match(/^\/guilds\/\d+\/members\/(\d+)$/)
    if (mm) {
      if (!membres[mm[1]]) return json(404, { message: 'Unknown Member' })
      if (options.method === 'PATCH') {
        const corps = JSON.parse(options.body)
        patchs.push({ id: mm[1], roles: corps.roles })
        membres[mm[1]].roles = corps.roles
        return json(200, membres[mm[1]])
      }
      return json(200, membres[mm[1]])
    }
    throw new Error(`appel Discord inattendu : ${chemin}`)
  }
  env.discord = 'jeton-bot'
  const passage = () => appel(null, { action: 'discord_activite' })
  const rouvrir = () => admin("update prive.discord_activite_tour set le = now() - interval '1 hour'")
  const compte = async (id) => (await admin('select messages, palier from prive.discord_activite where discord_id = $1', [id])).rows[0]

  // 111 : 120 messages espacés (sur deux pages), 222 : 5 messages en rafale (1 seul compte), un bot, un webhook, un message système
  for (let i = 0; i < 120; i++) poster('11', '111', 40)
  for (let i = 0; i < 5; i++) poster('11', '222', 2)
  poster('11', '444', 60, { author: { id: '444', bot: true } })
  poster('11', '222', 60, { webhook_id: 'w' })
  poster('11', '222', 60, { type: 7 })
  // Un post de forum : 333 n'est plus sur le serveur
  for (let i = 0; i < 60; i++) poster('14', '333', 40)

  await test('premier passage : messages comptés, anti-flood, salons privés jamais lus', async () => {
    const r = await passage()
    assert.equal(r.statut, 200, r.texte)
    assert.equal(r.corps.messages, 188)
    assert.deepEqual(await compte('111'), { messages: 120, palier: 1 })
    assert.equal((await compte('222')).messages, 1)
    assert.equal(await compte('444'), undefined)
    assert.ok(!lus.includes('12'))
  })
  await test('le rôle du palier est posé, les autres rôles du membre sont gardés', async () => {
    assert.deepEqual(patchs, [{ id: '111', roles: ['r-autre', 'r-habitue'] }])
    // 333 a quitté le serveur : palier noté sans appel PATCH
    assert.deepEqual(await compte('333'), { messages: 60, palier: 1 })
  })
  await test('deux passages ne se chevauchent pas', async () => {
    const r = await passage()
    assert.ok(r.corps.ignore, r.texte)
  })
  await test('passage suivant : seuls les nouveaux messages comptent, le rôle monte d’un palier', async () => {
    await rouvrir()
    lus.length = 0
    patchs.length = 0
    for (let i = 0; i < 200; i++) poster('11', '111', 31)
    const r = await passage()
    assert.equal(r.statut, 200, r.texte)
    assert.equal(r.corps.messages, 200)
    // Deux pages pleines puis une vide ; le post du forum, sans nouveau message, n'est pas relu
    assert.deepEqual(lus, ['11', '11', '11'])
    assert.deepEqual(await compte('111'), { messages: 320, palier: 2 })
    assert.deepEqual(patchs, [{ id: '111', roles: ['r-autre', 'r-pilier'] }])
  })
  await test('sans nouveau message : aucun appel aux messages ni aux rôles', async () => {
    await rouvrir()
    lus.length = 0
    patchs.length = 0
    const r = await passage()
    assert.equal(r.corps.messages, 0)
    assert.deepEqual(lus, [])
    assert.deepEqual(patchs, [])
  })
  await test('/activite : messages, rang et prochain rôle', async () => {
    const r = await interaction({ type: 2, token: 't3', member: { user: { id: '111' } }, data: { name: 'activite' } })
    assert.equal(r.corps.type, 4, r.texte)
    const champs = Object.fromEntries(r.corps.data.embeds[0].fields.map((f) => [f.name, f.value]))
    assert.equal(champs['Messages comptés'], '320')
    assert.equal(champs['Rang'], '1 sur 3')
    assert.equal(champs['Rôle'], 'Pilier')
    assert.match(champs['Prochain rôle'], /^Vétéran dans 680 messages$/)
    const autre = await interaction({ type: 2, token: 't4', member: { user: { id: '111' } }, data: { name: 'activite', options: [{ name: 'membre', value: 'inconnu' }] } })
    assert.match(autre.corps.data.content, /aucun message compté/)
  })
  await test('les fonctions des rôles d’activité sont réservées à la clé de service', async () => {
    for (const f of ['discord_activite_debut()', "discord_activite_lire('111')"]) {
      await assert.rejects(
        db.transaction(async (tx) => {
          await tx.exec('set local role authenticated')
          return tx.query(`select public.${f}`)
        }),
        /permission denied/,
      )
    }
  })
  delete env.discord
  fauxDiscord = null
}

console.log(`\n${reussis} tests réussis${process.exitCode ? ', des échecs' : ''}.`)
