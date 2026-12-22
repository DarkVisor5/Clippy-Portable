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
let brain, busy=false;
const history=[];
const aiToggle=document.createElement('button');
aiToggle.type='button';aiToggle.textContent='Attiva cervello AI (circa 512 MB)';
const aiInfo=document.createElement('p');aiInfo.setAttribute('role','status');aiInfo.style.fontSize='12px';
aiInfo.textContent='Modalità battute predefinite. AI facoltativa, elaborata sul dispositivo.';
$('chat').prepend(aiInfo);$('chat').prepend(aiToggle);
const transcript=document.createElement('div');transcript.setAttribute('role','log');transcript.style.cssText='max-height:180px;overflow:auto;white-space:pre-wrap;font-size:13px;margin:10px 0';
$('chat').append(transcript);
function log(who,msg){const p=document.createElement('p');p.textContent=who+': '+msg;transcript.append(p);transcript.scrollTop=transcript.scrollHeight;}
let worker, pending, deadline;
const stopAI=document.createElement('button');stopAI.type='button';stopAI.textContent='Interrompi AI';stopAI.hidden=true;$('chat').prepend(stopAI);
function resetAI(message){
 clearTimeout(deadline);if(worker)worker.terminate();worker=null;brain=false;busy=false;pending=null;
 aiToggle.disabled=false;aiToggle.textContent='Attiva cervello AI (circa 512 MB)';aiInfo.textContent=message;
 stopAI.hidden=true;$('chat').querySelector('[type=submit]').disabled=paused;status('Sveglio');schedule();
}
stopAI.onclick=()=>resetAI('AI interrotta. Puoi riattivarla quando vuoi.');
aiToggle.addEventListener('click',()=>{
 if(brain||busy||!agent||paused)return;
 if(!confirm('Caricare il modello AI locale? Su PC aziendali chiedi prima autorizzazione.'))return;
 busy=true;aiToggle.disabled=true;stopAI.hidden=false;aiInfo.textContent='Caricamento cervello...';
 try{
 worker=new Worker(new URL('./ai-worker.js?v=0.3.3',import.meta.url),{type:'module'});
 worker.onerror=e=>resetAI('Errore worker: '+(e.message||'caricamento fallito'));
 worker.onmessage=({data})=>{
 if(data.type==='progress'){aiInfo.textContent='Download '+Math.round(data.progress)+'% — '+data.file;}
 if(data.type==='ready'){clearTimeout(deadline);brain=true;busy=false;aiInfo.textContent='AI locale attiva in background.';aiToggle.textContent='Cervello attivo';}
 if(data.type==='error'){log('Sistema',data.message);resetAI('Errore AI: '+data.message);}
 if(data.type==='reply'&&pending!==null&&pending!==undefined){
 clearTimeout(deadline);const reply=data.reply;history.push({role:'user',content:pending},{role:'assistant',content:reply});if(history.length>12)history.splice(0,history.length-12);
 pending=null;busy=false;$('chat').querySelector('[type=submit]').disabled=paused;log('Clippy',reply);if(!paused)speak(reply,'Explain');status('Sveglio');schedule();
 }
 };
 deadline=setTimeout(()=>resetAI('Tempo di caricamento esaurito.'),600000);
 worker.postMessage({type:'load'});
 }catch(e){resetAI('Errore AI: '+e.message);}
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
      if(Date.now()-lastInteraction>150000 && boredom>=4)snooze();
      else if(boredom>=3){speak('Ehi! Sono ancora qui. Purtroppo.','GetAttention');boredom=0;status('Cerca attenzione');}
      else if(Math.random()<.42)joke();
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
  aiToggle.disabled=paused||brain||busy;stopAI.disabled=false;
  schedule();
}
function answer(text){
  const t=text.toLowerCase();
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
$('chat').addEventListener('submit',async e=>{
 e.preventDefault();const text=$('message').value.trim();if(!text||!agent||paused||busy)return;
 interact();wake();$('message').value='';log('Tu',text);
 if(!brain){const reply=answer(text);log('Clippy',reply);speak(reply,'Thinking');return;}
 busy=true;status('Medita');play('Thinking');const submit=$('chat').querySelector('[type=submit]');submit.disabled=true;
 try{
 const messages=[{role:'system',content:'Sei Clippy, una graffetta animata. Il tuo nome è Clippy. Parli direttamente con l’utente in italiano semplice. Rispondi alla domanda in una frase breve, in prima persona. Sei buffo e ingenuo, ma comprensibile. Non spiegare come rispondere, rispondi direttamente.'},{role:'user',content:'Come ti chiami?'},{role:'assistant',content:'Mi chiamo Clippy! Sono una graffetta parlante.'},{role:'user',content:'Come stai?'},{role:'assistant',content:'Bene, anche se oggi mi sento un po’ piegato.'},{role:'user',content:'Cosa sai fare?'},{role:'assistant',content:'So chiacchierare e fare battute. Con i fogli me la cavo meglio.'},...history.slice(-12),{role:'user',content:text}];
 pending=text;deadline=setTimeout(()=>resetAI('Generazione interrotta: tempo massimo 90 secondi.'),90000);
 worker.postMessage({type:'generate',messages});
 }catch(e){resetAI('Errore AI: '+String(e.message||e));}
});
window.addEventListener('pointermove',e=>{
  if(!agent||paused||sleeping||busy)return;
  const dx=e.clientX-position.x-62,dy=e.clientY-position.y-62;
  if(Math.hypot(dx,dy)>155||Date.now()-lastLook<8000||Date.now()-lastAction<7000)return;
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
    const [{initAgent},{Clippy}]=await Promise.all([
      import('https://cdn.jsdelivr.net/npm/clippyjs@0.1.0/dist/index.mjs'),
      import('https://cdn.jsdelivr.net/npm/clippyjs@0.1.0/dist/agents/index.mjs')
    ]);
    agent=await initAgent(Clippy);
    agent.show();place();
    $('indicator').className='ready';$('status').textContent='Clippy è online';status('Sveglio');
    for(const el of document.querySelectorAll('button,input'))el.disabled=false;
    agent.speak('Sono tornato. Nessuno me lo aveva chiesto.');
    lastAction=Date.now();schedule();
  }catch(error){
    $('indicator').className='failed';$('status').textContent='Clippy non disponibile';status('Errore di caricamento');
    $('error').hidden=false;$('error').textContent='Impossibile caricare ClippyJS. Verifica la connessione e ricarica la pagina.';
    console.error(error);
  }
}
void start();
