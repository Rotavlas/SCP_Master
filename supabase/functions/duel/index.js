// Généré par outils/construire_duel.mjs : ne pas modifier à la main.

// src/engine/duel.ts
var INTEGRITE_MAX = 100;
var DUREE_QUESTION = 20;
var MANCHES = 5;
var ADVERSAIRES = [
  { niveau: 1, nom: "D-9341", titre: "Personnel de Classe D", precision: 0.45, poids: [0.8, 0.2, 0, 0, 0], vitesse: [8, 18], gain: 40, xp: 40, accreditation: 0 },
  { niveau: 2, nom: "Agent Lambert", titre: "Force d'intervention mobile Epsilon-11", precision: 0.6, poids: [0.45, 0.4, 0.15, 0, 0], vitesse: [6, 15], gain: 60, xp: 60, accreditation: 1 },
  { niveau: 3, nom: "Dr Valois", titre: "Chercheur principal, Site-19", precision: 0.72, poids: [0.15, 0.45, 0.3, 0.1, 0], vitesse: [5, 13], gain: 85, xp: 90, accreditation: 2 },
  { niveau: 4, nom: "Directrice Okafor", titre: "Directrice du Site-17", precision: 0.82, poids: [0, 0.3, 0.4, 0.25, 0.05], vitesse: [4, 11], gain: 120, xp: 130, accreditation: 3 },
  { niveau: 5, nom: "O5-\u2588", titre: "Conseil O5", precision: 0.9, poids: [0, 0, 0.35, 0.45, 0.2], vitesse: [3, 9], gain: 180, xp: 200, accreditation: 4 }
];
function deckAdversaire(base2, adversaire) {
  const deck = [];
  while (deck.length < MANCHES) {
    let x = Math.random();
    let rarete = 0;
    while (rarete < 4 && (x -= adversaire.poids[rarete]) >= 0) rarete++;
    const carte = base2.auHasard(rarete);
    if (!deck.some((c) => c.id === carte.id)) deck.push(carte);
  }
  return deck;
}
function reponseAdversaire(adversaire, question2) {
  const precision = Math.max(0.2, adversaire.precision - question2.difficulte * 0.08);
  const [min, max] = adversaire.vitesse;
  const temps = Math.min(DUREE_QUESTION - 0.5, min + Math.random() * (max - min));
  if (Math.random() < precision) return { choix: question2.bonne, temps };
  const mauvaises = question2.options.map((_, i) => i).filter((i) => i !== question2.bonne);
  return { choix: mauvaises[Math.floor(Math.random() * mauvaises.length)], temps };
}
function degats(attaquant, defenseur, temps, plusRapide) {
  const base2 = attaquant.atk * 0.8 - defenseur.def * 0.32;
  const vitesse = temps < DUREE_QUESTION / 3 ? 1.25 : 1;
  const course = plusRapide ? 1.15 : 1;
  return Math.max(8, Math.round(base2 * vitesse * course));
}

// src/engine/effets.ts
var DUREE_TEMPORELLE = 12;
var FAMILLES = [
  {
    tags: ["antimemetic"],
    effet: {
      id: "antimemetique",
      nom: "Antim\xE9m\xE9tique",
      icone: "\u25CC",
      texte: "La question s\u2019efface de votre m\xE9moire au bout de 3 secondes.",
      alteration: "antimemetique"
    }
  },
  {
    tags: ["memetic", "cognitohazard", "infohazard", "mind-affecting", "compulsion", "memory-affecting"],
    effet: { id: "memetique", nom: "M\xE9m\xE9tique", icone: "\u224B", texte: "Les r\xE9ponses se brouillent sous vos yeux.", alteration: "memetique" }
  },
  {
    tags: ["temporal", "loop", "predictive"],
    effet: { id: "temporel", nom: "Temporel", icone: "\u29D7", texte: `Le temps file : ${DUREE_TEMPORELLE} secondes pour r\xE9pondre.`, alteration: "temporel" }
  },
  {
    tags: ["reality-bending", "probability", "ectoentropic"],
    effet: {
      id: "realite",
      nom: "Alt\xE9ration de la r\xE9alit\xE9",
      icone: "\u27C1",
      texte: "La r\xE9alit\xE9 vacille : deux r\xE9ponses \xE9changent leur place.",
      alteration: "realite"
    }
  },
  {
    tags: ["teleportation", "portal", "spatial", "extradimensional"],
    effet: { id: "spatial", nom: "Spatial", icone: "\u2927", texte: "Les r\xE9ponses se t\xE9l\xE9portent pendant que vous lisez.", alteration: "spatial" }
  },
  {
    tags: ["contagion", "biohazard", "parasitic", "self-replicating", "airborne", "transmission"],
    effet: { id: "contagion", nom: "Contagion", icone: "\u2623", texte: "En cas de br\xE8che, le Site perd 4 points \xE0 chaque tour suivant.", poison: 4 }
  },
  {
    tags: ["hostile", "predatory", "k-class-scenario", "weapon"],
    effet: { id: "hostile", nom: "Hostile", icone: "\u2694", texte: "Sa br\xE8che frappe une fois et demie plus fort.", force: 1.5 }
  },
  {
    tags: ["self-repairing", "indestructible", "adaptive", "regeneration", "reanimation"],
    effet: { id: "tenace", nom: "Indestructible", icone: "\u26CA", texte: "M\xEAme reconfin\xE9e, elle inflige 40 % de ses d\xE9g\xE2ts.", tenace: 0.4 }
  },
  {
    tags: ["visual", "light", "observational", "hallucination"],
    effet: { id: "visuel", nom: "Visuel", icone: "\u273A", texte: "Des \xE9clairs aveuglants traversent la question.", alteration: "visuel" }
  },
  {
    tags: ["auditory", "acoustic", "musical", "audio"],
    effet: { id: "sonore", nom: "Sonore", icone: "\u266A", texte: "Un son insoutenable fait trembler la question.", alteration: "sonore" }
  }
];
var SIGNATURES = {
  "scp-173": {
    id: "scp-173",
    nom: "Ne clignez pas",
    icone: "\u25C9",
    texte: "L\u2019\xE9cran se ferme par instants. Plus vous tardez \xE0 r\xE9pondre, plus il frappe fort.",
    alteration: "clignement",
    special: "lent"
  },
  "scp-096": {
    id: "scp-096",
    nom: "Ne regardez pas",
    icone: "\u25D0",
    texte: "Son image est voil\xE9e. La regarder aide \xE0 r\xE9pondre, mais une erreur apr\xE8s l\u2019avoir vu triple ses d\xE9g\xE2ts.",
    alteration: "visage",
    special: "visage"
  },
  "scp-682": { id: "scp-682", nom: "Adaptation", icone: "\u26CA", texte: "Il s\u2019adapte : m\xEAme reconfin\xE9, il inflige 60 % de ses d\xE9g\xE2ts.", force: 1.3, tenace: 0.6 },
  "scp-055": {
    id: "scp-055",
    nom: "Ce que ce n\u2019est pas",
    icone: "\u25CC",
    texte: "Il est antim\xE9m\xE9tique : l\u2019intitul\xE9 de la question n\u2019appara\xEEt jamais.",
    alteration: "effacement"
  },
  "scp-106": { id: "scp-106", nom: "Dimension de poche", icone: "\u25FC", texte: "En cas de br\xE8che, il emporte une carte de la main adverse.", special: "poche" },
  "scp-049": { id: "scp-049", nom: "Le rem\xE8de", icone: "\u271A", texte: "En cas de br\xE8che, il \xAB soigne \xBB : votre Site regagne 15 points.", special: "remede" },
  "scp-999": {
    id: "scp-999",
    nom: "Chatouilles",
    icone: "\u2665",
    texte: "Inoffensif : il ne fait aucun d\xE9g\xE2t, mais votre Site regagne 20 points.",
    special: "inoffensif"
  },
  "scp-3000": {
    id: "scp-3000",
    nom: "Anantashesha",
    icone: "\u25CC",
    texte: "Elle d\xE9vore la m\xE9moire : la question s\u2019efface au bout de 3 secondes, et sa br\xE8che frappe fort.",
    alteration: "antimemetique",
    force: 1.6
  },
  "scp-939": {
    id: "scp-939",
    nom: "Mille voix",
    icone: "\u275D",
    texte: "Elle imite : une des fausses r\xE9ponses copie presque la bonne, \xE0 une lettre pr\xE8s.",
    alteration: "echo"
  },
  "scp-3008": {
    id: "scp-3008",
    nom: "Magasin infini",
    icone: "\u2927",
    texte: "Les r\xE9ponses se perdent dans les rayons ; m\xEAme reconfin\xE9, il garde 30 % de sa br\xE8che.",
    alteration: "spatial",
    tenace: 0.3
  },
  "scp-087": {
    id: "scp-087",
    nom: "L\u2019escalier",
    icone: "\u25D1",
    texte: "Le noir complet : on ne lit la question qu\u2019\xE0 la lueur de sa lampe (la souris, le doigt).",
    alteration: "obscurite"
  },
  "scp-2521": {
    id: "scp-2521",
    nom: "\u25CF\u25CF|\u25CF\u25CF\u25CF\u25CF\u25CF|\u25CF\u25CF|\u25CF",
    icone: "\u25CF",
    texte: "Il prend tout ce qu\u2019on \xE9crit sur lui : l\u2019intitul\xE9 de la question devient des points.",
    alteration: "pictogrammes"
  },
  "scp-1471": {
    id: "scp-1471",
    nom: "MalO",
    icone: "\u25E7",
    texte: "Elle appara\xEEt du coin de l\u2019\u0153il : des \xE9clairs traversent la question.",
    alteration: "visuel",
    force: 1.2
  },
  "scp-035": {
    id: "scp-035",
    nom: "Masque possessif",
    icone: "\u260D",
    texte: "Il poss\xE8de : les r\xE9ponses se brouillent, et m\xEAme reconfin\xE9 il inflige 50 %.",
    alteration: "memetique",
    tenace: 0.5
  },
  "scp-2747": {
    id: "scp-2747",
    nom: "Anafabula",
    icone: "\xB6",
    texte: "Elle efface la page qui la raconte : l\u2019intitul\xE9 de la question dispara\xEEt.",
    alteration: "effacement"
  },
  "entite:scarlet-king": { id: "scarlet-king", nom: "Le Roi \xE9carlate", icone: "\u265B", texte: "Ses cha\xEEnes frappent deux fois plus fort.", force: 2 }
};
var SANS_EFFET = { id: "aucun", nom: "Sans effet notable", icone: "\xB7", texte: "Elle ne compte que sur sa Menace." };
var PROPOSITION_001 = {
  id: "proposition-001",
  nom: "Proposition 001",
  icone: "\u2736",
  texte: "Une v\xE9rit\xE9 fondatrice : la r\xE9alit\xE9 vacille, et sa br\xE8che frappe plus fort.",
  alteration: "realite",
  force: 1.4
};
function effetDe(c) {
  const signature = SIGNATURES[c.id];
  if (signature) return signature;
  if (c.s === 0 && (c.k ?? "s") === "s") return PROPOSITION_001;
  const tags = new Set(c.t ?? []);
  return FAMILLES.find((f) => f.tags.some((t) => tags.has(t)))?.effet ?? SANS_EFFET;
}
function imiter(texte2) {
  const mots = texte2.split(" ");
  let i = 0;
  mots.forEach((m2, k) => {
    if (m2.length > mots[i].length) i = k;
  });
  const m = mots[i];
  if (m.length >= 4) {
    const j = 1 + Math.floor(Math.random() * (m.length - 3));
    mots[i] = m.slice(0, j) + m[j + 1] + m[j] + m.slice(j + 2);
  } else mots[i] = m + m.slice(-1);
  const copie = mots.join(" ");
  return copie === texte2 ? `${texte2} ` : copie;
}
function appliquerEcho(options, bonne, retirees = []) {
  const candidates = options.map((_, i) => i).filter((i) => i !== bonne && !retirees.includes(i));
  if (!candidates.length) return options;
  const cible2 = candidates[Math.floor(Math.random() * candidates.length)];
  return options.map((o, i) => i === cible2 ? imiter(options[bonne]) : o);
}

// src/data/catalogue.ts
var RARETES = [
  { nom: "Commune", couleur: "#9aa3a8" },
  { nom: "Peu commune", couleur: "#5fbf7f" },
  { nom: "Rare", couleur: "#4a9dff" },
  { nom: "\xC9pique", couleur: "#b26bff" },
  { nom: "L\xE9gendaire", couleur: "#f4b740" },
  { nom: "Mythique", couleur: "#ff3b5c" }
];
var CLASSES = {
  safe: { nom: "Safe", couleur: "#3fa66b" },
  euclid: { nom: "Euclid", couleur: "#e3b23c" },
  keter: { nom: "Keter", couleur: "#d64033" },
  thaumiel: { nom: "Thaumiel", couleur: "#3b6fd8" },
  apollyon: { nom: "Apollyon", couleur: "#8b0f1e" },
  neutralized: { nom: "Neutralized", couleur: "#7d8589" },
  explained: { nom: "Explained", couleur: "#5d8aa8" },
  decommissioned: { nom: "Decommissioned", couleur: "#6b5a4a" },
  pending: { nom: "Pending", couleur: "#b8b8b8" },
  "esoteric-class": { nom: "Esoteric", couleur: "#9b59b6" }
};
var TYPES = {
  s: { nom: "SCP", pluriel: "SCP", court: "SCP", couleur: "#c0392b", article: "quel SCP" },
  f: { nom: "\xC9quipe FIM", pluriel: "\xC9quipes FIM", court: "FIM", couleur: "#2e7d6b", article: "quelle \xE9quipe FIM" },
  p: { nom: "Personnel", pluriel: "Personnel", court: "Personnel", couleur: "#4b5d7a", article: "qui" },
  e: { nom: "D\xE9partement", pluriel: "D\xE9partements", court: "D\xE9pt", couleur: "#5b6b3a", article: "quel d\xE9partement" },
  l: { nom: "Site", pluriel: "Sites", court: "Site", couleur: "#3a5f73", article: "quel site" },
  o: { nom: "Protocole", pluriel: "Protocoles", court: "Protocole", couleur: "#8c2f39", article: "quel protocole" },
  g: { nom: "Groupe d'int\xE9r\xEAt", pluriel: "Groupes d'int\xE9r\xEAt", court: "GdI", couleur: "#7a4f9a", article: "quel Groupe d'int\xE9r\xEAt" },
  n: { nom: "Canon", pluriel: "Canons", court: "Canon", couleur: "#a0522d", article: "quel canon" },
  d: { nom: "Document de GdI", pluriel: "Documents de GdI", court: "Doc. GdI", couleur: "#4f6f9a", article: "quel document" },
  c: { nom: "Conte", pluriel: "Contes", court: "Conte", couleur: "#8a6d3b", article: "quel conte" }
};
var ORDRE_TYPES = ["s", "f", "p", "e", "l", "o", "g", "n", "d", "c"];
function nomClasse(carte) {
  return carte.ce ?? (carte.c ? CLASSES[carte.c].nom : "");
}
function designation(carte) {
  if (carte.num) return carte.num;
  return carte.k === "p" ? carte.nm : `\xAB ${carte.nm} \xBB`;
}
var Base = class _Base {
  cartes;
  parId = /* @__PURE__ */ new Map();
  parRarete = RARETES.map(() => []);
  /** Cartes par type puis par rareté */
  parType = /* @__PURE__ */ new Map();
  prefixeImage;
  genere;
  catalogue;
  constructor(catalogue2, traductions2) {
    this.catalogue = catalogue2;
    this.cartes = traductions2 ? catalogue2.cartes.map((c) => traductions2[c.id] ? { ...c, ...traductions2[c.id], vf: true } : c) : catalogue2.cartes;
    this.prefixeImage = catalogue2.prefixeImage;
    this.genere = catalogue2.genere;
    for (const k of ORDRE_TYPES)
      this.parType.set(
        k,
        RARETES.map(() => [])
      );
    for (const c of this.cartes) {
      this.parId.set(c.id, c);
      this.parRarete[c.ra].push(c);
      this.parType.get(c.k)[c.ra].push(c);
    }
  }
  image(carte) {
    if (!carte.img) return null;
    return carte.img.startsWith("http") ? carte.img : this.prefixeImage + carte.img;
  }
  /**
   * L'image réduite à la taille d'une carte par wsrv.nl : environ dix fois plus légère que l'originale
   * du wiki, et mise en cache pour tous les joueurs. Carte.tsx revient à l'originale si elle échoue.
   */
  vignette(carte) {
    const source = this.image(carte);
    if (!source || /\.svg(\?|$)/i.test(source)) return source;
    return `https://wsrv.nl/?url=${encodeURIComponent(source)}&w=600&we&output=webp&q=78${/\.gif(\?|$)/i.test(source) ? "&n=-1" : ""}`;
  }
  /** Une carte au hasard d'une rareté donnée, parmi certains types. */
  auHasard(rarete, types) {
    if (!types) {
      const liste = this.parRarete[rarete];
      return liste[Math.floor(Math.random() * liste.length)];
    }
    const pools = types.map((k) => this.parType.get(k)[rarete]).filter((l) => l.length);
    const total = pools.reduce((s, l) => s + l.length, 0);
    let x = Math.floor(Math.random() * total);
    for (const l of pools) {
      if (x < l.length) return l[x];
      x -= l.length;
    }
    return this.auHasard(rarete);
  }
  avecTraductions(traductions2) {
    return new _Base(this.catalogue, traductions2 ?? void 0);
  }
};

// src/engine/quiz.ts
var EXPURGE = "\u2588\u2588\u2588\u2588";
var CLASSES_STANDARD = ["Safe", "Euclid", "Keter", "Thaumiel", "Apollyon", "Neutralized"];
var SURNOM_INCONNU = /^\[DONNÉES EXPURGÉES\]$|^\[ACCESS DENIED\]$|^\[unknown\]$/i;
var RARETES_TEXTE = ["Commune", "Peu commune", "Rare", "\xC9pique", "L\xE9gendaire", "Mythique"];
var TAGS_GENERIQUES = /* @__PURE__ */ new Set(["tale", "goi-format", "hub"]);
function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}
function choisir(liste) {
  return liste[Math.floor(Math.random() * liste.length)];
}
var echapper = (texte2) => texte2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var majuscule = (texte2) => texte2[0].toUpperCase() + texte2.slice(1);
function caviarder(texte2, carte) {
  let resultat = texte2;
  if (carte.num) {
    const numero = echapper(carte.num).replace(/\\-|-/g, "[-\u2011 ]?");
    const prefixe = carte.num.split(/[- ]/)[0];
    resultat = resultat.replace(new RegExp(`${numero}(?!\\d)(-[A-Z0-9]+)*`, "gi"), `${prefixe}-${EXPURGE}`);
  }
  if (!SURNOM_INCONNU.test(carte.nm) && carte.nm.length > 3) {
    const nom3 = carte.nm.replace(/^(The |Dr\.? |Agent |Director )/i, "").replace(/\s*\(.*\)$/, "");
    if (nom3.length > 3) resultat = resultat.replace(new RegExp(echapper(nom3), "gi"), "\u2588\u2588\u2588\u2588\u2588");
  }
  return resultat;
}
function construire(sujet, intitule, bonne, leurres, difficulte, document, image) {
  const uniques = [...new Set(leurres.filter((l) => l && l !== bonne))].slice(0, 3);
  if (uniques.length < 3) return null;
  const options = melanger([bonne, ...uniques]);
  return { sujet, intitule, document, image, options, bonne: options.indexOf(bonne), difficulte };
}
var IMAGE_PARLANTE = /\.(jpe?g|png|webp|gif)(\?|$)/i;
var IMAGE_DECOR = /header|logo|banner|bandeau|icon|signature|seal|sceau|title|titre/i;
function voisines(base2, carte, nombre, exclure = [], filtre) {
  const parRarete = base2.parType.get(carte.k);
  const choisies = [];
  const ids = /* @__PURE__ */ new Set([carte.id, ...exclure.map((c) => c.id)]);
  for (let essai = 0; choisies.length < nombre && essai < 300; essai++) {
    const rarete = Math.min(5, carte.ra + (Math.random() < 0.5 ? 0 : 1));
    const pool = parRarete[rarete].length > 4 ? parRarete[rarete] : parRarete.flat();
    const c = choisir(pool);
    if (!ids.has(c.id) && !SURNOM_INCONNU.test(c.nm) && (!filtre || filtre(c))) {
      ids.add(c.id);
      choisies.push(c);
    }
  }
  return choisies;
}
var etiquette = (c) => SURNOM_INCONNU.test(c.nm) ? c.num ?? c.nm : c.num && c.num !== c.nm ? `${c.num} \u2014 ${c.nm}` : c.nm;
var aSurnom = (c) => !!c.num && c.num !== c.nm && !SURNOM_INCONNU.test(c.nm);
var memeLangue = (s) => (c) => !!c.vf === !!s.vf;
var GENERATEURS = [
  {
    // Reconnaître l'anomalie à son illustration (l'image vient du wiki ; l'adresse contient le nom de la page, d'où
    // seulement contre l'IA, jamais en classement)
    poids: 4,
    identification: true,
    illustree: true,
    f: (b, s) => {
      const image = s.k === "s" && s.num && s.img && IMAGE_PARLANTE.test(s.img) && !IMAGE_DECOR.test(s.img) ? b.vignette(s) : null;
      if (!image) return null;
      const leurres = voisines(b, s, 6, [], aSurnom).map(etiquette);
      return construire(s, "Quelle anomalie est repr\xE9sent\xE9e sur ce clich\xE9 ?", etiquette(s), leurres, 1, void 0, image);
    }
  },
  {
    poids: 3,
    f: (_b, s) => {
      if (s.k !== "s") return null;
      const bonne = nomClasse(s);
      return construire(s, `Quelle est la classe de confinement de ${s.num} ?`, bonne, melanger(CLASSES_STANDARD.filter((c) => c !== bonne)), 0);
    }
  },
  {
    poids: 3,
    f: (b, s) => {
      if (!aSurnom(s)) return null;
      const leurres = voisines(b, s, 3, [], (c) => aSurnom(c) && memeLangue(s)(c)).map((c) => c.nm);
      return construire(s, `Quel est le surnom de ${s.num} ?`, s.nm, leurres, 1);
    }
  },
  {
    poids: 2,
    identification: true,
    f: (b, s) => {
      if (!aSurnom(s)) return null;
      const leurres = voisines(b, s, 3, [], (c) => aSurnom(c) && memeLangue(s)(c)).map((c) => c.num ?? "");
      return construire(s, `${majuscule(TYPES[s.k].article)} porte le surnom \xAB ${s.nm} \xBB ?`, s.num, leurres, 1);
    }
  },
  {
    poids: 4,
    identification: true,
    f: (b, s, autre3) => {
      if (!s.x || s.x.length < 60) return null;
      const leurres = voisines(b, s, 3, [autre3], memeLangue(s)).map(etiquette);
      const intitule = s.k === "p" ? "Qui ce dossier d\xE9crit-il ?" : s.k === "c" || s.k === "d" ? `De ${TYPES[s.k].article} cet extrait est-il tir\xE9 ?` : `${majuscule(TYPES[s.k].article)} ce document d\xE9crit-il ?`;
      return construire(s, intitule, etiquette(s), leurres, 1, caviarder(s.x, s));
    }
  },
  {
    poids: 2,
    identification: true,
    f: (b, s, autre3) => {
      if (!s.q || s.q.length < 60) return null;
      const leurres = voisines(b, s, 3, [autre3], memeLangue(s)).map(etiquette);
      return construire(s, "Ces proc\xE9dures de confinement concernent\u2026", etiquette(s), leurres, 2, caviarder(s.q, s));
    }
  },
  {
    poids: 2,
    f: (b, s) => {
      const valide = (t) => !/^\d+$/.test(t) && t.length > 3 && !TAGS_GENERIQUES.has(t);
      const tags = (s.t ?? []).filter(valide);
      if (!tags.length) return null;
      const propres = new Set(s.t);
      const leurres = [];
      for (let essai = 0; leurres.length < 3 && essai < 100; essai++) {
        const t = choisir(choisir(b.parType.get(s.k).flat()).t ?? []);
        if (t && valide(t) && !propres.has(t) && !leurres.includes(t)) leurres.push(t);
      }
      return construire(s, `Lequel de ces tags du wiki est associ\xE9 \xE0 ${designation(s)} ?`, choisir(tags), leurres, 1);
    }
  },
  {
    poids: 2,
    f: (b, s) => {
      if (!s.cat || !["p", "c", "d"].includes(s.k)) return null;
      const categories = [
        ...new Set(
          b.parType.get(s.k).flat().map((c) => c.cat).filter((c) => !!c && c !== s.cat)
        )
      ];
      const intitule = s.k === "p" ? `Quelle est la fonction de ${s.nm} ?` : s.k === "c" ? `Quel est le genre du conte ${designation(s)} ?` : `Quel Groupe d'int\xE9r\xEAt est \xE0 l'origine de ${designation(s)} ?`;
      return construire(s, intitule, s.cat, melanger(categories), 1);
    }
  },
  {
    poids: 3,
    f: (b, s) => {
      if (!s.lie?.length) return null;
      const lie = s.lie;
      const leurres = voisines(b, b.auHasard(Math.min(s.ra, 4), ["s"]), 6, [], (c) => !lie.includes(c.num ?? "")).map((c) => c.num ?? "");
      const intitule = s.k === "f" ? `Au confinement de quelle anomalie l'\xE9quipe ${s.num} a-t-elle particip\xE9 ?` : s.k === "e" ? `Quel dossier implique ${designation(s)} ?` : s.k === "l" ? `Quelle anomalie est confin\xE9e au ${s.num} ?` : `\xC0 quelle anomalie ${designation(s)} est-il li\xE9 ?`;
      return construire(s, intitule, choisir(lie), leurres, 2);
    }
  },
  {
    poids: 1,
    f: (_b, s) => {
      if (!s.y) return null;
      const y = s.y;
      const annees = melanger([-3, -2, -1, 1, 2, 3].map((d) => y + d).filter((a) => a >= 2008 && a <= (/* @__PURE__ */ new Date()).getFullYear()));
      return construire(s, `En quelle ann\xE9e ${designation(s)} a-t-il \xE9t\xE9 publi\xE9 sur le wiki ?`, String(y), annees.map(String), 2);
    }
  },
  {
    poids: 1,
    f: (b, s) => {
      if (!s.a) return null;
      const leurres = voisines(b, s, 6).map((c) => c.a ?? "").filter((a) => a && a !== s.a);
      return construire(s, `Qui a \xE9crit ${designation(s)} ?`, s.a, leurres, 2);
    }
  }
];
function genererQuestion(base2, sujet, autre3, cachee, illustrees = false) {
  const permis = GENERATEURS.filter((g) => (cachee || !g.identification || !sujet.num) && (illustrees || !g.illustree));
  const total = permis.reduce((s, g) => s + g.poids, 0);
  for (let essai = 0; essai < 30; essai++) {
    let x = Math.random() * total;
    const g = permis.find((g2) => (x -= g2.poids) < 0) ?? permis[0];
    const q = g.f(base2, sujet, autre3);
    if (q) return q;
  }
  for (const g of permis) {
    const q = g.f(base2, sujet, autre3);
    if (q) return q;
  }
  return construire(sujet, `Quelle est la raret\xE9 de ${designation(sujet)} ?`, RARETES_TEXTE[sujet.ra], RARETES_TEXTE, 0);
}
function extraitProcedures(c, longueur = 150) {
  const t = caviarder(c.q ?? "", c).replace(/\s+/g, " ").trim();
  if (t.length <= longueur) return t;
  const coupe = t.slice(0, longueur);
  return `${coupe.slice(0, Math.max(coupe.lastIndexOf(" "), longueur - 20))}\u2026`;
}
function questionReconfinement(base2, anomalie) {
  if (anomalie.q && anomalie.q.length >= 80 && Math.random() < 0.5) {
    const leurres = voisines(base2, anomalie, 6, [], (c) => !!c.q && c.q.length >= 80 && memeLangue(anomalie)(c)).map((c) => extraitProcedures(c));
    const q = construire(anomalie, `Quelles proc\xE9dures reconfinent ${designation(anomalie)} ?`, extraitProcedures(anomalie), leurres, 2);
    if (q) return q;
  }
  return genererQuestion(base2, anomalie, anomalie, false);
}

// src/engine/synergies.ts
var SECONDES_PAR_SYNERGIE = 2;
var SYNERGIES_MAX = 2;
var GROUPES = {
  "serpents-hand": "la Main du Serpent",
  "chaos-insurgency": "l\u2019Insurrection du Chaos",
  "global-occult-coalition": "la Coalition occulte mondiale",
  "marshall-carter-and-dark": "Marshall, Carter & Dark",
  "are-we-cool-yet": "Are We Cool Yet?",
  "broken-god": "l\u2019\xC9glise du Dieu Bris\xE9",
  prometheus: "Prometheus Labs",
  "wilsons-wildlife": "Wilson\u2019s Wildlife Solutions",
  "unusual-incidents-unit": "l\u2019Unit\xE9 des incidents inhabituels",
  "herman-fuller": "le Cirque d\u2019Herman Fuller",
  "black-queen": "la Reine Noire",
  sarkic: "les Sarkiques",
  "gru-division-p": "le GRU Division P",
  "horizon-initiative": "l\u2019Initiative de l\u2019Horizon",
  oneiroi: "les Oneiroi",
  fifthist: "l\u2019\xC9glise du Cinqui\xE8me",
  anderson: "Anderson Robotics",
  "dr-wondertainment": "le Dr Wondertainment",
  factory: "l\u2019Usine",
  "manna-charitable-foundation": "la Fondation caritative Manna",
  ijamea: "l\u2019IJAMEA",
  obskura: "l\u2019Obskuraprojekt",
  alexylva: "l\u2019Universit\xE9 d\u2019Alexylva",
  nobody: "Personne",
  "shark-punching-center": "le Centre de boxe anti-requins",
  daevite: "les Daevites",
  "three-moons-initiative": "l\u2019Initiative des Trois Lunes",
  parawatch: "Parawatch",
  "deer-college": "le Deer College"
};
var SERIES = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
var CLASSES2 = { safe: "Safe", euclid: "Euclid", keter: "Keter", thaumiel: "Thaumiel", apollyon: "Apollyon" };
var INTEGRITE_EXCEPTION = 10;
var HESITATION_IA = 1;
function meilleur(cartes, cles) {
  const groupes = /* @__PURE__ */ new Map();
  for (const c of cartes) for (const k of new Set(cles(c))) groupes.set(k, [...groupes.get(k) ?? [], c]);
  let mieux = null;
  for (const [cle, l] of groupes) if (!mieux || l.length > mieux.cartes.length) mieux = { cle, cartes: l };
  return mieux;
}
var THEMES = [
  {
    id: "informationnel",
    nom: "Danger informationnel",
    tags: ["memetic", "cognitohazard", "antimemetic", "infohazard"],
    seuil: 3,
    detail: "m\xE9m\xE9tiques, cognitodangers ou antim\xE9m\xE9tiques"
  },
  {
    id: "espace-temps",
    nom: "Espace-temps",
    tags: ["temporal", "spatial", "teleportation", "extradimensional"],
    seuil: 3,
    detail: "temporelles, spatiales ou extradimensionnelles"
  },
  {
    id: "fin-du-monde",
    nom: "Fin du monde",
    tags: ["k-class-scenario", "reality-bending"],
    seuil: 2,
    detail: "sc\xE9nario de classe K ou alt\xE9ration de la r\xE9alit\xE9"
  },
  { id: "bestiaire", nom: "Bestiaire", tags: ["animal", "biological", "species"], seuil: 3, detail: "animales ou biologiques" }
];
var LIENS = {
  f: { id: "fim", nom: "Unit\xE9 d\xE9di\xE9e", verbe: "a confin\xE9" },
  l: { id: "site", nom: "Site d\u2019affectation", verbe: "confine" },
  e: { id: "departement", nom: "D\xE9partement de tutelle", verbe: "suit" },
  p: { id: "personnel", nom: "Chercheur r\xE9f\xE9rent", verbe: "conna\xEEt" },
  g: { id: "gdi", nom: "Groupe impliqu\xE9", verbe: "est m\xEAl\xE9 \xE0" },
  n: { id: "canon", nom: "M\xEAme canon", verbe: "raconte" }
};
function synergies(equipe) {
  const res = [];
  const ajouter = (id, nom3, detail, cartes, effet = "temps") => res.push({ id, nom: nom3, detail, cartes: cartes.map((c) => c.id), effet });
  const scp = equipe.filter((c) => c.k === "s");
  const numeros = new Map(scp.filter((c) => c.num).map((c) => [c.num, c]));
  for (const ref of equipe) {
    const l = LIENS[ref.k];
    if (!l || res.some((x) => x.id === l.id)) continue;
    const lie = (ref.lie ?? []).map((n) => numeros.get(n)).filter((c) => !!c);
    if (lie.length) ajouter(l.id, l.nom, `${ref.num ?? ref.nm} ${l.verbe} ${lie.map((c) => c.num).join(", ")}`, [ref, ...lie]);
  }
  const groupe = meilleur(equipe, (c) => (c.t ?? []).filter((t) => t in GROUPES));
  if (groupe && groupe.cartes.length >= 2) ajouter("groupe", "Groupe d\u2019int\xE9r\xEAt", `${groupe.cartes.length} fiches li\xE9es \xE0 ${GROUPES[groupe.cle]}`, groupe.cartes);
  const gdi = equipe.filter((c) => c.k === "g");
  if (gdi.length >= 2) ajouter("negociations", "Table des n\xE9gociations", `${gdi.length} fiches de Groupes d\u2019int\xE9r\xEAt`, gdi);
  for (const t of THEMES) {
    const l = equipe.filter((c) => (c.t ?? []).some((x) => t.tags.includes(x)));
    if (l.length >= t.seuil) ajouter(t.id, t.nom, `${l.length} fiches ${t.detail}`, l);
  }
  const serie = meilleur(scp, (c) => c.s ? [String(c.s)] : []);
  if (serie && serie.cartes.length >= 3)
    ajouter("serie", "M\xEAme s\xE9rie", `${serie.cartes.length} SCP de la s\xE9rie ${SERIES[Number(serie.cle)] ?? serie.cle}`, serie.cartes);
  const voisins = scp.filter((c) => c.n !== void 0 && c.n > 1 && scp.some((d) => d !== c && Math.abs((d.n ?? -9) - c.n) === 1));
  if (voisins.length >= 2) ajouter("voisins", "Voisins de cellule", `${voisins.map((c) => c.num).join(" et ")} : num\xE9ros qui se suivent`, voisins);
  const auteur = meilleur(equipe, (c) => c.a ? [c.a] : []);
  if (auteur && auteur.cartes.length >= 2) ajouter("auteur", "M\xEAme plume", `${auteur.cartes.length} fiches de ${auteur.cle}`, auteur.cartes);
  const annee = meilleur(equipe, (c) => c.y ? [String(c.y)] : []);
  if (annee && annee.cartes.length >= 3) ajouter("promotion", `Promotion ${annee.cle}`, `${annee.cartes.length} fiches publi\xE9es en ${annee.cle}`, annee.cartes);
  const classe = meilleur(scp, (c) => c.c && CLASSES2[c.c] ? [c.c] : []);
  if (classe && classe.cartes.length >= 3)
    ajouter("classe", `Protocole ${CLASSES2[classe.cle]}`, `${classe.cartes.length} SCP de classe ${CLASSES2[classe.cle]}`, classe.cartes);
  const un = scp.find((c) => c.num === "SCP-001");
  if (un) ajouter("cle-de-voute", "Cl\xE9 de vo\xFBte", `${un.nm}, une proposition pour SCP-001`, [un], "hesitation");
  const thaumiel = scp.find((c) => c.c === "thaumiel");
  const keter = scp.filter((c) => c.c === "keter");
  if (thaumiel && keter.length)
    ajouter("contre-feu", "Contre-feu", `${thaumiel.num} (Thaumiel) face \xE0 ${keter.map((c) => c.num).join(", ")} (Keter)`, [thaumiel, ...keter], "retrait");
  const types = new Set(equipe.map((c) => c.k));
  if (types.size >= 4) ajouter("intervention", "\xC9quipe d\u2019intervention", `${types.size} types de fiches diff\xE9rents`, equipe, "integrite");
  return res;
}
function synergiesActives(equipe) {
  const l = synergies(equipe);
  return [...l.filter((s) => s.effet === "temps").slice(0, SYNERGIES_MAX), ...l.filter((s) => s.effet !== "temps").slice(0, 1)];
}
function effetsEquipe(equipe) {
  const actives = synergiesActives(equipe);
  const exception = actives.find((s) => s.effet !== "temps")?.effet;
  return {
    temps: actives.filter((s) => s.effet === "temps").length * SECONDES_PAR_SYNERGIE,
    integrite: exception === "integrite" ? INTEGRITE_EXCEPTION : 0,
    retrait: exception === "retrait",
    hesitation: exception === "hesitation" ? HESITATION_IA : 0
  };
}

// serveur/commun.ts
var GRACE = 3;
var Erreur = class extends Error {
  constructor(statut, message) {
    super(message);
    this.statut = statut;
  }
  statut;
};
var catalogue = null;
var traductions = null;
var bases = /* @__PURE__ */ new Map();
async function telecharger(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Erreur(503, "Catalogue des cartes indisponible, r\xE9essayez dans un instant");
  return await r.json();
}
async function base(env2, langue) {
  const connue = bases.get(langue);
  if (connue) return connue;
  catalogue ??= telecharger(`${env2.site}/data/cards.json`).catch((e) => {
    catalogue = null;
    throw e;
  });
  let b = new Base(await catalogue);
  if (langue === "vf") {
    traductions ??= telecharger(`${env2.site}/data/cards.fr.json`).catch((e) => {
      traductions = null;
      throw e;
    });
    b = b.avecTraductions(await traductions);
  }
  bases.set(langue, b);
  return b;
}
function entetesService(env2) {
  return env2.cleService.startsWith("eyJ") ? { apikey: env2.cleService, Authorization: `Bearer ${env2.cleService}` } : { apikey: env2.cleService };
}
async function joueur(env2, req) {
  const jeton = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!jeton) throw new Erreur(401, "Connexion requise");
  const r = await fetch(`${env2.url}/auth/v1/user`, { headers: { apikey: env2.cleService, Authorization: `Bearer ${jeton}` } });
  if (!r.ok) throw new Erreur(401, "Session expir\xE9e : reconnectez-vous.");
  const u = await r.json();
  if (!u.id) throw new Erreur(401, "Connexion requise");
  return u.id;
}
async function rpc(env2, fonction, params) {
  const r = await fetch(`${env2.url}/rest/v1/rpc/${fonction}`, {
    method: "POST",
    headers: { ...entetesService(env2), "Content-Type": "application/json" },
    body: JSON.stringify(params)
  });
  const corps = await r.text();
  if (!r.ok) {
    const message = (() => {
      try {
        return JSON.parse(corps).message;
      } catch {
        return void 0;
      }
    })();
    throw new Erreur(r.status >= 500 ? 500 : 409, message ?? "Erreur du serveur");
  }
  return corps ? JSON.parse(corps) : null;
}
var texte = (v) => typeof v === "string" ? v : "";

// src/engine/breche.ts
var TOURS = 5;
var CELLULES = 3;
var CELLULES_MAX = 4;
var INTEGRITE_CELLULE = 80;
var SEUIL_INITIATIVE = 7;
function role(c) {
  if (c.id?.startsWith("entite:")) return "attaque";
  switch (c.k) {
    case "f":
    case "p":
    case "e":
      return "defense";
    case "l":
      return "fortification";
    case "o":
      return "protocole";
    default:
      return "attaque";
  }
}
var FORCE_CLASSE = { safe: 0.9, keter: 1.2, apollyon: 1.4, thaumiel: 1.05 };
var forceClasse = (c) => c.c ? FORCE_CLASSE[c.c] ?? 1 : 1;
var estUltime = (c) => c.ra === 5;
var aConfine = (fim, scp) => fim.k === "f" && !!scp.num && !!fim.lie?.includes(scp.num);
var campNeuf = () => ({ cellules: Array(CELLULES).fill(INTEGRITE_CELLULE), ultime: false });
var integrite = (c) => c.cellules.reduce((s, x) => s + x, 0);
var tombe = (c) => c.cellules.every((x) => x <= 0);
function plusFaible(c) {
  let i = -1;
  c.cellules.forEach((x, j) => {
    if (x > 0 && (i < 0 || x < c.cellules[i])) i = j;
  });
  return i;
}
var justesse = (coup) => coup.juste ? 1 : 0.5;
var nom = (c) => c.num ?? c.nm;
function resoudre(joueur2, ia, coupJoueur, coupIA) {
  const camps = { joueur: { ...joueur2, cellules: [...joueur2.cellules] }, ia: { ...ia, cellules: [...ia.cellules] } };
  const coups = { joueur: coupJoueur, ia: coupIA };
  const evenements = [];
  const autre3 = (x) => x === "joueur" ? "ia" : "joueur";
  const ordre = ["joueur", "ia"];
  const ultime = { joueur: false, ia: false };
  for (const x of ordre) {
    if (estUltime(coups[x].carte) && !camps[x].ultime) {
      ultime[x] = true;
      camps[x].ultime = true;
      evenements.push({ camp: x, type: "ultime", texte: `${nom(coups[x].carte)} : ultime d\xE9clench\xE9` });
    }
  }
  const facteur = { joueur: justesse(coupJoueur) * (ultime.joueur ? 1.5 : 1), ia: justesse(coupIA) * (ultime.ia ? 1.5 : 1) };
  for (const x of ordre) {
    if (role(coups[x].carte) !== "protocole") continue;
    const affaiblissement = coups[x].juste ? 0.5 : 0.75;
    facteur[autre3(x)] *= affaiblissement;
    evenements.push({
      camp: x,
      type: "protocole",
      texte: `${nom(coups[x].carte)} affaiblit ${nom(coups[autre3(x)].carte)} (\xD7${affaiblissement})`
    });
  }
  const garde = { joueur: /* @__PURE__ */ new Map(), ia: /* @__PURE__ */ new Map() };
  for (const x of ordre) {
    const c = coups[x];
    if (role(c.carte) !== "defense") continue;
    const valeur = Math.round(c.carte.def * facteur[x]);
    const cellules = ultime[x] ? camps[x].cellules.map((_, i) => i) : [cible(camps[x], c.cible)];
    for (const i of cellules) if (i >= 0) garde[x].set(i, valeur);
    if (cellules[0] >= 0) {
      evenements.push({
        camp: x,
        type: "garde",
        cellule: ultime[x] ? void 0 : cellules[0],
        valeur,
        texte: `${nom(c.carte)} garde ${ultime[x] ? "toutes les cellules" : `la cellule ${cellules[0] + 1}`} (${valeur})`
      });
    }
  }
  const degats2 = [];
  for (const x of ordre) {
    const c = coups[x];
    if (role(c.carte) !== "attaque") continue;
    const y = autre3(x);
    const i = cible(camps[y], c.cible);
    if (i < 0) continue;
    const brut = Math.round(c.carte.atk * forceClasse(c.carte) * facteur[x]);
    const defenseur = coups[y];
    if (role(defenseur.carte) === "defense" && garde[y].has(i) && aConfine(defenseur.carte, c.carte)) {
      evenements.push({ camp: y, type: "reconfinement", cellule: i, texte: `${nom(defenseur.carte)} reconna\xEEt ${nom(c.carte)} et le reconfine` });
      continue;
    }
    const bouclier = ultime[x] ? 0 : garde[y].get(i) ?? 0;
    const valeur = Math.max(0, brut - bouclier);
    degats2.push({ camp: y, cellule: i, valeur });
    evenements.push({
      camp: x,
      type: "breche",
      cellule: i,
      valeur,
      texte: bouclier ? `${nom(c.carte)} frappe la cellule ${i + 1} : ${brut} \u2212 ${bouclier} gard\xE9s = ${valeur}` : `${nom(c.carte)} frappe la cellule ${i + 1} : ${valeur}`
    });
    if (role(defenseur.carte) === "defense" && defenseur.carte.k === "f" && bouclier > brut) {
      const j = cible(camps[x], i);
      const riposte = Math.round((bouclier - brut) * 0.5);
      if (j >= 0 && riposte > 0) {
        degats2.push({ camp: x, cellule: j, valeur: riposte });
        evenements.push({
          camp: y,
          type: "riposte",
          cellule: j,
          valeur: riposte,
          texte: `${nom(defenseur.carte)} riposte sur la cellule ${j + 1} : ${riposte}`
        });
      }
    }
  }
  for (const d of degats2) camps[d.camp].cellules[d.cellule] = Math.max(0, camps[d.camp].cellules[d.cellule] - d.valeur);
  for (const x of ordre) {
    const c = coups[x];
    const soin = role(c.carte) === "defense" && c.carte.k !== "f" ? { i: cible(camps[x], c.cible), v: Math.round(c.carte.def * 0.25 * facteur[x]) } : role(c.carte) === "attaque" && c.carte.c === "thaumiel" ? { i: plusFaible(camps[x]), v: Math.round(15 * facteur[x]) } : null;
    if (!soin || soin.i < 0 || camps[x].cellules[soin.i] <= 0) continue;
    const avant = camps[x].cellules[soin.i];
    camps[x].cellules[soin.i] = Math.min(INTEGRITE_CELLULE, avant + soin.v);
    const v = camps[x].cellules[soin.i] - avant;
    if (v > 0) evenements.push({ camp: x, type: "reparation", cellule: soin.i, valeur: v, texte: `${nom(c.carte)} r\xE9pare la cellule ${soin.i + 1} : +${v}` });
  }
  for (const x of ordre) {
    const c = coups[x];
    if (role(c.carte) !== "fortification" || tombe(camps[x])) continue;
    const v = Math.round(c.carte.def * 0.6 * facteur[x]);
    if (camps[x].cellules.length < CELLULES_MAX) {
      camps[x].cellules.push(Math.min(INTEGRITE_CELLULE, v));
      const i = camps[x].cellules.length - 1;
      evenements.push({
        camp: x,
        type: "cellule",
        cellule: i,
        valeur: camps[x].cellules[i],
        texte: `${nom(c.carte)} ouvre la cellule ${i + 1} (${camps[x].cellules[i]})`
      });
    } else {
      const i = plusFaible(camps[x]);
      const avant = camps[x].cellules[i];
      camps[x].cellules[i] = Math.min(INTEGRITE_CELLULE, avant + v);
      evenements.push({
        camp: x,
        type: "reparation",
        cellule: i,
        valeur: camps[x].cellules[i] - avant,
        texte: `${nom(c.carte)} r\xE9pare la cellule ${i + 1} : +${camps[x].cellules[i] - avant}`
      });
    }
  }
  return { ...camps, evenements };
}
function cible(camp2, i) {
  return Number.isInteger(i) && camp2.cellules[i] > 0 ? i : plusFaible(camp2);
}
function initiative(joueur2, ia) {
  const j = joueur2.juste && joueur2.temps <= SEUIL_INITIATIVE;
  const a = ia.juste && ia.temps <= SEUIL_INITIATIVE;
  if (j && a) return joueur2.temps <= ia.temps ? "joueur" : "ia";
  return j ? "joueur" : a ? "ia" : null;
}
function issue(joueur2, ia) {
  if (tombe(ia) && !tombe(joueur2)) return "victoire";
  if (tombe(joueur2) && !tombe(ia)) return "defaite";
  const d = integrite(joueur2) - integrite(ia);
  return d > 0 ? "victoire" : d < 0 ? "defaite" : "nul";
}
var terminee = (tour, joueur2, ia) => tour >= TOURS || tombe(joueur2) || tombe(ia);
function choisirIA(main, campIA, campJoueur, vu, finesse, hasard = Math.random) {
  const options = main.map((carte) => {
    const r = role(carte);
    let cibleChoisie = 0;
    let valeur = 0;
    if (r === "attaque") {
      cibleChoisie = plusFaible(campJoueur);
      valeur = carte.atk * forceClasse(carte);
      if (campJoueur.cellules[cibleChoisie] <= valeur) valeur += 25;
      if (vu && role(vu.carte) === "defense") {
        const libres = campJoueur.cellules.map((x, i) => x > 0 && i !== vu.cible ? i : -1).filter((i) => i >= 0);
        if (libres.length) cibleChoisie = libres.reduce((a, b) => campJoueur.cellules[b] < campJoueur.cellules[a] ? b : a);
      }
    } else if (r === "defense") {
      cibleChoisie = vu && role(vu.carte) === "attaque" ? cible(campIA, vu.cible) : plusFaible(campIA);
      valeur = carte.def * (vu ? role(vu.carte) === "attaque" ? 1.6 : 0.3 : 0.8);
      if (vu && aConfine(carte, vu.carte)) valeur += 100;
    } else if (r === "fortification") {
      valeur = campIA.cellules.length < CELLULES_MAX || campIA.cellules.some((x) => x < INTEGRITE_CELLULE / 2) ? carte.def * 0.9 : 10;
    } else {
      valeur = vu ? role(vu.carte) === "attaque" ? vu.carte.atk * 0.8 : 15 : 35;
    }
    if (estUltime(carte) && !campIA.ultime) valeur *= 1.5;
    valeur *= 1 - (1 - finesse) * hasard();
    return { carte, cible: cibleChoisie, valeur };
  });
  options.sort((a, b) => b.valeur - a.valeur);
  return { carte: options[0].carte, cible: Math.max(0, options[0].cible) };
}

// serveur/breche.ts
var ACTIONS_BRECHE = /* @__PURE__ */ new Set(["breche_debuter", "breche_jouer", "breche_repondre"]);
async function lire(env2, id, joueur2) {
  const r = await rpc(env2, "duel_lire", { p_duel: id, p_joueur: joueur2 });
  if (!r?.etat || r.etat.mode !== "breche") throw new Erreur(404, "Confrontation introuvable ou d\xE9j\xE0 termin\xE9e");
  return { etat: r.etat, version: r.version };
}
async function ecrire(env2, id, joueur2, version, etat) {
  const ok = await rpc(env2, "duel_ecrire", { p_duel: id, p_joueur: joueur2, p_version: version, p_etat: etat });
  if (!ok) throw new Erreur(409, "La confrontation a chang\xE9 entre-temps : rechargez la page");
}
var adversaireDe = (niveau) => ADVERSAIRES.find((a) => a.niveau === niveau);
async function preparerTour(env2, etat) {
  if (etat.initiative !== "joueur") return { ...etat, coupIA: void 0 };
  const b = await base(env2, etat.langue);
  const main = etat.mainIA.map((id) => b.parId.get(id));
  const c = choisirIA(main, etat.ia, etat.joueur, null, adversaireDe(etat.niveau).precision);
  return { ...etat, coupIA: { carte: c.carte.id, cible: c.cible } };
}
function vuePublique(etat) {
  return {
    tour: etat.tour,
    main: etat.main,
    cartesIA: etat.mainIA.length,
    joueur: etat.joueur,
    ia: etat.ia,
    initiative: etat.initiative,
    revele: etat.initiative === "joueur" ? etat.coupIA : void 0,
    bonnes: etat.bonnes
  };
}
async function debuter(env2, idJoueur, corps) {
  const adversaire = ADVERSAIRES.find((a) => a.niveau === corps.niveau);
  if (!adversaire) throw new Erreur(400, "Adversaire inconnu");
  const prep = await rpc(env2, "duel_preparer", { p_joueur: idJoueur, p_niveau: adversaire.niveau });
  const b = await base(env2, prep.langue);
  if (prep.equipe.some((id) => !b.parId.has(id))) throw new Erreur(409, "Nouvelles fiches disponibles : rechargez la page");
  const etat = {
    mode: "breche",
    niveau: adversaire.niveau,
    langue: prep.langue,
    main: prep.equipe,
    mainIA: deckAdversaire(b, adversaire).map((c) => c.id),
    tour: 1,
    joueur: campNeuf(),
    ia: campNeuf(),
    bonnes: 0,
    phase: "choix",
    initiative: null,
    ...(() => {
      const e = effetsEquipe(prep.equipe.map((id) => b.parId.get(id)));
      return { bonus: e.temps, retrait: e.retrait, hesitation: e.hesitation };
    })()
  };
  await ecrire(env2, prep.id, idJoueur, 0, etat);
  return { id: prep.id, ...vuePublique(etat) };
}
async function jouer(env2, idJoueur, corps, maintenant) {
  const id = texte(corps.id);
  const { etat, version } = await lire(env2, id, idJoueur);
  if (etat.phase !== "choix") throw new Erreur(409, "Une question attend d\xE9j\xE0 votre r\xE9ponse");
  const idCarte = texte(corps.carte);
  if (!etat.main.includes(idCarte)) throw new Erreur(400, "Cette carte n'est plus dans votre main");
  const cible2 = typeof corps.cible === "number" && Number.isInteger(corps.cible) ? corps.cible : 0;
  const b = await base(env2, etat.langue);
  const adversaire = adversaireDe(etat.niveau);
  const carte = b.parId.get(idCarte);
  const coupIA = etat.coupIA ?? (() => {
    const c = choisirIA(
      etat.mainIA.map((x) => b.parId.get(x)),
      etat.ia,
      etat.joueur,
      etat.initiative === "ia" ? { carte, cible: cible2 } : null,
      adversaire.precision
    );
    return { carte: c.carte.id, cible: c.cible };
  })();
  const carteIA = b.parId.get(coupIA.carte);
  const q = genererQuestion(b, carte, carteIA, false);
  const qIA = genererQuestion(b, carteIA, carte, false);
  const brute = reponseAdversaire(adversaire, qIA);
  const reponseIA = { ...brute, temps: Math.min(DUREE_QUESTION, brute.temps + (etat.hesitation ?? 0)) };
  if (etat.retrait && etat.tour === 1 && q.options.length > 3) {
    const candidates = q.options.map((_, i) => i).filter((i) => i !== q.bonne);
    const retiree = candidates[Math.floor(Math.random() * candidates.length)];
    q.options = q.options.filter((_, i) => i !== retiree);
    if (q.bonne > retiree) q.bonne--;
  }
  const suivant = {
    ...etat,
    phase: "question",
    coup: { carte: idCarte, cible: cible2 },
    coupIA,
    question: { intitule: q.intitule, document: q.document, options: q.options, bonne: q.bonne },
    reponseIA: { ...reponseIA, bonne: qIA.bonne },
    debut: maintenant
  };
  await ecrire(env2, id, idJoueur, version, suivant);
  return {
    tour: etat.tour,
    question: { intitule: q.intitule, document: q.document, options: q.options },
    duree: DUREE_QUESTION + (etat.bonus ?? 0),
    // Quand l'IA « a répondu », pour l'afficher pendant la question ; jamais son choix
    tempsIA: reponseIA.temps
  };
}
async function repondre(env2, idJoueur, corps, maintenant) {
  const id = texte(corps.id);
  const { etat, version } = await lire(env2, id, idJoueur);
  if (etat.phase !== "question" || !etat.question || !etat.coup || !etat.coupIA || !etat.reponseIA || etat.debut === void 0) {
    throw new Erreur(409, "Aucune question en cours");
  }
  const q = etat.question;
  const ecoule = (maintenant - etat.debut) / 1e3;
  const choix = corps.choix;
  const duree = DUREE_QUESTION + (etat.bonus ?? 0);
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < q.options.length && ecoule <= duree + GRACE;
  const choixRetenu = valide ? choix : null;
  const temps = Math.min(duree, ecoule);
  const juste = choixRetenu === q.bonne;
  const justeIA = etat.reponseIA.choix === etat.reponseIA.bonne;
  const b = await base(env2, etat.langue);
  const carte = b.parId.get(etat.coup.carte);
  const carteIA = b.parId.get(etat.coupIA.carte);
  const r = resoudre(etat.joueur, etat.ia, { carte, cible: etat.coup.cible, juste }, { carte: carteIA, cible: etat.coupIA.cible, juste: justeIA });
  const suivant = {
    ...etat,
    phase: "choix",
    tour: etat.tour + 1,
    joueur: r.joueur,
    ia: r.ia,
    bonnes: etat.bonnes + (juste ? 1 : 0),
    main: etat.main.filter((x) => x !== etat.coup.carte),
    mainIA: etat.mainIA.filter((x) => x !== etat.coupIA.carte),
    initiative: initiative({ juste, temps }, { juste: justeIA, temps: etat.reponseIA.temps }),
    coup: void 0,
    coupIA: void 0,
    question: void 0,
    reponseIA: void 0,
    debut: void 0
  };
  const resultat = {
    bonne: q.bonne,
    choix: choixRetenu,
    temps,
    coupIA: { carte: carteIA.id, cible: etat.coupIA.cible, role: role(carteIA), juste: justeIA, temps: etat.reponseIA.temps },
    evenements: r.evenements
  };
  if (!terminee(etat.tour, r.joueur, r.ia)) {
    const pret = await preparerTour(env2, suivant);
    await ecrire(env2, id, idJoueur, version, pret);
    return { ...resultat, ...vuePublique(pret), fin: null };
  }
  const issue2 = issue(r.joueur, r.ia);
  const gains = await rpc(env2, "duel_clore", {
    p_duel: id,
    p_joueur: idJoueur,
    p_version: version,
    p_etat: suivant,
    p_issue: issue2,
    p_bonnes: suivant.bonnes,
    p_questions: etat.tour
  });
  return { ...resultat, ...vuePublique(suivant), fin: { issue: issue2, ...gains } };
}
async function traiterBreche(env2, idJoueur, action, corps, maintenant) {
  switch (action) {
    case "breche_debuter":
      return debuter(env2, idJoueur, corps);
    case "breche_jouer":
      return jouer(env2, idJoueur, corps, maintenant);
    default:
      return repondre(env2, idJoueur, corps, maintenant);
  }
}

// serveur/epreuve.ts
var ACTIONS_EPREUVE = /* @__PURE__ */ new Set(["epreuve_debuter", "epreuve_question", "epreuve_repondre"]);
var QUESTIONS_EPREUVE = 10;
var RARETES2 = [4, 4, 3, 3, 3, 2, 2, 2, 1, 1];
var POINTS = 100;
var BONUS_VITESSE = 50;
function generateur(graine) {
  let h = 1779033703 ^ graine.length;
  for (let i = 0; i < graine.length; i++) {
    h = Math.imul(h ^ graine.charCodeAt(i), 3432918353);
    h = h << 13 | h >>> 19;
  }
  let a = h >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function questionsDeLaSemaine(b, semaine) {
  const original = Math.random;
  Math.random = generateur(`epreuve:${semaine}`);
  try {
    const dejaVues = /* @__PURE__ */ new Set();
    return RARETES2.map((ra) => {
      const candidates = (b.parType.get("s")?.[ra] ?? b.parRarete[ra]).filter((c) => !dejaVues.has(c.id));
      const sujet = candidates[Math.floor(Math.random() * candidates.length)];
      dejaVues.add(sujet.id);
      const autres = b.parRarete[ra];
      let autre3 = autres[Math.floor(Math.random() * autres.length)];
      if (autre3.id === sujet.id) autre3 = autres[(autres.indexOf(autre3) + 1) % autres.length];
      const q = genererQuestion(b, sujet, autre3, true);
      return { sujet: sujet.id, intitule: q.intitule, document: q.document, options: q.options, bonne: q.bonne };
    });
  } finally {
    Math.random = original;
  }
}
function melangerPourJoueur(questions, graine) {
  const hasard = generateur(graine);
  return questions.map((q) => {
    const ordre = q.options.map((_, i) => i);
    for (let i = ordre.length - 1; i > 0; i--) {
      const j = Math.floor(hasard() * (i + 1));
      [ordre[i], ordre[j]] = [ordre[j], ordre[i]];
    }
    return { ...q, options: ordre.map((i) => q.options[i]), bonne: ordre.indexOf(q.bonne) };
  });
}
var pointsDe = (juste, temps) => juste ? POINTS + Math.round(BONUS_VITESSE * Math.max(0, 1 - temps / DUREE_QUESTION)) : 0;
var score = (e) => e.reponses.reduce((s, r) => s + r.points, 0);
var bonnes = (e) => e.reponses.filter((r) => r.points > 0).length;
var lire2 = (env2, idJoueur) => rpc(env2, "epreuve_preparer", { p_joueur: idJoueur });
async function ecrire2(env2, idJoueur, version, etat) {
  const ok = await rpc(env2, "epreuve_ecrire", {
    p_joueur: idJoueur,
    p_semaine: etat.semaine,
    p_version: version,
    p_etat: etat,
    p_score: score(etat),
    p_bonnes: bonnes(etat),
    p_termine: etat.reponses.length >= QUESTIONS_EPREUVE
  });
  if (!ok) throw new Erreur(409, version === 0 ? "\xC9preuve d\xE9j\xE0 commenc\xE9e cette semaine" : "L\u2019\xE9preuve a chang\xE9 entre-temps : rechargez la page");
}
function vue(e) {
  return { index: e.reponses.length, total: QUESTIONS_EPREUVE, score: score(e), bonnes: bonnes(e), termine: e.reponses.length >= QUESTIONS_EPREUVE };
}
function questionVue(e, maintenant) {
  const q = e.questions[e.reponses.length];
  return {
    ...vue(e),
    question: { intitule: q.intitule, document: q.document, options: q.options },
    duree: DUREE_QUESTION,
    // Déjà écoulé, si le joueur revient sur une question déjà affichée
    ecoule: e.debut === void 0 ? 0 : (maintenant - e.debut) / 1e3
  };
}
async function debuter2(env2, idJoueur) {
  const t = await lire2(env2, idJoueur);
  if (t.termine) throw new Erreur(409, "Vous avez d\xE9j\xE0 pass\xE9 l\u2019\xC9preuve de cette semaine");
  if (t.etat) return vue(t.etat);
  const b = await base(env2, t.langue);
  const etat = { semaine: t.semaine, questions: melangerPourJoueur(questionsDeLaSemaine(b, t.semaine), `${t.semaine}:${idJoueur}`), reponses: [] };
  await ecrire2(env2, idJoueur, 0, etat);
  return vue(etat);
}
async function question(env2, idJoueur, maintenant) {
  const t = await lire2(env2, idJoueur);
  if (!t.etat) throw new Erreur(404, "Commencez d\u2019abord l\u2019\xC9preuve");
  if (t.termine) throw new Erreur(409, "\xC9preuve termin\xE9e");
  const etat = t.etat;
  if (etat.debut !== void 0 && (maintenant - etat.debut) / 1e3 <= DUREE_QUESTION + GRACE) return questionVue(etat, maintenant);
  let manquee = false;
  if (etat.debut !== void 0) {
    etat.reponses.push({ choix: null, temps: DUREE_QUESTION, points: 0 });
    manquee = true;
  }
  if (etat.reponses.length >= QUESTIONS_EPREUVE) {
    etat.debut = void 0;
    await ecrire2(env2, idJoueur, t.version, etat);
    return { ...vue(etat), manquee };
  }
  etat.debut = maintenant;
  await ecrire2(env2, idJoueur, t.version, etat);
  return { ...questionVue(etat, maintenant), manquee };
}
async function repondre2(env2, idJoueur, corps, maintenant) {
  const t = await lire2(env2, idJoueur);
  const etat = t.etat;
  if (!etat || t.termine || etat.debut === void 0) throw new Erreur(409, "Aucune question en cours");
  const q = etat.questions[etat.reponses.length];
  const ecoule = (maintenant - etat.debut) / 1e3;
  const choix = corps.choix;
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < q.options.length && ecoule <= DUREE_QUESTION + GRACE;
  const choixRetenu = valide ? choix : null;
  const temps = Math.min(DUREE_QUESTION, ecoule);
  const points = pointsDe(choixRetenu === q.bonne, temps);
  etat.reponses.push({ choix: choixRetenu, temps, points });
  etat.debut = void 0;
  await ecrire2(env2, idJoueur, t.version, etat);
  return { ...vue(etat), bonne: q.bonne, choix: choixRetenu, temps, points };
}
async function traiterEpreuve(env2, idJoueur, action, corps, maintenant) {
  switch (action) {
    case "epreuve_debuter":
      return debuter2(env2, idJoueur);
    case "epreuve_question":
      return question(env2, idJoueur, maintenant);
    default:
      return repondre2(env2, idJoueur, corps, maintenant);
  }
}

// src/engine/reconfinement.ts
var TOURS_RECO = 8;
var INTEGRITE_SITE = 150;
var MANIFESTATION_MAX = 100;
var DUREE_RECO = 20;
var SEUIL_RAPIDE = 7;
var nature = (c) => c.id.startsWith("entite:") || ["s", "g", "c", "n", "d"].includes(c.k) ? "anomalie" : "soutien";
function soutien(c) {
  return c.k === "f" ? "fim" : c.k === "l" ? "site" : c.k === "o" ? "protocole" : "personnel";
}
var campReco = () => ({
  integrite: INTEGRITE_SITE,
  manifestation: 0,
  poison: 0,
  manifeste: false,
  reconfinementsAuto: 0,
  questionsCourtes: 0,
  echecsAuto: 0,
  questionsFaciles: 0
});
var aConfine2 = (fim, a) => fim.k === "f" && !!a.num && !!fim.lie?.includes(a.num);
var POUVOIRS_PROTOCOLES = {
  "proto:ira-5": { texte: "Closing Time : l\u2019anomalie qui arrive est reconfin\xE9e d\u2019office.", auto: true },
  "proto:code-red": { texte: "Agresseur de grande taille : la br\xE8che qui arrive est divis\xE9e par quatre.", attenuation: 0.25 },
  "proto:code-green": { texte: "D\xE9contamination : toute contagion de votre Site dispara\xEEt.", purge: true },
  "proto:code-amber": { texte: "Filtres m\xE9m\xE9tiques : 8 secondes de plus pour reconfiner.", tempsBonus: 8 },
  "proto:110-montauk": { texte: "Le rituel retient l\u2019ennemi : sa jauge de Manifestation perd 50.", vidange: 50 },
  "proto:patmos": { texte: "Ordre d\u2019urgence : vos deux prochains reconfinements r\xE9ussissent d\u2019office.", reconfinementsAuto: 2 },
  "proto:ck": { texte: "Restructuration de la r\xE9alit\xE9 : votre Site regagne 25 points.", soin: 25 },
  "proto:xk": { texte: "Fin du monde : les deux Sites perdent 20 points.", frappeLesDeux: 20 }
};
function preparerReconfinement(anomalie, defenseur, soutienDefenseur) {
  const effet = effetDe(anomalie);
  const s = soutienDefenseur && nature(soutienDefenseur) === "soutien" ? soutien(soutienDefenseur) : null;
  const pouvoir = s === "protocole" ? POUVOIRS_PROTOCOLES[soutienDefenseur.id] : void 0;
  const neutralise = s === "protocole";
  const dissipe = neutralise || s === "personnel";
  let duree = DUREE_RECO;
  if (effet.alteration === "temporel" && !dissipe) duree = DUREE_TEMPORELLE;
  if (defenseur.questionsCourtes > 0) duree = 8;
  if (s === "personnel") duree += 8;
  duree += pouvoir?.tempsBonus ?? 0;
  const retirees = Math.min(2, (s === "fim" ? soutienDefenseur.ra >= 3 ? 2 : 1 : 0) + (defenseur.questionsFaciles > 0 ? 2 : 0));
  const auto = defenseur.reconfinementsAuto > 0 || pouvoir?.auto || s === "fim" && aConfine2(soutienDefenseur, anomalie) ? "reussite" : defenseur.echecsAuto > 0 ? "echec" : null;
  return {
    effet,
    alteree: !dissipe && !!effet.alteration,
    actif: !neutralise,
    duree,
    retirees,
    auto,
    attenuation: neutralise ? pouvoir?.attenuation ?? 0.5 : 1
  };
}
function appliquerProtocole(protocole, auteur, camps, ev) {
  const p = POUVOIRS_PROTOCOLES[protocole.id];
  if (!p) return;
  const moi = camps[auteur];
  const lui = camps[auteur === "joueur" ? "ia" : "joueur"];
  const nom3 = protocole.num ?? protocole.nm;
  if (p.soin) {
    moi.integrite = Math.min(INTEGRITE_SITE, moi.integrite + p.soin);
    ev.push({ camp: auteur, type: "soin", valeur: p.soin, texte: `${nom3} : +${p.soin}` });
  }
  if (p.purge && moi.poison > 0) {
    moi.poison = 0;
    ev.push({ camp: auteur, type: "soin", texte: `${nom3} : contamination purg\xE9e` });
  }
  if (p.vidange) {
    lui.manifestation = Math.max(0, lui.manifestation - p.vidange);
    ev.push({ camp: auteur === "joueur" ? "ia" : "joueur", type: "jauge", valeur: p.vidange, texte: `${nom3} : la jauge adverse perd ${p.vidange}` });
  }
  if (p.reconfinementsAuto) moi.reconfinementsAuto += p.reconfinementsAuto;
  if (p.frappeLesDeux) {
    for (const c of [moi, lui]) c.integrite = Math.max(0, c.integrite - p.frappeLesDeux);
    ev.push({ camp: auteur, type: "breche", valeur: p.frappeLesDeux, texte: `${nom3} : la fin du monde, \u2212${p.frappeLesDeux}` });
    ev.push({ camp: auteur === "joueur" ? "ia" : "joueur", type: "breche", valeur: p.frappeLesDeux, texte: `${nom3} : la fin du monde, \u2212${p.frappeLesDeux}` });
  }
}
var DEGATS_BASE = 0.5;
function degatsAnomalie(a, r, issue2) {
  const e = r.effet;
  if (r.actif && e.special === "inoffensif") return 0;
  let d = a.atk * DEGATS_BASE * r.attenuation;
  if (r.actif) {
    d *= e.force ?? 1;
    if (e.special === "lent") d *= 0.6 + Math.min(issue2.temps, DUREE_RECO) / DUREE_RECO;
    if (e.special === "visage" && issue2.regarde && !issue2.reconfinee) d *= 3;
  }
  if (issue2.reconfinee) d *= r.actif ? e.tenace ?? 0 : 0;
  return Math.round(d);
}
var nom2 = (c) => c.num ?? c.nm;
function appliquerLiberation(auteur, camps, anomalie, r, issue2, evenements) {
  const cible2 = auteur === "joueur" ? "ia" : "joueur";
  const e = r.effet;
  const d = degatsAnomalie(anomalie, r, issue2);
  if (issue2.reconfinee) {
    evenements.push({
      camp: cible2,
      type: "reconfinement",
      valeur: d,
      texte: d ? `${nom2(anomalie)} est reconfin\xE9, mais inflige ${d}` : `${nom2(anomalie)} est reconfin\xE9`
    });
  } else if (d > 0 || !(r.actif && e.special === "inoffensif")) {
    evenements.push({ camp: cible2, type: "breche", valeur: d, texte: `${nom2(anomalie)} fait br\xE8che : ${d}` });
  }
  camps[cible2].integrite = Math.max(0, camps[cible2].integrite - d);
  let poche = false;
  if (r.actif && !issue2.reconfinee) {
    if (e.poison) {
      camps[cible2].poison += e.poison;
      evenements.push({ camp: cible2, type: "poison", valeur: e.poison, texte: `Contamination : ${e.poison} par tour` });
    }
    if (e.special === "remede" || e.special === "inoffensif") {
      const soin = e.special === "remede" ? 15 : 20;
      camps[auteur].integrite = Math.min(INTEGRITE_SITE, camps[auteur].integrite + soin);
      evenements.push({ camp: auteur, type: "soin", valeur: soin, texte: `${nom2(anomalie)} : +${soin}` });
    }
    if (e.special === "poche") {
      poche = true;
      evenements.push({ camp: cible2, type: "poche", texte: `${nom2(anomalie)} emporte une carte dans sa dimension de poche` });
    }
  }
  if (!issue2.reconfinee) remplir(camps[auteur], 15);
  return { poche };
}
function gainReponse(juste, temps) {
  return juste ? temps <= SEUIL_RAPIDE ? 35 : 25 : 0;
}
function remplir(camp2, n) {
  if (!camp2.manifeste) camp2.manifestation = Math.min(MANIFESTATION_MAX, camp2.manifestation + n);
}
var termine = (tour, joueur2, ia) => tour >= TOURS_RECO || joueur2.integrite <= 0 || ia.integrite <= 0;
function issueReco(joueur2, ia) {
  if (joueur2.integrite <= 0 && ia.integrite > 0) return "defaite";
  if (ia.integrite <= 0 && joueur2.integrite > 0) return "victoire";
  return joueur2.integrite > ia.integrite ? "victoire" : joueur2.integrite < ia.integrite ? "defaite" : "nul";
}
var URGENCE = { id: "urgence", nom: "Protocole d\u2019urgence O5", texte: "Le Conseil intervient : votre Site regagne 20 points." };
var MANIFESTATIONS = {
  "entite:scarlet-king": { id: "chaines", nom: "Les cha\xEEnes du Roi", texte: "Deux cartes de la main adverse sont encha\xEEn\xE9es jusqu\u2019\xE0 la fin de la partie." },
  "dr-clef-s-proposal": { id: "patmos", nom: "Proc\xE9dure Patmos-Omega", texte: "Le Site adverse perd 30 points et sa jauge retombe \xE0 z\xE9ro." },
  "fim:alpha-1": { id: "main-rouge", nom: "La Main droite rouge", texte: "Vos deux prochains reconfinements r\xE9ussissent d\u2019office." },
  "perso:the-administrator": { id: "reecriture", nom: "R\xE9\xE9criture", texte: "Votre Site regagne 35 points et toute contamination dispara\xEEt." },
  "perso:o5-1": { id: "veto", nom: "Veto", texte: "Le Site adverse perd 15 points, et votre prochain reconfinement r\xE9ussit d\u2019office." },
  "perso:aaron-siegel": {
    id: "revelation",
    nom: "R\xE9v\xE9lation",
    texte: "La v\xE9rit\xE9 se d\xE9veloppe : vos trois prochaines questions n\u2019ont plus que deux r\xE9ponses."
  },
  "scp-173": { id: "clignement", nom: "Clignement", texte: "Les deux prochaines questions adverses n\u2019ont que 8 secondes." },
  "scp-2747": { id: "effacement", nom: "Effacement", texte: "L\u2019adversaire rate d\u2019office son prochain reconfinement : la page est effac\xE9e." }
};
function manifestationDe(equipe) {
  const m = equipe.find((c) => c.ra === 5 && MANIFESTATIONS[c.id]);
  return m ? { ...MANIFESTATIONS[m.id], carte: m.id } : URGENCE;
}
function manifester(m, auteur, camps, mains, hasard = Math.random) {
  const adverse = auteur === "joueur" ? "ia" : "joueur";
  const moi = camps[auteur];
  const lui = camps[adverse];
  moi.manifeste = true;
  moi.manifestation = 0;
  const ev = [{ camp: auteur, type: "manifestation", texte: `${m.nom} : ${m.texte}` }];
  switch (m.id) {
    case "chaines":
      for (let i = 0; i < 2 && mains[adverse].length > 1; i++) mains[adverse].splice(Math.floor(hasard() * mains[adverse].length), 1);
      break;
    case "patmos":
      lui.integrite = Math.max(0, lui.integrite - 30);
      lui.manifestation = 0;
      break;
    case "main-rouge":
      moi.reconfinementsAuto += 2;
      break;
    case "reecriture":
      moi.integrite = Math.min(INTEGRITE_SITE, moi.integrite + 35);
      moi.poison = 0;
      break;
    case "veto":
      lui.integrite = Math.max(0, lui.integrite - 15);
      moi.reconfinementsAuto += 1;
      break;
    case "revelation":
      moi.questionsFaciles += 3;
      break;
    case "clignement":
      lui.questionsCourtes += 2;
      break;
    case "effacement":
      lui.echecsAuto += 1;
      break;
    default:
      moi.integrite = Math.min(INTEGRITE_SITE, moi.integrite + 20);
  }
  return ev;
}
function finDeTour(camps, consommes, ev) {
  for (const x of ["joueur", "ia"]) {
    const c = camps[x];
    if (c.poison > 0 && c.integrite > 0) {
      c.integrite = Math.max(0, c.integrite - c.poison);
      ev.push({ camp: x, type: "poison", valeur: c.poison, texte: `La contamination ronge le Site : \u2212${c.poison}` });
    }
    for (const k of ["reconfinementsAuto", "questionsCourtes", "echecsAuto", "questionsFaciles"]) {
      if (consommes[x][k] && c[k] > 0) c[k]--;
    }
  }
}
function choisirIAReco(main, camp2, finesse, hasard = Math.random) {
  const notes = main.map((c) => {
    let v = nature(c) === "anomalie" ? c.atk * (effetDe(c).force ?? 1) + (effetDe(c).alteration ? 12 : 0) : c.def * 0.6;
    if (nature(c) === "soutien" && soutien(c) === "site") v = camp2.integrite < 60 ? c.def * 1.2 : 15;
    v *= 1 - (1 - finesse) * hasard();
    return { c, v };
  });
  notes.sort((a, b) => b.v - a.v);
  return notes[0].c;
}

// serveur/jcjReco.ts
var autre = (c) => c === "a" ? "b" : "a";
var COTES = ["a", "b"];
var cote = (x) => x === "joueur" ? "a" : "b";
var camp = (c) => c === "a" ? "joueur" : "ia";
var DUREE_CHOIX_RECO = 25;
var PAUSE_RECO = 5;
var estReco = (etat) => etat?.mode === "reco";
function etatInitialReco(equipes, langue, b, maintenant) {
  return {
    etat: {
      mode: "reco",
      tour: 1,
      phase: "choix",
      echeance: maintenant + DUREE_CHOIX_RECO * 1e3,
      maintenant,
      camps: { a: campReco(), b: campReco() },
      mains: { a: [...equipes.a], b: [...equipes.b] },
      manifestations: {
        a: manifestationDe(equipes.a.map((id) => b.parId.get(id))),
        b: manifestationDe(equipes.b.map((id) => b.parId.get(id)))
      },
      choisi: { a: false, b: false },
      repondu: { a: false, b: false }
    },
    secret: { langue, choix: {}, bonnes: {}, recos: {}, reponses: {} }
  };
}
function aRetirer(options, bonne, n) {
  const mauvaises = options.map((_, i) => i).filter((i) => i !== bonne);
  const retirees = [];
  while (retirees.length < n && mauvaises.length) retirees.push(mauvaises.splice(Math.floor(Math.random() * mauvaises.length), 1)[0]);
  return retirees;
}
function lancer(etat, secret, b, maintenant) {
  const cartes = { a: secret.choix.a, b: secret.choix.b };
  etat.cartes = cartes;
  etat.recos = {};
  secret.recos = {};
  secret.bonnes = {};
  secret.reponses = {};
  let duree = 0;
  for (const x of COTES) {
    const anomalie = b.parId.get(cartes[autre(x)]);
    if (nature(anomalie) !== "anomalie") continue;
    const r = preparerReconfinement(anomalie, etat.camps[x], b.parId.get(cartes[x]));
    secret.recos[x] = r;
    const pub = { effet: r.effet, alteree: r.alteree, actif: r.actif, auto: r.auto };
    if (!r.auto) {
      const q = questionReconfinement(b, anomalie);
      const retirees = aRetirer(q.options, q.bonne, r.retirees);
      const options = r.alteree && r.effet.alteration === "echo" ? appliquerEcho(q.options, q.bonne, retirees) : q.options;
      pub.question = { intitule: q.intitule, document: q.document, options, retirees, duree: r.duree };
      secret.bonnes[x] = q.bonne;
      duree = Math.max(duree, r.duree);
    }
    etat.recos[x] = pub;
  }
  etat.repondu = { a: secret.bonnes.a === void 0, b: secret.bonnes.b === void 0 };
  if (etat.repondu.a && etat.repondu.b) return resoudre2(etat, secret, b, maintenant);
  etat.phase = "question";
  etat.echeance = maintenant + duree * 1e3;
  secret.debut = maintenant;
}
function resoudre2(etat, secret, b, maintenant) {
  const cartes = etat.cartes;
  const C = { joueur: { ...etat.camps.a }, ia: { ...etat.camps.b } };
  const mains = {
    joueur: etat.mains.a.filter((x) => x !== cartes.a),
    ia: etat.mains.b.filter((x) => x !== cartes.b)
  };
  const ev = [];
  const consommes = { joueur: {}, ia: {} };
  for (const x of COTES) {
    const c = b.parId.get(cartes[x]);
    if (nature(c) === "soutien" && soutien(c) === "site") {
      const v = Math.round(c.def * 0.4);
      C[camp(x)].integrite = Math.min(INTEGRITE_SITE, C[camp(x)].integrite + v);
      ev.push({ camp: camp(x), type: "soin", valeur: v, texte: `${c.num ?? c.nm} renforce le Site : +${v}` });
    }
  }
  const reponses = {};
  for (const x of COTES) {
    const y = autre(x);
    const r = secret.recos[y];
    if (!r) continue;
    const anomalie = b.parId.get(cartes[x]);
    const rep = secret.reponses[y];
    const bonne = secret.bonnes[y];
    const issue2 = r.auto ? { reconfinee: r.auto === "reussite", temps: 0 } : { reconfinee: !!rep && rep.choix === bonne, temps: rep?.temps ?? r.duree, regarde: rep?.regarde };
    if (!r.auto && bonne !== void 0) reponses[y] = { choix: rep?.choix ?? null, bonne, temps: issue2.temps };
    const { poche } = appliquerLiberation(camp(x), C, anomalie, r, issue2, ev);
    if (poche && mains[camp(y)].length) mains[camp(y)].splice(Math.floor(Math.random() * mains[camp(y)].length), 1);
    if (issue2.reconfinee) mains[camp(x)].push(anomalie.id);
    if (!r.auto) remplir(C[camp(y)], gainReponse(issue2.reconfinee, issue2.temps));
    for (const k of ["reconfinementsAuto", "questionsCourtes", "echecsAuto", "questionsFaciles"]) consommes[camp(y)][k] = true;
  }
  finDeTour(C, consommes, ev);
  for (const x of COTES) {
    const c = b.parId.get(cartes[x]);
    if (nature(c) === "soutien" && soutien(c) === "protocole") appliquerProtocole(c, camp(x), C, ev);
  }
  etat.camps = { a: C.joueur, b: C.ia };
  etat.mains = { a: mains.joueur, b: mains.ia };
  etat.dernier = { tour: etat.tour, cartes, evenements: ev.map((e) => ({ ...e, cote: cote(e.camp) })), reponses };
  etat.recos = void 0;
  etat.cartes = void 0;
  secret.choix = {};
  secret.bonnes = {};
  secret.recos = {};
  secret.reponses = {};
  secret.debut = void 0;
  if (termine(etat.tour, C.joueur, C.ia) || !mains.joueur.length || !mains.ia.length) {
    const issue2 = issueReco(C.joueur, C.ia);
    etat.phase = "fin";
    etat.fin = { issue: issue2 === "victoire" ? "a" : issue2 === "defaite" ? "b" : "nul" };
    return;
  }
  etat.tour++;
  etat.phase = "choix";
  etat.choisi = { a: false, b: false };
  etat.repondu = { a: false, b: false };
  etat.echeance = maintenant + (DUREE_CHOIX_RECO + PAUSE_RECO) * 1e3;
}
function choisirReco(etat, secret, c, idCarte, b, maintenant) {
  if (etat.phase !== "choix") throw new Erreur(409, "Ce n'est pas le moment de jouer une carte");
  if (etat.choisi[c]) throw new Erreur(409, "Carte d\xE9j\xE0 jou\xE9e pour ce tour");
  if (!etat.mains[c].includes(idCarte)) throw new Erreur(400, "Cette carte n'est plus dans votre main");
  secret.choix[c] = idCarte;
  etat.choisi[c] = true;
  if (etat.choisi.a && etat.choisi.b) lancer(etat, secret, b, maintenant);
}
function repondreReco(etat, secret, c, choix, regarde, b, maintenant) {
  const q = etat.recos?.[c]?.question;
  if (etat.phase !== "question" || !q || secret.debut === void 0) throw new Erreur(409, "Aucun reconfinement en cours");
  if (etat.repondu[c]) throw new Erreur(409, "Vous avez d\xE9j\xE0 r\xE9pondu");
  const ecoule = (maintenant - secret.debut) / 1e3;
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < q.options.length && !q.retirees.includes(choix) && ecoule <= q.duree + GRACE;
  secret.reponses[c] = { choix: valide ? choix : null, temps: Math.min(q.duree, ecoule), regarde };
  etat.repondu[c] = true;
  if (etat.repondu.a && etat.repondu.b) resoudre2(etat, secret, b, maintenant);
}
function manifesterJcj(etat, secret, c) {
  if (etat.phase !== "choix") throw new Erreur(409, "Pas pendant un reconfinement");
  if (etat.camps[c].manifeste || etat.camps[c].manifestation < MANIFESTATION_MAX) throw new Erreur(409, "La jauge de Manifestation n\u2019est pas pleine");
  const C = { joueur: { ...etat.camps.a }, ia: { ...etat.camps.b } };
  const garde = (x) => etat.mains[x].filter((id) => id !== secret.choix[x]);
  const mains = { joueur: garde("a"), ia: garde("b") };
  manifester(etat.manifestations[c], camp(c), C, mains);
  for (const x of COTES) if (secret.choix[x]) mains[camp(x)].push(secret.choix[x]);
  etat.camps = { a: C.joueur, b: C.ia };
  etat.mains = { a: mains.joueur, b: mains.ia };
  etat.manifestee = { cote: c, m: etat.manifestations[c], n: (etat.manifestee?.n ?? 0) + 1 };
}
function appliquerDelaisReco(etat, secret, b, maintenant) {
  if (etat.phase === "choix" && maintenant > etat.echeance) {
    for (const c of COTES) {
      if (!etat.choisi[c]) {
        secret.choix[c] = etat.mains[c][0];
        etat.choisi[c] = true;
      }
    }
    lancer(etat, secret, b, maintenant);
    return true;
  }
  if (etat.phase === "question" && maintenant > etat.echeance + GRACE * 1e3) {
    for (const c of COTES) {
      if (!etat.repondu[c]) {
        secret.reponses[c] = { choix: null, temps: etat.recos?.[c]?.question?.duree ?? 20, regarde: false };
        etat.repondu[c] = true;
      }
    }
    resoudre2(etat, secret, b, maintenant);
    return true;
  }
  return false;
}

// serveur/jcj.ts
var DUREE_CHOIX = 20;
var PAUSE_RESULTAT = 4;
var autre2 = (c) => c === "a" ? "b" : "a";
var COTES2 = ["a", "b"];
var restantes = (etat, secret, cote2) => secret.mains[cote2].filter((id) => !etat.jouees[cote2].includes(id));
function sujetDeLaManche(secret, manche) {
  const premier = secret.premier ?? "a";
  return manche % 2 === 1 ? premier : autre2(premier);
}
function lancerQuestion(etat, secret, b, maintenant) {
  const carte = { a: b.parId.get(secret.carte.a), b: b.parId.get(secret.carte.b) };
  const surCarteDe = sujetDeLaManche(secret, etat.manche);
  const q = genererQuestion(b, carte[surCarteDe], carte[autre2(surCarteDe)], false);
  etat.phase = "question";
  etat.question = { intitule: q.intitule, document: q.document, options: q.options, surCarteDe };
  etat.repondu = { a: false, b: false };
  etat.echeance = maintenant + DUREE_QUESTION * 1e3;
  secret.question = { bonne: q.bonne };
  secret.debut = maintenant;
  secret.reponses = {};
}
function resoudre3(etat, secret, b, maintenant) {
  const q = etat.question;
  const bonne = secret.question.bonne;
  const rep = { a: secret.reponses.a, b: secret.reponses.b };
  const carte = { a: b.parId.get(secret.carte.a), b: b.parId.get(secret.carte.b) };
  const ok = { a: rep.a.choix === bonne, b: rep.b.choix === bonne };
  const tousDeux = ok.a && ok.b;
  const inflige = {
    a: ok.a ? degats(carte.a, carte.b, rep.a.temps, tousDeux && rep.a.temps < rep.b.temps) : 0,
    b: ok.b ? degats(carte.b, carte.a, rep.b.temps, tousDeux && rep.b.temps < rep.a.temps) : 0
  };
  etat.pv = { a: etat.pv.a - inflige.b, b: etat.pv.b - inflige.a };
  etat.jouees = { a: [...etat.jouees.a, carte.a.id], b: [...etat.jouees.b, carte.b.id] };
  etat.dernier = {
    manche: etat.manche,
    intitule: q.intitule,
    options: q.options,
    bonne,
    choix: { a: rep.a.choix, b: rep.b.choix },
    temps: { a: rep.a.temps, b: rep.b.temps },
    degats: { a: inflige.b, b: inflige.a },
    cartes: { a: carte.a.id, b: carte.b.id }
  };
  etat.question = void 0;
  secret.question = void 0;
  secret.debut = void 0;
  secret.carte = {};
  secret.reponses = {};
  if (etat.manche >= MANCHES || etat.pv.a <= 0 || etat.pv.b <= 0) {
    etat.phase = "fin";
    etat.fin = { issue: etat.pv.a > etat.pv.b ? "a" : etat.pv.a < etat.pv.b ? "b" : "nul" };
    return;
  }
  etat.manche++;
  etat.phase = "choix";
  etat.choisi = { a: false, b: false };
  etat.repondu = { a: false, b: false };
  etat.echeance = maintenant + (DUREE_CHOIX + PAUSE_RESULTAT) * 1e3;
}
function choisir2(etat, secret, cote2, idCarte, b, maintenant) {
  if (etat.phase !== "choix") throw new Erreur(409, "Ce n'est pas le moment de choisir une carte");
  if (etat.choisi[cote2]) throw new Erreur(409, "Carte d\xE9j\xE0 choisie pour cette manche");
  if (!restantes(etat, secret, cote2).includes(idCarte)) throw new Erreur(400, "Cette carte n'est plus dans votre main");
  secret.carte[cote2] = idCarte;
  etat.choisi[cote2] = true;
  if (etat.choisi.a && etat.choisi.b) lancerQuestion(etat, secret, b, maintenant);
}
function repondre3(etat, secret, cote2, choix, b, maintenant) {
  if (etat.phase !== "question" || !etat.question || secret.debut === void 0) throw new Erreur(409, "Aucune question en cours");
  if (etat.repondu[cote2]) throw new Erreur(409, "Vous avez d\xE9j\xE0 r\xE9pondu");
  const ecoule = (maintenant - secret.debut) / 1e3;
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < etat.question.options.length && ecoule <= DUREE_QUESTION + GRACE;
  secret.reponses[cote2] = { choix: valide ? choix : null, temps: Math.min(DUREE_QUESTION, ecoule) };
  etat.repondu[cote2] = true;
  if (etat.repondu.a && etat.repondu.b) resoudre3(etat, secret, b, maintenant);
}
function appliquerDelais(etat, secret, b, maintenant) {
  if (etat.phase === "choix" && maintenant > etat.echeance) {
    for (const c of COTES2) {
      if (!etat.choisi[c]) {
        secret.carte[c] = restantes(etat, secret, c)[0];
        etat.choisi[c] = true;
      }
    }
    lancerQuestion(etat, secret, b, maintenant);
    return true;
  }
  if (etat.phase === "question" && maintenant > etat.echeance + GRACE * 1e3) {
    for (const c of COTES2) {
      if (!etat.repondu[c]) {
        secret.reponses[c] = { choix: null, temps: DUREE_QUESTION };
        etat.repondu[c] = true;
      }
    }
    resoudre3(etat, secret, b, maintenant);
    return true;
  }
  return false;
}
async function lire3(env2, idDuel, idJoueur) {
  const lu = await rpc(env2, "jcj_lire", { p_duel: idDuel, p_joueur: idJoueur });
  if (!lu) throw new Erreur(404, "Duel introuvable");
  return { ...lu, cote: lu.joueurA === idJoueur ? "a" : "b" };
}
async function initialiser(env2, prep, maintenant) {
  const b = await base(env2, prep.langue);
  if ([...prep.equipeA, ...prep.equipeB].some((id) => !b.parId.has(id))) throw new Erreur(409, "Nouvelles fiches disponibles : rechargez la page");
  const { etat, secret } = etatInitialReco({ a: prep.equipeA, b: prep.equipeB }, prep.langue, b, maintenant);
  await rpc(env2, "jcj_ecrire", { p_duel: prep.id, p_version: 0, p_etat: etat, p_secret: secret });
}
function vue2(lu, id) {
  const moi = lu.cote;
  if (estReco(lu.etat)) {
    const secret = lu.secret;
    return {
      id,
      cote: moi,
      classe: lu.classe,
      statut: lu.statut,
      moi: { pseudo: moi === "a" ? lu.pseudoA : lu.pseudoB, elo: moi === "a" ? lu.eloA : lu.eloB },
      adversaire: { pseudo: moi === "a" ? lu.pseudoB : lu.pseudoA, elo: moi === "a" ? lu.eloB : lu.eloA },
      etat: lu.etat,
      main: lu.etat.mains[moi],
      maCarte: secret?.choix[moi] ?? null,
      gains: lu.resultat?.[moi] ?? null
    };
  }
  const etat = lu.etat;
  const secretClassique = lu.secret;
  return {
    id,
    cote: moi,
    classe: lu.classe,
    statut: lu.statut,
    moi: { pseudo: moi === "a" ? lu.pseudoA : lu.pseudoB, elo: moi === "a" ? lu.eloA : lu.eloB },
    adversaire: { pseudo: moi === "a" ? lu.pseudoB : lu.pseudoA, elo: moi === "a" ? lu.eloB : lu.eloA },
    etat,
    main: secretClassique && etat.jouees ? secretClassique.mains[moi].filter((c) => !etat.jouees[moi].includes(c)) : [],
    maCarte: secretClassique?.carte[moi] ?? null,
    gains: lu.resultat?.[moi] ?? null
  };
}
async function modifier(env2, idDuel, idJoueur, maintenant, action) {
  for (let essai = 0; essai < 4; essai++) {
    const lu = await lire3(env2, idDuel, idJoueur);
    if (lu.statut !== "en_cours" || !lu.secret) return { lu, profil: null };
    const etat = structuredClone(lu.etat);
    const secret = structuredClone(lu.secret);
    const b = await base(env2, secret.langue);
    let change = estReco(etat) ? appliquerDelaisReco(etat, secret, b, maintenant) : appliquerDelais(etat, secret, b, maintenant);
    if (action && etat.phase !== "fin") change = action(etat, secret, lu.cote, b) !== false || change;
    if (!change) return { lu, profil: null };
    etat.maintenant = maintenant;
    if (etat.phase === "fin") {
      try {
        const gains = await rpc(env2, "jcj_clore", {
          p_duel: idDuel,
          p_version: lu.version,
          p_etat: etat,
          p_issue: etat.fin.issue
        });
        return { lu: await lire3(env2, idDuel, idJoueur), profil: gains[lu.cote].profil };
      } catch (e) {
        if (essai < 3 && e instanceof Erreur && /déjà terminé/.test(e.message)) continue;
        throw e;
      }
    }
    if (await rpc(env2, "jcj_ecrire", { p_duel: idDuel, p_version: lu.version, p_etat: etat, p_secret: secret })) {
      return { lu: { ...lu, etat, secret, version: lu.version + 1 }, profil: null };
    }
  }
  throw new Erreur(409, "Le duel a chang\xE9 entre-temps : r\xE9essayez");
}
var ACTIONS_JCJ = /* @__PURE__ */ new Set([
  "jcj_file",
  "jcj_quitter",
  "jcj_defier",
  "jcj_repondre_defi",
  "jcj_etat",
  "jcj_jouer",
  "jcj_repondre",
  "jcj_manifester",
  "jcj_abandonner"
]);
async function etatDuel(env2, idDuel, idJoueur, maintenant) {
  let lu = await lire3(env2, idDuel, idJoueur);
  if (lu.statut === "preparation" && lu.version === 0) {
    try {
      await initialiser(env2, await rpc(env2, "jcj_preparer", { p_duel: idDuel, p_joueur: idJoueur }), maintenant);
    } catch (e) {
      if (!(e instanceof Erreur && e.statut === 409)) throw e;
    }
    lu = await lire3(env2, idDuel, idJoueur);
  }
  const { lu: apres, profil } = await modifier(env2, idDuel, idJoueur, maintenant);
  return { ...vue2(apres, idDuel), profil };
}
async function traiterJcj(env2, idJoueur, action, corps, maintenant) {
  const idDuel = texte(corps.id);
  switch (action) {
    case "jcj_file": {
      const r = await rpc(env2, "jcj_entrer_file", { p_joueur: idJoueur });
      if (r.preparer) {
        await initialiser(env2, r.preparer, maintenant);
        return { duel: await etatDuel(env2, r.preparer.id, idJoueur, maintenant) };
      }
      if (r.enCours) return { duel: await etatDuel(env2, r.enCours, idJoueur, maintenant) };
      return { attente: true, enFile: r.enFile ?? 1 };
    }
    case "jcj_quitter":
      await rpc(env2, "jcj_quitter_file", { p_joueur: idJoueur });
      return { ok: true };
    case "jcj_defier":
      return rpc(env2, "jcj_defier", { p_joueur: idJoueur, p_pseudo: texte(corps.pseudo) });
    case "jcj_repondre_defi": {
      const r = await rpc(env2, "jcj_repondre_defi", {
        p_joueur: idJoueur,
        p_duel: idDuel,
        p_accepter: corps.accepter === true
      });
      if (!r.preparer) return { refuse: true };
      await initialiser(env2, r.preparer, maintenant);
      return { duel: await etatDuel(env2, idDuel, idJoueur, maintenant) };
    }
    case "jcj_etat":
      return etatDuel(env2, idDuel, idJoueur, maintenant);
    case "jcj_jouer": {
      const idCarte = texte(corps.carte);
      const { lu, profil } = await modifier(
        env2,
        idDuel,
        idJoueur,
        maintenant,
        (etat, secret, cote2, b) => estReco(etat) ? choisirReco(etat, secret, cote2, idCarte, b, maintenant) : choisir2(etat, secret, cote2, idCarte, b, maintenant)
      );
      return { ...vue2(lu, idDuel), profil };
    }
    case "jcj_repondre": {
      const { lu, profil } = await modifier(
        env2,
        idDuel,
        idJoueur,
        maintenant,
        (etat, secret, cote2, b) => estReco(etat) ? repondreReco(etat, secret, cote2, corps.choix, corps.regarde === true, b, maintenant) : repondre3(etat, secret, cote2, corps.choix, b, maintenant)
      );
      return { ...vue2(lu, idDuel), profil };
    }
    case "jcj_manifester": {
      const { lu, profil } = await modifier(env2, idDuel, idJoueur, maintenant, (etat, secret, cote2) => {
        if (!estReco(etat)) throw new Erreur(409, "Pas de Manifestation dans ce duel");
        manifesterJcj(etat, secret, cote2);
      });
      return { ...vue2(lu, idDuel), profil };
    }
    case "jcj_abandonner": {
      const { lu, profil } = await modifier(env2, idDuel, idJoueur, maintenant, (etat, _secret, cote2) => {
        etat.phase = "fin";
        etat.fin = { issue: autre2(cote2), abandon: cote2 };
      });
      return { ...vue2(lu, idDuel), profil };
    }
  }
  throw new Erreur(400, "Action inconnue");
}

// serveur/reconfinement.ts
var ACTIONS_RECO = /* @__PURE__ */ new Set(["reco_debuter", "reco_jouer", "reco_repondre", "reco_manifester"]);
async function lire4(env2, id, joueur2) {
  const r = await rpc(env2, "duel_lire", { p_duel: id, p_joueur: joueur2 });
  if (!r?.etat || r.etat.mode !== "reco") throw new Erreur(404, "Confrontation introuvable ou d\xE9j\xE0 termin\xE9e");
  return { etat: r.etat, version: r.version };
}
async function ecrire3(env2, id, joueur2, version, etat) {
  const ok = await rpc(env2, "duel_ecrire", { p_duel: id, p_joueur: joueur2, p_version: version, p_etat: etat });
  if (!ok) throw new Erreur(409, "La confrontation a chang\xE9 entre-temps : rechargez la page");
}
var adversaireDe2 = (niveau) => ADVERSAIRES.find((a) => a.niveau === niveau);
function vuePublique2(etat, b) {
  return {
    tour: etat.tour,
    main: etat.main,
    cartesIA: etat.mainIA.length,
    // La main de l'IA est sur la table : on joue en sachant ce qui peut sortir d'en face
    mainIA: etat.mainIA,
    joueur: etat.joueur,
    ia: etat.ia,
    bonnes: etat.bonnes,
    manifestation: manifestationDe(etat.equipe.map((id) => b.parId.get(id)))
  };
}
async function debuter3(env2, idJoueur, corps) {
  const adversaire = ADVERSAIRES.find((a) => a.niveau === corps.niveau);
  if (!adversaire) throw new Erreur(400, "Adversaire inconnu");
  const prep = await rpc(env2, "duel_preparer", { p_joueur: idJoueur, p_niveau: adversaire.niveau });
  const b = await base(env2, prep.langue);
  if (prep.equipe.some((id) => !b.parId.has(id))) throw new Erreur(409, "Nouvelles fiches disponibles : rechargez la page");
  const effets = effetsEquipe(prep.equipe.map((id) => b.parId.get(id)));
  const etat = {
    mode: "reco",
    niveau: adversaire.niveau,
    langue: prep.langue,
    equipe: prep.equipe,
    main: prep.equipe,
    mainIA: deckAdversaire(b, adversaire).map((c) => c.id),
    tour: 1,
    joueur: { ...campReco(), integrite: campReco().integrite + effets.integrite },
    ia: campReco(),
    bonnes: 0,
    questions: 0,
    phase: "choix",
    revele: false,
    bonus: effets.temps,
    retrait: effets.retrait,
    hesitation: effets.hesitation
  };
  await ecrire3(env2, prep.id, idJoueur, 0, etat);
  return { id: prep.id, ...vuePublique2(etat, b) };
}
function aRetirer2(options, bonne, n) {
  const mauvaises = options.map((_, i) => i).filter((i) => i !== bonne);
  const retirees = [];
  while (retirees.length < n && mauvaises.length) retirees.push(mauvaises.splice(Math.floor(Math.random() * mauvaises.length), 1)[0]);
  return retirees;
}
async function jouer2(env2, idJoueur, corps, maintenant) {
  const id = texte(corps.id);
  const { etat, version } = await lire4(env2, id, idJoueur);
  if (etat.phase !== "choix") throw new Erreur(409, "Un reconfinement attend votre r\xE9ponse");
  const idCarte = texte(corps.carte);
  if (!etat.main.includes(idCarte)) throw new Erreur(400, "Cette carte n'est plus dans votre main");
  const b = await base(env2, etat.langue);
  const adversaire = adversaireDe2(etat.niveau);
  const carte = b.parId.get(idCarte);
  const carteIA = choisirIAReco(
    etat.mainIA.map((x) => b.parId.get(x)),
    etat.ia,
    adversaire.precision
  );
  let recoIA;
  let reponseIA;
  if (nature(carte) === "anomalie") {
    recoIA = preparerReconfinement(carte, etat.ia, carteIA);
    if (recoIA.auto) reponseIA = { juste: recoIA.auto === "reussite", temps: 0 };
    else {
      const q = questionReconfinement(b, carte);
      const malus = (recoIA.alteree ? 0.15 : 0) - recoIA.retirees * 0.1;
      const r = reponseAdversaire({ ...adversaire, precision: Math.max(0.15, adversaire.precision - malus) }, q);
      const t = r.temps + (etat.hesitation ?? 0);
      reponseIA = { juste: r.choix === q.bonne && t <= recoIA.duree, temps: Math.min(t, recoIA.duree) };
    }
  }
  const suivant = { ...etat, coup: idCarte, coupIA: carteIA.id, recoIA, reponseIA };
  const revelation = { carteIA: carteIA.id, tempsIA: reponseIA && !recoIA?.auto ? reponseIA.temps : void 0 };
  if (nature(carteIA) === "anomalie") {
    const reco = preparerReconfinement(carteIA, etat.joueur, carte);
    if (!reco.auto) {
      const q = questionReconfinement(b, carteIA);
      const retirees = aRetirer2(q.options, q.bonne, reco.retirees + (etat.retrait && etat.questions === 0 ? 1 : 0));
      const options = reco.alteree && reco.effet.alteration === "echo" ? appliquerEcho(q.options, q.bonne, retirees) : q.options;
      const duree = reco.duree + (etat.bonus ?? 0);
      const question2 = { intitule: q.intitule, document: q.document, options, bonne: q.bonne, retirees, duree };
      await ecrire3(env2, id, idJoueur, version, { ...suivant, phase: "question", question: question2, reco, debut: maintenant });
      return {
        ...revelation,
        question: { intitule: q.intitule, document: q.document, options, retirees, duree },
        reco: { effet: reco.effet, alteree: reco.alteree, actif: reco.actif }
      };
    }
    const res2 = await resoudre4(env2, id, idJoueur, version, { ...suivant, reco }, b, { reconfinee: reco.auto === "reussite", temps: 0 }, null);
    return { ...revelation, auto: reco.auto, resultat: res2 };
  }
  const res = await resoudre4(env2, id, idJoueur, version, suivant, b, null, null);
  return { ...revelation, resultat: res };
}
async function repondre4(env2, idJoueur, corps, maintenant) {
  const id = texte(corps.id);
  const { etat, version } = await lire4(env2, id, idJoueur);
  if (etat.phase !== "question" || !etat.question || !etat.reco || etat.debut === void 0) throw new Erreur(409, "Aucun reconfinement en cours");
  const q = etat.question;
  const ecoule = (maintenant - etat.debut) / 1e3;
  const choix = corps.choix;
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < q.options.length && !q.retirees.includes(choix) && ecoule <= q.duree + GRACE;
  const choixRetenu = valide ? choix : null;
  const temps = Math.min(q.duree, ecoule);
  const juste = choixRetenu === q.bonne;
  const b = await base(env2, etat.langue);
  const res = await resoudre4(
    env2,
    id,
    idJoueur,
    version,
    etat,
    b,
    { reconfinee: juste, temps, regarde: corps.regarde === true },
    { choix: choixRetenu, bonne: q.bonne }
  );
  return res;
}
async function resoudre4(env2, id, idJoueur, version, etat, b, issueJoueur, reponse) {
  const carte = b.parId.get(etat.coup);
  const carteIA = b.parId.get(etat.coupIA);
  const camps = { joueur: { ...etat.joueur }, ia: { ...etat.ia } };
  const mains = { joueur: etat.main.filter((x) => x !== carte.id), ia: etat.mainIA.filter((x) => x !== carteIA.id) };
  const evenements = [];
  const consommes = { joueur: {}, ia: {} };
  for (const [x, c] of [
    ["joueur", carte],
    ["ia", carteIA]
  ]) {
    if (nature(c) === "soutien" && soutien(c) === "site") {
      const v = Math.round(c.def * 0.4);
      camps[x].integrite = Math.min(INTEGRITE_SITE, camps[x].integrite + v);
      evenements.push({ camp: x, type: "soin", valeur: v, texte: `${c.num ?? c.nm} renforce le Site : +${v}` });
    }
  }
  const poche = (x) => {
    if (mains[x].length) mains[x].splice(Math.floor(Math.random() * mains[x].length), 1);
  };
  if (etat.recoIA && etat.reponseIA) {
    const r = appliquerLiberation("joueur", camps, carte, etat.recoIA, { reconfinee: etat.reponseIA.juste, temps: etat.reponseIA.temps }, evenements);
    if (r.poche) poche("ia");
    if (etat.reponseIA.juste) mains.joueur.push(carte.id);
    if (!etat.recoIA.auto) remplir(camps.ia, gainReponse(etat.reponseIA.juste, etat.reponseIA.temps));
    for (const k of ["reconfinementsAuto", "questionsCourtes", "echecsAuto", "questionsFaciles"]) consommes.ia[k] = true;
  }
  if (etat.reco && issueJoueur) {
    const r = appliquerLiberation("ia", camps, carteIA, etat.reco, issueJoueur, evenements);
    if (r.poche) poche("joueur");
    if (issueJoueur.reconfinee) mains.ia.push(carteIA.id);
    if (reponse) remplir(camps.joueur, gainReponse(issueJoueur.reconfinee, issueJoueur.temps));
    for (const k of ["reconfinementsAuto", "questionsCourtes", "echecsAuto", "questionsFaciles"]) consommes.joueur[k] = true;
  }
  finDeTour(camps, consommes, evenements);
  for (const [x, c] of [
    ["joueur", carte],
    ["ia", carteIA]
  ])
    if (nature(c) === "soutien" && soutien(c) === "protocole") appliquerProtocole(c, x, camps, evenements);
  if (camps.ia.manifestation >= MANIFESTATION_MAX && !camps.ia.manifeste && camps.ia.integrite > 0) {
    evenements.push(...manifester(URGENCE, "ia", camps, mains));
  }
  const suivant = {
    ...etat,
    phase: "choix",
    tour: etat.tour + 1,
    joueur: camps.joueur,
    ia: camps.ia,
    main: mains.joueur,
    mainIA: mains.ia,
    bonnes: etat.bonnes + (reponse && issueJoueur?.reconfinee ? 1 : 0),
    questions: etat.questions + (reponse ? 1 : 0),
    coup: void 0,
    coupIA: void 0,
    question: void 0,
    reco: void 0,
    recoIA: void 0,
    reponseIA: void 0,
    debut: void 0
  };
  const resultat = {
    choix: reponse?.choix ?? null,
    bonne: reponse?.bonne,
    temps: issueJoueur?.temps,
    reponseIA: etat.reponseIA,
    evenements
  };
  if (!termine(etat.tour, camps.joueur, camps.ia) && mains.joueur.length && mains.ia.length) {
    await ecrire3(env2, id, idJoueur, version, suivant);
    return { ...resultat, ...vuePublique2(suivant, b), fin: null };
  }
  const issue2 = issueReco(camps.joueur, camps.ia);
  const questions = Math.min(5, Math.max(1, suivant.questions));
  const gains = await rpc(env2, "duel_clore", {
    p_duel: id,
    p_joueur: idJoueur,
    p_version: version,
    p_etat: suivant,
    p_issue: issue2,
    p_bonnes: Math.min(questions, suivant.bonnes),
    p_questions: questions
  });
  return { ...resultat, ...vuePublique2(suivant, b), fin: { issue: issue2, ...gains } };
}
async function manifesterJoueur(env2, idJoueur, corps) {
  const id = texte(corps.id);
  const { etat, version } = await lire4(env2, id, idJoueur);
  if (etat.phase !== "choix") throw new Erreur(409, "Pas pendant un reconfinement");
  if (etat.joueur.manifeste || etat.joueur.manifestation < MANIFESTATION_MAX) throw new Erreur(409, "La jauge de Manifestation n\u2019est pas pleine");
  const b = await base(env2, etat.langue);
  const m = manifestationDe(etat.equipe.map((x) => b.parId.get(x)));
  const camps = { joueur: { ...etat.joueur }, ia: { ...etat.ia } };
  const mains = { joueur: [...etat.main], ia: [...etat.mainIA] };
  const evenements = manifester(m, "joueur", camps, mains);
  const suivant = { ...etat, joueur: camps.joueur, ia: camps.ia, main: mains.joueur, mainIA: mains.ia, revele: etat.revele || m.id === "revelation" };
  await ecrire3(env2, id, idJoueur, version, suivant);
  return { declenchee: m, evenements, ...vuePublique2(suivant, b) };
}
async function traiterReco(env2, idJoueur, action, corps, maintenant) {
  switch (action) {
    case "reco_debuter":
      return debuter3(env2, idJoueur, corps);
    case "reco_jouer":
      return jouer2(env2, idJoueur, corps, maintenant);
    case "reco_manifester":
      return manifesterJoueur(env2, idJoueur, corps);
    default:
      return repondre4(env2, idJoueur, corps, maintenant);
  }
}

// serveur/push.ts
var credits = (n) => `${Number(n ?? 0).toLocaleString("fr-FR")} \u20B5`;
var rang = (r) => `${r ?? "?"}${r === 1 ? "er" : "e"}`;
function contenu(type, d, b) {
  const c = typeof d.carte === "string" ? b?.parId.get(d.carte) : void 0;
  const nom3 = c ? designation(c) : "une carte";
  const variante = typeof d.variante === "string" && d.variante !== "std" ? " (variante)" : "";
  const marche = (onglet) => `/?ecran=marche&onglet=${onglet}`;
  switch (type) {
    case "souhait_en_vente":
      return {
        titre: "Carte souhait\xE9e en vente",
        texte: `${nom3}${variante} est en vente \xE0 partir de ${credits(d.prix)}.`,
        url: marche("encheres"),
        etiquette: `souhait:${d.enchere}`
      };
    case "surencheri":
      return {
        titre: "Vous \xEAtes surench\xE9ri",
        texte: `${d.par ?? "Un agent"} mise ${credits(d.mise)} sur ${nom3}.`,
        url: marche("encheres"),
        etiquette: `enchere:${d.enchere}`
      };
    case "enchere_gagnee":
      return {
        titre: "Ench\xE8re remport\xE9e",
        texte: `${nom3}${variante} est \xE0 vous pour ${credits(d.prix)}.`,
        url: "/?ecran=collection",
        etiquette: `enchere:${d.enchere}`
      };
    case "vente_conclue":
      return {
        titre: "Vente conclue",
        texte: `${nom3} vendue \xE0 ${d.acheteur ?? "un agent"} pour ${credits(d.prix)}.`,
        url: marche("ventes"),
        etiquette: `vente:${d.enchere}`
      };
    case "vente_invendue":
      return { titre: "Vente sans preneur", texte: `${nom3} revient dans vos archives.`, url: marche("ventes"), etiquette: `vente:${d.enchere}` };
    case "echange_recu":
      return {
        titre: "Proposition d\u2019\xE9change",
        texte: `${d.de ?? "Un agent"} vous propose un \xE9change.`,
        url: marche("echanges"),
        etiquette: `echange:${d.offre}`
      };
    case "echange_accepte":
      return { titre: "\xC9change accept\xE9", texte: `${d.avec ?? "L\u2019agent"} a accept\xE9 votre \xE9change.`, url: marche("echanges"), etiquette: `echange:${d.offre}` };
    case "echange_refuse":
      return { titre: "\xC9change refus\xE9", texte: `${d.avec ?? "L\u2019agent"} a refus\xE9 votre \xE9change.`, url: marche("echanges"), etiquette: `echange:${d.offre}` };
    case "epreuve_resultat":
      return {
        titre: "\xC9preuve de la semaine",
        texte: `${rang(d.rang)} sur ${d.participants ?? "?"} avec ${d.score ?? 0} points : +${credits(d.credits)}.`,
        url: "/?ecran=duel",
        etiquette: "epreuve"
      };
    case "saison_resultat":
      return { titre: "Saison class\xE9e close", texte: `Vous finissez ${rang(d.rang)} : +${credits(d.credits)}.`, url: "/?ecran=classement", etiquette: "saison" };
    case "raid_vaincu":
      return { titre: "Raid r\xE9ussi", texte: `${nom3} est reconfin\xE9. R\xE9clamez votre part dans la page du clan.`, url: "/?ecran=social", etiquette: "raid" };
    case "dossiers_prets":
      return Number(d.nombre) >= 10 ? {
        titre: "R\xE9serve pleine : 10 dossiers",
        texte: "Plus aucun dossier gratuit n\u2019arrive tant que vous n\u2019en ouvrez pas.",
        url: "/?ecran=booster",
        etiquette: "dossiers"
      } : { titre: "5 dossiers vous attendent", texte: "Votre r\xE9serve de dossiers gratuits se remplit.", url: "/?ecran=booster", etiquette: "dossiers" };
    case "essai":
      return {
        titre: "Notifications activ\xE9es",
        texte: "Surench\xE8res, offres d\u2019\xE9change, ventes et messages arriveront ici, m\xEAme le jeu ferm\xE9.",
        url: "/",
        etiquette: "essai"
      };
    case "message":
      return { titre: `Message de ${d.de ?? "un agent"}`, texte: String(d.texte ?? ""), url: "/?ecran=social", etiquette: `message:${d.de}` };
    default:
      return { titre: "SCP Masters", texte: "Du nouveau au terminal.", url: "/", etiquette: type };
  }
}
var encodeur = new TextEncoder();
function enBase64Url(octets2) {
  let s = "";
  for (const o of octets2) s += String.fromCharCode(o);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function depuisBase64Url(texte2) {
  const b = atob(texte2.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - texte2.length % 4) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function concat(...parties) {
  const r = new Uint8Array(parties.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parties) {
    r.set(p, i);
    i += p.length;
  }
  return r;
}
async function hmac(cle, donnees) {
  const k = await crypto.subtle.importKey("raw", cle, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, donnees));
}
async function chiffrer(texte2, appareil, sel = crypto.getRandomValues(new Uint8Array(16))) {
  const cleAppareil = depuisBase64Url(appareil.p256dh);
  const secret = depuisBase64Url(appareil.auth);
  const ephemere = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const publiqueEphemere = new Uint8Array(await crypto.subtle.exportKey("raw", ephemere.publicKey));
  const publiqueAppareil = await crypto.subtle.importKey("raw", cleAppareil, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: publiqueAppareil }, ephemere.privateKey, 256));
  const prkCle = await hmac(secret, partage);
  const ikm = await hmac(prkCle, concat(encodeur.encode("WebPush: info\0"), cleAppareil, publiqueEphemere, new Uint8Array([1])));
  const prk = await hmac(sel, ikm);
  const cek = (await hmac(prk, concat(encodeur.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(encodeur.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const cle = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const clair = concat(encodeur.encode(texte2), new Uint8Array([2]));
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, cle, clair));
  const entete = new Uint8Array(16 + 4 + 1 + publiqueEphemere.length);
  entete.set(sel, 0);
  new DataView(entete.buffer).setUint32(16, 4096);
  entete[20] = publiqueEphemere.length;
  entete.set(publiqueEphemere, 21);
  return concat(entete, chiffre);
}
async function lireCleVapid(jwk) {
  const j = JSON.parse(jwk);
  const privee = await crypto.subtle.importKey("jwk", { ...j, key_ops: ["sign"] }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const publique = enBase64Url(concat(new Uint8Array([4]), depuisBase64Url(j.x ?? ""), depuisBase64Url(j.y ?? "")));
  return { privee, publique };
}
async function enteteVapid(endpoint, cle, sujet) {
  const json = (o) => enBase64Url(encodeur.encode(JSON.stringify(o)));
  const corps = `${json({ typ: "JWT", alg: "ES256" })}.${json({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: sujet })}`;
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle.privee, encodeur.encode(corps)));
  return `vapid t=${corps}.${enBase64Url(signature)}, k=${cle.publique}`;
}
var SERVICES = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)\//;
function serviceConnu(endpoint) {
  return SERVICES.test(endpoint);
}
async function envoyer(appareil, c, cle, sujet) {
  if (!serviceConnu(appareil.endpoint)) return { statut: 410, raison: "service de notifications inconnu" };
  const corps = await chiffrer(JSON.stringify(c), appareil);
  const r = await fetch(appareil.endpoint, {
    method: "POST",
    redirect: "manual",
    headers: {
      Authorization: await enteteVapid(appareil.endpoint, cle, sujet),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "normal"
      // Pas d'en-tête Topic : Apple le refuse (400 BadWebPushTopic) ; le service worker remplace déjà une notification
      // de même étiquette (tag)
    },
    body: corps
  });
  const raison = r.ok ? "" : (await r.text().catch(() => "")).slice(0, 160);
  if (r.ok) await r.body?.cancel().catch(() => void 0);
  return { statut: r.status, raison };
}
var cleVapid = null;
var enCours = null;
var dernierPassage = 0;
async function traiterPush(env2, maintenant = Date.now()) {
  if (enCours) return enCours;
  if (maintenant - dernierPassage < 1e4) return { envoyes: 0, echecs: 0, desabonnes: 0, patienter: true };
  dernierPassage = maintenant;
  enCours = passerLaFile(env2).finally(() => {
    enCours = null;
  });
  return enCours;
}
async function passerLaFile(env2) {
  if (!env2.vapid) {
    console.error("push : secret VAPID_JWK absent ou vide");
    return { envoyes: 0, echecs: 0, desabonnes: 0, cle: false };
  }
  cleVapid ??= lireCleVapid(env2.vapid);
  const cle = await cleVapid;
  const lot = await rpc(env2, "push_a_envoyer", {});
  if (!lot.length) return { envoyes: 0, echecs: 0, desabonnes: 0 };
  const b = await base(env2, "vf").catch(() => null);
  const desabonnes = [];
  const details = [];
  let envoyes = 0;
  let echecs = 0;
  await Promise.all(
    lot.flatMap(
      (e) => e.appareils.map(async (a) => {
        const service = new URL(a.endpoint).host;
        try {
          const { statut, raison } = await envoyer(a, contenu(e.type, e.donnees, b), cle, env2.site);
          details.push({ type: e.type, service, statut, raison });
          if (statut === 404 || statut === 410) desabonnes.push(a.endpoint);
          else if (statut >= 200 && statut < 300) envoyes++;
          else echecs++;
        } catch (x) {
          details.push({ type: e.type, service, statut: 0, raison: String(x).slice(0, 160) });
          echecs++;
        }
      })
    )
  );
  if (desabonnes.length) await rpc(env2, "push_expires", { p_endpoints: desabonnes });
  console.log("push", JSON.stringify(details));
  return { envoyes, echecs, desabonnes: desabonnes.length, details };
}

// serveur/activite.ts
var PALIERS = [
  { nom: "Habitu\xE9", seuil: 50 },
  { nom: "Pilier", seuil: 250 },
  { nom: "V\xE9t\xE9ran", seuil: 1e3 },
  { nom: "L\xE9gende", seuil: 3e3 }
];
var ECART_MS = 3e4;
var PAGES_PAR_SALON = 5;
var VOIR = 1n << 10n;
function palierPour(messages) {
  let palier = 0;
  PALIERS.forEach((p, i) => {
    if (messages >= p.seuil) palier = i + 1;
  });
  return palier;
}
function compter(messages) {
  const comptes = /* @__PURE__ */ new Map();
  const derniers = /* @__PURE__ */ new Map();
  const tries = [...messages].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  for (const m of tries) {
    if (m.author?.bot || m.webhook_id || m.type !== 0 && m.type !== 19) continue;
    const t = Date.parse(m.timestamp);
    const precedent = derniers.get(m.author.id);
    if (precedent !== void 0 && t - precedent < ECART_MS) continue;
    derniers.set(m.author.id, t);
    comptes.set(m.author.id, (comptes.get(m.author.id) ?? 0) + 1);
  }
  return comptes;
}
function estPublic(s) {
  const tous = s.permission_overwrites?.find((o) => o.id === DISCORD.serveur);
  return !tous || (BigInt(tous.deny) & VOIR) === 0n;
}
var plusGrand = (a, b) => BigInt(a) > BigInt(b) ? a : b;
var normaliser = (s) => s.normalize("NFC").trim().toLowerCase();
async function appeler(env2, chemin, init = {}) {
  const r = await bot(env2, chemin, init);
  if (r.status !== 429) return r;
  const { retry_after = 1 } = await r.json().catch(() => ({}));
  await new Promise((fin) => setTimeout(fin, Math.min(retry_after, 10) * 1e3));
  return bot(env2, chemin, init);
}
async function lire5(env2, chemin) {
  const r = await appeler(env2, chemin);
  if (!r.ok) throw new Erreur(502, `Discord ne r\xE9pond pas (${r.status} sur ${chemin.split("?")[0]})`);
  return await r.json();
}
async function synchroniserActivite(env2) {
  if (!env2.discord) throw new Erreur(503, "Bot Discord non configur\xE9 (secret discordBotSecret absent)");
  const etat = await rpc(env2, "discord_activite_debut", {});
  if (!etat) return { ignore: "Un passage est d\xE9j\xE0 en cours" };
  const g = DISCORD.serveur;
  const salons = await lire5(env2, `/guilds/${g}/channels`);
  const { threads } = await lire5(env2, `/guilds/${g}/threads/active`);
  const publics = new Set(salons.filter(estPublic).map((s) => s.id));
  const lisibles = [
    // Salons texte et d'annonces
    ...salons.filter((s) => (s.type === 0 || s.type === 5) && publics.has(s.id)),
    // Fils actifs (posts des forums, fils des salons) dont le salon parent est public
    ...threads.filter((t) => t.parent_id && publics.has(t.parent_id))
  ];
  const ajouts = /* @__PURE__ */ new Map();
  const curseurs = {};
  let lus = 0;
  for (const s of lisibles) {
    let apres = etat.curseurs[s.id] ?? "0";
    if (!s.last_message_id || BigInt(s.last_message_id) <= BigInt(apres)) continue;
    for (let page = 0; page < PAGES_PAR_SALON; page++) {
      const lot = await lire5(env2, `/channels/${s.id}/messages?after=${apres}&limit=100`);
      if (!lot.length) break;
      lus += lot.length;
      for (const [id, n] of compter(lot)) ajouts.set(id, (ajouts.get(id) ?? 0) + n);
      apres = lot.reduce((max, m) => plusGrand(max, m.id), apres);
      if (lot.length < 100) break;
    }
    curseurs[s.id] = apres;
  }
  const membres = await rpc(env2, "discord_activite_ajouter", {
    p_comptes: Object.fromEntries(ajouts),
    p_curseurs: curseurs
  });
  const aChanger = membres.filter((m) => palierPour(m.messages) !== (m.palier ?? 0));
  let poses = 0;
  if (aChanger.length) {
    const roles = await lire5(env2, `/guilds/${g}/roles`);
    const idsPaliers = PALIERS.map((p) => roles.find((r) => normaliser(r.name).endsWith(normaliser(p.nom)))?.id);
    const manquants = PALIERS.filter((_, i) => !idsPaliers[i]).map((p) => p.nom);
    if (manquants.length) throw new Erreur(500, `R\xF4les d\u2019activit\xE9 introuvables sur le serveur : ${manquants.join(", ")}`);
    for (const m of aChanger) {
      const cible2 = palierPour(m.messages);
      const r = await appeler(env2, `/guilds/${g}/members/${m.id}`);
      if (r.status === 404) {
        await rpc(env2, "discord_activite_palier", { p_id: m.id, p_palier: cible2 });
        continue;
      }
      if (!r.ok) {
        console.error("Discord : membre illisible", m.id, r.status);
        continue;
      }
      const membre = await r.json();
      const nouveaux = [...membre.roles.filter((x) => !idsPaliers.includes(x)), ...cible2 ? [idsPaliers[cible2 - 1]] : []];
      const p = await appeler(env2, `/guilds/${g}/members/${m.id}`, {
        method: "PATCH",
        body: JSON.stringify({ roles: nouveaux }),
        headers: { "X-Audit-Log-Reason": encodeURIComponent("R\xF4le d\u2019activit\xE9") }
      });
      if (!p.ok) {
        console.error("Discord : r\xF4le d\u2019activit\xE9 refus\xE9", m.id, p.status, (await p.text()).slice(0, 300));
        continue;
      }
      poses++;
      await rpc(env2, "discord_activite_palier", { p_id: m.id, p_palier: cible2 });
    }
  }
  return { salons: lisibles.length, messages: lus, membres: ajouts.size, roles: poses };
}
async function reponseActivite(env2, discordId, soiMeme) {
  const a = await rpc(env2, "discord_activite_lire", { p_id: discordId });
  const qui = soiMeme ? "Tu n\u2019as" : `<@${discordId}> n\u2019a`;
  if (!a) return { content: `${qui} encore aucun message compt\xE9. Le d\xE9compte passe toutes les 15 minutes.` };
  const palier = palierPour(a.messages);
  const suivant = PALIERS[palier];
  return {
    embeds: [
      {
        title: "Activit\xE9 sur Nexus",
        color: 6000111,
        description: soiMeme ? void 0 : `<@${discordId}>`,
        fields: [
          { name: "Messages compt\xE9s", value: a.messages.toLocaleString("fr-FR"), inline: true },
          { name: "Rang", value: `${a.rang} sur ${a.total}`, inline: true },
          { name: "R\xF4le", value: palier ? PALIERS[palier - 1].nom : "Aucun pour l\u2019instant", inline: true },
          {
            name: "Prochain r\xF4le",
            value: suivant ? `${suivant.nom} dans ${(suivant.seuil - a.messages).toLocaleString("fr-FR")} messages` : "Tous les r\xF4les sont atteints",
            inline: false
          }
        ],
        footer: { text: "Un message compte s\u2019il arrive 30 s apr\xE8s le pr\xE9c\xE9dent dans le m\xEAme salon \xB7 mis \xE0 jour toutes les 15 min" }
      }
    ]
  };
}

// serveur/discord.ts
var DISCORD = {
  serveur: "1569271113001865256",
  application: "1564369053366222898",
  clePublique: "9f58515e9e013747a6fe78c106498cd8446f88151f60ab4ba9f1b1f1bd41ef27",
  /** Rôles des niveaux d'accréditation, du niveau 0 au niveau 5 (Thaumiel) */
  roles: ["1569331856682516570", "1569331991445250058", "1569332057358860348", "1569332146349543496", "1569332192654397450", "1569332293804367934"]
};
var NIVEAUX = [
  "Niveau 0 \u2014 Personnel non essentiel",
  "Niveau 1 \u2014 Acc\xE8s restreint",
  "Niveau 2 \u2014 Acc\xE8s confidentiel",
  "Niveau 3 \u2014 Secret",
  "Niveau 4 \u2014 Top secret",
  "Niveau 5 \u2014 Thaumiel"
];
var API = "https://discord.com/api/v10";
var SITE = "https://scp-masters.vercel.app";
async function bot(env2, chemin, init = {}) {
  if (!env2.discord) throw new Erreur(503, "Bot Discord non configur\xE9 (secret discordBotSecret absent)");
  return fetch(`${API}${chemin}`, {
    ...init,
    headers: { Authorization: `Bot ${env2.discord}`, "Content-Type": "application/json", ...init.headers ?? {} }
  });
}
async function synchroniserGrade(env2, idJoueur) {
  const i = await rpc(env2, "discord_infos", { p_joueur: idJoueur });
  if (!i?.discord_id) return { lie: false };
  const niveau = Math.max(0, Math.min(5, i.niveau));
  const m = await bot(env2, `/guilds/${DISCORD.serveur}/members/${i.discord_id}`);
  if (m.status === 404) return { lie: true, membre: false, niveau };
  if (!m.ok) throw new Erreur(502, `Discord ne r\xE9pond pas (${m.status})`);
  const membre = await m.json();
  const roles = [...membre.roles.filter((r2) => !DISCORD.roles.includes(r2)), DISCORD.roles[niveau]];
  const r = await bot(env2, `/guilds/${DISCORD.serveur}/members/${i.discord_id}`, { method: "PATCH", body: JSON.stringify({ roles }) });
  if (!r.ok) throw new Erreur(502, `Le grade n\u2019a pas pu \xEAtre pos\xE9 (${r.status}) : le r\xF4le du bot est-il au-dessus des r\xF4les de niveau ?`);
  await rpc(env2, "discord_grade_enregistre", { p_joueur: idJoueur, p_grade: niveau });
  return { lie: true, membre: true, niveau };
}
var COMMANDES = [
  {
    name: "carte",
    description: "La fiche d\u2019une carte de SCP Masters",
    options: [{ type: 3, name: "nom", description: "D\xE9signation ou nom (ex. SCP-173, The Sculpture)", required: true }]
  },
  {
    name: "profil",
    description: "Le profil d\u2019un agent de SCP Masters",
    options: [{ type: 3, name: "pseudo", description: "Pseudo de l\u2019agent", required: true }]
  },
  { name: "podium", description: "Le podium de la derni\xE8re \xC9preuve et le haut du classement" },
  {
    name: "activite",
    description: "Tes messages compt\xE9s sur le serveur et ton prochain r\xF4le d\u2019activit\xE9",
    options: [{ type: 6, name: "membre", description: "Voir l\u2019activit\xE9 d\u2019un autre membre", required: false }]
  }
];
async function installerCommandes(env2, idJoueur) {
  if (!await rpc(env2, "discord_est_createur", { p_joueur: idJoueur })) throw new Erreur(403, "R\xE9serv\xE9 au cr\xE9ateur du jeu");
  const r = await bot(env2, `/applications/${DISCORD.application}/guilds/${DISCORD.serveur}/commands`, { method: "PUT", body: JSON.stringify(COMMANDES) });
  if (!r.ok) throw new Erreur(502, `Discord a refus\xE9 les commandes (${r.status}) : le bot a-t-il \xE9t\xE9 invit\xE9 avec \xAB applications.commands \xBB ?`);
  return { commandes: COMMANDES.length };
}
var octets = (hex) => new Uint8Array((hex.match(/../g) ?? []).map((h) => parseInt(h, 16)));
async function signatureValide(corps, signature, horodatage, clePublique = DISCORD.clePublique) {
  try {
    const cle = await crypto.subtle.importKey("raw", octets(clePublique), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", cle, octets(signature), new TextEncoder().encode(horodatage + corps));
  } catch {
    return false;
  }
}
var couleur = (hex) => parseInt(hex.replace("#", ""), 16) || 13777452;
function chercher(cartes, texte2) {
  const q = texte2.trim().toLowerCase();
  const nombre = q.match(/^(?:scp-?)?(\d{1,4})$/)?.[1];
  if (nombre) {
    const num = `SCP-${nombre.padStart(3, "0")}`.toLowerCase();
    const c = cartes.find((x) => x.num?.toLowerCase() === num);
    if (c) return c;
  }
  const exacte = cartes.find((x) => x.id.toLowerCase() === q || x.num?.toLowerCase() === q || x.nm.toLowerCase() === q);
  if (exacte) return exacte;
  return cartes.filter((x) => x.nm.toLowerCase().includes(q) || x.num?.toLowerCase().includes(q)).sort((a, b) => a.p - b.p)[0];
}
async function reponseCarte(env2, texte2) {
  const b = await base(env2, "vf");
  const c = chercher(b.cartes, texte2);
  if (!c) return { content: `Aucune fiche ne correspond \xE0 \xAB ${texte2.slice(0, 60)} \xBB.` };
  const r = RARETES[c.ra];
  const champs = [
    { name: "Type", value: TYPES[c.k].nom, inline: true },
    ...nomClasse(c) ? [{ name: "Classe", value: nomClasse(c), inline: true }] : [],
    { name: "Raret\xE9", value: r.nom, inline: true },
    { name: "Menace / Confinement", value: `${c.atk} / ${c.def}`, inline: true },
    ...c.a ? [{ name: "Auteur", value: c.a, inline: true }] : [],
    ...c.y ? [{ name: "Publication", value: String(c.y), inline: true }] : []
  ];
  const image = b.vignette(c);
  return {
    embeds: [
      {
        title: `${designation(c)}${c.num && c.num !== c.nm ? ` \u2014 ${c.nm}` : ""}`,
        url: SITE,
        color: couleur(r.couleur),
        fields: champs,
        ...image ? { thumbnail: { url: image } } : {},
        footer: { text: "SCP Masters \xB7 \xE0 collectionner sur scp-masters.vercel.app" }
      }
    ]
  };
}
async function reponseProfil(env2, pseudo) {
  const p = await rpc(env2, "discord_profil", { p_pseudo: pseudo });
  if (!p) return { content: `Aucun agent ne s\u2019appelle \xAB ${pseudo.slice(0, 40)} \xBB.` };
  return {
    embeds: [
      {
        title: `Dossier de l\u2019agent ${p.pseudo}`,
        url: SITE,
        color: 15774780,
        fields: [
          { name: "Accr\xE9ditation", value: NIVEAUX[Math.max(0, Math.min(5, p.niveau))], inline: false },
          { name: "Elo", value: String(p.elo), inline: true },
          { name: "Entre agents", value: `${p.jcj.victoires} V \xB7 ${p.jcj.defaites} D \xB7 ${p.jcj.nuls} N`, inline: true },
          { name: "Collection", value: `${p.fiches.toLocaleString("fr-FR")} fiches \xB7 ${p.mythiques} Mythique${p.mythiques > 1 ? "s" : ""}`, inline: true },
          ...p.clan ? [{ name: "Clan", value: `[${p.clan.tag}] ${p.clan.nom}`, inline: true }] : []
        ],
        footer: { text: "SCP Masters" }
      }
    ]
  };
}
async function reponsePodium(env2) {
  const p = await rpc(env2, "discord_podium", {});
  const medaille = (i) => ["\u{1F947}", "\u{1F948}", "\u{1F949}"][i] ?? "\xB7";
  const epreuve = p.epreuve?.podium.length ? p.epreuve.podium.map((x, i) => `${medaille(i)} **${x.pseudo}** \xB7 ${x.score} points`).join("\n") : "Pas encore d\u2019\xC9preuve close.";
  const elo = p.elo.length ? p.elo.map((x, i) => `${medaille(i)} **${x.pseudo}** \xB7 ${x.elo} Elo`).join("\n") : "\u2014";
  return {
    embeds: [
      {
        title: "Podiums de SCP Masters",
        url: SITE,
        color: 15774780,
        fields: [
          { name: p.epreuve ? `\xC9preuve de la semaine du ${p.epreuve.semaine.split("-").reverse().slice(0, 2).join("/")}` : "\xC9preuve", value: epreuve },
          { name: "Classement Elo", value: elo }
        ]
      }
    ]
  };
}
async function traiterInteraction(req, env2) {
  const corps = await req.text();
  const valide = await signatureValide(
    corps,
    req.headers.get("X-Signature-Ed25519") ?? "",
    req.headers.get("X-Signature-Timestamp") ?? "",
    env2.discordClePublique ?? DISCORD.clePublique
  );
  if (!valide) return new Response("Signature invalide", { status: 401 });
  const i = JSON.parse(corps);
  const json = (d) => new Response(JSON.stringify(d), { headers: { "Content-Type": "application/json" } });
  if (i.type === 1) return json({ type: 1 });
  if (i.type !== 2 || !i.data) return json({ type: 4, data: { content: "Commande inconnue." } });
  const option = (nom3) => String(i.data?.options?.find((o) => o.name === nom3)?.value ?? "");
  const preparation = (async () => {
    try {
      return i.data.name === "carte" ? await reponseCarte(env2, option("nom")) : i.data.name === "profil" ? await reponseProfil(env2, option("pseudo")) : i.data.name === "podium" ? await reponsePodium(env2) : i.data.name === "activite" ? await (async () => {
        const auteur = i.member?.user.id ?? i.user?.id ?? "";
        const cible2 = option("membre") || auteur;
        return reponseActivite(env2, cible2, cible2 === auteur);
      })() : { content: "Commande inconnue." };
    } catch (e) {
      console.error("Discord : commande", i.data.name, e instanceof Error ? e.message : e);
      return { content: "Le terminal de la Fondation ne r\xE9pond pas, r\xE9essayez dans un instant." };
    }
  })();
  const sansMention = (m) => ({ ...m, allowed_mentions: { parse: [] } });
  if (!env2.discordDiffere) {
    let minuterie;
    const prete = await Promise.race([preparation, new Promise((r) => minuterie = setTimeout(() => r(null), 2e3))]);
    clearTimeout(minuterie);
    if (prete) return json({ type: 4, data: sansMention(prete) });
  }
  const adresse = `${API}/webhooks/${i.application_id ?? DISCORD.application}/${i.token}/messages/@original`;
  const completer = async (m) => fetch(adresse, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sansMention(m)) });
  const suite = (async () => {
    try {
      const r = await completer(await preparation);
      if (r.ok) return;
      console.error("Discord : r\xE9ponse refus\xE9e", r.status, (await r.text()).slice(0, 500));
      await completer({ content: "La fiche n\u2019a pas pu \xEAtre affich\xE9e, r\xE9essayez dans un instant." });
    } catch (e) {
      console.error("Discord : envoi impossible", e instanceof Error ? e.message : e);
    }
  })();
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(suite);
  else await suite;
  return json({ type: 5 });
}

// serveur/duel.ts
async function lire6(env2, idDuel, idJoueur) {
  const r = await rpc(env2, "duel_lire", { p_duel: idDuel, p_joueur: idJoueur });
  if (!r?.etat || r.etat.mode) throw new Erreur(404, "Duel introuvable ou d\xE9j\xE0 termin\xE9");
  return { etat: r.etat, version: r.version };
}
async function ecrire4(env2, idDuel, idJoueur, version, etat) {
  const ok = await rpc(env2, "duel_ecrire", { p_duel: idDuel, p_joueur: idJoueur, p_version: version, p_etat: etat });
  if (!ok) throw new Erreur(409, "Le duel a chang\xE9 entre-temps : rechargez la page");
}
var terminee2 = (e) => e.manche >= MANCHES || e.pv <= 0 || e.pvIA <= 0;
async function debuter4(env2, idJoueur, corps) {
  const adversaire = ADVERSAIRES.find((a) => a.niveau === corps.niveau);
  if (!adversaire) throw new Erreur(400, "Adversaire inconnu");
  const prep = await rpc(env2, "duel_preparer", { p_joueur: idJoueur, p_niveau: adversaire.niveau });
  const b = await base(env2, prep.langue);
  if (prep.equipe.some((id) => !b.parId.has(id))) throw new Erreur(409, "Nouvelles fiches disponibles : rechargez la page");
  const effets = effetsEquipe(prep.equipe.map((id) => b.parId.get(id)));
  const etat = {
    niveau: adversaire.niveau,
    langue: prep.langue,
    main: prep.equipe,
    mainIA: deckAdversaire(b, adversaire).map((c) => c.id),
    manche: 1,
    pv: INTEGRITE_MAX + effets.integrite,
    pvIA: INTEGRITE_MAX,
    bonnes: 0,
    phase: "choix",
    bonus: effets.temps,
    retrait: effets.retrait,
    hesitation: effets.hesitation
  };
  await ecrire4(env2, prep.id, idJoueur, 0, etat);
  return { id: prep.id, main: etat.main, cartesIA: etat.mainIA.length, manche: 1, pv: etat.pv, pvIA: etat.pvIA };
}
async function jouer3(env2, idJoueur, corps, maintenant) {
  const idDuel = texte(corps.id);
  const { etat, version } = await lire6(env2, idDuel, idJoueur);
  let manche = etat.manche;
  if (etat.phase === "resultat") {
    if (terminee2(etat)) throw new Erreur(409, "Ce duel est termin\xE9");
    manche++;
  } else if (etat.phase !== "choix") throw new Erreur(409, "Une question attend d\xE9j\xE0 votre r\xE9ponse");
  const idCarte = texte(corps.carte);
  if (!etat.main.includes(idCarte)) throw new Erreur(400, "Cette carte n'est plus dans votre main");
  const b = await base(env2, etat.langue);
  const adversaire = ADVERSAIRES.find((a) => a.niveau === etat.niveau);
  const carte = b.parId.get(idCarte);
  const idIA = etat.mainIA[Math.floor(Math.random() * etat.mainIA.length)];
  const carteIA = b.parId.get(idIA);
  const surMaCarte = Math.random() < 0.5;
  const q = surMaCarte ? genererQuestion(b, carte, carteIA, false) : genererQuestion(b, carteIA, carte, true, true);
  const effet = effetDe(carte);
  const effetIA = effetDe(carteIA);
  if (effetIA.alteration === "echo" || effet.alteration === "echo") q.options = appliquerEcho(q.options, q.bonne);
  const duree = (effetIA.alteration === "temporel" ? DUREE_TEMPORELLE : DUREE_QUESTION) + (etat.bonus ?? 0);
  const dureeIA = effet.alteration === "temporel" ? DUREE_TEMPORELLE : DUREE_QUESTION;
  const brute = reponseAdversaire({ ...adversaire, precision: adversaire.precision - (effet.alteration ? 0.15 : 0) }, q);
  const hesitee = { ...brute, temps: brute.temps + (etat.hesitation ?? 0) };
  const reponseIA = hesitee.temps > dureeIA ? { choix: -1, temps: dureeIA } : hesitee;
  if (etat.retrait && manche === 1 && q.options.length > 3) {
    const candidates = q.options.map((_, i) => i).filter((i) => i !== q.bonne && i !== reponseIA.choix);
    const retiree = candidates[Math.floor(Math.random() * candidates.length)];
    q.options = q.options.filter((_, i) => i !== retiree);
    if (q.bonne > retiree) q.bonne--;
    if (reponseIA.choix > retiree) reponseIA.choix--;
  }
  const suivant = {
    ...etat,
    manche,
    phase: "question",
    carte: idCarte,
    carteIA: idIA,
    question: {
      sujet: q.sujet.id,
      intitule: q.intitule,
      document: q.document,
      image: q.image,
      options: q.options,
      bonne: q.bonne,
      difficulte: q.difficulte
    },
    debut: maintenant,
    reponseIA,
    duree
  };
  await ecrire4(env2, idDuel, idJoueur, version, suivant);
  return {
    manche,
    surMaCarte,
    question: { intitule: q.intitule, document: q.document, image: q.image, options: q.options },
    duree,
    // L'effet de la carte adverse, encore cachée, se fait sentir sur la question
    alteration: effetIA.alteration ? { nom: effetIA.nom, icone: effetIA.icone, texte: effetIA.texte, alteration: effetIA.alteration } : null,
    // Quand l'IA « a répondu », pour l'afficher pendant la question ; jamais son choix
    tempsIA: reponseIA.temps
  };
}
async function repondre5(env2, idJoueur, corps, maintenant) {
  const idDuel = texte(corps.id);
  const { etat, version } = await lire6(env2, idDuel, idJoueur);
  if (etat.phase !== "question" || !etat.question || !etat.carte || !etat.carteIA || !etat.reponseIA || etat.debut === void 0) {
    throw new Erreur(409, "Aucune question en cours");
  }
  const q = etat.question;
  const ecoule = (maintenant - etat.debut) / 1e3;
  const choix = corps.choix;
  const valide = typeof choix === "number" && Number.isInteger(choix) && choix >= 0 && choix < q.options.length && ecoule <= (etat.duree ?? DUREE_QUESTION) + GRACE;
  const choixRetenu = valide ? choix : null;
  const temps = Math.min(etat.duree ?? DUREE_QUESTION, ecoule);
  const b = await base(env2, etat.langue);
  const carte = b.parId.get(etat.carte);
  const carteIA = b.parId.get(etat.carteIA);
  const ok = choixRetenu === q.bonne;
  const okIA = etat.reponseIA.choix === q.bonne;
  const tousDeux = ok && okIA;
  const effet = effetDe(carte);
  const effetIA = effetDe(carteIA);
  const infliges = ok ? Math.round(degats(carte, carteIA, temps, tousDeux && temps < etat.reponseIA.temps) * (effet.force ?? 1)) : 0;
  const recus = okIA ? Math.round(degats(carteIA, carte, etat.reponseIA.temps, tousDeux && etat.reponseIA.temps < temps) * (effetIA.force ?? 1)) : 0;
  const contamine = { joueur: etat.poison ?? 0, ia: etat.poisonIA ?? 0 };
  const suivant = {
    ...etat,
    phase: "resultat",
    pv: etat.pv - recus - contamine.joueur,
    pvIA: etat.pvIA - infliges - contamine.ia,
    poison: contamine.joueur + (okIA && effetIA.poison ? effetIA.poison : 0),
    poisonIA: contamine.ia + (ok && effet.poison ? effet.poison : 0),
    bonnes: etat.bonnes + (ok ? 1 : 0),
    main: etat.main.filter((id) => id !== etat.carte),
    mainIA: etat.mainIA.filter((id) => id !== etat.carteIA),
    debut: void 0
  };
  const resultat = {
    bonne: q.bonne,
    choix: choixRetenu,
    temps,
    reponseIA: etat.reponseIA,
    carteIA: etat.carteIA,
    degatsInfliges: infliges,
    degatsRecus: recus,
    contamination: contamine,
    effets: { joueur: effet, ia: effetIA },
    pv: suivant.pv,
    pvIA: suivant.pvIA,
    bonnes: suivant.bonnes,
    manche: suivant.manche
  };
  if (!terminee2(suivant)) {
    await ecrire4(env2, idDuel, idJoueur, version, suivant);
    return { ...resultat, fin: null };
  }
  const issue2 = suivant.pv > suivant.pvIA ? "victoire" : suivant.pv < suivant.pvIA ? "defaite" : "nul";
  const gains = await rpc(env2, "duel_clore", {
    p_duel: idDuel,
    p_joueur: idJoueur,
    p_version: version,
    p_etat: suivant,
    p_issue: issue2,
    p_bonnes: suivant.bonnes,
    p_questions: suivant.manche
  });
  return { ...resultat, fin: { issue: issue2, ...gains } };
}
function entetesCors(env2, req) {
  const origine = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": env2.origines.includes(origine) ? origine : env2.origines[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin"
  };
}
async function traiter(req, env2) {
  const cors = entetesCors(env2, req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const repondreJson = (statut, donnees) => new Response(JSON.stringify(donnees), { status: statut, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    if (req.method !== "POST") throw new Erreur(405, "M\xE9thode non autoris\xE9e");
    if (!env2.url || !env2.cleService) throw new Erreur(500, "Configuration du serveur incompl\xE8te");
    if (req.headers.has("X-Signature-Ed25519")) return await traiterInteraction(req, env2);
    const corps = await req.json().catch(() => null);
    if (!corps || typeof corps !== "object") throw new Erreur(400, "Requ\xEAte invalide");
    if (corps.action === "push") return repondreJson(200, await traiterPush(env2));
    if (corps.action === "discord_activite") return repondreJson(200, await synchroniserActivite(env2));
    const idJoueur = await joueur(env2, req);
    const maintenant = (env2.maintenant ?? Date.now)();
    switch (corps.action) {
      // Le grade Discord suit le niveau d'accréditation ; les commandes du bot s'installent depuis la console du créateur
      case "discord_grade":
        return repondreJson(200, await synchroniserGrade(env2, idJoueur));
      case "discord_commandes":
        return repondreJson(200, await installerCommandes(env2, idJoueur));
      case "debuter":
        return repondreJson(200, await debuter4(env2, idJoueur, corps));
      case "jouer":
        return repondreJson(200, await jouer3(env2, idJoueur, corps, maintenant));
      case "repondre":
        return repondreJson(200, await repondre5(env2, idJoueur, corps, maintenant));
      default:
        if (typeof corps.action === "string" && ACTIONS_BRECHE.has(corps.action)) {
          return repondreJson(200, await traiterBreche(env2, idJoueur, corps.action, corps, maintenant));
        }
        if (typeof corps.action === "string" && ACTIONS_RECO.has(corps.action)) {
          return repondreJson(200, await traiterReco(env2, idJoueur, corps.action, corps, maintenant));
        }
        if (typeof corps.action === "string" && ACTIONS_EPREUVE.has(corps.action)) {
          return repondreJson(200, await traiterEpreuve(env2, idJoueur, corps.action, corps, maintenant));
        }
        if (typeof corps.action === "string" && ACTIONS_JCJ.has(corps.action)) {
          return repondreJson(200, await traiterJcj(env2, idJoueur, corps.action, corps, maintenant));
        }
        throw new Erreur(400, "Action inconnue");
    }
  } catch (e) {
    if (e instanceof Erreur) return repondreJson(e.statut, { message: e.message });
    console.error(e);
    return repondreJson(500, { message: "Erreur du serveur" });
  }
}

// serveur/edge.ts
function cleService() {
  const ancienne = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (ancienne) return ancienne;
  const secretes = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return secretes.default ?? Object.values(secretes)[0] ?? "";
}
var site = Deno.env.get("SITE_JEU") ?? "https://scp-masters.vercel.app";
var env = {
  url: Deno.env.get("SUPABASE_URL") ?? "",
  cleService: cleService(),
  site,
  origines: [site, "http://localhost:5191"],
  vapid: Deno.env.get("VAPID_JWK"),
  discord: Deno.env.get("discordBotSecret")
};
Deno.serve((req) => traiter(req, env));
