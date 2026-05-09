// Piano keyboard mapping
// Lower octave on the bottom row (Z-row), upper octave on the top row (Q-row).
const WHITE_KEYS = [
  { key: 'z', note: 'C4' },
  { key: 'x', note: 'D4' },
  { key: 'c', note: 'E4' },
  { key: 'v', note: 'F4' },
  { key: 'b', note: 'G4' },
  { key: 'n', note: 'A4' },
  { key: 'm', note: 'B4' },
  { key: 'q', note: 'C5' },
  { key: 'w', note: 'D5' },
  { key: 'e', note: 'E5' },
  { key: 'r', note: 'F5' },
  { key: 't', note: 'G5' },
  { key: 'y', note: 'A5' },
  { key: 'u', note: 'B5' },
  { key: 'i', note: 'C6' },
];

// `after` is the index of the white key that the black key sits between (white[after] and white[after+1]).
const BLACK_KEYS = [
  { key: 's', note: 'C#4', after: 0 },
  { key: 'd', note: 'D#4', after: 1 },
  { key: 'g', note: 'F#4', after: 3 },
  { key: 'h', note: 'G#4', after: 4 },
  { key: 'j', note: 'A#4', after: 5 },
  { key: '2', note: 'C#5', after: 7 },
  { key: '3', note: 'D#5', after: 8 },
  { key: '5', note: 'F#5', after: 10 },
  { key: '6', note: 'G#5', after: 11 },
  { key: '7', note: 'A#5', after: 12 },
];

const statusEl = document.getElementById('status');
const pianoEl = document.getElementById('piano');

const keyToNote = new Map();
const noteToEl = new Map();
const heldNotes = new Set();

function buildKeyboard() {
  const whiteW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--white-w'));
  const blackW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--black-w'));

  WHITE_KEYS.forEach((k, i) => {
    const el = document.createElement('div');
    el.className = 'key white';
    el.dataset.note = k.note;
    el.style.left = `${i * whiteW}px`;
    el.textContent = k.key.toUpperCase();
    pianoEl.appendChild(el);
    keyToNote.set(k.key, k.note);
    noteToEl.set(k.note, el);
    attachPointer(el, k.note);
  });

  BLACK_KEYS.forEach((k) => {
    const el = document.createElement('div');
    el.className = 'key black';
    el.dataset.note = k.note;
    // Black key sits straddling the boundary between white[after] and white[after+1].
    el.style.left = `${(k.after + 1) * whiteW - blackW / 2}px`;
    el.textContent = k.key.toUpperCase();
    pianoEl.appendChild(el);
    keyToNote.set(k.key, k.note);
    noteToEl.set(k.note, el);
    attachPointer(el, k.note);
  });
}

function attachPointer(el, note) {
  el.addEventListener('pointerdown', async (e) => {
    e.preventDefault();
    await ensureAudio();
    pressNote(note);
  });
  el.addEventListener('pointerup', () => releaseNote(note));
  el.addEventListener('pointercancel', () => releaseNote(note));
  el.addEventListener('pointerenter', (e) => {
    if (e.buttons) pressNote(note);
  });
  el.addEventListener('pointerleave', (e) => {
    if (e.buttons) releaseNote(note);
  });
}

function pressNote(note) {
  if (heldNotes.has(note)) return;
  heldNotes.add(note);
  const el = noteToEl.get(note);
  if (el) el.classList.add('active');
  if (sampler && sampler.loaded) {
    sampler.triggerAttack(note, Tone.now());
  }
}

function releaseNote(note) {
  if (!heldNotes.has(note)) return;
  heldNotes.delete(note);
  const el = noteToEl.get(note);
  if (el) el.classList.remove('active');
  if (sampler && sampler.loaded) {
    sampler.triggerRelease(note, Tone.now());
  }
}

let audioStarted = false;
async function ensureAudio() {
  if (audioStarted) return;
  try {
    await Tone.start();
    audioStarted = true;
  } catch (err) {
    console.error('Audio start failed:', err);
  }
}

let sampler = null;
function loadSampler() {
  const delay = new Tone.FeedbackDelay({
    delayTime: 0.28,
    feedback: 0.45,
    wet: 0.35,
  }).toDestination();

  sampler = new Tone.Sampler({
    urls: {
      'C4': 'C4.mp3',
      'D#4': 'Ds4.mp3',
      'F#4': 'Fs4.mp3',
      'A4': 'A4.mp3',
      'C5': 'C5.mp3',
      'D#5': 'Ds5.mp3',
      'F#5': 'Fs5.mp3',
      'A5': 'A5.mp3',
      'C6': 'C6.mp3',
    },
    baseUrl: 'https://tonejs.github.io/audio/salamander/',
    release: 1.6,
    onload: () => {
      statusEl.textContent = 'Ready. Play with your keyboard or click the keys.';
    },
    onerror: (err) => {
      statusEl.textContent = 'Failed to load piano samples. Check your internet connection.';
      console.error('Sampler error:', err);
    },
  }).connect(delay);
}

window.addEventListener('keydown', async (e) => {
  if (e.repeat) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (!keyToNote.has(k)) return;
  e.preventDefault();
  await ensureAudio();
  pressNote(keyToNote.get(k));
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (!keyToNote.has(k)) return;
  e.preventDefault();
  releaseNote(keyToNote.get(k));
});

// Some browsers (e.g. Safari) require a user gesture on the document to unlock audio.
window.addEventListener('pointerdown', ensureAudio, { once: false });

// Release everything if the window loses focus, otherwise notes can hang.
window.addEventListener('blur', () => {
  for (const note of Array.from(heldNotes)) releaseNote(note);
});

buildKeyboard();
loadSampler();
