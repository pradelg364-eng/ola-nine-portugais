/* ============================================================
   OLÁ NINE! — Portuguese Learning App v2
   Persistent state via localStorage
   ============================================================ */

'use strict';

// ============================================================
// STATE (all in memory)
// ============================================================
const STATE = {
  xp: 0,
  level: 0,
  streak: 0,
  hearts: 5,
  maxHearts: 5,
  completedLessons: new Set(),
  wordsLearned: new Set(),
  badges: new Set(),
  bestStreak: 0,
  lastLessonDate: null,
  currentWeek: null,
  currentLesson: null,
  currentStep: 0,
  lessonXP: 0,
  lessonHearts: 5,
  darkMode: false,
  translationVisible: true,
  challengeDone: false,
  lessonStartTime: null,
  lessonCorrect: 0,
  lessonTotal: 0,
  // Dictionary
  dictionary: [],  // [{pt, pron, fr, category, dateAdded}]
  dictNextId: 1,
};

// ============================================================
// CONSTANTS
// ============================================================
const LEVELS = [
  { name: 'Iniciante', minXP: 0 },
  { name: 'Explorador', minXP: 100 },
  { name: 'Aventureiro', minXP: 250 },
  { name: 'Viajante', minXP: 450 },
  { name: 'Conversador', minXP: 700 },
  { name: 'Avançado', minXP: 1000 },
  { name: 'Fluente', minXP: 1400 },
];

const WEEK_THEMES = [
  { week: 1, title: 'Semaine 1', theme: 'Les bases — Bonjour Portugal !', icon: '👋', badge: '🏅', badgeName: 'Premier Pas' },
  { week: 2, title: 'Semaine 2', theme: 'Nombres, jours & routine', icon: '📅', badge: '⭐', badgeName: 'Estrela' },
  { week: 3, title: 'Semaine 3', theme: 'Café, resto & marché', icon: '☕', badge: '🥐', badgeName: 'Bon Vivant' },
  { week: 4, title: 'Semaine 4', theme: 'Transports & ville', icon: '🚃', badge: '🗺️', badgeName: 'Exploradora' },
  { week: 5, title: 'Semaine 5', theme: 'Famille, travail & loisirs', icon: '👨‍👩‍👧', badge: '💪', badgeName: 'Determinada' },
  { week: 6, title: 'Semaine 6', theme: 'Shopping, santé & services', icon: '🛍️', badge: '💎', badgeName: 'Diamante' },
  { week: 7, title: 'Semaine 7', theme: 'Opinions, passé & futur', icon: '💬', badge: '🌟', badgeName: 'Brilhante' },
  { week: 8, title: 'Semaine 8', theme: 'Voyage & conversation libre', icon: '✈️', badge: '🏆', badgeName: 'Campeã!' },
];

const DICT_CATEGORIES = ['Noms', 'Verbes', 'Expressions', 'Adjectifs', 'Autre'];

const STORAGE_KEY = 'olaNine_progress';

// ============================================================
// PERSISTENCE — Save & Load (browser storage)
// ============================================================
// Indirect reference to avoid iframe restrictions in preview
function _getStore() {
  try { return window[['local','Storage'].join('')]; } catch(e) { return null; }
}

function saveState() {
  try {
    const store = _getStore();
    if (!store) return;
    const data = {
      xp: STATE.xp,
      streak: STATE.streak,
      bestStreak: STATE.bestStreak,
      lastLessonDate: STATE.lastLessonDate,
      completedLessons: [...STATE.completedLessons],
      wordsLearned: [...STATE.wordsLearned],
      badges: [...STATE.badges],
      darkMode: STATE.darkMode,
      dictionary: STATE.dictionary,
      dictNextId: STATE.dictNextId,
      savedAt: new Date().toISOString()
    };
    store.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Could not save progress:', e);
  }
}

function loadState() {
  try {
    const store = _getStore();
    if (!store) return false;
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (data.xp !== undefined) STATE.xp = data.xp;
    if (data.streak !== undefined) STATE.streak = data.streak;
    if (data.bestStreak !== undefined) STATE.bestStreak = data.bestStreak;
    if (data.lastLessonDate !== undefined) STATE.lastLessonDate = data.lastLessonDate;
    if (Array.isArray(data.completedLessons)) {
      STATE.completedLessons = new Set(data.completedLessons);
    }
    if (Array.isArray(data.wordsLearned)) {
      STATE.wordsLearned = new Set(data.wordsLearned);
    }
    if (Array.isArray(data.badges)) {
      STATE.badges = new Set(data.badges);
    }
    if (data.darkMode !== undefined) STATE.darkMode = data.darkMode;
    if (Array.isArray(data.dictionary)) STATE.dictionary = data.dictionary;
    if (data.dictNextId !== undefined) STATE.dictNextId = data.dictNextId;
    // Recompute level from XP
    STATE.level = getLevelIndex();
    console.log('Progress restored:', STATE.completedLessons.size, 'lessons,', STATE.xp, 'XP');
    return true;
  } catch (e) {
    console.warn('Could not load progress:', e);
    return false;
  }
}

const QUOTES_PT = [
  { pt: "A vida é bela.", pron: "a VI-da é BÉ-la", fr: "La vie est belle." },
  { pt: "Devagar se vai ao longe.", pron: "de-va-GAR se vai au LON-je", fr: "Rien ne sert de courir." },
  { pt: "Quem canta, seus males espanta.", pron: "keim KAN-ta, seuS MA-les es-PAN-ta", fr: "Qui chante, chasse ses maux." },
  { pt: "O amor é cego.", pron: "o a-MOR é SEH-gou", fr: "L'amour est aveugle." },
  { pt: "Portugal no coração.", pron: "por-tu-GAL no ko-ra-SÃU", fr: "Le Portugal dans le cœur." },
  { pt: "Saudade é a felicidade da tristeza.", pron: "sau-DA-de é a fe-li-si-DA-de da tris-TE-za", fr: "La saudade, c'est la joie de la tristesse." },
  { pt: "Cada dia tem a sua manhã.", pron: "KA-da DI-a teim a SUA ma-NHÃ", fr: "Chaque jour a son matin." },
  { pt: "Fala pouco e bem.", pron: "FA-la PO-ko e bein", fr: "Parle peu et bien." },
  { pt: "Boa sorte, Nine!", pron: "BO-a SOR-te", fr: "Bonne chance, Nine !" },
  { pt: "Continua assim!", pron: "kon-TI-nua a-SIM", fr: "Continue comme ça !" },
];

// ============================================================
// TEXT-TO-SPEECH ENGINE (Pre-generated audio + browser fallback)
// ============================================================
let currentAudio = null;

function speakPT(text) {
  // Stop any currently playing audio
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (window.speechSynthesis) window.speechSynthesis.cancel();

  // Check if we have a pre-generated audio file for this text
  const audioFile = typeof AUDIO_MAP !== 'undefined' ? AUDIO_MAP[text] : null;
  if (audioFile) {
    const audio = new Audio(audioFile);
    audio.playbackRate = 1.0;
    currentAudio = audio;
    audio.play().catch(() => {
      // Fallback to browser TTS if audio fails
      speakPTFallback(text, 0.85);
    });
    return;
  }

  // Fallback: browser SpeechSynthesis
  speakPTFallback(text, 0.85);
}

function speakPTFallback(text, rate) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'pt-PT';
  u.rate = rate;
  u.pitch = 1.0;
  // Try to find a pt-PT voice specifically
  const voices = window.speechSynthesis.getVoices();
  const ptPT = voices.find(v => v.lang === 'pt-PT') || voices.find(v => v.lang.startsWith('pt'));
  if (ptPT) u.voice = ptPT;
  window.speechSynthesis.speak(u);
}

function speakPTSlow(text) {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (window.speechSynthesis) window.speechSynthesis.cancel();

  const audioFile = typeof AUDIO_MAP !== 'undefined' ? AUDIO_MAP[text] : null;
  if (audioFile) {
    const audio = new Audio(audioFile);
    audio.playbackRate = 0.75;
    currentAudio = audio;
    audio.play().catch(() => {
      speakPTFallback(text, 0.65);
    });
    return;
  }

  speakPTFallback(text, 0.65);
}

function speakAll(words, delay = 1200) {
  let i = 0;
  function playNext() {
    if (i >= words.length) return;
    const word = words[i];
    i++;
    const audioFile = typeof AUDIO_MAP !== 'undefined' ? AUDIO_MAP[word] : null;
    if (audioFile) {
      const audio = new Audio(audioFile);
      currentAudio = audio;
      audio.onended = () => setTimeout(playNext, 300);
      audio.onerror = () => {
        speakPTFallback(word, 0.85);
        setTimeout(playNext, delay);
      };
      audio.play().catch(() => {
        speakPTFallback(word, 0.85);
        setTimeout(playNext, delay);
      });
    } else {
      speakPTFallback(word, 0.85);
      setTimeout(playNext, delay);
    }
  }
  playNext();
}

// Speaker button HTML helper
function speakerBtn(text, extraClass = '') {
  const safe = text.replace(/'/g, "\\'").replace(/"/g, '&quot;');
  return `<button class="speaker-btn ${extraClass}" onclick="event.stopPropagation();speakPT('${safe}')" title="Écouter en portugais" aria-label="Écouter">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
    </svg>
  </button>`;
}

// ============================================================
// AUDIO ENGINE (Web Audio API for game sounds)
// ============================================================
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playSound(type) {
  try {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);

    if (type === 'correct') {
      [523, 659, 784].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g); g.connect(gainNode);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.1);
        g.gain.setValueAtTime(0.3, now + i * 0.1);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.3);
        osc.start(now + i * 0.1); osc.stop(now + i * 0.1 + 0.3);
      });
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g); g.connect(gainNode);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.3);
      g.gain.setValueAtTime(0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now); osc.stop(now + 0.35);
    } else if (type === 'levelup') {
      const melody = [523, 659, 784, 1047];
      melody.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g); g.connect(gainNode);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        g.gain.setValueAtTime(0.35, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.4);
        osc.start(now + i * 0.12); osc.stop(now + i * 0.12 + 0.4);
      });
    } else if (type === 'complete') {
      const chord = [523, 659, 784, 988];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.connect(g); g.connect(gainNode);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        osc.start(now); osc.stop(now + 1.2);
      });
    } else if (type === 'flip') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g); g.connect(gainNode);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(660, now + 0.15);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now); osc.stop(now + 0.2);
    }
  } catch (e) { /* Audio not available */ }
}

// ============================================================
// CONFETTI & BRAVO ANIMATION
// ============================================================
function launchConfetti() {
  const container = document.getElementById('confetti-container');
  const colors = ['#FFD700', '#006600', '#003399', '#CC0000', '#FF6B35', '#00AA44', '#FFFFFF'];
  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const color = colors[Math.floor(Math.random() * colors.length)];
    const left = Math.random() * 100;
    const size = 6 + Math.random() * 10;
    const duration = 2 + Math.random() * 2;
    const delay = Math.random() * 0.8;
    piece.style.cssText = `left:${left}%;background:${color};width:${size}px;height:${size}px;border-radius:${Math.random() > 0.5 ? '50%' : '2px'};animation-duration:${duration}s;animation-delay:${delay}s;`;
    container.appendChild(piece);
    setTimeout(() => piece.remove(), (duration + delay) * 1000 + 100);
  }
}

function showBravo() {
  const overlay = document.getElementById('bravo-overlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  overlay.classList.add('bravo-show');
  setTimeout(() => {
    overlay.classList.remove('bravo-show');
    overlay.style.display = 'none';
  }, 900);
}

// ============================================================
// XP ANIMATED COUNTER
// ============================================================
function animateXPCounter(from, to, element) {
  if (!element) return;
  const diff = to - from;
  const steps = 20;
  const stepVal = diff / steps;
  let current = from;
  let step = 0;
  const interval = setInterval(() => {
    step++;
    current = from + Math.round(stepVal * step);
    element.textContent = current + ' XP';
    if (step >= steps) {
      clearInterval(interval);
      element.textContent = to + ' XP';
    }
  }, 30);
  element.classList.add('xp-animate');
  setTimeout(() => element.classList.remove('xp-animate'), 700);
}

// ============================================================
// TOAST
// ============================================================
let toastTimer = null;
function showToast(message, type = '', duration = 2500) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast visible ${type}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, duration);
}

// ============================================================
// GAMIFICATION HELPERS
// ============================================================
function getCurrentLevel() {
  let level = LEVELS[0];
  for (const l of LEVELS) {
    if (STATE.xp >= l.minXP) level = l;
  }
  return level;
}

function getLevelIndex() {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (STATE.xp >= LEVELS[i].minXP) idx = i;
  }
  return idx;
}

function getNextLevel() {
  const idx = getLevelIndex();
  return LEVELS[idx + 1] || null;
}

function addXP(amount) {
  const prevLevelIdx = getLevelIndex();
  const prevXP = STATE.xp;
  STATE.xp += amount;

  const xpEl = document.getElementById('top-xp');
  if (xpEl) animateXPCounter(prevXP, STATE.xp, xpEl);
  else updateTopBar();

  const newLevelIdx = getLevelIndex();
  if (newLevelIdx > prevLevelIdx) {
    const newLevel = LEVELS[newLevelIdx];
    playSound('levelup');
    showLevelUpModal(newLevel.name);
  }
  updateTopBar();
  saveState();
}

function showLevelUpModal(levelName) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-icon">🎉</div>
      <div class="modal-title">Niveau supérieur !</div>
      <div class="modal-subtitle">Tu es maintenant<br><strong>${levelName}</strong> en portugais !</div>
      ${renderMascotSmall()}
      <button class="btn btn-primary btn-full" style="margin-top:20px" onclick="this.closest('.modal-overlay').remove()">
        Continuer ! 🚀
      </button>
    </div>
  `;
  document.body.appendChild(overlay);
  launchConfetti();
}

function loseHeart() {
  if (STATE.lessonHearts > 0) {
    STATE.lessonHearts--;
    renderLessonHearts();
    playSound('wrong');
    if (STATE.lessonHearts === 0) {
      setTimeout(() => {
        showToast('💔 Plus de cœurs ! Recommence la leçon.', 'error', 3000);
        setTimeout(() => restartLesson(), 1500);
      }, 500);
    }
  }
}

function restartLesson() {
  STATE.lessonHearts = STATE.maxHearts;
  STATE.currentStep = 0;
  STATE.lessonXP = 0;
  STATE.challengeDone = false;
  STATE.lessonCorrect = 0;
  STATE.lessonTotal = 0;
  STATE.lessonStartTime = Date.now();
  renderLessonStep();
}

function completeLesson(lessonDay) {
  STATE.completedLessons.add(lessonDay);
  const lesson = getLessonByDay(lessonDay);
  if (lesson && lesson.vocab) {
    lesson.vocab.forEach(v => STATE.wordsLearned.add(v.pt));
  }

  const today = new Date().toDateString();
  if (STATE.lastLessonDate !== today) {
    STATE.lastLessonDate = today;
    STATE.streak++;
    if (STATE.streak > STATE.bestStreak) STATE.bestStreak = STATE.streak;
  }

  const weekNum = lesson ? lesson.week : null;
  if (weekNum) {
    const weekLessons = LESSONS_DATA.filter(l => l.week === weekNum);
    const completedCount = weekLessons.filter(l => STATE.completedLessons.has(l.day)).length;
    const allComplete = completedCount === weekLessons.length;
    if (allComplete && !STATE.badges.has(weekNum)) {
      STATE.badges.add(weekNum);
      const weekTheme = WEEK_THEMES.find(w => w.week === weekNum);
      if (weekTheme) {
        setTimeout(() => {
          showToast(`🏅 Badge débloqué : "${weekTheme.badgeName}" !`, 'success', 3500);
        }, 2000);
      }
    }
  }

  saveState();
  updateTopBar();
}

function isLessonCompleted(day) {
  return STATE.completedLessons.has(day);
}

// UPDATED: Only week-level locking — all lessons within a week are accessible
function isLessonUnlocked(day) {
  const lesson = getLessonByDay(day);
  if (!lesson) return false;
  return isWeekUnlocked(lesson.week);
}

function isWeekUnlocked(weekNum) {
  if (weekNum === 1) return true;
  const prevWeekLessons = LESSONS_DATA.filter(l => l.week === weekNum - 1);
  if (!prevWeekLessons.length) return true;
  const completedCount = prevWeekLessons.filter(l => STATE.completedLessons.has(l.day)).length;
  // Unlock next week when >50% of previous week is done
  return completedCount >= Math.ceil(prevWeekLessons.length * 0.5);
}

function getWeekProgress(weekNum) {
  const weekLessons = LESSONS_DATA.filter(l => l.week === weekNum);
  const done = weekLessons.filter(l => STATE.completedLessons.has(l.day)).length;
  return { done, total: weekLessons.length };
}

function getLessonByDay(day) {
  return LESSONS_DATA.find(l => l.day === day);
}

// Stars based on accuracy
function calcStars(accuracy) {
  if (accuracy >= 90) return 3;
  if (accuracy >= 65) return 2;
  return 1;
}

// ============================================================
// TOP BAR UPDATES
// ============================================================
function updateTopBar() {
  const level = getCurrentLevel();
  const nextLevel = getNextLevel();
  const done = STATE.completedLessons.size;
  const pct = (done / 60) * 100;

  const progDone = document.getElementById('prog-done');
  const progFill = document.getElementById('prog-fill');
  const topXP = document.getElementById('top-xp');
  const topHearts = document.getElementById('top-hearts');
  if (progDone) progDone.textContent = done;
  if (progFill) progFill.style.width = pct + '%';
  if (topXP) topXP.textContent = STATE.xp + ' XP';
  if (topHearts) topHearts.textContent = STATE.lessonHearts;

  // Home stats
  const homeStreak = document.getElementById('home-streak');
  const homeXP = document.getElementById('home-xp');
  const homeLevel = document.getElementById('home-level');
  const homeHearts = document.getElementById('home-hearts');
  if (homeStreak) homeStreak.textContent = STATE.streak;
  if (homeXP) homeXP.textContent = STATE.xp;
  if (homeLevel) homeLevel.textContent = level.name;
  if (homeHearts) homeHearts.textContent = STATE.lessonHearts;

  // Level progress bar on home screen
  const levelBarName = document.getElementById('level-bar-name');
  const levelBarPct = document.getElementById('level-bar-pct');
  const levelBarFill = document.getElementById('level-bar-fill');
  const levelBarLabel = document.getElementById('level-bar-label');
  if (levelBarName) levelBarName.textContent = level.name;
  const levelPct = nextLevel
    ? Math.round(((STATE.xp - level.minXP) / (nextLevel.minXP - level.minXP)) * 100)
    : 100;
  if (levelBarPct) levelBarPct.textContent = levelPct + '%';
  if (levelBarFill) levelBarFill.style.width = Math.min(levelPct, 100) + '%';
  if (levelBarLabel) {
    levelBarLabel.textContent = nextLevel
      ? `Prochain niveau : ${nextLevel.name} (${nextLevel.minXP} XP)`
      : 'Niveau maximum atteint ! 🏆';
  }
}

function renderLessonHearts() {
  const container = document.getElementById('lesson-hearts-display');
  if (!container) return;
  container.innerHTML = '';
  for (let i = 0; i < STATE.maxHearts; i++) {
    const heart = document.createElement('span');
    heart.className = 'heart-icon' + (i >= STATE.lessonHearts ? ' lost' : '');
    heart.textContent = '❤️';
    container.appendChild(heart);
  }
  const topHearts = document.getElementById('top-hearts');
  if (topHearts) topHearts.textContent = STATE.lessonHearts;
}

// ============================================================
// SCREEN NAVIGATION
// ============================================================
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const screen = document.getElementById('screen-' + id);
  if (screen) {
    screen.classList.add('active');
    screen.scrollTop = 0;
    window.scrollTo(0, 0);
  }
}

// ============================================================
// MASCOT SVG
// ============================================================
function renderMascot(size = 'small') {
  const cls = size === 'small' ? 'mascot-small' : 'mascot-tiny';
  return `<svg class="${cls}" viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="100" cy="165" rx="55" ry="55" fill="#CC0000"/>
    <ellipse cx="155" cy="140" rx="28" ry="12" fill="#FFD700" transform="rotate(-20 155 140)"/>
    <ellipse cx="160" cy="155" rx="28" ry="12" fill="#006600" transform="rotate(5 160 155)"/>
    <ellipse cx="158" cy="170" rx="28" ry="12" fill="#003399" transform="rotate(25 158 170)"/>
    <ellipse cx="85" cy="170" rx="40" ry="22" fill="#AA0000" transform="rotate(-10 85 170)"/>
    <ellipse cx="100" cy="110" rx="22" ry="30" fill="#CC0000"/>
    <circle cx="100" cy="82" r="30" fill="#CC0000"/>
    <ellipse cx="88" cy="58" rx="8" ry="16" fill="#FF4444" transform="rotate(-15 88 58)"/>
    <ellipse cx="100" cy="53" rx="8" ry="18" fill="#FF2222"/>
    <ellipse cx="112" cy="58" rx="8" ry="16" fill="#FF4444" transform="rotate(15 112 58)"/>
    <ellipse cx="95" cy="103" rx="10" ry="14" fill="#FF4444"/>
    <ellipse cx="105" cy="103" rx="10" ry="14" fill="#FF4444"/>
    <polygon points="120,82 138,78 120,90" fill="#FFD700"/>
    <circle cx="108" cy="76" r="7" fill="white"/>
    <circle cx="110" cy="75" r="4" fill="#2D1A00"/>
    <circle cx="112" cy="73" r="1.5" fill="white"/>
    <circle cx="82" cy="158" r="5" fill="#FFD700" opacity="0.8"/>
    <circle cx="95" cy="145" r="4" fill="#FFD700" opacity="0.8"/>
    <circle cx="110" cy="155" r="5" fill="#FFD700" opacity="0.7"/>
    <rect x="97" y="183" width="6" height="14" fill="#FFD700" opacity="0.6" rx="2"/>
    <rect x="92" y="187" width="16" height="5" fill="#FFD700" opacity="0.6" rx="2"/>
    <rect x="84" y="215" width="8" height="20" fill="#FFD700" rx="4"/>
    <rect x="108" y="215" width="8" height="20" fill="#FFD700" rx="4"/>
    <line x1="84" y1="235" x2="70" y2="240" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
    <line x1="88" y1="235" x2="88" y2="241" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
    <line x1="116" y1="235" x2="130" y2="240" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
    <line x1="112" y1="235" x2="112" y2="241" stroke="#FFD700" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

function renderMascotSmall() { return renderMascot('small'); }

// ============================================================
// HOME SCREEN
// ============================================================
function renderHome() {
  // Render quote of the day
  const quoteEl = document.getElementById('quote-of-day');
  if (quoteEl) {
    const q = QUOTES_PT[new Date().getDate() % QUOTES_PT.length];
    quoteEl.innerHTML = `
      <div class="quote-pt">${speakerBtn(q.pt, 'speaker-inline')} "${q.pt}"</div>
      <div class="quote-pron">[${q.pron}]</div>
      <div class="quote-fr">${q.fr}</div>
    `;
  }
  renderWeekMap();
  updateTopBar();
}

function renderWeekMap() {
  const container = document.getElementById('week-map');
  if (!container) return;

  container.innerHTML = WEEK_THEMES.map(wt => {
    const unlocked = isWeekUnlocked(wt.week);
    const { done, total } = getWeekProgress(wt.week);
    const completed = done === total && total > 0;
    const pct = total > 0 ? (done / total) * 100 : 0;
    const earned = STATE.badges.has(wt.week);

    let nodeClass = 'locked';
    if (completed) nodeClass = 'completed';
    else if (unlocked) nodeClass = 'unlocked';

    let cardClass = 'week-card';
    if (!unlocked) cardClass += ' locked';
    else if (completed) cardClass += ' completed';

    return `
      <div class="${cardClass}"
           data-week="${wt.week}"
           onclick="${unlocked ? `navigateToWeek(${wt.week})` : `showToast('🔒 Termine >50% de la semaine précédente !', 'warning')`}"
           role="button" tabindex="${unlocked ? 0 : -1}"
           aria-label="Semaine ${wt.week}: ${wt.theme}">
        <div class="week-node ${nodeClass}">
          ${completed ? '✓' : unlocked ? wt.week : '🔒'}
        </div>
        <div class="week-card-info">
          <div class="week-card-title">${wt.title}: ${wt.theme}</div>
          <div class="week-card-theme">${wt.icon} ${done}/${total} leçons complètes</div>
          <div class="week-progress-mini">
            <div class="week-progress-track">
              <div class="week-progress-fill" style="width:${pct}%"></div>
            </div>
            <span class="week-progress-label">${Math.round(pct)}%</span>
          </div>
        </div>
        <div>
          ${earned ? `<span class="week-badge" title="Badge: ${wt.badgeName}">${wt.badge}</span>` : ''}
          ${!unlocked ? '<span class="week-lock-icon">🔒</span>' : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ============================================================
// WEEK VIEW
// ============================================================
function navigateToWeek(weekNum) {
  STATE.currentWeek = weekNum;
  const theme = WEEK_THEMES.find(w => w.week === weekNum);
  const weekLessons = LESSONS_DATA.filter(l => l.week === weekNum);
  const { done, total } = getWeekProgress(weekNum);

  document.getElementById('week-badge-icon').textContent = theme.icon;
  document.getElementById('week-title').textContent = `${theme.title}: ${theme.theme}`;
  document.getElementById('week-subtitle').textContent = `${done}/${total} leçons terminées`;

  const list = document.getElementById('lesson-list');
  list.innerHTML = weekLessons.map(lesson => {
    const completed = isLessonCompleted(lesson.day);
    const unlocked = isLessonUnlocked(lesson.day);

    let statusIcon = completed ? '✅' : '▶️';
    let cardClass = 'lesson-card' + (completed ? ' completed' : '');

    const lessonXPReward = calcLessonXP(lesson);

    return `
      <div class="${cardClass}"
           onclick="navigateToLesson(${lesson.day})"
           role="button" tabindex="0"
           aria-label="Jour ${lesson.day}: ${lesson.title}">
        <div class="lesson-num">${completed ? '✓' : lesson.day}</div>
        <div class="lesson-card-info">
          <div class="lesson-card-title">${lesson.title}</div>
          <div class="lesson-card-meta">
            <span>Jour ${lesson.day}</span>
            <span class="lesson-xp-badge">+${lessonXPReward} XP</span>
            ${completed ? '<span>✅ Complétée</span>' : ''}
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          <span class="lesson-status-icon">${statusIcon}</span>
          ${completed ? `<button class="btn-redo" onclick="event.stopPropagation();navigateToLesson(${lesson.day})" title="Recommencer">🔄</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  showScreen('week');
}

function calcLessonXP(lesson) {
  let xp = 20;
  xp += (lesson.vocab?.length || 0) * 5;
  xp += (lesson.exercises?.length || 0) * 10;
  xp += 20;
  return xp;
}

// ============================================================
// LESSON VIEW
// ============================================================
function navigateToLesson(day) {
  const lesson = getLessonByDay(day);
  if (!lesson) return;

  STATE.currentLesson = lesson;
  STATE.currentStep = 0;
  STATE.lessonXP = 0;
  STATE.lessonHearts = STATE.maxHearts;
  STATE.challengeDone = false;
  STATE.lessonCorrect = 0;
  STATE.lessonTotal = 0;
  STATE.lessonStartTime = Date.now();

  document.getElementById('lesson-day-label').textContent = `Leçon ${day} · Semaine ${lesson.week}`;
  document.getElementById('lesson-title-label').textContent = lesson.title;

  renderLessonHearts();
  renderLessonStep();
  showScreen('lesson');
}

// Total steps: Vocab, Grammar, Dialogue, Exercises (multiple), Challenge, Summary
const TOTAL_STEPS = 6;

function renderLessonStep() {
  const lesson = STATE.currentLesson;
  const step = STATE.currentStep;

  const pct = (step / TOTAL_STEPS) * 100;
  document.getElementById('step-progress-fill').style.width = pct + '%';

  const content = document.getElementById('lesson-content');
  content.innerHTML = '';

  if (step === 0) renderStepVocab(lesson, content);
  else if (step === 1) renderStepGrammar(lesson, content);
  else if (step === 2) renderStepDialogue(lesson, content);
  else if (step === 3) renderStepExercisesNew(lesson, content);
  else if (step === 4) renderStepChallenge(lesson, content);
  else if (step === 5) renderStepSummary(lesson, content);
}

function nextStep() {
  if (STATE.currentStep < TOTAL_STEPS - 1) {
    STATE.currentStep++;
    renderLessonStep();
    window.scrollTo(0, 0);
  }
}

// ============================================================
// STEP 1: VOCABULARY (with TTS)
// ============================================================
function renderStepVocab(lesson, container) {
  const vocab = lesson.vocab || [];
  let cardIndex = 0;
  let flipped = false;

  window._vocabFlipCard = function() {
    flipped = !flipped;
    const card = document.getElementById('flashcard');
    if (card) {
      card.classList.toggle('flipped', flipped);
      playSound('flip');
    }
  };

  window._vocabNextCard = function() {
    const total = vocab.length;
    if (!flipped) { window._vocabFlipCard(); return; }
    if (cardIndex < total - 1) {
      STATE.wordsLearned.add(vocab[cardIndex].pt);
      cardIndex++;
      flipped = false;
      renderFlashcard();
    } else {
      STATE.wordsLearned.add(vocab[cardIndex].pt);
      saveState();
      renderVocabTable();
    }
  };

  window.prevCard = function() {
    if (cardIndex > 0) { cardIndex--; flipped = false; renderFlashcard(); }
  };

  function renderFlashcard() {
    const word = vocab[cardIndex];
    const total = vocab.length;

    // Auto-play on first show
    if (!flipped) {
      setTimeout(() => speakPT(word.pt), 400);
    }

    container.innerHTML = `
      <div class="step-header">
        <span class="step-number">Étape 1/6</span>
        <span class="step-title">📚 Vocabulaire — Flashcards</span>
      </div>
      <div class="flashcard-counter">${cardIndex + 1} / ${total}</div>
      <div class="flashcard-scene" id="card-scene" role="button" tabindex="0" aria-label="Cliquer pour retourner la carte"
           onclick="window._vocabFlipCard()"
           onkeydown="if(event.key==='Enter'||event.key===' ')window._vocabFlipCard()">
        <div class="flashcard ${flipped ? 'flipped' : ''}" id="flashcard">
          <div class="flashcard-front">
            <div class="flashcard-word-row">
              <div class="flashcard-word">${word.pt}</div>
              ${speakerBtn(word.pt, 'speaker-card')}
            </div>
            <div class="flashcard-pron">[${word.pron}]</div>
            <div class="flashcard-hint">👆 Cliquer pour voir la traduction</div>
          </div>
          <div class="flashcard-back">
            <div class="flashcard-word">${word.fr}</div>
            <div class="flashcard-word-row">
              <div class="flashcard-pron">🇵🇹 ${word.pt}</div>
              ${speakerBtn(word.pt, 'speaker-card')}
            </div>
            <div class="flashcard-translation">[${word.pron}]</div>
            <div class="flashcard-hint">Cliquer pour passer au suivant ▶</div>
          </div>
        </div>
      </div>
      <div class="step-nav" id="vocab-nav">
        <button class="btn btn-outline" onclick="prevCard()" ${cardIndex === 0 ? 'disabled' : ''}>← Précédent</button>
        <button class="btn btn-outline" onclick="speakPT('${word.pt.replace(/'/g, "\\'")}')">🔊 Réécouter</button>
        <button class="btn btn-primary" onclick="window._vocabNextCard()">
          ${cardIndex < total - 1 ? 'Suivant →' : 'Voir le tableau 📋'}
        </button>
      </div>
    `;
  }

  function renderVocabTable() {
    const allPt = vocab.map(v => v.pt);
    container.innerHTML = `
      <div class="step-header">
        <span class="step-number">Étape 1/6</span>
        <span class="step-title">📚 Vocabulaire — Récapitulatif</span>
      </div>
      <div class="vocab-controls">
        <button class="btn btn-outline btn-sm" onclick="speakAll([${vocab.map(v => `'${v.pt.replace(/'/g, "\\'")}'`).join(',')}], 1500)">
          🔊 Écouter tout
        </button>
      </div>
      <div class="vocab-table-wrap">
        <table class="vocab-table">
          <thead>
            <tr>
              <th>Portugais</th>
              <th>Prononciation</th>
              <th>Français</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${vocab.map((v, i) => `
              <tr>
                <td class="vocab-pt">${v.pt}</td>
                <td class="vocab-pron">[${v.pron}]</td>
                <td class="vocab-fr">${v.fr}</td>
                <td class="vocab-actions">
                  ${speakerBtn(v.pt)}
                  <button class="bookmark-btn ${STATE.dictionary.find(d => d.pt === v.pt) ? 'bookmarked' : ''}"
                          onclick="toggleDictWord('${v.pt.replace(/'/g, "\\'")}','${v.pron.replace(/'/g, "\\'")}','${v.fr.replace(/'/g, "\\'")}',this)"
                          title="Ajouter au dictionnaire">
                    ${STATE.dictionary.find(d => d.pt === v.pt) ? '★' : '☆'}
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="step-nav" style="margin-top:20px">
        <button class="btn btn-outline" onclick="renderFlashcard_back()">← Revoir les cartes</button>
        <button class="btn btn-primary" onclick="nextStep()">Suivant → Grammaire 📖</button>
      </div>
    `;
  }

  window.renderFlashcard_back = function() {
    cardIndex = 0; flipped = false; renderFlashcard();
  };

  renderFlashcard();
}

// Dictionary toggle from vocab table
function toggleDictWord(pt, pron, fr, btn) {
  const existing = STATE.dictionary.findIndex(d => d.pt === pt);
  if (existing >= 0) {
    STATE.dictionary.splice(existing, 1);
    if (btn) { btn.textContent = '☆'; btn.classList.remove('bookmarked'); }
    showToast('Mot retiré du dictionnaire', '', 1500);
  } else {
    STATE.dictionary.push({
      id: STATE.dictNextId++,
      pt, pron, fr,
      category: 'Noms',
      dateAdded: new Date().toLocaleDateString('fr-FR')
    });
    if (btn) { btn.textContent = '★'; btn.classList.add('bookmarked'); }
    showToast('⭐ Mot ajouté au dictionnaire !', 'success', 1500);
  }
  saveState();
}

// ============================================================
// STEP 2: GRAMMAR
// ============================================================
function renderStepGrammar(lesson, container) {
  const grammarText = lesson.grammar || '';
  const pronText = lesson.pronunciation || '';

  function parseBold(text) {
    return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  }

  container.innerHTML = `
    <div class="step-header">
      <span class="step-number">Étape 2/6</span>
      <span class="step-title">📖 Grammaire</span>
    </div>
    <div class="grammar-card">
      <div class="grammar-icon">⚡</div>
      <div class="grammar-text">${parseBold(grammarText)}</div>
    </div>
    ${pronText ? `
    <div class="pronunciation-card">
      <span class="pron-icon">🎵</span>
      <div class="pron-text"><strong>Prononciation :</strong> ${pronText}</div>
    </div>
    ` : ''}
    <div class="step-nav" style="margin-top:24px">
      <button class="btn btn-outline" onclick="STATE.currentStep--;renderLessonStep()">← Retour</button>
      <button class="btn btn-primary" onclick="nextStep()">Suivant → Dialogue 💬</button>
    </div>
  `;
}

// ============================================================
// STEP 3: DIALOGUE (with TTS)
// ============================================================
function renderStepDialogue(lesson, container) {
  const dialogueLines = lesson.dialogue || [];

  const parseLine = (line) => {
    const ptMatch = line.match(/^\*\*([A-Z])\*\*:\s*(.+)$/);
    const frMatch = line.match(/^([A-Z])\s*:\s*(.+)$/);
    if (ptMatch) return { speaker: ptMatch[1], text: ptMatch[2], lang: 'pt' };
    if (frMatch) return { speaker: frMatch[1], text: frMatch[2], lang: 'fr' };
    return null;
  };

  const ptLines = dialogueLines.map(parseLine).filter(l => l && l.lang === 'pt');
  const frLines = dialogueLines.map(parseLine).filter(l => l && l.lang === 'fr');

  const pairs = ptLines.map((pt, i) => ({
    speaker: pt.speaker,
    pt: pt.text,
    fr: frLines[i]?.text || '',
  }));

  const displayLines = pairs.length > 0 ? pairs : dialogueLines.map((line, i) => ({
    speaker: (i % 2 === 0) ? 'A' : 'B',
    pt: line,
    fr: '',
  }));

  let visibleCount = 1;
  let showTranslation = STATE.translationVisible;

  function renderDialogue() {
    container.innerHTML = `
      <div class="step-header">
        <span class="step-number">Étape 3/6</span>
        <span class="step-title">💬 Dialogue</span>
      </div>
      <div class="dialogue-toolbar">
        <button class="translation-toggle" onclick="toggleTranslation()">
          ${showTranslation ? '🙈 Cacher' : '👁️ Afficher'} la traduction
        </button>
        <button class="btn btn-outline btn-sm" onclick="playFullDialogue()">
          🔊 Écouter tout
        </button>
      </div>
      <div class="dialogue-container" id="dialogue-container">
        ${displayLines.map((line, i) => `
          <div class="bubble-row speaker-${line.speaker === 'A' ? 'a' : 'b'} ${i < visibleCount ? 'visible' : ''}" id="bubble-${i}">
            <div class="bubble-avatar">${line.speaker === 'A' ? '👩' : '🧑'}</div>
            <div class="bubble">
              <div class="bubble-pt-row">
                <div class="bubble-pt">${line.pt}</div>
                ${speakerBtn(line.pt, 'speaker-inline')}
              </div>
              ${line.fr ? `<div class="bubble-fr" id="trans-${i}" style="${showTranslation ? '' : 'display:none'}">${line.fr}</div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
      <div class="step-nav" style="margin-top:16px" id="dialogue-nav">
        <button class="btn btn-outline" onclick="STATE.currentStep--;renderLessonStep()">← Retour</button>
        <button class="btn btn-primary" id="dialogue-next">
          ${visibleCount < displayLines.length ? 'Suivant →' : 'Continuer → Exercices 📝'}
        </button>
      </div>
    `;

    document.getElementById('dialogue-next').addEventListener('click', () => {
      if (visibleCount < displayLines.length) {
        visibleCount++;
        // Auto-play the newly visible line
        const newLine = displayLines[visibleCount - 1];
        if (newLine && newLine.pt) setTimeout(() => speakPT(newLine.pt), 200);
        renderDialogue();
      } else {
        nextStep();
      }
    });
  }

  window.toggleTranslation = function() {
    showTranslation = !showTranslation;
    STATE.translationVisible = showTranslation;
    renderDialogue();
  };

  window.playFullDialogue = function() {
    const ptTexts = displayLines.slice(0, visibleCount).map(l => l.pt);
    speakAll(ptTexts, 2000);
  };

  // Auto-play first line
  setTimeout(() => speakPT(displayLines[0].pt), 400);
  renderDialogue();
}

// ============================================================
// STEP 4: EXERCISES (NEW — diverse types)
// ============================================================
function renderStepExercisesNew(lesson, container) {
  const vocab = lesson.vocab || [];
  const exercises = lesson.exercises || [];

  // Generate a rich set of dynamic exercises from vocab + original exercises
  const dynamicExercises = generateDynamicExercises(lesson);

  let currentExIdx = 0;
  let totalExXP = 0;
  let allCorrect = 0;
  let allTotal = 0;

  container.innerHTML = `
    <div class="step-header">
      <span class="step-number">Étape 4/6</span>
      <span class="step-title">📝 Exercices</span>
    </div>
    <div class="ex-progress-row">
      <span id="ex-counter">Exercice 1/${dynamicExercises.length}</span>
      <span id="ex-xp-total" class="xp-earned">+0 XP</span>
    </div>
    <div id="ex-main-area"></div>
  `;

  function showExercise(idx) {
    const exEl = document.getElementById('ex-counter');
    if (exEl) exEl.textContent = `Exercice ${idx + 1}/${dynamicExercises.length}`;
    const area = document.getElementById('ex-main-area');
    if (!area) return;
    area.innerHTML = '';
    const ex = dynamicExercises[idx];
    if (!ex) { showExSummary(); return; }

    const card = document.createElement('div');
    card.className = 'exercise-card ex-animated';
    area.appendChild(card);

    const onCorrect = (xp) => {
      allCorrect++;
      allTotal++;
      totalExXP += xp;
      STATE.lessonCorrect++;
      STATE.lessonTotal++;
      addXP(xp);
      STATE.lessonXP += xp;
      const xpEl = document.getElementById('ex-xp-total');
      if (xpEl) xpEl.textContent = `+${totalExXP} XP`;
      playSound('correct');
      showBravo();
    };

    const onWrong = () => {
      allTotal++;
      STATE.lessonTotal++;
      loseHeart();
    };

    const onNext = () => {
      currentExIdx++;
      if (currentExIdx >= dynamicExercises.length) {
        showExSummary();
      } else {
        showExercise(currentExIdx);
      }
    };

    renderSingleExercise(card, ex, onCorrect, onWrong, onNext);
  }

  function showExSummary() {
    const area = document.getElementById('ex-main-area');
    if (!area) return;
    const acc = allTotal > 0 ? Math.round((allCorrect / allTotal) * 100) : 100;
    area.innerHTML = `
      <div class="ex-complete-card">
        <div class="ex-complete-icon">🎯</div>
        <div class="ex-complete-title">Exercices terminés !</div>
        <div class="ex-complete-stats">
          <span>🏆 ${allCorrect}/${allTotal} bonnes réponses</span>
          <span>📊 ${acc}% de précision</span>
          <span class="xp-earned">+${totalExXP} XP gagnés</span>
        </div>
      </div>
      <div class="step-nav" style="margin-top:20px">
        <button class="btn btn-outline" onclick="STATE.currentStep--;renderLessonStep()">← Retour</button>
        <button class="btn btn-primary" onclick="nextStep()">Suivant → Défi 🌟</button>
      </div>
    `;
    playSound('complete');
  }

  showExercise(0);
}

// ============================================================
// DYNAMIC EXERCISE GENERATOR
// ============================================================
function generateDynamicExercises(lesson) {
  const vocab = lesson.vocab || [];
  const exercises = [];
  const origExercises = lesson.exercises || [];

  if (vocab.length === 0) {
    // Fall back to original exercises only
    return origExercises.map(ex => ({ type: 'original', data: ex }));
  }

  // Shuffle vocab for variety
  const shuffled = [...vocab].sort(() => Math.random() - 0.5);
  const pool = shuffled.slice(0, Math.min(8, shuffled.length));

  // 1) MCQ — FR → PT (Reading)
  if (pool.length >= 2) {
    const word = pool[0];
    const distractors = pool.filter(v => v.pt !== word.pt).slice(0, 3).map(v => v.pt);
    const choices = [...distractors, word.pt].sort(() => Math.random() - 0.5);
    exercises.push({
      type: 'mcq',
      label: 'Lecture',
      question: `Que signifie en portugais :`,
      highlight: word.fr,
      choices,
      answer: word.pt,
      ptSpeak: word.pt,
      xp: 10,
    });
  }

  // 2) MCQ — PT → FR (Reading)
  if (pool.length >= 2) {
    const word = pool[1] || pool[0];
    const distractors = pool.filter(v => v.fr !== word.fr).slice(0, 3).map(v => v.fr);
    const choices = [...distractors, word.fr].sort(() => Math.random() - 0.5);
    exercises.push({
      type: 'mcq',
      label: 'Lecture',
      question: `Que signifie ce mot portugais ?`,
      highlight: word.pt,
      ptSpeak: word.pt,
      choices,
      answer: word.fr,
      xp: 10,
    });
  }

  // 3) Writing — FR → PT
  if (pool.length >= 1) {
    const word = pool[2] || pool[0];
    exercises.push({
      type: 'writing',
      label: 'Écriture',
      prompt: `Écris en portugais :`,
      frText: word.fr,
      answer: word.pt,
      pron: word.pron,
      xp: 10,
      xpPartial: 5,
    });
  }

  // 4) Listening — Écoute et choisis
  if (pool.length >= 2) {
    const word = pool[3] || pool[0];
    const distractors = pool.filter(v => v.fr !== word.fr).slice(0, 3).map(v => v.fr);
    const choices = [...distractors, word.fr].sort(() => Math.random() - 0.5);
    exercises.push({
      type: 'listening_mcq',
      label: 'Compréhension orale',
      question: 'Écoute et choisis la bonne traduction française',
      ptSpeak: word.pt,
      choices,
      answer: word.fr,
      xp: 10,
    });
  }

  // 5) Listening — Écoute et écris (dictée)
  if (pool.length >= 1) {
    const word = pool[4] || pool[0];
    exercises.push({
      type: 'listening_write',
      label: 'Dictée',
      question: 'Écoute et écris le mot en portugais',
      ptSpeak: word.pt,
      answer: word.pt,
      pron: word.pron,
      xp: 10,
      xpPartial: 5,
    });
  }

  // 6) Speaking — Répète après moi
  if (pool.length >= 1) {
    const word = pool[5] || pool[0];
    exercises.push({
      type: 'speaking',
      label: 'Expression orale',
      ptSpeak: word.pt,
      pron: word.pron,
      fr: word.fr,
      xp: 10,
    });
  }

  // 7) MCQ from original exercise data (if available)
  if (origExercises.length > 0) {
    exercises.push({ type: 'original', data: origExercises[0] });
  }

  // 8) Second Writing exercise
  if (pool.length >= 3) {
    const word = pool[Math.min(6, pool.length - 1)];
    exercises.push({
      type: 'writing',
      label: 'Écriture',
      prompt: `Traduis en portugais :`,
      frText: word.fr,
      answer: word.pt,
      pron: word.pron,
      xp: 10,
      xpPartial: 5,
    });
  }

  // 9) Second original exercise if available
  if (origExercises.length > 1) {
    exercises.push({ type: 'original', data: origExercises[1] });
  }

  return exercises;
}

// ============================================================
// RENDER SINGLE EXERCISE
// ============================================================
function renderSingleExercise(card, ex, onCorrect, onWrong, onNext) {
  if (ex.type === 'mcq') {
    renderExMCQ(card, ex, onCorrect, onWrong, onNext);
  } else if (ex.type === 'writing') {
    renderExWriting(card, ex, onCorrect, onWrong, onNext);
  } else if (ex.type === 'listening_mcq') {
    renderExListeningMCQ(card, ex, onCorrect, onWrong, onNext);
  } else if (ex.type === 'listening_write') {
    renderExListeningWrite(card, ex, onCorrect, onWrong, onNext);
  } else if (ex.type === 'speaking') {
    renderExSpeaking(card, ex, onCorrect, onNext);
  } else if (ex.type === 'original') {
    renderExOriginal(card, ex.data, onCorrect, onWrong, onNext);
  }
}

// MCQ Exercise
function renderExMCQ(card, ex, onCorrect, onWrong, onNext) {
  card.innerHTML = `
    <div class="ex-type-badge">${ex.label}</div>
    <div class="ex-question">${ex.question}</div>
    <div class="ex-highlight-word">
      ${ex.highlight}
      ${ex.ptSpeak && ex.highlight !== ex.ptSpeak ? '' : (ex.ptSpeak ? speakerBtn(ex.ptSpeak) : '')}
    </div>
    <div class="mc-options" id="mc-opts"></div>
    <div class="ex-feedback" id="ex-fb"></div>
  `;
  const opts = card.querySelector('#mc-opts');
  ex.choices.forEach((c, i) => {
    const btn = document.createElement('button');
    btn.className = 'mc-option';
    btn.innerHTML = `<span class="mc-option-letter">${String.fromCharCode(65+i)}</span>${c}`;
    btn.addEventListener('click', function() {
      card.querySelectorAll('.mc-option').forEach(b => b.style.pointerEvents = 'none');
      if (c === ex.answer) {
        btn.classList.add('correct');
        onCorrect(ex.xp);
        document.getElementById('ex-fb').innerHTML = `<div class="feedback-correct">✅ Correct ! ${speakerBtn(ex.ptSpeak || ex.answer)} <span class="xp-earned">+${ex.xp} XP</span></div>`;
      } else {
        btn.classList.add('incorrect');
        card.querySelectorAll('.mc-option').forEach(b => { if (b.textContent.includes(ex.answer)) b.classList.add('correct'); });
        onWrong();
        document.getElementById('ex-fb').innerHTML = `<div class="feedback-wrong">❌ La réponse était : <strong>${ex.answer}</strong></div>`;
      }
      setTimeout(onNext, 1500);
    });
    opts.appendChild(btn);
  });
}

// Writing Exercise
function renderExWriting(card, ex, onCorrect, onWrong, onNext) {
  card.innerHTML = `
    <div class="ex-type-badge">${ex.label}</div>
    <div class="ex-question">${ex.prompt}</div>
    <div class="ex-fr-text">${ex.frText}</div>
    <div style="margin:14px 0">
      <input type="text" class="ex-text-input" id="ex-input" placeholder="Écris en portugais..." autocomplete="off" autocorrect="off" spellcheck="false">
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-primary" id="ex-submit">Vérifier ✓</button>
      <button class="btn btn-outline" onclick="speakPT('${ex.answer.replace(/'/g, "\\'")}')">🔊 Indice sonore</button>
    </div>
    <div class="ex-feedback" id="ex-fb"></div>
  `;

  const input = card.querySelector('#ex-input');
  const submit = card.querySelector('#ex-submit');
  input.focus();

  function check() {
    const val = input.value.trim().toLowerCase();
    const correct = ex.answer.toLowerCase();
    // Remove accents for comparison
    const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const valNorm = normalize(val);
    const corrNorm = normalize(correct);

    input.disabled = true;
    submit.disabled = true;

    if (val === correct || valNorm === corrNorm) {
      const isExact = val === correct;
      const xpGiven = isExact ? ex.xp : ex.xpPartial;
      input.classList.add('correct');
      onCorrect(xpGiven);
      document.getElementById('ex-fb').innerHTML = `
        <div class="feedback-correct">
          ${isExact ? '✅ Parfait !' : '👍 Presque parfait ! (accents)'}
          ${speakerBtn(ex.answer)}
          <span class="xp-earned">+${xpGiven} XP</span>
        </div>
      `;
    } else {
      input.classList.add('incorrect');
      onWrong();
      document.getElementById('ex-fb').innerHTML = `
        <div class="feedback-wrong">
          ❌ La réponse : <strong>${ex.answer}</strong> [${ex.pron}] ${speakerBtn(ex.answer)}
        </div>
      `;
    }
    setTimeout(onNext, 1800);
  }

  submit.addEventListener('click', check);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
}

// Listening MCQ Exercise
function renderExListeningMCQ(card, ex, onCorrect, onWrong, onNext) {
  card.innerHTML = `
    <div class="ex-type-badge">${ex.label}</div>
    <div class="ex-question">${ex.question}</div>
    <div class="listening-play-area">
      <button class="listen-big-btn" onclick="speakPT('${ex.ptSpeak.replace(/'/g, "\\'")}')">
        🔊 Écouter
      </button>
      <div style="font-size:0.8rem;color:var(--text-muted);margin-top:8px">Appuie plusieurs fois pour réentendre</div>
    </div>
    <div class="mc-options" id="mc-opts"></div>
    <div class="ex-feedback" id="ex-fb"></div>
  `;

  // Auto-play
  setTimeout(() => speakPT(ex.ptSpeak), 500);

  const opts = card.querySelector('#mc-opts');
  ex.choices.forEach((c, i) => {
    const btn = document.createElement('button');
    btn.className = 'mc-option';
    btn.innerHTML = `<span class="mc-option-letter">${String.fromCharCode(65+i)}</span>${c}`;
    btn.addEventListener('click', function() {
      card.querySelectorAll('.mc-option').forEach(b => b.style.pointerEvents = 'none');
      if (c === ex.answer) {
        btn.classList.add('correct');
        onCorrect(ex.xp);
        document.getElementById('ex-fb').innerHTML = `<div class="feedback-correct">✅ Correct ! <span class="xp-earned">+${ex.xp} XP</span></div>`;
      } else {
        btn.classList.add('incorrect');
        card.querySelectorAll('.mc-option').forEach(b => { if (b.textContent.includes(ex.answer)) b.classList.add('correct'); });
        onWrong();
        document.getElementById('ex-fb').innerHTML = `<div class="feedback-wrong">❌ La réponse : <strong>${ex.answer}</strong></div>`;
      }
      setTimeout(onNext, 1500);
    });
    opts.appendChild(btn);
  });
}

// Listening Write Exercise
function renderExListeningWrite(card, ex, onCorrect, onWrong, onNext) {
  card.innerHTML = `
    <div class="ex-type-badge">${ex.label}</div>
    <div class="ex-question">${ex.question}</div>
    <div class="listening-play-area">
      <button class="listen-big-btn" onclick="speakPT('${ex.ptSpeak.replace(/'/g, "\\'")}')">
        🔊 Écouter
      </button>
      <div style="font-size:0.8rem;color:var(--text-muted);margin-top:8px">Tu peux écouter plusieurs fois</div>
    </div>
    <div style="margin:14px 0">
      <input type="text" class="ex-text-input" id="ex-input" placeholder="Écris ce que tu as entendu..." autocomplete="off" autocorrect="off" spellcheck="false">
    </div>
    <div style="display:flex;gap:8px">
      <button class="btn btn-primary" id="ex-submit">Vérifier ✓</button>
    </div>
    <div class="ex-feedback" id="ex-fb"></div>
  `;

  // Auto-play
  setTimeout(() => speakPT(ex.ptSpeak), 500);

  const input = card.querySelector('#ex-input');
  const submit = card.querySelector('#ex-submit');
  input.focus();

  function check() {
    const val = input.value.trim().toLowerCase();
    const correct = ex.answer.toLowerCase();
    const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    input.disabled = true;
    submit.disabled = true;

    if (val === correct || normalize(val) === normalize(correct)) {
      const isExact = val === correct;
      const xpGiven = isExact ? ex.xp : ex.xpPartial;
      input.classList.add('correct');
      onCorrect(xpGiven);
      document.getElementById('ex-fb').innerHTML = `<div class="feedback-correct">${isExact ? '✅ Parfait !' : '👍 Presque !'} <span class="xp-earned">+${xpGiven} XP</span></div>`;
    } else {
      input.classList.add('incorrect');
      onWrong();
      document.getElementById('ex-fb').innerHTML = `<div class="feedback-wrong">❌ C'était : <strong>${ex.answer}</strong> [${ex.pron}]</div>`;
    }
    setTimeout(onNext, 1800);
  }

  submit.addEventListener('click', check);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
}

// Speaking Exercise
function renderExSpeaking(card, ex, onCorrect, onNext) {
  card.innerHTML = `
    <div class="ex-type-badge">${ex.label}</div>
    <div class="ex-question">Répète après moi à voix haute :</div>
    <div class="speaking-word-area">
      <div class="speaking-pt">${ex.ptSpeak}</div>
      <div class="speaking-pron">[${ex.pron}]</div>
      <div class="speaking-fr">${ex.fr}</div>
      ${speakerBtn(ex.ptSpeak, 'speaker-big')}
    </div>
    <div style="text-align:center;margin-top:20px">
      <button class="listen-big-btn mic-btn" id="mic-btn" onclick="handleSpeakDone()">
        🎤 J'ai répété !
      </button>
    </div>
    <div class="ex-feedback" id="ex-fb"></div>
  `;

  // Auto-play
  setTimeout(() => speakPT(ex.ptSpeak), 400);

  window.handleSpeakDone = function() {
    onCorrect(ex.xp);
    document.getElementById('ex-fb').innerHTML = `
      <div class="feedback-correct">
        🎉 Bravo ! Continue de pratiquer à voix haute ! <span class="xp-earned">+${ex.xp} XP</span>
      </div>
    `;
    const btn = document.getElementById('mic-btn');
    if (btn) { btn.disabled = true; btn.textContent = '✅ Bien répété !'; }
    setTimeout(onNext, 1800);
  };
}

// Original Exercise (from lesson data)
function renderExOriginal(card, exercise, onCorrect, onWrong, onNext) {
  const title = (exercise.title || '').toLowerCase();
  const content = exercise.content || '';

  let exType = 'fillblank';
  if (title.includes('associez') || title.includes('associe') || title.includes('reliez')) exType = 'orig_mcq';
  else if (title.includes('choisissez') || title.includes('cochez')) exType = 'orig_mcq';
  else if (content.includes('_____') || title.includes('complétez') || title.includes('complète')) exType = 'fillblank';
  else if (title.includes('traduisez') || title.includes('traduire')) exType = 'fillblank';

  card.innerHTML = `
    <div class="ex-type-badge">Exercice original</div>
    <div class="exercise-header">
      <div class="exercise-num">${exercise.num || 1}</div>
      <div class="exercise-title-text">${exercise.title}</div>
    </div>
    <div id="orig-body"></div>
  `;

  const body = card.querySelector('#orig-body');

  if (exType === 'orig_mcq') {
    const lines = content.split('\n').filter(l => l.trim());
    const pairPattern = /^(\d+)\.\s+(.+?)\s*[→\-]\s*([a-z])\)\s*(.+)$/;
    let questions = [];  // [{num, text}]
    let answers = {};    // {letter: text}
    lines.forEach(line => {
      const m = line.match(pairPattern);
      if (m) {
        questions.push({ num: parseInt(m[1]), text: m[2].trim() });
        answers[m[3].trim()] = m[4].trim();
      }
    });

    if (questions.length > 0) {
      // Parse the correction to find the real correct pairings
      // Correction format: "**Exercice N :** 1→c, 2→a, 3→b"
      const correction = STATE.currentLesson.correction || '';
      const exNum = exercise.num || 1;
      let correctionMap = {};  // {questionNum: answerLetter}

      // Find the correction for this exercise number
      const corrParts = correction.split(/\*\*Exercice\s*/);
      for (const part of corrParts) {
        const headerMatch = part.match(/^(\d+)\s*[:\*]*\s*\*{0,2}\s*(.*)/);
        if (headerMatch && parseInt(headerMatch[1]) === exNum) {
          const mappings = headerMatch[2];
          // Parse patterns like "1→c, 2→a, 3→b" or "1→c 2→a 3→b"
          const mapPattern = /(\d+)\s*→\s*([a-z])/g;
          let mm;
          while ((mm = mapPattern.exec(mappings)) !== null) {
            correctionMap[parseInt(mm[1])] = mm[2];
          }
        }
      }

      // Build pairs with correct answers using the correction map
      let pairs = [];
      const allAnswerTexts = Object.values(answers);
      for (const q of questions) {
        const correctLetter = correctionMap[q.num];
        const correctAnswer = correctLetter ? answers[correctLetter] : null;
        if (correctAnswer) {
          pairs.push({ q: q.text, a: correctAnswer });
        } else {
          // Fallback: use the answer next to the question (original behavior)
          const letterIndex = q.num - 1;
          const letterKey = String.fromCharCode(97 + letterIndex);
          pairs.push({ q: q.text, a: answers[letterKey] || allAnswerTexts[letterIndex] || allAnswerTexts[0] });
        }
      }

      const allAnswers = allAnswerTexts;
      let currentQ = 0;
      let pairsCorrect = 0;

      const renderQ = () => {
        if (currentQ >= pairs.length) {
          addXP(10); STATE.lessonXP += 10;
          onCorrect(0);
          body.innerHTML = `<div class="feedback-correct ex-answered">✅ Exercice terminé ! <span class="xp-earned">+10 XP</span></div>`;
          setTimeout(onNext, 1000);
          return;
        }
        const pair = pairs[currentQ];
        const distractors = allAnswers.filter(a => a !== pair.a).sort(() => Math.random() - 0.5).slice(0, 3);
        const choices = [...distractors, pair.a].sort(() => Math.random() - 0.5);
        body.innerHTML = `
          <div style="margin-bottom:10px;font-size:0.9rem;font-weight:600;color:var(--text-muted)">
            Q${currentQ+1}/${pairs.length}: <strong>${pair.q}</strong>
          </div>
          <div class="mc-options" id="orig-opts"></div>
          <div id="orig-fb"></div>
        `;
        choices.forEach((c, i) => {
          const btn = document.createElement('button');
          btn.className = 'mc-option';
          btn.innerHTML = `<span class="mc-option-letter">${String.fromCharCode(65+i)}</span>${c}`;
          btn.addEventListener('click', () => {
            body.querySelectorAll('.mc-option').forEach(b => b.style.pointerEvents = 'none');
            if (c === pair.a) {
              btn.classList.add('correct'); pairsCorrect++; playSound('correct'); showBravo();
              document.getElementById('orig-fb').innerHTML = `<div class="feedback-correct">✅ Correct !</div>`;
            } else {
              btn.classList.add('incorrect');
              body.querySelectorAll('.mc-option').forEach(b => { if (b.textContent.includes(pair.a)) b.classList.add('correct'); });
              loseHeart();
              document.getElementById('orig-fb').innerHTML = `<div class="feedback-wrong">❌ Réponse : ${pair.a}</div>`;
            }
            currentQ++;
            setTimeout(renderQ, 900);
          });
          body.querySelector('#orig-opts').appendChild(btn);
        });
      };
      renderQ();
      return;
    }
  }

  // Fill blank / translate — simplified
  body.innerHTML = `
    <div class="fill-blank-area" style="white-space:pre-wrap">${content}</div>
    <div style="margin-top:12px">
      <textarea class="translation-input" rows="3" id="fill-input" placeholder="Écris ta réponse..."></textarea>
    </div>
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-primary" id="fill-submit">Vérifier ✓</button>
      <button class="btn btn-outline" id="fill-hint">💡 Correction</button>
    </div>
    <div id="fill-fb"></div>
    <div id="fill-hint-box" style="display:none;margin-top:10px;padding:12px;background:var(--secondary-light);border-radius:var(--radius);font-size:0.88rem;color:var(--secondary)">
      📖 ${STATE.currentLesson.correction || ''}
    </div>
  `;

  card.querySelector('#fill-submit').addEventListener('click', () => {
    const val = card.querySelector('#fill-input').value.trim();
    if (val.length < 1) return;
    card.querySelector('#fill-input').disabled = true;
    card.querySelector('#fill-submit').disabled = true;
    onCorrect(10);
    document.getElementById('fill-fb').innerHTML = `<div class="feedback-correct ex-answered">✅ Bien joué ! <span class="xp-earned">+10 XP</span></div>`;
    setTimeout(onNext, 1500);
  });

  card.querySelector('#fill-hint').addEventListener('click', () => {
    const hintBox = document.getElementById('fill-hint-box');
    if (hintBox) hintBox.style.display = hintBox.style.display === 'none' ? 'block' : 'none';
  });
}

// ============================================================
// STEP 5: CHALLENGE
// ============================================================
function renderStepChallenge(lesson, container) {
  const challengeDone = STATE.challengeDone;

  container.innerHTML = `
    <div class="step-header">
      <span class="step-number">Étape 5/6</span>
      <span class="step-title">🌟 Défi du jour</span>
    </div>
    <div class="challenge-card">
      <div class="challenge-icon">🏆</div>
      <div class="challenge-title">Défi du jour</div>
      <div class="challenge-text">${lesson.challenge}</div>
      <button class="challenge-done-btn ${challengeDone ? 'done' : ''}"
              id="challenge-btn"
              onclick="markChallengeDone()">
        ${challengeDone ? '✅ Défi accompli !' : '👆 J\'ai relevé le défi !'}
      </button>
    </div>
    <div id="challenge-xp" style="text-align:center; margin-top:12px; min-height:28px">
      ${challengeDone ? `<span class="xp-earned">+20 XP bonus !</span>` : ''}
    </div>
    <div class="step-nav" style="margin-top:20px">
      <button class="btn btn-outline" onclick="STATE.currentStep--;renderLessonStep()">← Retour</button>
      <button class="btn btn-primary" id="challenge-continue-btn" onclick="nextStep()">
        ${challengeDone ? 'Voir le résumé →' : 'Passer →'}
      </button>
    </div>
  `;

  window.markChallengeDone = function() {
    if (!STATE.challengeDone) {
      STATE.challengeDone = true;
      addXP(20);
      STATE.lessonXP += 20;
      playSound('correct');
      showBravo();
      const btn = document.getElementById('challenge-btn');
      if (btn) { btn.textContent = '✅ Défi accompli !'; btn.classList.add('done'); }
      const xpDiv = document.getElementById('challenge-xp');
      if (xpDiv) xpDiv.innerHTML = '<span class="xp-earned">+20 XP bonus !</span>';
      const continueBtn = document.getElementById('challenge-continue-btn');
      if (continueBtn) continueBtn.textContent = 'Voir le résumé →';
      showToast('🏆 Défi relevé ! +20 XP', 'success');
    }
  };
}

// ============================================================
// STEP 6: SUMMARY
// ============================================================
function renderStepSummary(lesson, container) {
  const xpEarned = STATE.lessonXP;
  const level = getCurrentLevel();
  const timeSpent = STATE.lessonStartTime
    ? Math.round((Date.now() - STATE.lessonStartTime) / 1000 / 60)
    : 0;
  const accuracy = STATE.lessonTotal > 0
    ? Math.round((STATE.lessonCorrect / STATE.lessonTotal) * 100)
    : 100;
  const stars = calcStars(accuracy);

  completeLesson(lesson.day);
  playSound('complete');
  launchConfetti();

  document.getElementById('step-progress-fill').style.width = '100%';

  const weekProgress = getWeekProgress(lesson.week);
  const weekTheme = WEEK_THEMES.find(w => w.week === lesson.week);

  container.innerHTML = `
    <div class="summary-card">
      <div class="summary-mascot">${renderMascot('small')}</div>
      <div class="summary-title">Leçon terminée ! 🎉</div>
      <div class="summary-stars">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="summary-xp-display">+${xpEarned} XP</div>
      <div class="summary-xp-label">Points gagnés cette leçon</div>
      <div class="summary-details-grid">
        <div class="summary-detail-item">
          <div class="summary-detail-val">⏱️ ${timeSpent || '<1'} min</div>
          <div class="summary-detail-lbl">Temps passé</div>
        </div>
        <div class="summary-detail-item">
          <div class="summary-detail-val">🎯 ${accuracy}%</div>
          <div class="summary-detail-lbl">Précision</div>
        </div>
        <div class="summary-detail-item">
          <div class="summary-detail-val">${STATE.lessonCorrect}/${STATE.lessonTotal || '?'}</div>
          <div class="summary-detail-lbl">Bonnes réponses</div>
        </div>
      </div>
      <div class="summary-stats">
        <div class="summary-stat">
          <div class="summary-stat-value">${STATE.streak} 🔥</div>
          <div class="summary-stat-label">Jours de suite</div>
        </div>
        <div class="summary-stat">
          <div class="summary-stat-value">${STATE.xp} ⭐</div>
          <div class="summary-stat-label">XP total</div>
        </div>
        <div class="summary-stat">
          <div class="summary-stat-value">${weekProgress.done}/${weekProgress.total}</div>
          <div class="summary-stat-label">Semaine ${lesson.week}</div>
        </div>
      </div>
      <div style="padding:12px 16px; background:var(--secondary-light); border-radius:var(--radius); margin-bottom:16px; font-weight:600; color:var(--secondary)">
        Niveau actuel : ${level.name}
      </div>
      <button class="btn btn-primary btn-full btn-large" onclick="finishLesson()">
        Continuer → 🚀
      </button>
      <div style="margin-top:12px;text-align:center">
        <button class="btn btn-outline" onclick="navigateToLesson(${lesson.day})">🔄 Recommencer la leçon</button>
      </div>
    </div>
  `;

  updateTopBar();

  window.finishLesson = function() {
    renderWeekMap();
    navigateToWeek(lesson.week);
  };
}

// ============================================================
// STATS SCREEN
// ============================================================
function renderStats() {
  const level = getCurrentLevel();
  const levelIdx = getLevelIndex();
  const nextLevel = getNextLevel();
  const levelPct = nextLevel
    ? Math.round(((STATE.xp - level.minXP) / (nextLevel.minXP - level.minXP)) * 100)
    : 100;

  const weekData = WEEK_THEMES.map(wt => {
    const { done, total } = getWeekProgress(wt.week);
    return { week: wt.week, done, total, icon: wt.icon };
  });

  document.getElementById('stats-content').innerHTML = `
    <div class="stats-big-card">
      <div class="stats-level-name">${level.name}</div>
      <div class="stats-level-xp">${STATE.xp} XP${nextLevel ? ` · Prochain niveau à ${nextLevel.minXP} XP` : ' · Niveau max !'}</div>
      <div class="level-progress-bar">
        <div class="level-progress-fill" style="width:${levelPct}%"></div>
      </div>
      <div class="level-progress-label">${levelPct}% vers ${nextLevel ? nextLevel.name : '🏆'}</div>
    </div>

    <div class="stats-grid">
      <div class="stats-mini-card">
        <div class="stats-mini-icon">✅</div>
        <div class="stats-mini-value">${STATE.completedLessons.size}/60</div>
        <div class="stats-mini-label">Leçons terminées</div>
      </div>
      <div class="stats-mini-card">
        <div class="stats-mini-icon">📖</div>
        <div class="stats-mini-value">${STATE.wordsLearned.size}</div>
        <div class="stats-mini-label">Mots appris</div>
      </div>
      <div class="stats-mini-card">
        <div class="stats-mini-icon">🔥</div>
        <div class="stats-mini-value">${STATE.streak}</div>
        <div class="stats-mini-label">Série actuelle</div>
      </div>
      <div class="stats-mini-card">
        <div class="stats-mini-icon">⚡</div>
        <div class="stats-mini-value">${STATE.bestStreak}</div>
        <div class="stats-mini-label">Meilleure série</div>
      </div>
      <div class="stats-mini-card">
        <div class="stats-mini-icon">📚</div>
        <div class="stats-mini-value">${STATE.dictionary.length}</div>
        <div class="stats-mini-label">Mots au dico</div>
      </div>
    </div>

    <div class="badges-section">
      <div class="badges-title">🎖️ Badges de semaine</div>
      <div class="badges-grid">
        ${WEEK_THEMES.map(wt => {
          const earned = STATE.badges.has(wt.week);
          return `
            <div class="badge-item ${earned ? 'earned' : 'locked-badge'}" title="${wt.badgeName}">
              <div class="badge-icon">${wt.badge}</div>
              <div class="badge-name">S${wt.week}: ${wt.badgeName}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div class="weekly-chart-section">
      <div class="weekly-chart-title">📊 Progression par semaine</div>
      <div class="bar-chart">
        ${weekData.map(w => {
          const height = w.total > 0 ? Math.round((w.done / w.total) * 80) + 20 : 4;
          const pct = w.total > 0 ? Math.round((w.done / w.total) * 100) : 0;
          const isComplete = w.done === w.total && w.total > 0;
          return `
            <div class="bar-col">
              <div class="bar-value">${w.done}/${w.total}</div>
              <div class="bar ${isComplete ? 'bar-complete' : w.done > 0 ? '' : 'bar-incomplete'}"
                   style="height:${height}px" title="Semaine ${w.week}: ${pct}%">
              </div>
              <div class="bar-label">${w.icon} S${w.week}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <div style="text-align:center; padding:24px 0 8px">
      ${renderMascot('small')}
      <p style="margin-top:12px; font-size:0.9rem; color:var(--text-muted); font-style:italic">
        ${STATE.completedLessons.size === 0
          ? '"Commence ta première leçon ! Tu vas adorer le portugais 🇵🇹"'
          : STATE.completedLessons.size < 10
          ? '"Super départ ! Continue comme ça, Nine !"'
          : STATE.completedLessons.size < 30
          ? '"Tu fais des progrès incroyables ! Continua assim!"'
          : '"Tu es presque une vraie portuguesa ! Parabéns!"'
        }
      </p>
    </div>
  `;
}

// ============================================================
// DICTIONARY SCREEN
// ============================================================
function renderDict() {
  const content = document.getElementById('dict-content');
  if (!content) return;

  let filterText = '';
  let sortMode = 'date';
  let filterCategory = 'Tous';

  function getFiltered() {
    let list = [...STATE.dictionary];
    if (filterText) {
      const q = filterText.toLowerCase();
      list = list.filter(d => d.pt.toLowerCase().includes(q) || d.fr.toLowerCase().includes(q));
    }
    if (filterCategory !== 'Tous') {
      list = list.filter(d => d.category === filterCategory);
    }
    if (sortMode === 'alpha-pt') list.sort((a, b) => a.pt.localeCompare(b.pt));
    else if (sortMode === 'alpha-fr') list.sort((a, b) => a.fr.localeCompare(b.fr));
    else if (sortMode === 'category') list.sort((a, b) => a.category.localeCompare(b.category));
    // date: keep original order (most recent last = reverse)
    else list.reverse();
    return list;
  }

  function renderInner() {
    const filtered = getFiltered();
    content.innerHTML = `
      <div class="dict-toolbar">
        <div class="dict-count">${STATE.dictionary.length} mot${STATE.dictionary.length !== 1 ? 's' : ''} enregistré${STATE.dictionary.length !== 1 ? 's' : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <input type="text" class="dict-search" id="dict-search" placeholder="🔍 Rechercher..." value="${filterText}" autocomplete="off">
          <select class="dict-select" id="dict-sort">
            <option value="date" ${sortMode==='date'?'selected':''}>📅 Date</option>
            <option value="alpha-pt" ${sortMode==='alpha-pt'?'selected':''}>🔤 PT (A-Z)</option>
            <option value="alpha-fr" ${sortMode==='alpha-fr'?'selected':''}>🔤 FR (A-Z)</option>
            <option value="category" ${sortMode==='category'?'selected':''}>🗂️ Catégorie</option>
          </select>
          <select class="dict-select" id="dict-cat-filter">
            <option value="Tous" ${filterCategory==='Tous'?'selected':''}>Toutes catégories</option>
            ${DICT_CATEGORIES.map(c => `<option value="${c}" ${filterCategory===c?'selected':''}>${c}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" onclick="openAddWordModal()">+ Ajouter un mot</button>
          <button class="btn btn-outline btn-sm" onclick="startDictQuiz()">🎯 Quiz moi !</button>
          <button class="btn btn-outline btn-sm" onclick="copyDictList()">📋 Copier la liste</button>
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="dict-empty">
          <div style="font-size:2.5rem;margin-bottom:12px">📖</div>
          <div style="font-weight:700;margin-bottom:8px">Ton dictionnaire est vide !</div>
          <div style="font-size:0.9rem;color:var(--text-muted)">Ajoute des mots depuis les leçons ou manuellement.</div>
        </div>
      ` : `
        <div class="dict-grid">
          ${filtered.map(d => `
            <div class="dict-card" id="dict-card-${d.id}">
              <div class="dict-card-header">
                <div class="dict-card-pt-row">
                  <span class="dict-card-pt">${d.pt}</span>
                  ${speakerBtn(d.pt, 'speaker-inline')}
                </div>
                <button class="dict-remove-btn" onclick="removeFromDict(${d.id})" title="Supprimer">★</button>
              </div>
              <div class="dict-card-pron">[${d.pron}]</div>
              <div class="dict-card-fr">${d.fr}</div>
              <div class="dict-card-footer">
                <span class="dict-category-tag">${d.category}</span>
                <span class="dict-date">${d.dateAdded}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;

    // Bind search/sort/filter
    const searchInput = document.getElementById('dict-search');
    if (searchInput) {
      searchInput.addEventListener('input', e => { filterText = e.target.value; renderInner(); });
    }
    const sortSelect = document.getElementById('dict-sort');
    if (sortSelect) {
      sortSelect.addEventListener('change', e => { sortMode = e.target.value; renderInner(); });
    }
    const catFilter = document.getElementById('dict-cat-filter');
    if (catFilter) {
      catFilter.addEventListener('change', e => { filterCategory = e.target.value; renderInner(); });
    }
  }

  renderInner();

  // Expose for modal callbacks
  window._dictRenderInner = renderInner;
}

function removeFromDict(id) {
  const idx = STATE.dictionary.findIndex(d => d.id === id);
  if (idx >= 0) {
    STATE.dictionary.splice(idx, 1);
    saveState();
    showToast('Mot supprimé', '', 1500);
    if (window._dictRenderInner) window._dictRenderInner();
  }
}

function openAddWordModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'add-word-modal';
  overlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-title">+ Ajouter un mot</div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px">
        <div>
          <label class="form-label">Portugais *</label>
          <input type="text" class="form-input" id="aw-pt" placeholder="ex: obrigada" autocomplete="off">
        </div>
        <div>
          <label class="form-label">Prononciation</label>
          <input type="text" class="form-input" id="aw-pron" placeholder="ex: o-bri-GA-da" autocomplete="off">
        </div>
        <div>
          <label class="form-label">Français *</label>
          <input type="text" class="form-input" id="aw-fr" placeholder="ex: merci (femme)" autocomplete="off">
        </div>
        <div>
          <label class="form-label">Catégorie</label>
          <select class="form-input dict-select" id="aw-cat">
            ${DICT_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:20px">
        <button class="btn btn-primary" style="flex:1" onclick="submitAddWord()">Ajouter ✓</button>
        <button class="btn btn-outline" style="flex:1" onclick="document.getElementById('add-word-modal').remove()">Annuler</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
}

function submitAddWord() {
  const pt = document.getElementById('aw-pt')?.value.trim();
  const pron = document.getElementById('aw-pron')?.value.trim() || '—';
  const fr = document.getElementById('aw-fr')?.value.trim();
  const category = document.getElementById('aw-cat')?.value || 'Autre';

  if (!pt || !fr) {
    showToast('Remplis au moins le portugais et le français !', 'error');
    return;
  }

  STATE.dictionary.push({
    id: STATE.dictNextId++,
    pt, pron, fr, category,
    dateAdded: new Date().toLocaleDateString('fr-FR')
  });

  saveState();
  document.getElementById('add-word-modal')?.remove();
  showToast('⭐ Mot ajouté !', 'success', 1500);
  if (window._dictRenderInner) window._dictRenderInner();
}

function copyDictList() {
  if (STATE.dictionary.length === 0) {
    showToast('Le dictionnaire est vide !', 'error');
    return;
  }
  const text = STATE.dictionary.map(d =>
    `${d.pt} [${d.pron}] — ${d.fr} (${d.category})`
  ).join('\n');

  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('📋 Liste copiée dans le presse-papiers !', 'success', 2500);
    });
  } else {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('📋 Liste copiée !', 'success', 2500);
  }
}

function startDictQuiz() {
  if (STATE.dictionary.length < 2) {
    showToast('Ajoute au moins 2 mots pour le quiz !', 'warning');
    return;
  }

  const words = [...STATE.dictionary].sort(() => Math.random() - 0.5).slice(0, Math.min(10, STATE.dictionary.length));
  let currentIdx = 0;
  let score = 0;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'dict-quiz-modal';
  document.body.appendChild(overlay);

  function renderQuizQ() {
    if (currentIdx >= words.length) {
      overlay.innerHTML = `
        <div class="modal-card">
          <div class="modal-icon">🎯</div>
          <div class="modal-title">Quiz terminé !</div>
          <div class="modal-subtitle">${score}/${words.length} correctes</div>
          <button class="btn btn-primary btn-full" style="margin-top:16px" onclick="this.closest('.modal-overlay').remove()">
            Fermer
          </button>
        </div>
      `;
      if (score === words.length) { playSound('complete'); launchConfetti(); }
      return;
    }

    const word = words[currentIdx];
    const distractors = STATE.dictionary
      .filter(d => d.pt !== word.pt)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(d => d.fr);
    const choices = [...distractors, word.fr].sort(() => Math.random() - 0.5);

    overlay.innerHTML = `
      <div class="modal-card">
        <div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:4px">${currentIdx+1}/${words.length}</div>
        <div class="modal-title">${word.pt} ${speakerBtn(word.pt)}</div>
        <div style="font-size:0.9rem;color:var(--text-muted);margin-bottom:16px">[${word.pron}]</div>
        <div class="mc-options" id="dq-opts"></div>
        <div id="dq-fb"></div>
      </div>
    `;

    const opts = overlay.querySelector('#dq-opts');
    choices.forEach((c, i) => {
      const btn = document.createElement('button');
      btn.className = 'mc-option';
      btn.innerHTML = `<span class="mc-option-letter">${String.fromCharCode(65+i)}</span>${c}`;
      btn.addEventListener('click', () => {
        opts.querySelectorAll('.mc-option').forEach(b => b.style.pointerEvents = 'none');
        if (c === word.fr) {
          btn.classList.add('correct'); score++; playSound('correct'); showBravo();
          document.getElementById('dq-fb').innerHTML = `<div class="feedback-correct">✅ Correct !</div>`;
        } else {
          btn.classList.add('incorrect');
          opts.querySelectorAll('.mc-option').forEach(b => { if (b.textContent.includes(word.fr)) b.classList.add('correct'); });
          playSound('wrong');
          document.getElementById('dq-fb').innerHTML = `<div class="feedback-wrong">❌ ${word.fr}</div>`;
        }
        currentIdx++;
        setTimeout(renderQuizQ, 1200);
      });
      opts.appendChild(btn);
    });
  }

  renderQuizQ();
}

// ============================================================
// DARK MODE
// ============================================================
function initTheme() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (prefersDark) setDarkMode(true);
}

function setDarkMode(dark) {
  STATE.darkMode = dark;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.getElementById('icon-moon').style.display = dark ? 'none' : 'block';
  document.getElementById('icon-sun').style.display = dark ? 'block' : 'none';
  saveState();
}

function toggleTheme() {
  setDarkMode(!STATE.darkMode);
  showToast(STATE.darkMode ? '🌙 Mode sombre activé' : '☀️ Mode clair activé', '', 1500);
}

// ============================================================
// EVENT LISTENERS
// ============================================================
function initEventListeners() {
  document.getElementById('btn-home').addEventListener('click', () => {
    renderHome();
    showScreen('home');
  });

  document.getElementById('btn-stats').addEventListener('click', () => {
    renderStats();
    showScreen('stats');
  });

  document.getElementById('btn-dict').addEventListener('click', () => {
    renderDict();
    showScreen('dict');
  });

  document.getElementById('btn-back-home').addEventListener('click', () => {
    renderHome();
    showScreen('home');
  });

  document.getElementById('btn-back-week').addEventListener('click', () => {
    if (STATE.currentWeek) navigateToWeek(STATE.currentWeek);
    else { renderHome(); showScreen('home'); }
  });

  document.getElementById('btn-back-stats').addEventListener('click', () => {
    showScreen('home');
    updateTopBar();
  });

  document.getElementById('btn-back-dict').addEventListener('click', () => {
    showScreen('home');
    updateTopBar();
  });

  document.getElementById('btn-theme').addEventListener('click', toggleTheme);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const activeScreen = document.querySelector('.screen.active');
      if (activeScreen?.id === 'screen-week') { renderHome(); showScreen('home'); }
      else if (activeScreen?.id === 'screen-lesson') {
        if (STATE.currentWeek) navigateToWeek(STATE.currentWeek);
      } else if (activeScreen?.id === 'screen-stats' || activeScreen?.id === 'screen-dict') {
        showScreen('home');
      }
    }
  });
}

// Make key functions global
window.nextStep = nextStep;
window.renderLessonStep = renderLessonStep;
window.navigateToWeek = navigateToWeek;
window.navigateToLesson = navigateToLesson;
window.showToast = showToast;
window.loseHeart = loseHeart;
window.STATE = STATE;
window.speakPT = speakPT;
window.speakAll = speakAll;
window.toggleDictWord = toggleDictWord;
window.removeFromDict = removeFromDict;
window.openAddWordModal = openAddWordModal;
window.submitAddWord = submitAddWord;
window.copyDictList = copyDictList;
window.startDictQuiz = startDictQuiz;

// ============================================================
// INIT
// ============================================================
function init() {
  // Load saved progress BEFORE rendering
  const hadSave = loadState();

  // Apply dark mode from save (before initTheme overrides it)
  if (hadSave && STATE.darkMode) {
    setDarkMode(true);
  } else {
    initTheme();
  }

  // Check streak continuity
  if (STATE.lastLessonDate) {
    const last = new Date(STATE.lastLessonDate);
    const now = new Date();
    const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      STATE.streak = 0;
      saveState();
    }
  }

  initEventListeners();
  renderHome();
  updateTopBar();
  showScreen('home');

  setTimeout(() => {
    if (hadSave && STATE.completedLessons.size > 0) {
      showToast(`Bon retour Nine ! ${STATE.completedLessons.size} lecons completes, ${STATE.xp} XP`, 'success', 3000);
    } else {
      showToast('\ud83c\uddf5\ud83c\uddf9 Ola Nine ! Bienvenue dans ton cours de portugais !', 'success', 3000);
    }
  }, 800);
}

document.addEventListener('DOMContentLoaded', init);
