import { initAgent } from 'clippyjs';
import { Clippy } from 'clippyjs/agents';
import { getCurrentWindow } from '@tauri-apps/api/window';
import './style.css';

const win = getCurrentWindow();
const $ = (id) => document.getElementById(id);
const jokes = [
  'Sono una graffetta qualificata. Ho un diploma in piegatura.',
  'Sembra che tu stia lavorando. Hai provato a non farlo?',
  'Ho contato fino a 47. Poi mi sono distratto.',
  'Ho provato a meditare, ma non ho polmoni.',
  'Il computer funziona meglio se gli dici per favore.',
  'Ho trovato un bug. Era una mosca.',
  'Ho aggiornato il mio curriculum: so tenere insieme due fogli.',
  'Non sono pigro. Sto risparmiando elettricità.',
  'Il mio piano per conquistare il mondo è rimasto incastrato in una spillatrice.'
];

let agent;
let muted = false;
let timer;
let last = -1;

function hideMenu() { $('menu').hidden = true; }

function joke() {
  if (!agent) return;
  let next;
  do { next = Math.floor(Math.random() * jokes.length); } while (next === last);
  last = next;
  agent.stop();
  agent.speak(jokes[next]);
}

function schedule() {
  clearTimeout(timer);
  if (muted) return;
  timer = setTimeout(() => {
    if (agent) {
      if (Math.random() < 0.55) joke();
      else agent.animate();
    }
    schedule();
  }, 25000 + Math.random() * 45000);
}

$('handle').addEventListener('pointerdown', (event) => {
  if (event.button === 0) win.startDragging().catch(console.error);
});
$('menuButton').addEventListener('click', () => { $('menu').hidden = !$('menu').hidden; });
window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  $('menu').hidden = !$('menu').hidden;
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideMenu();
});
$('joke').addEventListener('click', () => { joke(); hideMenu(); });
$('animate').addEventListener('click', () => { agent?.animate(); hideMenu(); });
$('mute').addEventListener('click', () => {
  muted = !muted;
  $('mute').textContent = muted ? 'Riprendi' : 'Silenzio';
  if (muted) agent?.stop();
  schedule();
  hideMenu();
});
$('exit').addEventListener('click', () => {
  clearTimeout(timer);
  win.close().catch(console.error);
});

async function startClippy() {
  try {
    agent = await initAgent(Clippy);
    agent.show();
    agent.moveTo(220, 190);
    agent.speak('Sono tornato. Nessuno me lo aveva chiesto.');
    schedule();
  } catch (error) {
    $('error').hidden = false;
    $('error').textContent = 'Clippy non si è svegliato: ' + String(error?.message ?? error);
  }
}

void startClippy();
