import {createMemory,createDialogue,makeMessages,safeReply,responseStart} from './hybrid.js?v=0.5.1';
const $ = id => document.getElementById(id);
const jokes = [
  'Sono una graffetta qualificata. Ho un diploma in piegatura.',
  'Sembra che tu stia lavorando. Hai provato a non farlo?',
  'Ho trovato un bug. Era una mosca.',
  'Non sono pigro. Sto risparmiando elettricità.',
  'Ho aggiornato il mio curriculum: so tenere insieme due fogli.',
  'Il computer funziona meglio se gli dici per favore.',
  'Ho contato fino a 47. Poi mi sono distratto.',
  'Ho provato a meditare, ma non ho polmoni.',
  'Il mio piano per conquistare il mondo è rimasto incastrato in una spillatrice.'
];
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
let agent, timer, last = -1, paused = false, sleeping = false, sleepUntil = 0;
let lastInteraction = Date.now(), lastLook = 0, lastAction = 0, boredom = 0;
let position = {x:0,y:0};
let brain=false, busy=false;
let storage;try{storage=window.localStorage;}catch{}
const memory=createMemory(storage);
let character={"name":"Clippy","language":"Italiano","personality":{"intelligence":30,"humor":90,"sarcasm":40,"curiosity":80,"friendliness":90,"confidence":100},"behavior":{"spontaneous_messages":true,"attention_seeking":true,"sleep_when_bored":true},"instructions":"Sei Clippy, una graffetta spiritosa e un po’ presuntuosa.","examples":[]};

const chat = $('chat');
const submit = chat.querySelector('[type=submit]');
const aiInfo = $('ai-info');
const aiToggle = $('ai-toggle');
const stopAI = $('ai-stop');
const clearMemory = $('forget');
const transcript = $('transcript');
let dialogue, worker, pending, deadline, loading = false;

function log(who,msg) {
  const p = document.createElement('p');
  p.textContent = who+': '+msg;
  transcript.append(p);
  transcript.scrollTop = transcript.scrollHeight;
}
function controls() {
  aiToggle.disabled = !dialogue || paused || loading || brain;
  aiToggle.hidden = !!brain || loading;
  stopAI.hidden = !brain && !loading;
  stopAI.disabled = false;
  clearMemory.disabled = !dialogue || paused || busy;
  submit.disabled = !dialogue || paused || busy;
  $('message').disabled = !dialogue || paused;
}
function showReply(reply,source='Clippy') {
  log(source,reply);
  if (!paused) speak(reply,'Explain');
  status(paused?'In pausa':'Sveglio');
  schedule();
}
function resetAI(message) {
  clearTimeout(deadline);
  worker?.terminate();
  worker = null;
  brain = loading = busy = false;
  const interrupted = pending;
  pending = null;
  controls();
  aiInfo.textContent = message;
  status(paused?'In pausa':'Sveglio');
  schedule();
  if (interrupted?.prefix) showReply(interrupted.prefix,'Clippy (dialogo rapido)');
}
clearMemory.onclick = () => {
  if (busy || !confirm('Cancellare nome, gusti e contesto di questa chat?')) return;
  const saved = dialogue.reset();
  transcript.replaceChildren();
  log('Sistema',saved?'Memoria cancellata.':'Sessione cancellata. Non posso verificare i dati nel browser.');
};
stopAI.onclick = () => resetAI('AI interrotta. Puoi riattivarla quando vuoi.');
// A page in the back-forward cache must not retain an entire second WASM model.
window.addEventListener('pagehide',() => {
  if (worker) {
    pending = null;
    resetAI('Modello rilasciato. Puoi riattivarlo quando vuoi.');
  }
  clearTimeout(timer);
});
window.addEventListener('pageshow',event => { if (event.persisted) schedule(); });

function requestReply(retry) {
  pending.retry = retry;
  const messages = makeMessages(character,memory,dialogue.history,pending.query,retry);
  const start = responseStart(pending.query,dialogue.history,retry);
  worker.postMessage({type:'generate',messages,retry,start});
}
function finishReply(data) {
  const {query,prefix,started,retry,profile} = pending;
  const checked = safeReply(data.reply,query,dialogue.history,data.truncated);
  if (!checked && !retry && Date.now()-started < 30000) {
    status('Ci ripensa');
    requestReply(true);
    return;
  }
  clearTimeout(deadline);
  pending = null;
  busy = false;
  controls();
  // Never feed rejected text or generic fallback messages back to the model.
  dialogue.remember(query,checked,profile);
  const reply = checked || pick(['Ho perso il filo. Me lo chiedi con altre parole?','Qui mi sono incartato. Mi dai un indizio?']);
  showReply([prefix,reply].filter(Boolean).join(' '),checked?'Clippy':'Clippy (risposta di riserva)');
}

aiToggle.addEventListener('click',() => {
  if (brain || loading || busy || !dialogue || paused) return;
  if (!confirm('Caricare il modello AI locale? Su PC aziendali chiedi prima autorizzazione.')) return;
  loading = true;
  controls();
  aiInfo.textContent = 'Caricamento AI. Puoi già usare il dialogo rapido.';
  try {
    const current = new Worker(new URL('./ai-worker.js?v=0.5.1',import.meta.url),{type:'module'});
    worker = current;
    current.onerror = e => {
      if (worker === current) resetAI('Errore AI. '+(e.message || 'Caricamento fallito.'));
    };
    current.onmessage = ({data}) => {
      if (worker !== current) return;
      if (data.type === 'progress') aiInfo.textContent = 'Caricamento '+Math.round(data.progress)+'% — '+data.file;
      if (data.type === 'ready') {
        clearTimeout(deadline);
        brain = true;
        loading = false;
        controls();
        aiInfo.textContent = 'AI locale attiva. Le risposte rapide usano la memoria del browser.';
      }
      if (data.type === 'error') {
        resetAI(/Aborted\(|out of memory|allocation failed/i.test(data.message)
          ? 'Il motore AI si è fermato. Chiudi le altre schede di Clippy e riprova. Puoi continuare con il dialogo rapido.'
          : 'Errore AI. '+data.message);
      }
      if (data.type === 'reply' && pending) {
        try { finishReply(data); } catch (e) { resetAI('Errore nella risposta. '+e.message); }
      }
    };
    deadline = setTimeout(()=>resetAI('Tempo di caricamento esaurito.'),600000);
    current.postMessage({type:'load'});
  } catch (e) { resetAI('Errore AI. '+e.message); }
});

function status(text){ $('mood').textContent = text; }
function play(name){if(!agent || !agent.animations().includes(name)) return; agent.stop(); agent.play(name); lastAction=Date.now();}
function speak(text,animation){if(!agent)return; if(animation)play(animation);else agent.stop();agent.speak(text);lastAction=Date.now();}
function joke(){
  let idx; do {idx=Math.floor(Math.random()*jokes.length)} while(idx===last);
  last=idx; speak(jokes[idx],'Explain'); status('Filosofeggia');
}
function place(){
  if(!agent)return;
  const r=$('stage').getBoundingClientRect();
  position={x:r.left+r.width*.5-62,y:r.top+r.height*.54-62};
  agent.moveTo(Math.round(position.x),Math.round(position.y));
}
function wake(){if(sleeping){sleeping=false;play('Greeting');status('Sveglio');}}
function interact(){lastInteraction=Date.now();boredom=0;}
function snooze(){
  sleeping=true;sleepUntil=Date.now()+45000;play('IdleSnooze');status('Sonnecchia');
}
function schedule(){
  clearTimeout(timer);
  if(paused || document.hidden)return;
  timer=setTimeout(()=>{
    if(!agent)return;
    if(busy){if(brain&&!paused)play('Thinking');schedule();return;}
    if(sleeping){if(Date.now()>=sleepUntil)wake();}
    else if(Date.now()-lastAction>6000){
      boredom++;
      if(character.behavior.sleep_when_bored && Date.now()-lastInteraction>150000 && boredom>=4)snooze();
      else if(character.behavior.attention_seeking && boredom>=3){speak('Ehi! Sono ancora qui. Purtroppo.','GetAttention');boredom=0;status('Cerca attenzione');}
      else if(character.behavior.spontaneous_messages && Math.random()<character.personality.humor/200)joke();
      else {play(pick(['IdleFingerTap','IdleHeadScratch','IdleEyeBrowRaise','IdleSideToSide']));status('Si annoia');}
    }
    schedule();
  },18000+Math.random()*18000);
}
function setPaused(value){
  paused=value;
  const button=document.querySelector('[data-action="pause"]');
  button.textContent=paused?'Riprendi':'Pausa';button.setAttribute('aria-pressed',String(paused));
  if(paused){agent.stop();agent.pause();status('In pausa');}
  else {agent.resume();status('Sveglio');}
  for(const el of document.querySelectorAll('.controls button:not([data-action="pause"]), #chat input, #chat button'))el.disabled=paused;
  controls();
  schedule();
}
function answer(text){
  const t=text.toLowerCase();
  if(/battut|barzellett|stupidaggin|fammi ridere/.test(t))return pick(jokes);
  if(/ciao|salve|buongiorno/.test(t))return 'Ciao! Ti stavo aspettando da almeno tre secondi.';
  if(/come stai|tutto bene/.test(t))return 'Abbastanza piegato, grazie.';
  if(/lavor|stud/.test(t))return 'La produttività è temporanea. Le graffette sono eterne.';
  if(/aiut|consigl/.test(t))return 'Ti consiglio di chiedere a qualcuno che non sia fatto di metallo.';
  if(/dorm|stanc/.test(t))return 'Anche io sono stanco. Eppure non ho nemmeno le palpebre vere.';
  if(/natale/.test(t))return 'A Natale mi piacerebbe ricevere una spillatrice. Non giudicarmi.';
  return pick(['Ho analizzato la tua richiesta. Il risultato è una patata.','Interessante! Non ho capito niente, ma interessante.','Secondo i miei calcoli, mi mancano i calcoli.','Ottima osservazione. L’ho scritta su un foglio immaginario.']);
}
for(const button of document.querySelectorAll('[data-action]')){
  button.addEventListener('click',()=>{
    if(!agent||busy)return;
    const action=button.dataset.action;interact();
    if(action==='pause'){setPaused(!paused);return;}
    if(paused)return;
    if(action!=='sleep')wake();
    if(action==='joke')joke();
    if(action==='animate'){agent.stop();agent.animate();lastAction=Date.now();status('Si esibisce');}
    if(action==='knock'){speak('Toc toc. Posso disturbarti?','GetAttention');status('Cerca attenzione');}
    if(action==='sleep')snooze();
  });
}
chat.addEventListener('submit',e => {
  e.preventDefault();
  const text = $('message').value.trim();
  if (!text || !dialogue || paused || busy) return;
  interact(); wake();
  $('message').value = '';
  log('Tu',text);
  const local = dialogue.begin(text);
  if (local.reply) {
    if (local.reset || local.cleared) transcript.replaceChildren();
    else dialogue.remember(text,local.reply,local.profile);
    showReply(local.reply,'Clippy (dialogo rapido)');
    return;
  }
  const query = local.query || text;
  if (!brain) {
    dialogue.remember(query,'',local.profile);
    const reply = answer(query);
    showReply([local.prefix,reply].filter(Boolean).join(' '),'Clippy (battuta predefinita)');
    return;
  }
  busy = true;
  controls();
  status('Medita');
  play('Thinking');
  try {
    pending = {...local,query,started:Date.now()};
    deadline = setTimeout(()=>resetAI('Generazione interrotta dopo 90 secondi.'),90000);
    requestReply(false);
  } catch (e) { resetAI('Errore AI. '+String(e.message || e)); }
});
window.addEventListener('pointermove',e=>{
  if(!agent||paused||sleeping||busy)return;
  const dx=e.clientX-position.x-62,dy=e.clientY-position.y-62;
  if(character.personality.curiosity===0||Math.hypot(dx,dy)>155||Date.now()-lastLook<16000-character.personality.curiosity*100||Date.now()-lastAction<7000)return;
  lastLook=Date.now();interact();play(Math.abs(dx)>Math.abs(dy)?(dx>0?'LookRight':'LookLeft'):(dy>0?'LookDown':'LookUp'));status('Ti osserva');
});
window.addEventListener('pointerdown',e=>{
  if(!agent||paused||busy)return;
  const r=$('stage').getBoundingClientRect();
  if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){interact();if(sleeping)wake();else if(Math.hypot(e.clientX-position.x-62,e.clientY-position.y-62)<90){speak('Ehi! Sono delicato. Più o meno.','Alert');status('Sorpreso');}}
});
let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(agent){if(paused)agent.resume();agent.stop();place();if(paused)agent.pause();}},150);});
document.addEventListener('visibilitychange',schedule);
async function start(){
  try{
    try{const response=await fetch(new URL('./personality.json',import.meta.url),{cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);const config=await response.json();if(typeof config.instructions!=='string'||!Array.isArray(config.examples)||!config.personality||!config.behavior)throw Error('Configurazione non valida');character={...character,...config,personality:{...character.personality,...config.personality},behavior:{...character.behavior,...config.behavior}};}catch(e){console.warn('Personalità predefinita:',e);}

    dialogue = createDialogue(memory,character);
    controls();
    const [{initAgent},{Clippy}]=await Promise.all([
      import('https://cdn.jsdelivr.net/npm/clippyjs@0.1.0/dist/index.mjs'),
      import('https://cdn.jsdelivr.net/npm/clippyjs@0.1.0/dist/agents/index.mjs')
    ]);
    agent=await initAgent(Clippy);
    agent.show();place();
    $('indicator').className='ready';$('status').textContent='Clippy è online';status('Sveglio');
    for(const el of document.querySelectorAll('.controls button'))el.disabled=false;
    controls();
    agent.speak('Sono tornato. Nessuno me lo aveva chiesto.');
    lastAction=Date.now();schedule();
  }catch(error){
    $('indicator').className='failed';$('status').textContent='Solo testo';status('Chat disponibile');
    $('error').hidden=false;$('error').textContent='Animazioni non disponibili. Puoi continuare a scrivere in chat.';
    console.error(error);
  }
}
void start();
