// GeoEQuiz - 100 % navigateur. L'hôte est un pair WebRTC (PeerJS), les joueurs s'y connectent directement.
const HOST_ID = 'geoequiz-geoenvironnement-salle';
const app = document.getElementById('app');
const LOGO = 'assets/LOGO_GEOENVIRONNEMENT.png';
const SHAPES = ['▲', '◆', '●', '■', '★', '✚'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const PIE = ['#72b02a', '#0a8fd8', '#3f7a1a', '#1c5fb0', '#9ed04f', '#4cb8f0'];
const TYPES = { qcm: 'Choix multiple', poll: 'Sondage', open: 'Réponse libre' };

const DEFAULT_QUESTIONS = [
  {
    "type": "qcm",
    "text": "Qui a déjà oublié d'aller faire son terrain le jour de son terrain ?",
    "answers": [
      "Marie-Laure",
      "Constance",
      "Adrien",
      "Noémie"
    ],
    "correct": 3,
    "time": 20
  },
  {
    "type": "qcm",
    "text": "Qui a développé une vraie parano des tiques, après en avoir enlevé plus de 36 le même jours ?",
    "answers": [
      "Margot",
      "Romain",
      "Anne",
      "Apolline"
    ],
    "correct": 1,
    "time": 20
  },
  {
    "type": "qcm",
    "text": "Qui a un réussi à approché un renard en lui donnant un peu à manger ?",
    "answers": [
      "Constance",
      "Augustin",
      "Alison",
      "Chloé"
    ],
    "correct": 0,
    "time": 15
  },
  {
    "type": "qcm",
    "text": "Qui est parti faire prélèvements de matériaux inertes d'une ancienne STEP, et se retrouver au milieu d'un bassin de filtration rempli de lingettes et autres déchets venant des wc (bien cracra)",
    "answers": [
      "Apolline",
      "Adien",
      "Chloé",
      "Margot"
    ],
    "time": 20,
    "correct": 2
  },
  {
    "type": "poll",
    "text": "Tu préfères, sur le terrain :",
    "time": 30,
    "answers": [
      "Ne pas trouver où manger",
      "Ne pas trouver où faire pipi "
    ]
  },
  {
    "type": "poll",
    "text": "Tu préfères, relation client :",
    "answers": [
      "Un client relou mais qui sait ce qu'il veut",
      "Un client cool mais qui est totalement perdu"
    ],
    "time": 20
  },
  {
    "type": "poll",
    "text": "Tu préfères, sur le terrain :",
    "answers": [
      "Une grosse galère de terrain mais 1 fois par an et jamais rien d'autre ",
      "Chaque terrain avoir une petite galère systématiquement"
    ],
    "time": 20
  },
  {
    "type": "open",
    "text": "Si tu étais un objet de bureau, lequel serais-tu ? ",
    "answers": [],
    "time": 30
  },
  {
    "type": "open",
    "text": "Quel mot ou phrase t'inquiète le plus au travail ?",
    "answers": [],
    "time": 30
  },
  {
    "type": "open",
    "text": "Quel aliment (ou quelle est la combinaison alimentaire) te vaut des critiques au bureau mais que tu adores ?",
    "answers": [],
    "time": 20
  },
  {
    "type": "open",
    "text": "Quel est le cadeau de noël le plus insolite qu'on t'a fait ?",
    "answers": [],
    "time": 30
  },
  {
    "type": "poll",
    "text": "Tes proches sont-ils capables d'expliquer ton travail ?",
    "answers": [
      "Oui, absolument",
      "Moui, très vaguement",
      "Non, pas trop",
      "Le mystère reste entier pour eux"
    ],
    "time": 20
  }
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const getQuestions = () => load('geoe-questions', DEFAULT_QUESTIONS).map((q) => ({ type: 'qcm', ...q }));
const getScores = () => load('geoe-scores', []);
const correctAnswers = (q) => Array.isArray(q.correct) ? q.correct : [q.correct];
const validChoices = (choices, length) => Array.isArray(choices) && choices.length > 0 &&
  new Set(choices).size === choices.length && choices.every((i) => Number.isInteger(i) && i >= 0 && i < length);
const answerResult = (choices, correct) => {
  if (!choices || !choices.every((i) => correct.includes(i))) return 'wrong';
  return choices.length === correct.length ? 'correct' : 'almost';
};

function validQuestion(q) {
  if (!q || typeof q.text !== 'string' || !q.text.trim() || !TYPES[q.type]) return false;
  if (!(Number.isFinite(q.time) && q.time >= 5 && q.time <= 120)) return false;
  if (q.image != null && !(typeof q.image === 'string' && q.image.startsWith('data:image/'))) return false;
  if (q.type === 'open') return true;
  const okAnswers = Array.isArray(q.answers) && q.answers.every((a) => typeof a === 'string' && a.trim());
  if (q.type === 'poll') return okAnswers && q.answers.length >= 2 && q.answers.length <= 6;
  return okAnswers && q.answers.length === 4 && validChoices(correctAnswers(q), q.answers.length);
}
const validQuestions = (qs) => Array.isArray(qs) && qs.length > 0 && qs.every(validQuestion);

function mergeScores(rows) {
  const all = getScores();
  const seen = new Set(all.map((r) => r.name + r.date + r.score));
  rows.forEach((r) => { if (!seen.has(r.name + r.date + r.score)) all.push(r); });
  save('geoe-scores', all);
}

let cleanup = [];
const onLeave = (fn) => cleanup.push(fn);

let timerHandle = null;
function startTimer(s) {
  clearInterval(timerHandle);
  const tick = () => {
    const el = document.getElementById('timer');
    if (!el) return;
    const left = Math.max(0, s.endsAt - (Date.now() - s.clientOffset));
    el.style.setProperty('--pct', (left / (s.duration * 1000)) * 100 + '%');
    el.firstElementChild.textContent = Math.ceil(left / 1000);
  };
  tick();
  timerHandle = setInterval(tick, 200);
  onLeave(() => clearInterval(timerHandle));
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

const backBtn = '<a class="btn small ghost back" href="#/">← Accueil</a>';
const qimg = (src, cls) => (src ? `<img class="qimg ${cls || ''}" src="${esc(src)}" alt="">` : '');

// Clic sur une illustration (hors éditeur) : affichage en grand
document.addEventListener('click', (e) => {
  const img = e.target.closest && e.target.closest('.qimg:not(.edit-img)');
  if (!img) return;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = `<img src="${esc(img.src)}" alt="">`;
  box.onclick = () => box.remove();
  document.body.appendChild(box);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelectorAll('.lightbox').forEach((b) => b.remove());
});

// ---------- Rendus partagés (hôte et joueurs) ----------
function pieHtml(s) {
  const counts = s.counts;
  const total = counts.reduce((a, b) => a + b, 0);
  let acc = 0;
  const stops = counts.map((c, i) => { const from = (acc / total) * 100; acc += c; return `${PIE[i]} ${from}% ${(acc / total) * 100}%`; }).join(',');
  return `<div class="pie-wrap">
    <div class="pie" style="background:${total ? `conic-gradient(${stops})` : 'rgba(255,255,255,.15)'}"></div>
    <div class="legend">${s.question.answers.map((a, i) => `<div class="lg"><span class="sw" style="background:${PIE[i]}"></span><span class="lt">${esc(a)}</span><b>${counts[i]} (${total ? Math.round((counts[i] / total) * 100) : 0} %)</b></div>`).join('')}</div>
  </div>`;
}

function cloudHtml(s) {
  const groups = new Map();
  s.words.forEach((w) => {
    const k = w.text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const g = groups.get(k) || { text: w.text, names: [] };
    g.names.push(w.name);
    groups.set(k, g);
  });
  const list = [...groups.values()];
  const max = Math.max(1, ...list.map((g) => g.names.length));
  return `<div class="cloud">${list.length
    ? list.map((g, i) => `<div class="word" style="font-size:${(1 + 1.8 * (g.names.length / max)).toFixed(2)}em;color:${PIE[i % 6]}">${esc(g.text)}<small>${esc(g.names.join(', '))}</small></div>`).join('')
    : '<p class="tagline">Aucune réponse.</p>'}</div>`;
}

const rankPlayers = (s) => [...s.players].sort((a, b) => b.score - a.score);
const boardRows = (list) => list.map((p, i) => `<div class="row ${i === 0 ? 'top1' : ''}"><span class="rank">${i + 1}</span><span class="name">${esc(p.name)}</span><span class="pts">${p.score} pts</span></div>`).join('');

// ---------- Accueil ----------
function viewHome() {
  app.innerHTML = `
    <div class="screen center">
      <a class="editor-link" href="#/editor">✎ Éditeur</a>
      <img class="logo" src="${LOGO}" alt="Géoenvironnement">
      <h1 class="brand">Geo<b>E</b><i>Quiz</i></h1>
      <p class="tagline">Le quiz interactif de Géoenvironnement</p>
      <div class="menu">
        <a class="btn" href="#/host">Lancer une partie</a>
        <a class="btn blue" href="#/join">Rejoindre la partie</a>
        <a class="btn ghost" href="#/leaderboard">Leaderboard</a>
      </div>
    </div>`;
}

// ---------- Moteur de partie (côté hôte) ----------
let game = null;
let conns = new Map(); // token -> connexion PeerJS
let gameTimer = null;

function newGame() {
  return { phase: 'lobby', questions: getQuestions(), index: -1, players: new Map(), startedAt: 0, endsAt: 0, counts: [], words: [] };
}

function publicState(token) {
  const q = game.questions[game.index];
  const reveal = game.phase === 'reveal';
  const players = [...game.players.values()].map((p) => ({
    pid: p.pid, name: p.name, score: p.score, answered: p.choice !== null,
    ...(reveal ? { gained: p.gained } : {}),
  }));
  const me = token && game.players.get(token);
  const showQ = q && (game.phase === 'question' || reveal);
  return {
    phase: game.phase,
    serverNow: Date.now(),
    index: game.index,
    total: game.questions.length,
    endsAt: game.endsAt,
    duration: q ? q.time : 0,
    question: showQ
      ? { type: q.type, text: q.text, answers: q.answers || [], hasImage: !!q.image, ...(reveal && q.type === 'qcm' ? { correct: correctAnswers(q) } : {}) } : null,
    counts: reveal && q.type !== 'open' ? game.counts : undefined,
    words: reveal && q.type === 'open' ? game.words : undefined,
    answeredCount: players.filter((p) => p.answered).length,
    players,
    me: me ? { pid: me.pid, choice: me.choice, gained: me.gained } : undefined,
  };
}

function broadcast() {
  for (const [token, c] of conns) if (c.open) c.send({ t: 'state', s: publicState(token) });
  const q = game.questions[game.index];
  hostRender(Object.assign(publicState(null), { clientOffset: 0, image: q && q.image }));
}

function sendImage(conn) {
  const q = game.questions[game.index];
  if (q && q.image && conn.open) conn.send({ t: 'img', index: game.index, data: q.image });
}

function hostNext() {
  if (!game) return;
  if (game.phase === 'lobby' || game.phase === 'reveal') startQuestion();
  else if (game.phase === 'question') revealQuestion();
}

function startQuestion() {
  game.index++;
  if (game.index >= game.questions.length) return endGame();
  const q = game.questions[game.index];
  game.phase = 'question';
  game.counts = (q.answers || []).map(() => 0);
  game.words = [];
  for (const p of game.players.values()) { p.choice = null; p.gained = 0; }
  game.startedAt = Date.now();
  game.endsAt = game.startedAt + q.time * 1000;
  clearTimeout(gameTimer);
  gameTimer = setTimeout(revealQuestion, q.time * 1000 + 300);
  for (const c of conns.values()) sendImage(c);
  broadcast();
}

function revealQuestion() {
  if (!game || game.phase !== 'question') return;
  clearTimeout(gameTimer);
  const q = game.questions[game.index];
  const limit = q.time * 1000;
  for (const p of game.players.values()) {
    if (p.choice === null) continue;
    if (q.type === 'open') { game.words.push({ name: p.name, text: p.choice }); continue; }
    if (q.type === 'qcm') p.choice.forEach((i) => game.counts[i]++);
    else game.counts[p.choice]++;
    if (q.type === 'qcm' && answerResult(p.choice, correctAnswers(q)) === 'correct') {
      const ratio = Math.min(1, Math.max(0, (p.answeredAt - game.startedAt) / limit));
      p.gained = Math.round(1000 * (1 - ratio / 2));
      p.score += p.gained;
    }
  }
  game.phase = 'reveal';
  broadcast();
}

function endGame() {
  clearTimeout(gameTimer);
  game.phase = 'ended';
  const date = new Date().toISOString();
  mergeScores([...game.players.values()].map((p) => ({ name: p.name, score: p.score, date })));
  const all = getScores();
  for (const c of conns.values()) if (c.open) c.send({ t: 'scores', rows: all });
  broadcast();
}

function onPlayerMessage(conn, m) {
  if (!game) return conn.send({ t: 'error', msg: 'Aucune partie en cours.' });
  if (m.t === 'join') {
    const name = String(m.name || '').trim().slice(0, 20);
    const known = m.token && game.players.get(m.token);
    if (known) {
      conns.set(m.token, conn);
      conn.token = m.token;
      conn.send({ t: 'joined', token: m.token });
      sendImage(conn);
      conn.send({ t: 'state', s: publicState(m.token) });
      return;
    }
    if (m.token) return conn.send({ t: 'error', msg: 'Session expirée, entrez à nouveau votre nom.', reset: true });
    if (!name) return conn.send({ t: 'error', msg: 'Nom requis.' });
    if (game.phase !== 'lobby') return conn.send({ t: 'error', msg: 'La partie a déjà commencé, attendez la prochaine.' });
    if ([...game.players.values()].some((x) => x.name.toLowerCase() === name.toLowerCase())) return conn.send({ t: 'error', msg: 'Ce nom est déjà pris.' });
    const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
    game.players.set(token, { pid: game.players.size + 1, name, score: 0, choice: null, answeredAt: 0, gained: 0 });
    conns.set(token, conn);
    conn.token = token;
    conn.send({ t: 'joined', token });
    conn.send({ t: 'scores', rows: getScores() });
    broadcast();
  } else if (m.t === 'answer') {
    const p = conn.token && game.players.get(conn.token);
    const q = game.questions[game.index];
    if (!p || game.phase !== 'question' || p.choice !== null) return;
    let value;
    if (q.type === 'open') {
      value = String(m.text || '').trim().slice(0, 40);
      if (!value) return;
    } else if (q.type === 'qcm') {
      if (!validChoices(m.choice, q.answers.length)) return;
      value = m.choice.slice();
    } else {
      if (!Number.isInteger(m.choice) || m.choice < 0 || m.choice >= q.answers.length) return;
      value = m.choice;
    }
    p.choice = value;
    p.answeredAt = Date.now();
    if ([...game.players.values()].every((x) => x.choice !== null)) revealQuestion(); else broadcast();
  }
}

// ---------- Hôte (grand écran) ----------
let hostRender = () => {};

function closeHost(peer) {
  clearTimeout(gameTimer);
  for (const c of conns.values()) c.close();
  conns = new Map();
  game = null;
  hostRender = () => {};
  if (peer) peer.destroy();
}

function viewHost() {
  if (typeof Peer !== 'function') {
    app.innerHTML = `<div class="screen center">${backBtn}<p class="error">Le service de connexion n'a pas pu être chargé. Vérifiez votre accès internet et rechargez la page.</p></div>`;
    return;
  }
  app.innerHTML = '<div class="screen center"><p class="big" style="font-size:2rem">Création de la salle…</p></div>';
  const peer = new Peer(HOST_ID);
  onLeave(() => closeHost(peer));
  peer.on('open', () => {
    game = newGame();
    peer.on('connection', (conn) => {
      conn.on('data', (m) => onPlayerMessage(conn, m));
      conn.on('close', () => { if (conn.token && conns.get(conn.token) === conn) conns.delete(conn.token); });
    });
    hostRender = (s) => {
      if (s.phase === 'lobby') hostLobby(s);
      else if (s.phase === 'question') hostQuestion(s);
      else if (s.phase === 'reveal') hostReveal(s);
      else if (s.phase === 'ended') hostEnd(s);
    };
    broadcast();
  });
  peer.on('error', (e) => {
    const msg = e.type === 'unavailable-id'
      ? 'Une partie est déjà lancée depuis un autre poste (ou cet onglet est déjà ouvert ailleurs).'
      : 'Connexion impossible au service de mise en relation. Vérifiez l\'accès internet.';
    app.innerHTML = `<div class="screen center">${backBtn}<img class="logo small" src="${LOGO}" alt=""><p class="error" style="font-size:1.3rem">${msg}</p></div>`;
  });
}

const JOIN_URL = 'https://totaine26.github.io/GeoEQuiz/#/join';

function joinQrHtml() {
  const url = JOIN_URL;
  let svg = '';
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    svg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  } catch (e) { /* bibliothèque QR indisponible : l'adresse reste affichée */ }
  return `<div class="qr">${svg}</div><p class="tagline" style="margin:8px 0">Flashez le QR code pour rejoindre<br><small>${esc(url)}</small></p>`;
}

function hostLobby(s) {
  app.innerHTML = `
    <div class="screen host center">
      ${backBtn}
      <img class="logo small" src="${LOGO}" alt="">
      <div class="big">Rejoignez la partie</div>
      ${joinQrHtml()}
      <div class="pill">${s.players.length} joueur${s.players.length > 1 ? 's' : ''} · ${s.total} questions</div>
      <div class="players">${s.players.map((p) => `<span class="chip">${esc(p.name)}</span>`).join('')}</div>
      <div class="menu"><button class="btn" id="go" ${s.players.length ? '' : 'disabled'}>Démarrer le quiz</button></div>
    </div>`;
  document.getElementById('go').onclick = hostNext;
}

function answersHtml(s, reveal) {
  const q = s.question;
  return `<div class="answers">${q.answers.map((a, i) => {
    const cls = reveal ? (q.correct.includes(i) ? 'right' : 'dim') : '';
    return `<div class="ans a${i} ${cls}"><span class="shape">${SHAPES[i]}</span><span>${esc(a)}</span>${reveal ? `<span class="count">${s.counts[i]}</span>` : ''}</div>`;
  }).join('')}</div>`;
}

const typeTag = (q) => `<span class="pill">${TYPES[q.type]}</span>`;
const qbox = (s) => `<div class="qbox">${esc(s.question.text)}${qimg(s.image, 'host-img')}</div>`;

function hostQuestion(s) {
  const q = s.question;
  app.innerHTML = `
    <div class="screen host">
      <div class="topbar">
        <span class="pill">Question ${s.index + 1} / ${s.total}</span>${typeTag(q)}
        <span class="pill">${s.answeredCount} / ${s.players.length} ont répondu</span>
        <div class="timer" id="timer"><span></span></div>
      </div>
      ${qbox(s)}
      ${q.type === 'qcm' ? '<p class="tagline">Sélectionnez toutes les bonnes réponses, puis validez.</p>' : ''}
      ${q.type === 'open' ? '<div class="big" style="text-align:center;opacity:.8">✍ Les joueurs écrivent leur réponse…</div>' : answersHtml(s, false)}
      <div style="text-align:center;margin-top:18px"><button class="btn small ghost" id="skip">Terminer la question</button></div>
    </div>`;
  document.getElementById('skip').onclick = hostNext;
  startTimer(s);
}

function hostReveal(s) {
  const q = s.question;
  const last = s.index + 1 >= s.total;
  const body = q.type === 'qcm' ? `${answersHtml(s, true)}<div class="board" style="margin-top:20px">${boardRows(rankPlayers(s).slice(0, 5))}</div>`
    : q.type === 'poll' ? pieHtml(s) : cloudHtml(s);
  app.innerHTML = `
    <div class="screen host">
      <div class="topbar"><span class="pill">Question ${s.index + 1} / ${s.total}</span>${typeTag(q)}<span></span></div>
      ${qbox(s)}
      ${body}
      <div class="menu" style="margin:20px auto"><button class="btn" id="next">${last ? 'Voir le résultat final' : 'Question suivante'}</button></div>
    </div>`;
  document.getElementById('next').onclick = hostNext;
}

function hostEnd(s) {
  app.innerHTML = `
    <div class="screen host center">
      <img class="logo small" src="${LOGO}" alt="">
      <div class="big" style="margin:10px 0 20px">🏆 Classement final</div>
      <div class="board">${boardRows(rankPlayers(s))}</div>
      <div class="menu" style="margin-top:24px">
        <button class="btn" id="again">Nouvelle partie</button>
        <a class="btn ghost" href="#/leaderboard">Leaderboard</a>
      </div>
    </div>`;
  document.getElementById('again').onclick = () => {
    for (const c of conns.values()) c.close();
    conns = new Map();
    game = newGame();
    broadcast();
  };
}

// ---------- Joueur ----------
const getSession = () => JSON.parse(sessionStorage.getItem('geoe-player-session') || 'null');
let imgCache = {};
let lastKey = null;

function viewJoin() {
  const saved = getSession();
  if (saved) connectPlayer(saved.name, saved.token); else joinForm();
}

function joinForm(msg, name) {
  const saved = getSession();
  app.innerHTML = `
    <div class="screen center">
      ${backBtn}
      <img class="logo small" src="${LOGO}" alt="">
      <h1 class="brand">Rejoindre la partie</h1>
      <form class="menu" id="f">
        <input class="input" id="name" maxlength="20" placeholder="Votre nom" autocomplete="off" required value="${esc(name || (saved && saved.name) || '')}">
        <div class="error" id="err">${esc(msg || '')}</div>
        <button class="btn blue" type="submit">Jouer !</button>
      </form>
    </div>`;
  document.getElementById('f').onsubmit = (e) => {
    e.preventDefault();
    connectPlayer(document.getElementById('name').value.trim(), saved && saved.token);
  };
}

function connectPlayer(name, token) {
  if (typeof Peer !== 'function') {
    joinForm('Le service de connexion n’a pas pu être chargé. Vérifiez votre accès internet et rechargez la page.', name);
    return;
  }
  app.innerHTML = '<div class="screen center"><p class="big" style="font-size:2rem">Connexion…</p></div>';
  const peer = new Peer();
  let finished = false;
  let connected = false;
  let connectionTimer;
  lastKey = null;
  imgCache = {};
  onLeave(() => { finished = true; clearTimeout(connectionTimer); peer.destroy(); });
  const fail = (msg, reset) => {
    if (finished) return;
    finished = true;
    clearTimeout(connectionTimer);
    if (reset) sessionStorage.removeItem('geoe-player-session');
    peer.destroy();
    joinForm(msg, name);
  };
  connectionTimer = setTimeout(() => fail('La connexion a expiré. Vérifiez que la salle est ouverte, puis réessayez. Si le problème persiste, essayez un autre réseau Wi-Fi ou les données mobiles.'), 30000);
  peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'Aucune partie en cours. Demandez à l\'animateur de la lancer.' : 'Connexion impossible (accès internet requis).'));
  peer.on('disconnected', () => { if (!connected) fail('Connexion au service interrompue. Vérifiez votre accès internet et réessayez.'); });
  peer.on('open', () => {
    const conn = peer.connect(HOST_ID, { reliable: true });
    conn.on('open', () => conn.send({ t: 'join', name, token }));
    conn.on('close', () => fail('Connexion à la partie perdue. Entrez votre nom pour revenir.'));
    conn.on('error', () => fail('Impossible de rejoindre la salle. Vérifiez votre connexion ou essayez un autre réseau.'));
    conn.on('data', (m) => {
      if (m.t === 'error') return fail(m.msg, m.reset);
      if (m.t === 'joined') sessionStorage.setItem('geoe-player-session', JSON.stringify({ name, token: m.token }));
      else if (m.t === 'scores') mergeScores(m.rows);
      else if (m.t === 'img') imgCache[m.index] = m.data;
      else if (m.t === 'state' && m.s.me) {
        connected = true;
        clearTimeout(connectionTimer);
        m.s.clientOffset = Date.now() - m.s.serverNow;
        playerRender(m.s, (payload) => conn.send({ t: 'answer', ...payload }));
        if (m.s.phase === 'ended') finished = true;
      }
    });
  });
}

function playerRender(s, answer) {
  const chosen = s.me.choice;
  const key = s.phase === 'question' ? `q${s.index}:${chosen !== null}` : s.phase === 'reveal' ? `r${s.index}` : s.phase;
  if (key === lastKey) return; // évite d'effacer une réponse en cours de saisie
  lastKey = key;
  const me = s.players.find((p) => p.pid === s.me.pid);
  const rank = rankPlayers(s).findIndex((p) => p.pid === s.me.pid) + 1;
  const ord = rank === 1 ? 'er' : 'e';
  const head = `<div class="topbar"><span class="pill">${esc(me.name)}</span><span class="pill">${me.score} pts</span></div>`;
  const mid = (inner) => `<div class="screen player center">${head}<div style="flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;width:100%">${inner}</div></div>`;
  const q = s.question;
  const img = q && q.hasImage ? qimg(imgCache[s.index], 'small') : '';
  if (s.phase === 'lobby') {
    app.innerHTML = mid(`<img class="logo small" src="${LOGO}" alt=""><div class="big" style="font-size:2rem">Vous êtes dans la partie !</div><p class="tagline">En attente du démarrage…</p>`);
  } else if (s.phase === 'question') {
    const selected = q.type === 'qcm' && chosen !== null ? chosen : [];
    const input = q.type === 'open'
      ? (chosen !== null
        ? `<p class="tagline" style="text-align:center">Votre réponse : <b>${esc(chosen)}</b><br>Envoyée ✔</p>`
        : '<form id="of" class="menu" style="margin:auto;width:100%"><input class="input" id="ot" maxlength="40" placeholder="Votre réponse" autocomplete="off" required><button class="btn blue" type="submit">Envoyer</button></form>')
      : `${q.type === 'qcm' && chosen === null ? '<p class="tagline" style="text-align:center;margin:0 0 10px">Sélectionnez toutes les bonnes réponses, puis validez.</p>' : ''}
        <div class="answers">${q.answers.map((a, i) => `<button class="ans a${i} ${(q.type === 'qcm' ? selected.includes(i) : chosen === i) ? 'chosen' : chosen !== null ? 'dim' : ''}" data-i="${i}" ${q.type === 'qcm' ? `aria-pressed="${selected.includes(i)}"` : ''} ${chosen !== null ? 'disabled' : ''}><span class="shape">${SHAPES[i]}</span><span>${esc(a)}</span></button>`).join('')}</div>
        ${chosen !== null ? '<p class="tagline" style="text-align:center;margin:12px 0 0">Réponse envoyée ✔</p>' : q.type === 'qcm' ? '<button class="btn blue" id="submit-choices" style="margin-top:12px" disabled>Valider</button>' : ''}`;
    app.innerHTML = `
      <div class="screen player">${head}
        <div class="qsmall"><div class="timer" id="timer" style="width:56px;height:56px;margin:0 auto 8px;font-size:1.3rem"><span style="width:44px;height:44px"></span></div>${s.index + 1}/${s.total} — ${esc(q.text)}${img}</div>
        ${input}
      </div>`;
    document.querySelectorAll('.ans[data-i]').forEach((b) => {
      b.onclick = () => {
        const i = +b.dataset.i;
        if (q.type !== 'qcm') return answer({ choice: i });
        const index = selected.indexOf(i);
        if (index === -1) selected.push(i); else selected.splice(index, 1);
        b.classList.toggle('chosen', index === -1);
        b.setAttribute('aria-pressed', String(index === -1));
        document.getElementById('submit-choices').disabled = selected.length === 0;
      };
    });
    const submitChoices = document.getElementById('submit-choices');
    if (submitChoices) submitChoices.onclick = () => { submitChoices.disabled = true; answer({ choice: selected.slice() }); };
    const of = document.getElementById('of');
    if (of) of.onsubmit = (e) => { e.preventDefault(); answer({ text: document.getElementById('ot').value }); };
    startTimer(s);
  } else if (s.phase === 'reveal') {
    if (q.type === 'qcm') {
      const result = answerResult(chosen, q.correct);
      const ok = result === 'correct';
      app.innerHTML = mid(`
        <div class="verdict ${ok ? 'ok' : result === 'almost' ? 'almost' : 'ko'}">${chosen === null ? '⏱ Temps écoulé' : ok ? '✔ Bonne réponse !' : result === 'almost' ? 'Presque' : '✘ Raté'}</div>
        ${ok ? `<div class="big">+${s.me.gained} pts</div>` : `<p>Bonne${q.correct.length > 1 ? 's' : ''} réponse${q.correct.length > 1 ? 's' : ''} : <b>${q.correct.map((i) => esc(q.answers[i])).join(', ')}</b></p>`}
        <p class="tagline">Vous êtes ${rank}${ord} sur ${s.players.length}</p>`);
    } else {
      app.innerHTML = mid(`<div class="verdict ok" style="font-size:1.6rem">${esc(q.text)}</div>${q.type === 'poll' ? pieHtml(s) : cloudHtml(s)}`);
    }
  } else if (s.phase === 'ended') {
    sessionStorage.removeItem('geoe-player-session');
    app.innerHTML = mid(`
      <div class="big">${rank === 1 ? '🏆' : '🎉'} ${rank}${ord} sur ${s.players.length}</div>
      <p class="tagline">${esc(me.name)} — ${me.score} points</p>
      <div class="menu"><a class="btn" href="#/leaderboard">Leaderboard</a><a class="btn ghost" href="#/">Accueil</a></div>`);
  }
}

// ---------- Leaderboard ----------
function viewLeaderboard() {
  const rows = getScores().sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)).slice(0, 100);
  app.innerHTML = `
    <div class="screen center">${backBtn}<img class="logo small" src="${LOGO}" alt=""><h1 class="brand">Leaderboard</h1>
      <div class="board">${rows.length
        ? rows.map((r, i) => `<div class="row ${i === 0 ? 'top1' : ''}"><span class="rank">${i + 1}</span><span class="name">${esc(r.name)}</span><span class="pts">${r.score} pts</span><span class="date">${fmtDate(r.date)}</span></div>`).join('')
        : '<p class="tagline">Aucun score pour le moment.</p>'}</div>
      ${rows.length ? '<p><button class="btn small ghost" id="reset" style="margin-top:20px">Effacer les scores de ce poste</button></p>' : ''}
    </div>`;
  const r = document.getElementById('reset');
  if (r) r.onclick = () => { if (confirm('Effacer tous les scores enregistrés sur ce poste ?')) { save('geoe-scores', []); viewLeaderboard(); } };
}

// ---------- Éditeur ----------
function resizeImage(file, cb) {
  if (file.type === 'image/gif') { // conservé tel quel pour garder l'animation
    if (file.size > 1.5 * 1024 * 1024) return toast('GIF trop lourd (1,5 Mo maximum)');
    const fr = new FileReader();
    fr.onload = () => cb(fr.result);
    fr.readAsDataURL(file);
    return;
  }
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const r = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * r);
    c.height = Math.round(img.height * r);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    cb(c.toDataURL('image/jpeg', 0.8));
  };
  img.onerror = () => toast('Image illisible');
  img.src = url;
}

function adaptType(q, type) {
  q.type = type;
  if (type === 'open') { q.answers = []; delete q.correct; return; }
  const n = type === 'qcm' ? 4 : 2;
  q.answers = (q.answers || []).slice(0, type === 'qcm' ? 4 : 6);
  while (q.answers.length < n) q.answers.push('');
  if (type === 'qcm') q.correct = [0]; else delete q.correct;
}

function viewEditor() {
  let qs = getQuestions();
  const optionsHtml = (q) => {
    if (q.type === 'open') return '<p class="tagline">Les joueurs saisissent un texte libre ; les réponses s\'affichent en nuage avec le nom de chaque joueur.</p>';
    const rows = q.answers.map((a, k) => `<div class="opt"><span class="tag a${k}">${SHAPES[k]}</span><input type="text" data-f="a${k}" value="${esc(a)}" placeholder="Réponse ${LETTERS[k]}">
      ${q.type === 'qcm' ? `<label><input type="checkbox" data-f="correct" value="${k}" ${correctAnswers(q).includes(k) ? 'checked' : ''}> Bonne</label>`
        : (q.answers.length > 2 ? `<button class="btn small ghost" data-act="delopt" data-k="${k}">✕</button>` : '')}</div>`).join('');
    return rows + (q.type === 'poll' && q.answers.length < 6 ? '<button class="btn small ghost" data-act="addopt" style="margin-top:8px">+ Option</button>' : '');
  };
  const render = () => {
    app.innerHTML = `
      <div class="screen">${backBtn}
        <div class="editor">
          <h1 class="brand">Éditeur de <i>questions</i></h1>
          <p class="tagline">Les questions sont enregistrées dans ce navigateur : c'est le poste qui lance la partie qui compte.</p>
          <p class="tagline">Pour chaque QCM, cochez toutes les bonnes réponses. Les joueurs doivent toutes les sélectionner, sans erreur, pour marquer des points.</p>
          ${qs.map((q, i) => `
            <div class="card qcard" data-i="${i}">
              <div class="qhead"><b>Question ${i + 1}</b>
                <span><select data-f="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
                <label>Temps (s) <input type="number" min="5" max="120" value="${q.time}" data-f="time" style="width:80px"></label>
                <button class="btn small ghost" data-act="up">↑</button> <button class="btn small ghost" data-act="down">↓</button>
                <button class="btn small danger" data-act="del">Supprimer</button></span></div>
              <textarea data-f="text" placeholder="Intitulé de la question">${esc(q.text)}</textarea>
              <div class="imgbox">${qimg(q.image, 'edit-img')}
                <label class="btn small ghost">🖼 ${q.image ? 'Changer l\'illustration' : 'Ajouter une illustration'}<input type="file" accept="image/*" data-f="img" hidden></label>
                ${q.image ? '<button class="btn small ghost" data-act="rmimg">Retirer</button>' : ''}</div>
              ${optionsHtml(q)}
            </div>`).join('')}
          <div class="toolbar">
            <button class="btn blue" id="add">+ Ajouter</button>
            <button class="btn" id="save">Enregistrer</button>
            <button class="btn ghost" id="export">Exporter</button>
            <button class="btn ghost" id="import">Importer</button>
            <input type="file" id="file" accept=".json,application/json" hidden>
          </div>
        </div>
      </div>`;
    document.getElementById('add').onclick = () => { sync(); qs.push({ type: 'qcm', text: '', answers: ['', '', '', ''], correct: [0], time: 20 }); render(); window.scrollTo(0, document.body.scrollHeight); };
    document.getElementById('save').onclick = () => {
      sync();
      if (!validQuestions(qs)) return toast('Vérifiez chaque question : texte, réponses renseignées, au moins une bonne réponse et temps de 5 à 120 s');
      toast(save('geoe-questions', qs) ? 'Questions enregistrées ✔' : 'Espace de stockage insuffisant : retirez des illustrations');
    };
    document.getElementById('export').onclick = () => {
      sync();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(qs, null, 2)], { type: 'application/json' }));
      a.download = 'geoequiz-questions.json';
      a.click();
    };
    document.getElementById('import').onclick = () => document.getElementById('file').click();
    document.getElementById('file').onchange = async (e) => {
      try {
        const data = JSON.parse(await e.target.files[0].text()).map((q) => ({ type: 'qcm', ...q }));
        if (!validQuestions(data)) throw new Error();
        qs = data; render(); toast('Importé : pensez à enregistrer');
      } catch (err) { toast('Fichier invalide'); }
    };
    app.querySelectorAll('[data-f=type]').forEach((sel) => {
      sel.onchange = () => { sync(); adaptType(qs[+sel.closest('.qcard').dataset.i], sel.value); render(); };
    });
    app.querySelectorAll('[data-f=img]').forEach((inp) => {
      inp.onchange = () => {
        sync();
        const q = qs[+inp.closest('.qcard').dataset.i];
        if (inp.files[0]) resizeImage(inp.files[0], (data) => { q.image = data; render(); });
      };
    });
    app.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        sync();
        const i = +b.closest('.qcard').dataset.i;
        const act = b.dataset.act;
        if (act === 'del') qs.splice(i, 1);
        else if (act === 'rmimg') delete qs[i].image;
        else if (act === 'addopt') qs[i].answers.push('');
        else if (act === 'delopt') qs[i].answers.splice(+b.dataset.k, 1);
        else { const j = act === 'up' ? i - 1 : i + 1; if (j >= 0 && j < qs.length) [qs[i], qs[j]] = [qs[j], qs[i]]; }
        render();
      };
    });
  };
  const sync = () => {
    app.querySelectorAll('.qcard').forEach((c) => {
      const q = qs[+c.dataset.i];
      q.text = c.querySelector('[data-f=text]').value;
      q.time = +c.querySelector('[data-f=time]').value || 20;
      if (q.type !== 'open') q.answers = [...c.querySelectorAll('input[data-f^=a]')].map((x) => x.value);
      if (q.type === 'qcm') q.correct = [...c.querySelectorAll('[data-f=correct]:checked')].map((r) => +r.value);
    });
  };
  render();
}

// ---------- Routeur ----------
function route() {
  cleanup.forEach((f) => f());
  cleanup = [];
  const r = location.hash.replace(/^#\//, '');
  ({ host: viewHost, join: viewJoin, leaderboard: viewLeaderboard, editor: viewEditor }[r] || viewHome)();
}
window.addEventListener('hashchange', route);
route();
