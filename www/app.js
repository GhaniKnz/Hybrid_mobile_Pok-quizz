/* ===== PokéQuiz – app.js =====
   - Quiz 10 questions (API Tyradex)
   - Image NB pendant la question, couleur après réponse
   - Timer + score
   - Sauvegarde nom/score/temps
   - Classement Top 5 (+ reset)
   - Persistance: fichier (cordova-plugin-file) ou localStorage en navigateur
================================ */

/* --- Constantes --- */
// URL de l'API Tyradex (docs: https://tyradex.vercel.app/)
const API_BASE = 'https://tyradex.vercel.app/api/v1/pokemon/';
// Nombre total de questions
const TOTAL_Q = 10;
// Nom du fichier si plugin File (Android/iOS)
const DB_FILE = 'scores.json';

/* --- Helpers DOM / format --- */
// Sélecteurs pratiques
const $ = (s) => document.querySelector(s);
const byId = (id) => document.getElementById(id);

// Affiche une "écran" (section) et cache les autres.
// IMPORTANT : l'HTML doit avoir des sections avec id="screen-xxx" et class="screen".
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

// Échappe les caractères HTML (sécurité affichage pseudo)
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* --- État de l'app (mémoire vive) --- */
// On regroupe tout ce qui évolue pendant une partie
let state = {
  qIndex: 0,        // index question en cours (0..TOTAL_Q-1)
  score: 0,         // nb de réponses correctes
  startMs: 0,       // timestamp de début (ms)
  elapsedMs: 0,     // durée totale (ms) enregistrée à la fin
  current: null,    // pokemon courant { id, name, imgUrl }
  askedIds: new Set() // ids déjà tirés (éviter doublons)
};

let timerInt = null;  // interval du timer (pour l'arrêter proprement)

/* --- Timer (affiche mm:ss en haut du quiz) --- */
function startTimer() {
  state.startMs = Date.now();
  byId('timer').textContent = '00:00';
  // Toutes les 300 ms, on met à jour l'affichage.
  timerInt = setInterval(() => {
    byId('timer').textContent = fmt(Date.now() - state.startMs);
  }, 300);
}
function stopTimer() {
  if (timerInt) clearInterval(timerInt);
  timerInt = null;
  state.elapsedMs = Date.now() - state.startMs;
}

/* --- Tirage & API Tyradex --- */
// Tirage d'un identifiant "plausible" (la plupart des ids 1..1025 existent).
function randId() { return Math.floor(Math.random() * 1025) + 1; }

// Charge un Pokémon aléatoire non encore demandé.
// - Sélectionne un ID
// - Appelle l'API
// - Récupère nom (fr/en) + sprite
// - Met l'image en NB (class "bw") pour le mode "devine"
async function fetchPokemon() {
  let id;
  do { id = randId(); } while (state.askedIds.has(id));
  state.askedIds.add(id);

  // Appel API (cache désactivé pour éviter des soucis)
  const res = await fetch(API_BASE + id, { cache: 'no-cache' });
  if (!res.ok) throw new Error('API error');
  const data = await res.json();

  // Sélectionne un nom correct + une image
  const name = (data?.name?.fr || data?.name?.en || data?.name || '')
    .toString().trim().toLowerCase();
  const img = data?.sprites?.regular || data?.sprites?.default || '';

  if (!img || !name) throw new Error('Données incomplètes');

  state.current = { id, name, imgUrl: img };

  const imgEl = byId('poke-img');
  imgEl.src = img;
  // Filtre NB : à gérer côté CSS (ex: .bw { filter: grayscale(1) contrast(120%); })
  imgEl.classList.add('bw');
}

/* --- Flux Quiz --- */
// Prépare l'écran pour la question suivante (vidage feedback/champ, compteur, puis fetch)
async function nextQuestion() {
  byId('feedback').textContent = '';
  byId('answer').value = '';
  byId('count').textContent = `Question ${state.qIndex + 1}/${TOTAL_Q}`;

  try {
    await fetchPokemon();
  } catch (e) {
    console.error(e);
    byId('feedback').textContent = 'Erreur API – réessayez';
  }
}

// Lors de la validation : compare, affiche correction, révèle l'image couleur,
// puis soit on montre le résultat final, soit on attend 4s et on passe à la suivante.
async function submitAnswer(e) {
  e.preventDefault();

  const entry = byId('answer').value.trim().toLowerCase();
  if (!entry || !state.current) return;

  const ok = entry === state.current.name;

  if (ok) {
    state.score++;
    byId('feedback').textContent = `✅ Correct ! (${state.current.name})`;
  } else {
    byId('feedback').textContent = `❌ Mauvais… C’était : ${state.current.name}`;
  }

  // Révèle l’image en couleur (on enlève la classe NB)
  byId('poke-img').classList.remove('bw');

  // Passe à la prochaine question (ou fin)
  state.qIndex++;

  if (state.qIndex >= TOTAL_Q) {
    // Fin du quiz → on stoppe le timer, on affiche l'écran résultat
    stopTimer();
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');
  } else {
    // ⏳ Pause de 4 secondes pour laisser le joueur voir la correction
    setTimeout(() => nextQuestion(), 4000);
  }
}

// Démarre une nouvelle partie : reset état, écran quiz, timer + première question
function startGame() {
  state = { qIndex: 0, score: 0, startMs: 0, elapsedMs: 0, current: null, askedIds: new Set() };
  show('quiz');
  startTimer();
  nextQuestion();
}

/* --- Persistance (Classement) --- */
/* Deux implémentations :
   - Cordova plugin File (si dispo et pas en 'browser')
   - Fallback navigateur: localStorage
   L'API unifiée loadScores/saveScores/clearScores choisit automatiquement.
*/

// Détection présence plugin File en contexte natif
const hasCordovaFile = () =>
  !!(window.cordova
     && cordova.platformId !== 'browser'
     && window.resolveLocalFileSystemURL
     && cordova.file
     && cordova.file.dataDirectory);

// Helpers File (Cordova) : ouvre le dataDirectory
async function resolveDataDir() {
  return new Promise((resolve, reject) => {
    window.resolveLocalFileSystemURL(cordova.file.dataDirectory, resolve, reject);
  });
}
// Lit un FileEntry en texte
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
// Charge un array de scores depuis un fichier JSON (créé si absent)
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
// Écrit un array de scores dans le fichier JSON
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

// Fallback navigateur (localStorage)
const LS_KEY = 'pokequiz_scores';
function loadScoresLS() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
  catch { return []; }
}
function saveScoresLS(arr) {
  localStorage.setItem(LS_KEY, JSON.stringify(arr));
}
function clearScoresLS() {
  localStorage.removeItem(LS_KEY);
}

// API persistance unifiée (choisit File si dispo, sinon LS)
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

// Ajoute un score, trie (score desc, temps asc), puis retourne le Top5
async function addScore(name, score, ms) {
  const clean = (name || 'Anonyme').trim().slice(0, 30);
  const list = await loadScores();
  list.push({ name: clean, score, ms, at: Date.now() });
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  await saveScores(list);
  return list.slice(0, 5);
}

// Affiche la liste du Top5 (appelé sur l'écran "leaderboard")
async function showLeaderboard() {
  const list = await loadScores();
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  const top = list.slice(0, 5);

  byId('leader-list').innerHTML = top.length
    ? top.map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`).join('')
    : '<li>Aucun score pour le moment</li>';
}

/* --- Événements / Bindings UI --- */
// On lie les boutons/inputs une seule fois (deviceready ou web)
function bindUI() {
  /* Accueil */
  byId('btn-start').onclick = startGame;
  byId('btn-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };

  /* Quiz */
  byId('answer-form').addEventListener('submit', submitAnswer);
  // "Suivant" force la question suivante (utile si l'image/nom a été vu)
  byId('btn-skip').onclick = () => { state.qIndex++; (state.qIndex >= TOTAL_Q) ? submitEnd() : nextQuestion(); };
  function submitEnd() {
    stopTimer();
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');
  }

  /* Résultat */
  byId('btn-save').onclick = async () => {
    const name = byId('player-name').value || 'Anonyme';
    byId('btn-save').disabled = true;           // anti double-clic
    const top = await addScore(name, state.score, state.elapsedMs);
    byId('player-name').value = '';
    byId('btn-save').disabled = false;

    // Met à jour le Top5 et bascule directement sur l'écran classement
    byId('leader-list').innerHTML = top
      .map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`)
      .join('');
    show('leaderboard');
  };

  byId('btn-go-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };
  byId('btn-home-1').onclick = () => show('home');
  byId('btn-home-2').onclick = () => show('home');

  /* 🔹 Bouton Reset classement (ajouté dynamiquement)
     Avantage: pas besoin de modifier le HTML, et on garde l'écran propre.
  */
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

/* --- Entrée de l’app --- */
// Sur mobile (cordova), on attend le "deviceready" pour éviter des erreurs de plugins.
document.addEventListener('deviceready', () => {
  bindUI();
});

// En mode navigateur (test rapide), cordova.js n'existe pas : on bind directement.
if (!window.cordova) {
  bindUI();
}