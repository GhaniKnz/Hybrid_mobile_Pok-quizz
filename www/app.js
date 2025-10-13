<<<<<<< HEAD
/* ===== PokéQuiz – app.js ===== */
=======
/* ===== PokéQuiz – app.js =====
   - Quiz 10 questions (API Tyradex)
   - Image NB pendant la question, couleur après réponse
   - Timer + score
   - Sauvegarde nom/score/temps
   - Classement Top 5 (+ reset)
   - Persistance: fichier (cordova-plugin-file) ou localStorage en navigateur
>>>>>>> 6dc84a0 (update: ajout plugin vibration + corrections PokéQuiz)

'use strict';

/* --- Constantes --- */
// URL de l'API Tyradex (point d'entrée de l'API)
const API_BASE = 'https://tyradex.vercel.app/api/v1/pokemon/';
// Nombre de questions par partie (modifie ici pour changer la longueur d’un run)
const TOTAL_Q = 10;
// Nom du fichier de persistance (utilisé UNIQUEMENT si cordova-plugin-file est actif)
const DB_FILE = 'scores.json';

/* --- Helpers DOM --- */
// Petits raccourcis pour écrire moins de code quand on récupère des éléments
const $   = (s)  => document.querySelector(s);
const byId = (id) => document.getElementById(id);

<<<<<<< HEAD
// Affiche un écran et masque les autres.
// Astuce : on garde le même HTML et on bascule juste la classe .active.
// Les IDs doivent être "screen-home", "screen-quiz", etc.
=======
// Bascule d’un "écran" (section) à l’autre.
// ⚠️ Chaque section doit avoir un id "screen-xxx" ET la classe "screen" dans le HTML.
// On enlève .active partout et on la remet sur l'écran demandé.
>>>>>>> 6dc84a0 (update: ajout plugin vibration + corrections PokéQuiz)
function show(screenName) {
  ['home', 'quiz', 'result', 'leaderboard'].forEach(n =>
    byId(`screen-${n}`).classList.remove('active')
  );
  byId(`screen-${screenName}`).classList.add('active');
}

// Formatage mm:ss à partir d’un nombre de millisecondes
function fmt(ms) {
  const t = Math.floor(ms / 1000);
  const m = String(Math.floor(t / 60)).padStart(2, '0');
  const s = String(t % 60).padStart(2, '0');
  return `${m}:${s}`;
}

// Échappe les caractères spéciaux pour éviter XSS quand on insère du texte dans le HTML
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* --- État de l’application (en mémoire vive uniquement) --- */
// Ce state ne survit PAS à la fermeture de l’app. Il reflète juste la partie en cours.
let state = {
  qIndex: 0,        // index (0-based) de la question courante
  score: 0,         // total de bonnes réponses
  startMs: 0,       // timestamp de départ du timer
  elapsedMs: 0,     // durée totale (calculée à la fin)
  current: null,    // Pokémon courant { id, name, imgUrl }
  askedIds: new Set() // on mémorise les IDs déjà tirés pour éviter les doublons (Set = unique)
};

let timerInt = null; // identifiant du setInterval (pour pouvoir l’arrêter proprement)

/* --- Timer --- */
// Lance le chrono et met à jour l’affichage de façon régulière.
// 📝 300–500ms suffit, inutile de rafraîchir plus vite (battery/perf).
function startTimer() {
  state.startMs = Date.now();
  byId('timer').textContent = '00:00';
  timerInt = setInterval(() => {
    byId('timer').textContent = fmt(Date.now() - state.startMs);
  }, 300);
}
function stopTimer() {
  if (timerInt) clearInterval(timerInt);
  timerInt = null;
  // On fige la durée à cet instant pour l’écran des résultats
  state.elapsedMs = Date.now() - state.startMs;
}

/* --- Tirage Pokémon + API --- */
// Tire un ID aléatoire (ici borne max 1025, adapte si l’API grandit)
// ⚠️ le fait d’avoir un Set askedIds évite de reposer le même Pokémon.
function randId() { return Math.floor(Math.random() * 1025) + 1; }

// Récupère un nouveau Pokémon non encore demandé.
// Détails importants :
// - boucle do/while jusqu’à trouver un id non utilisé
// - appel API avec fetch + await (asynchrone)
// - gestion d’erreurs : si HTTP pas OK → throw → catch plus haut
// - Fallback des champs : name.fr → name.en → name brut
//   (c’est ça un "fallback": on essaie A, sinon B, sinon C…)
async function fetchPokemon() {
  let id;
  do { id = randId(); } while (state.askedIds.has(id)); // répète tant que déjà tiré
  state.askedIds.add(id);

  // Désactiver le cache évite certains soucis d’images qui ne se renouvellent pas
  const res = await fetch(API_BASE + id, { cache: 'no-cache' });
  if (!res.ok) throw new Error('API error');
  const data = await res.json();

  // On cherche d’abord le nom FR, sinon EN, sinon le champ brut
  const name = (data?.name?.fr || data?.name?.en || data?.name || '')
    .toString().trim().toLowerCase();

  // Pour l’image, on tente le sprite "regular", sinon "default"
  const img = (data?.sprites?.regular || data?.sprites?.default || '').toString();

  // Validation minimum : sans nom ou sans image → question impossible
  if (!img || !name) throw new Error('Données incomplètes');

  state.current = { id, name, imgUrl: img };

  // Affichage : au début, on met l’image en NB pour le mode "devine"
  const imgEl = byId('poke-img');
  if (imgEl) {
    imgEl.src = img;
    imgEl.classList.add('bw'); // CSS: .bw { filter: grayscale(1) contrast(1.1); }
  }
}

/* --- Flux du Quiz --- */
// Prépare l’UI, met à jour le compteur, puis va chercher un nouveau Pokémon.
//  nextQuestion() est async car fetchPokemon() l’est.
async function nextQuestion() {
  byId('feedback').textContent = '';
  byId('answer').value = '';
  byId('count').textContent = `Question ${state.qIndex + 1}/${TOTAL_Q}`;

  try {
<<<<<<< HEAD
    await fetchPokemon();  //  await → la fonction est async
=======
    await fetchPokemon();
>>>>>>> 6dc84a0 (update: ajout plugin vibration + corrections PokéQuiz)
  } catch (e) {
    console.error(e);
    // On affiche un message "soft" pour ne pas bloquer l’app visuellement
    byId('feedback').textContent = 'Erreur API – réessayez';
  }
}

/* --- Vibration Plugin Integration --- */
/* Appelle le plugin natif si dispo : window.AdvVibrate.pattern([durées]),
   sinon fallback navigateur: navigator.vibrate() (pour tests web). */
function vibratePattern(arr) {
  try {
    if (window.AdvVibrate && typeof window.AdvVibrate.pattern === 'function') {
      window.AdvVibrate.pattern(arr);
      return;
    }
  } catch (e) { /* on tombera sur le fallback */ }
  try { navigator.vibrate?.(arr); } catch {}
}
function vibrateGood()   { vibratePattern([80]); }                    // ✅ bonne réponse : 1 courte
function vibrateBad()    { vibratePattern([80, 80, 80]); }            // ❌ mauvaise : 3 brèves
function vibrateFinish() { vibratePattern([120, 80, 120, 80, 160]); } // 🏁 fin : motif plus long

// Validation d’une réponse :
// - comparaison en minuscules (on standardise l’input)
// - feedback immédiat (correcte / incorrecte)
// - on enlève le NB pour révéler l’image couleur
// - fin de partie si on atteint TOTAL_Q ; sinon pause 4s puis question suivante
async function submitAnswer(e) {
  e.preventDefault(); // empêche le submit HTML de recharger la page

  const entry = byId('answer').value.trim().toLowerCase();
  if (!entry || !state.current) return; // garde-fou si pas de texte ou pas de Pokémon chargé

  const ok = entry === state.current.name;

  if (ok) {
    state.score++;
<<<<<<< HEAD
    byId('feedback').textContent = ` Correct ! (${state.current.name})`;
  } else {
    byId('feedback').textContent = ` Incorrect… C’était : ${state.current.name}`;
=======
    vibrateGood(); // ✅
    byId('feedback').textContent = `✅ Correct ! (${state.current.name})`;
  } else {
    vibrateBad(); // ❌
    byId('feedback').textContent = `❌ Mauvais… C’était : ${state.current.name}`;
>>>>>>> 6dc84a0 (update: ajout plugin vibration + corrections PokéQuiz)
  }

  // Révèle l’image (on enlève le filtre NB)
  byId('poke-img').classList.remove('bw');

  // Incrémente l’index de question pour le flux
  state.qIndex++;

  if (state.qIndex >= TOTAL_Q) {
    // Fin de partie : on arrête le timer, on affiche la page Résultat
    stopTimer();
    vibrateFinish(); // 🏁
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');
  } else {
    // Petite pause pour laisser le joueur lire la correction avant d’enchaîner
    setTimeout(() => nextQuestion(), 4000);
  }
}

// Reset complet de la partie et départ
function startGame() {
  // Nouveau state "propre"
  state = { qIndex: 0, score: 0, startMs: 0, elapsedMs: 0, current: null, askedIds: new Set() };
  show('quiz');
  startTimer();
  nextQuestion();
}

/* --- Persistance du classement --- */
/*
   But : garder les scores même si l’écran change, ou après redémarrage.
   On propose 2 backends :
   1) cordova-plugin-file (Android/iOS réels) → écrit dans un fichier interne "scores.json"
   2) localStorage (navigateur/émulateur) → plus simple mais moins "système"
   → Les fonctions loadScores / saveScores / clearScores choisissent automatiquement.

   ⚠️ PROBLÈME CLASSIQUE corrigé ici :
   - Si l’écriture fichier échoue, on tombait en localStorage (OK),
     mais au prochain chargement on relisait d’abord le FICHIER vide → “Aucun score”.
   - Solution : mémoriser le backend qui marche (‘file’ ou ‘ls’) dans localStorage
     et le privilégier pour les lectures/écritures suivantes.
*/

// Détection plugin File (on vérifie plusieurs choses pour éviter les faux positifs)
// 🔎 Ajout: on privilégie explicitement le File plugin sur Android/iOS (si présent).
const hasCordovaFile = () =>
  !!(window.cordova
     && cordova.platformId !== 'browser'         // pas le simulateur "browser"
     && window.resolveLocalFileSystemURL          // API dispo
     && cordova.file
     && cordova.file.dataDirectory);              // dossier interne dispo

// Ouvre le répertoire interne privé de l’app (pas accessible par d’autres applis)
async function resolveDataDir() {
  return new Promise((resolve, reject) => {
    window.resolveLocalFileSystemURL(cordova.file.dataDirectory, resolve, reject);
  });
}

// Lecture d’un FileEntry → string ; puis on fera JSON.parse côté appelant.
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

// Charge (ou crée) le fichier "scores.json" et renvoie un tableau de scores.
// On rattrape TOUTE erreur et on retourne [] (jamais une exception brutale côté UI).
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

// Écrit le tableau complet dans le fichier (on remplace le contenu).
//  Ici on n’append pas ; on réécrit tout à chaque sauvegarde (simple et sûr).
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

// Fallback navigateur : très simple (clé unique LS_KEY)
const LS_KEY = 'pokequiz_scores';

function loadScoresLS() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
  catch { return []; } // si la chaîne est corrompue (rare), on repart sur []
}
function saveScoresLS(arr) {
  localStorage.setItem(LS_KEY, JSON.stringify(arr));
}
function clearScoresLS() {
  localStorage.removeItem(LS_KEY);
}

/* --- Backend persistant : on se souvient de “file” ou “ls” --- */
const BACKEND_KEY = 'pokequiz_backend'; // 'file' | 'ls'
function setBackend(b) { try { localStorage.setItem(BACKEND_KEY, b); } catch(_){} }
function getBackend()   { try { return localStorage.getItem(BACKEND_KEY) || ''; } catch(_) { return ''; } }

// API unifiée (avec préférence mémorisée + fallback solide)

/** Lecture :
 *  1) si un backend est mémorisé → on le tente d’abord ;
 *  2) sinon, on tente FILE puis LS ;
 *  3) on mémorise ce qui marche.
 */
async function loadScores() {
  const prefer = getBackend();

  if (prefer === 'ls') {
    console.log('[Scores] backend prefer = LOCALSTORAGE');
    return loadScoresLS();
  }
  if (prefer === 'file' && hasCordovaFile()) {
    console.log('[Scores] backend prefer = FILE');
    try {
      const arr = await loadScoresFile();
      if (Array.isArray(arr)) return arr; // même vide → ok
    } catch (_) { /* on tombera sur LS en dessous */ }
  }

  // Pas de préférence → on essaie FILE puis LS
  if (hasCordovaFile()) {
    try {
      const arr = await loadScoresFile();
      setBackend('file');
      console.log('[Scores] backend = FILE');
      return arr;
    } catch (_) { /* fallback */ }
  }

  setBackend('ls');
  console.log('[Scores] backend = LOCALSTORAGE');
  return loadScoresLS();
}

/** Écriture :
 *  - si préférence LS → écrire LS directement ;
 *  - sinon essayer FILE, vérifier en relisant (sécurise certains OEM),
 *    basculer LS si échec.
 */
async function saveScores(arr) {
  if (getBackend() === 'ls' || !hasCordovaFile()) {
    setBackend('ls');
    console.log('[Scores] save → LOCALSTORAGE items=', arr.length);
    return saveScoresLS(arr);
  }

  try {
    await saveScoresFile(arr);
    // relecture de validation (certains environnements n'écrivent pas réellement)
    try {
      const check = await loadScoresFile();
      if (Array.isArray(check) && check.length === arr.length) {
        setBackend('file');
        console.log('[Scores] save → FILE ok items=', arr.length);
        return;
      }
    } catch (_) {}
  } catch (_) {}

  // Fallback robuste vers LS
  setBackend('ls');
  console.log('[Scores] save → LOCALSTORAGE (fallback) items=', arr.length);
  return saveScoresLS(arr);
}

/** Clear :
 *  - vide le stockage courant ; si fichier échoue, bascule LS.
 */
async function clearScores() {
  if (getBackend() === 'ls' || !hasCordovaFile()) {
    setBackend('ls');
    console.log('[Scores] clear → LOCALSTORAGE');
    return clearScoresLS();
  }
  try {
    await saveScoresFile([]); // vider le fichier
    setBackend('file');
    console.log('[Scores] clear → FILE');
  } catch (_) {
    setBackend('ls');
    console.log('[Scores] clear → LOCALSTORAGE (fallback)');
    return clearScoresLS();
  }
}

<<<<<<< HEAD
// Ajoute un score, trie (score DESC puis temps ASC), renvoie le Top 5.
// On tronque le nom côté client pour éviter les abus.
=======
// Ajout d’un score :
// - on normalise le nom (trim + max 30 caractères) pour éviter le "spam"
// - tri : score décroissant, puis temps croissant (meilleur temps en cas d’égalité)
// - on persiste TOUTE la liste, puis on retourne seulement le Top 5 pour l’affichage
>>>>>>> 6dc84a0 (update: ajout plugin vibration + corrections PokéQuiz)
async function addScore(name, score, ms) {
  const clean = (name || 'Anonyme').trim().slice(0, 30);
  const list = await loadScores();
  list.push({ name: clean, score, ms, at: Date.now() });
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  await saveScores(list);
  return list.slice(0, 5);
}

// Rendu du leaderboard dans le DOM (simple ol/li)
async function showLeaderboard() {
  const list = await loadScores();
  list.sort((a, b) => (b.score - a.score) || (a.ms - b.ms));
  const top = list.slice(0, 5);

  byId('leader-list').innerHTML = top.length
    ? top.map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`).join('')
    : '<li>Aucun score pour le moment</li>';
}

/* --- UI Events --- */
// On fait tous les "bindings" une seule fois au boot (deviceready ou web)
function bindUI() {
  // Accueil
  byId('btn-start').onclick = startGame;
  byId('btn-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };

  // Quiz
  byId('answer-form').addEventListener('submit', submitAnswer);

  // Bouton "Suivant" : force le passage à la question d’après (utile si on ne veut pas attendre 4s)
  // Petite fonction interne submitEnd() pour éviter de dupliquer la logique de fin de partie.
  byId('btn-skip').onclick = () => {
    state.qIndex++;
    (state.qIndex >= TOTAL_Q) ? submitEnd() : nextQuestion();
  };
  function submitEnd() {
    stopTimer();
    vibrateFinish(); // optionnel : motif fin si on “skip” la dernière
    byId('final-score').textContent = `Score: ${state.score}/${TOTAL_Q}`;
    byId('final-time').textContent = `Temps: ${fmt(state.elapsedMs)}`;
    show('result');
  }

  // Résultat
  byId('btn-save').onclick = async () => {
    const name = byId('player-name').value || 'Anonyme';
    byId('btn-save').disabled = true; // anti double-clic pendant l’I/O
    const top = await addScore(name, state.score, state.elapsedMs);
    byId('player-name').value = '';
    byId('btn-save').disabled = false;

    // Mise à jour immédiate du top 5, puis on bascule vers le leaderboard
    byId('leader-list').innerHTML = top
      .map(x => `<li><b>${escapeHtml(x.name)}</b> — ${x.score}/${TOTAL_Q} — ${fmt(x.ms)}</li>`)
      .join('');
    show('leaderboard');
  };

  // Navigation simple
  byId('btn-go-leaderboard').onclick = () => { show('leaderboard'); showLeaderboard(); };
  byId('btn-home-1').onclick = () => show('home');
  byId('btn-home-2').onclick = () => show('home');

  // Bouton Reset classement (créé dynamiquement pour éviter de modifier le HTML)
  const resetBtn = document.createElement('button');
  resetBtn.textContent = 'Réinitialiser le classement';
  resetBtn.id = 'btn-reset-scores';
  resetBtn.dataset.variant = 'ghost';
  byId('screen-leaderboard').appendChild(resetBtn);

  resetBtn.onclick = async () => {
    await clearScores();
    await showLeaderboard();
    alert('Classement réinitialisé');
  };
}

/* --- Entrée App --- */
// Sur mobile : on attend que Cordova soit prêt (plugins initialisés)
document.addEventListener('deviceready', () => {
  // log d’info plateforme + présence du plugin de vibration
  try {
    console.log('[Cordova] platformId =', cordova?.platformId);
    console.log('[AdvVibrate] present =', !!(window.AdvVibrate && window.AdvVibrate.pattern));
  } catch {}
  bindUI();
});

// Sur web (tests navigateur) : cordova.js n’existe pas → on bind directement.
if (!window.cordova) {
  bindUI();
}
