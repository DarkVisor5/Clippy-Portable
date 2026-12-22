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
let lastInteraction = Date.now();
let energy = 75;
let boredom = 15;
let lastLook = 0;
let lastPointer = null;
let sleeping = false;

function play(name) {
  if (!agent?.animations().includes(name)) return false;
  agent.stop();
  agent.play(name);
  return true;
}

function interact() {
  lastInteraction = Date.now();
  boredom = Math.max(0, boredom - 25);
  if (sleeping) { sleeping = false; if (!muted) play('Greeting'); }
}

window.addEventListener('pointerdown', interact);
window.addEventListener('pointermove', (event) => {
  if (!agent || muted || sleeping || !$('menu').hidden) return;
  const now = performance.now();
  const previous = lastPointer;
  lastPointer = { x: event.clientX, y: event.clientY, t: now };
  if (now - lastLook < 6000) return;
  const dx = event.clientX - 220, dy = event.clientY - 190;
  if (Math.hypot(dx, dy) > 160) return;
  lastLook = now;
  const speed = previous ? Math.hypot(event.clientX - previous.x, event.clientY - previous.y) / Math.max(1, now - previous.t) : 0;
  if (speed > 1.8) play('Alert');
  else play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'LookRight' : 'LookLeft') : (dy > 0 ? 'LookDown' : 'LookUp'));
});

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
      const idle = Date.now() - lastInteraction;
      boredom = Math.min(100, boredom + 12);
      energy = Math.max(0, energy - 8);
      if (sleeping) {
        energy = Math.min(100, energy + 25);
        if (energy >= 80) { sleeping = false; play('Greeting'); }
      } else if (idle > 180000 && energy < 40) {
        sleeping = true;
        play('IdleSnooze');
      } else if (boredom >= 65) {
        play('GetAttention');
        agent.speak('Ehi! Sono ancora qui. Purtroppo.');
        boredom = 15;
      } else {
        const roll = Math.random();
        if (roll < 0.35) joke();
        else if (roll < 0.7) play(['IdleFingerTap','IdleHeadScratch','IdleEyeBrowRaise','IdleSideToSide'][Math.floor(Math.random()*4)]);
        else {
          const x = 70 + Math.random()*220;
          const y = 110 + Math.random()*110;
          agent.stop();
          agent.moveTo(x, y);
        }
      }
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
