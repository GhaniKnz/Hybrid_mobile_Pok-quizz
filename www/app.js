/* ===== PokéQuiz – app.js =====
   - Quiz 10 questions (API Tyradex)
   - Image NB pendant la question, couleur après réponse
   - Timer + score
   - Sauvegarde nom/score/temps
   - Classement Top 5 (+ reset)
   - Persistance: fichier (cordova-plugin-file) ou localStorage en navigateur
================================ */

/* ---------- Constantes & utilitaires ---------- */

// URL de l'API Tyradex
const API_BASE = 'https://tyradex.vercel.app/api/v1/pokemon/';
// Nombre de questions par partie
const TOTAL_Q = 10;
// Nom du fichier lorsqu'on utilise cordova-plugin-file
const DB_FILE = 'scores.json';

// Raccourcis DOM (syntaxe courte)
const $ = (s) => document.querySelector(s);
const byId = (id) => document.getElementById(id);

// Affiche un écran et masque les autres.
// Astuce : on garde le même HTML et on bascule juste la classe .active.
// ⚠️ Les IDs doivent être "screen-home", "screen-quiz", etc.
function show(screenName) {
  ['home', 'quiz', 'result', 'leaderboard'].forEach(n =>
    byId(`screen-${n}`).classList.remove('active')
  );
  byId(`screen-${screenName}`).classList.add('active');
}

// Formate des millisecondes en "mm:ss"
function fmt(ms) {
  const t = Math.floor(ms / 1000);
  const m = String(Math.floor(t / 60)).padStart(2, '0');
  const s = String(t % 60).padStart(2, '0');
  return `${m}:${s}`;
}

// Sécurise un texte pour l’afficher dans du HTML (évite XSS)
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ---------- État de l’application ---------- */

// Tout ce qui évolue pendant une partie est centralisé ici.
// Remarque : New Set() nous sert à éviter de reposer 2 fois le même Pokémon.
let state = {
  qIndex: 0,        // index de la question courante (0..TOTAL_Q-1)
  score: 0,         // bonnes réponses
  startMs: 0,       // départ du chrono
  elapsedMs: 0,     // durée totale (définie à la fin)
  current: null,    // Pokémon courant { id, name, imgUrl }
  askedIds: new Set()
};

let timerInt = null;  // identifiant de setInterval pour le timer

/* ---------- Timer ---------- */

function startTimer() {
  state.startMs = Date.now();
  byId('timer').textContent = '00:00';

  // 500 ms suffit, inutile de rafraîchir trop souvent (perf batterie/GPU).
  timerInt = setInterval(() => {
    byId('timer').textContent = fmt(Date.now() - state.startMs);
  }, 500);
}

function stopTimer() {
  if (timerInt) clearInterval(timerInt);
  timerInt = null;
  state.elapsedMs = Date.now() - state.startMs;
}

/* ---------- Tirage & API Tyradex ---------- */

// Renvoie un ID plausible (la majorité entre 1..1025 existent).
// Note : si l’API évolue, change la borne.
function randId() {
  return Math.floor(Math.random() * 1025) + 1;
}

// Charge un Pokémon non déjà posé.
// Points importants :
// - do/while jusqu’à trouver un ID non tiré (Set pour éviter doublons).
// - fetch avec await → l’appel est asynchrone ; on gère l’erreur si !res.ok.
// - fallback sur les champs name.{fr|en} et sprites.{regular|default}.
async function fetchPokemon() {
  let id;
  do { id = randId(); } while (state.askedIds.has(id));
  state.askedIds.add(id);
  
  const res = await fetch(API_BASE + id, { cache: 'no-cache' });
  if (!res.ok) throw new Error('API error');

  const data = await res.json();
  
  const name = (data?.name?.fr || data?.name?.en || data?.name || '')
    .toString().trim().toLowerCase();
  const img = data?.sprites?.regular || data?.sprites?.default || '';

  if (!img || !name) throw new Error('Données incomplètes');

  state.current = { id, name, imgUrl: img };

  const imgEl = byId('poke-img');
  // Hints de perf pour WebView/navigateur (non bloquants si non supportés)
  imgEl.decoding = 'async';
  imgEl.loading  = 'eager';

  imgEl.src = img;
  // NB pendant la question : défini dans le CSS (.bw => grayscale/contrast)
  imgEl.classList.add('bw');

  // Optionnel (silencieux si non supporté) : pré-décoder pour éviter un flash
  imgEl.decode?.().catch(() => {});
}

/* ---------- Flux du Quiz ---------- */

// Prépare l’UI puis va chercher un Pokémon.
// Astuce UX : on vide feedback + champ avant le nouveau fetch.
async function nextQuestion() {
  byId('feedback').textContent = '';
  byId('answer').value = '';
  byId('count').textContent = `Question ${state.qIndex + 1}/${TOTAL_Q}`;

  try {
    await fetchPokemon();  // ⚠️ await → la fonction est async
  } catch (e) {
    console.error(e);
    byId('feedback').textContent = 'Erreur API – réessayez';
  }
}

// Soumission d’une réponse :
// 1) on compare (en minuscules)
// 2) on affiche la correction
// 3) on retire le NB → image en couleur
// 4) on passe à la suivante après 4s (ou écran de fin si dernière)
async function submitAnswer(e) {
  e.preventDefault(); // évite le rechargement de page (comportement par défaut d’un <form>)

  const entry = byId('answer').value.trim().toLowerCase();
  if (!entry || !state.current) return; // garde-fou

  const ok = entry === state.current.name;

  if (ok) {
    state.score++;
    byId('feedback').textContent = `✅ Correct ! (${state.current.name})`;
  } else {
    byId('feedback').textContent = `❌ Mauvais… C’était : ${state.current.name}`;
  }

  // Révèle l’image (retire le filtre NB)
  byId('poke-img').classList.remove('bw');

  state.qIndex++;

  if (state.qIndex >= TOTAL_Q) {
    // Fin de partie
    stopTimer();
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');

    // Petite optimisation : si tu veux, tu peux pause la vidéo de fond ici.
    // document.getElementById('bgVideo')?.pause();
  } else {
    // Pause 4 secondes pour laisser le temps de lire la correction
    setTimeout(() => nextQuestion(), 4000);
  }
}

// Démarre une partie propre (reset total de l’état)
function startGame() {
  state = {
    qIndex: 0,
    score: 0,
    startMs: 0,
    elapsedMs: 0,
    current: null,
    askedIds: new Set()
  };
  show('quiz');
  startTimer();
  nextQuestion();
}

/* ---------- Persistance (classement) ---------- */
/* On expose une “API” maison (loadScores/saveScores/clearScores) qui
   choisit automatiquement la meilleure implémentation :
   - Fichier natif via cordova-plugin-file (sur device)
   - Sinon localStorage (en navigateur / émulateur)
*/

// Détection du plugin File (vérifie cordova + dir dataDirectory)
const hasCordovaFile = () =>
  !!(window.cordova
     && cordova.platformId !== 'browser'
     && window.resolveLocalFileSystemURL
     && cordova.file
     && cordova.file.dataDirectory);

// --- Helpers pour File (Cordova) ---

// Ouvre le dossier dataDirectory (ex: file:///data/user/0/.../files/)
async function resolveDataDir() {
  return new Promise((resolve, reject) => {
    window.resolveLocalFileSystemURL(cordova.file.dataDirectory, resolve, reject);
  });
}

// Lit le contenu texte d’un FileEntry (avec FileReader)
async function readText(fileEntry) {
  return new Promise((resolve, reject) => {
    fileEntry.file(file => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result || '');
      r.onerror = reject;
      r.readAsText(file);
    }, reject);
  });
}

// Retourne un tableau de scores depuis un fichier JSON (créé si absent).
// NB : on catch toutes erreurs I/O et on renvoie [].
async function loadScoresFile() {
  const dir = await resolveDataDir();
  return new Promise((resolve) => {
    dir.getFile(DB_FILE, { create: true }, async (f) => {
      try {
        const txt = await readText(f);
        resolve(txt ? JSON.parse(txt) : []);
      } catch { resolve([]); }
    }, () => resolve([]));
  });
}

// Écrit un tableau de scores dans le fichier JSON via FileWriter.
async function saveScoresFile(arr) {
  const dir = await resolveDataDir();
  return new Promise((resolve, reject) => {
    dir.getFile(DB_FILE, { create: true }, (f) => {
      f.createWriter(w => {
        w.onwriteend = resolve;
        w.onerror = reject;
        const blob = new Blob([JSON.stringify(arr)], { type: 'application/json' });
        w.write(blob);
      }, reject);
    }, reject);
  });
}

// --- Fallback navigateur : localStorage ---

const LS_KEY = 'pokequiz_scores';

function loadScoresLS() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
  catch { return []; } // si JSON corrompu
}

function saveScoresLS(arr) {
  localStorage.setItem(LS_KEY, JSON.stringify(arr));
}

function clearScoresLS() {
  localStorage.removeItem(LS_KEY);
}

// --- API unifiée ---

async function loadScores() {
  if (hasCordovaFile()) {
    try { return await loadScoresFile(); } catch (_) {}
  }
  return loadScoresLS();
}

async function saveScores(arr) {
  if (hasCordovaFile()) {
    try { return await saveScoresFile(arr); } catch (_) {}
  }
  return saveScoresLS(arr);
}

async function clearScores() {
  if (hasCordovaFile()) {
    try { await saveScoresFile([]); return; } catch (_) {}
  }
  return clearScoresLS();
}

// Ajoute un score, trie (score DESC puis temps ASC), renvoie le Top 5.
// ⚠️ On tronque le nom côté client pour éviter les abus.
async function addScore(name, score, ms) {
  const clean = (name || 'Anonyme').trim().slice(0, 30);
  const list = await loadScores();
  list.push({ name: clean, score, ms, at: Date.now() });
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  await saveScores(list);
  return list.slice(0, 5);
}

// Met à jour l’UI du classement
async function showLeaderboard() {
  const list = await loadScores();
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  const top = list.slice(0, 5);

  byId('leader-list').innerHTML = top.length
    ? top.map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`).join('')
    : '<li>Aucun score pour le moment</li>';
}

/* ---------- Events / Bindings UI ---------- */

function bindUI() {
  /* Accueil */
  byId('btn-start').onclick = startGame;
  byId('btn-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };

  /* Quiz */
  byId('answer-form').addEventListener('submit', submitAnswer);

  // Bouton “Suivant” : on incrémente l’index et on enchaîne.
  // Petite fonction interne "submitEnd" pour éviter la duplication.
  byId('btn-skip').onclick = () => {
    state.qIndex++;
    (state.qIndex >= TOTAL_Q) ? submitEnd() : nextQuestion();
  };

  function submitEnd() {
    stopTimer();
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');
  }

  /* Résultat */
  byId('btn-save').onclick = async () => {
    const name = byId('player-name').value || 'Anonyme';
    byId('btn-save').disabled = true;           // anti double-clic réseau
    const top = await addScore(name, state.score, state.elapsedMs);
    byId('player-name').value = '';
    byId('btn-save').disabled = false;

    // Affiche immédiatement le Top 5 et bascule vers l’écran
    byId('leader-list').innerHTML = top
      .map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`)
      .join('');
    show('leaderboard');
  };

  byId('btn-go-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };
  byId('btn-home-1').onclick = () => show('home');
  byId('btn-home-2').onclick = () => show('home');

  /* 🔹 Bouton de reset du classement (créé dynamiquement)
     → Pas besoin de changer le HTML : on ajoute le bouton ici. */
  const resetBtn = document.createElement('button');
  resetBtn.textContent = 'Réinitialiser le classement';
  resetBtn.id = 'btn-reset-scores';
  resetBtn.dataset.variant = 'ghost';
  byId('screen-leaderboard').appendChild(resetBtn);

  resetBtn.onclick = async () => {
    await clearScores();
    await showLeaderboard();
    alert('Classement réinitialisé ✅');
  };
}

/* ---------- Entrée de l’application ---------- */

// Sur device : attendre “deviceready” (sinon plugins non init → erreurs)
document.addEventListener('deviceready', () => {
  bindUI();
});

// Sur web : pas de cordova.js → on bind directement
if (!window.cordova) {
  bindUI();
}
