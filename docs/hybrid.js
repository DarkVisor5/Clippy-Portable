// Only explicit profile facts survive a reload. All dialogue state belongs to this tab.
const KEY = 'clippy.memory.v1';
const clean = value => String(value ?? '').normalize('NFC').replace(/\s+/g,' ').trim();
const fold = value => clean(value).toLocaleLowerCase('it').replace(/’/g,"'");
const plain = value => fold(value).replace(/[.!?…]+$/u,'').trim();
const tokens = value => fold(value).match(/[\p{L}\d]+/gu) || [];
const fact = value => typeof value === 'string' ? clean(value).replace(/[<>|]/g,'').slice(0,80) : '';
const same = (a,b) => plain(a) === plain(b);

export function createMemory(storage) {
  let name = '', likes = [];
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || 'null');
    name = fact(saved?.name).slice(0,40);
    if (Array.isArray(saved?.likes)) {
      for (const entry of saved.likes.slice(-10)) {
        const value = fact(entry);
        if (value && !likes.some(x => same(x,value))) likes.push(value);
      }
    }
  } catch { /* Private browsing and corrupted data still allow session memory. */ }

  function save() {
    try {
      if (!storage) return false;
      if (name || likes.length) storage.setItem(KEY,JSON.stringify({name,likes}));
      else storage.removeItem(KEY);
      return true;
    } catch { return false; }
  }
  return {
    get: () => ({name,likes:[...likes]}),
    setName(value) { name = fact(value).slice(0,40); return save(); },
    setLike(value,add) {
      value = fact(value);
      likes = likes.filter(x => !same(x,value));
      if (add && value) likes = [...likes,value].slice(-10);
      return save();
    },
    clearLikes() { likes = []; return save(); },
    reset() { name = ''; likes = []; return save(); }
  };
}

const greet = /^(?:ciao|ehi|hey|salve|buongiorno|buonasera|buondì)(?=$|[\s,!?.])/iu;
const address = /^clippy(?=$|[\s,!?.])[\s,!?.]*/i;
const myName = /^(?:(?:ti ricordi|ricordi|sai|dimmi|mi dici) (?:ancora )?)?(?:come mi chiamo(?: io)?|(?:qual[' ]?[èe] )?il mio nome|chi sono(?: io)?)$/;
const yourName = /^(?:(?:e |ma )?(?:tu[, ]+)?)(?:come ti chiami(?: tu)?|qual[' ]?[èe] il tuo nome|il tuo nome|chi sei(?: tu)?|come posso chiamarti)$/;
const yourMood = /^(?:(?:e )?(?:tu[, ]+)?)?(?:come (?:stai|va|ti senti)(?: tu| oggi)?|tutto (?:bene|ok))$/;
const yourLikes = /^(?:(?:e )?(?:a te |tu )?)?(?:(?:che )?cosa ti piace(?: fare)?|che ti piace|quali sono i tuoi (?:gusti|hobby))$/;
const myLikes = /^(?:(?:ti ricordi|ricordi|sai|dimmi) )?(?:(?:che )?cosa mi piace(?: fare)?|che mi piace|quali sono i miei (?:gusti|hobby))$/;
const myProfile = /^(?:(?:che )?cosa (?:sai|ricordi) di me|ti ricordi di me|mi conosci)$/;
const reciprocal = /^(?:e |invece )?(?:tu|a te)(?: invece)?$/;
const reverse = /^(?:e |invece )?(?:io|a me)(?: invece)?$/;
const notName = /^(?:no|non|si|sì|ciao|salve|bene|male|boh|grazie|ehi|ok|come|cosa|perch[eé]|che|chi|ti|mi|tu|io|preferisco|nessuno|lascia|ho|hai|sto|sono|oggi|domani|ieri|dopo|vorrei|voglio|parliamo|dimmi|basta|gioco|per|scusa|forse|mah|certo|stanc[oa]|benissimo|felice|triste|arrabbiat[oa]|annoiat[oa]|stressat[oa]|content[oa]|preoccupat[oa]|affamat[oa]|qui|a|in|un|una|il|la|tutto|di|dove|quale|quando|quanto|sai|vuoi|dai|vai|aspetta|nulla|niente)(?: |$)/u;

function introduction(text, waiting, reciprocalName) {
  if (text.includes('?')) return '';
  const explicit = text.match(/^(?:(?:(?:io|in realtà|anzi) )?mi chiamo|il mio nome [èe]|chiamami|puoi chiamarmi) (.+)$/i);
  const sono = text.match(/^(?:io )?sono (.+)$/i);
  const raw = explicit?.[1] ?? sono?.[1] ?? text;
  const candidate = clean(raw.replace(/(?:[,;.!]?\s*|\s+)(?:ricordatelo|ricordalo|ricordati|piacere)[.!]*$/i,'').replace(/[.!]+$/,''));
  if (!candidate || candidate.length > 40 || notName.test(fold(candidate)) || /(?:^| )(?:e|che|ma|per|come|mi|sono|io|tu|voglio|vorrei|ho)(?: |$)/i.test(candidate)) return '';
  if (!/^\p{L}[\p{L}’'-]*(?: \p{L}[\p{L}’'-]*){0,3}$/u.test(candidate)) return '';
  if (!explicit) {
    // Implicit introductions must be plausible names, not an arbitrary answer.
    if (!waiting && !sono && !reciprocalName) return '';
    if (candidate.includes(' ') || (!waiting && !reciprocalName)) {
      if (!/^\p{Lu}[\p{L}’'-]*(?: (?:di |de |del |van )?\p{Lu}[\p{L}’'-]*){0,2}$/u.test(candidate)) return '';
    }
    if (fold(candidate) === 'clippy') return '';
  }
  return candidate.replace(/(^|[ -])(\p{Ll})/gu,(_,prefix,letter)=>prefix+letter.toUpperCase());
}

function preference(text) {
  if (text.includes('?')) return null;
  const match = text.match(/^(?:ricorda(?:ti)? che )?(?:a me )?(non )?(?:mi piace|mi piacciono|adoro|amo) (.+)$/i);
  if (!match) return null;
  const value = fact(match[2].replace(/^(?:più|piu) /i,'').replace(/(?:[,;.!]?\s+)(?:ricordatelo|ricordalo|ricordati)[.!]*$/i,'').replace(/[.!]+$/,''));
  return value && !/^(?:quando|che|se) /i.test(value) ? {value,add:!match[1]} : null;
}

function arithmetic(q) {
  const match = q.match(/^(?:(?:quanto (?:fa|fanno|viene)|calcola) )?(-?\d{1,6})\s*(\+|pi[ùu]|-|meno|x|×|\*|per|\/|diviso)\s*(-?\d{1,6})\s*=?$/);
  if (!match) return null;
  const a = Number(match[1]), b = Number(match[3]), op = match[2];
  if (/^(\/|diviso)$/.test(op) && !b) return 'Non si può dividere per zero. Ho chiesto anche alla calcolatrice.';
  const result = /^(?:\+|pi[ùu])$/.test(op) ? a+b : /^(-|meno)$/.test(op) ? a-b : /^(\/|diviso)$/.test(op) ? a/b : a*b;
  const rounded = Number(result.toFixed(8));
  return 'Fa '+(rounded !== result ? 'circa ' : '')+String(rounded).replace('.',',')+'.';
}

// Split at a change of intent, without breaking names or preferences such as "pane e miele".
const nextIntent = /(?:\s*[,;.!?]+\s*(?:(?:e|ma|invece) )?|\s+(?:e|ma|invece) |(?<=\p{L}) (?=come (?:stai|ti chiami)\b))(?=(?:(?:tu|io|a te|a me)(?:[?!., ]|$)|(?:mi chiamo|chiamami|il mio nome|sono|non mi piace|mi piace|mi piacciono|ti piace|come|qual|chi|cosa|che cosa|quanto|ti ricordi|dimmi|raccontami|perch[ée]|grazie|tutto bene|sto|ho|mi consigli|puoi|vorrei)\b))/iu;
function clauses(input) {
  const pieces = [];
  let rest = input;
  while (pieces.length < 3) {
    const boundary = nextIntent.exec(rest);
    if (!boundary || !boundary.index) break;
    const left = rest.slice(0,boundary.index).trim();
    if (boundary[0] === ' ' && !/^(?:io )?(?:mi chiamo|sono) |\p{Lu}[\p{Ll}]+$/u.test(left)) break;
    pieces.push(left + (boundary[0].includes('?') ? '?' : ''));
    rest = rest.slice(boundary.index+boundary[0].length).trim();
  }
  return [...pieces,rest].filter(Boolean);
}

function listLikes(likes) {
  return likes.length ? 'Tra le cose che ti piacciono ho segnato '+likes.join(', ')+'.' : 'Non mi hai ancora detto cosa ti piace.';
}

export function createDialogue(memory,character) {
  let waiting = false, focus = '', previousLocal = '', turn = 0;
  const history = [];
  const n = clean(character.name) || 'Clippy';
  const reset = () => {
    waiting = false; focus = ''; previousLocal = ''; turn = 0; history.length = 0;
    return memory.reset();
  };
  function remember(input,reply,profile=false) {
    if (!reply) return;
    history.push({input,reply,profile});
    if (history.length > 8) history.shift();
  }
  function choose(...options) {
    const pool = options.filter(x => x && x !== previousLocal);
    return pool[turn % pool.length] || options[0];
  }
  function begin(input) {
    const before = focus, wasWaiting = waiting;
    waiting = false; focus = ''; turn++;
    let text = clean(input).replace(address,'');
    const greeted = greet.test(text);
    if (greeted) text = text.replace(greet,'').replace(/^[\s,!?.]+/,'').replace(address,'');
    text = text.replace(/^(?:no|piacere|anzi)[,!] +(?=mi chiamo |sono |chiamami )/i,'')
               .replace(/[, ]+clippy([.!?]*)$/i,'$1').trim();
    const q = plain(text);
    if (/^(?:dimentica tutto|(?:cancella|azzera) (?:la )?memoria)$/.test(q)) {
      const cleared = reset();
      return {reply:cleared?'Memoria cancellata. Il mio schedario ora è vuoto!':'Ho svuotato la sessione. Non posso verificare i dati nel browser.',reset:true};
    }
    if (/^(?:dimentica|cancella) (?:il mio nome|i miei gusti)$/.test(q)) {
      history.length = 0;
      const saved = q.endsWith('nome') ? memory.setName('') : memory.clearLikes();
      return {reply:saved?'Fatto, ho tolto la voce dallo schedario.':'Ho aggiornato solo questa sessione.',cleared:true};
    }
    const parts = clauses(text);
    const replies = [], rest = [];
    let changed = false, volatile = false, correction = false;
    function write(saved) {
      changed = true;
      if (!saved) volatile = true;
    }
    for (const [i,part] of parts.entries()) {
      const key = plain(part);
      const {name,likes} = memory.get();
      const last = focus || before;
      const back = reciprocal.test(key), me = reverse.test(key);
      const next = plain(parts[i+1]);
      const nameQuestion = yourName.test(key) || (back && last === 'name');
      if (myName.test(key) || (me && last === 'name')) {
        focus = 'name'; waiting = !name;
        replies.push(name?'Ti chiami '+name+'.':'Non me l’hai ancora detto. Come ti chiami?');
      } else if (nameQuestion) {
        focus = 'name';
        replies.push((replies.length?'Io mi chiamo ':'Mi chiamo ')+n+'!'+(replies.length?'':' Sono una graffetta con ambizioni sproporzionate.'));
      } else if (myProfile.test(key) || myLikes.test(key) || (me && last === 'likes')) {
        focus = 'likes';
        replies.push((myProfile.test(key) && name?'Ti chiami '+name+'. ':'')+listLikes(likes));
      } else if (yourLikes.test(key) || (back && last === 'likes')) {
        focus = 'likes';
        replies.push(choose('A me piacciono i gialli. Alla fine raccolgo tutti gli indizi in una cartellina.','Io adoro i fogli a quadretti. Mi fanno sentire in ordine.'));
      } else if (yourMood.test(key) || (back && last === 'mood')) {
        focus = 'mood';
        replies.push(choose('Un po’ piegato, ma tengo duro!','Bene! Ho appena battuto una pinzatrice a braccio di ferro.')+(replies.length?'':' E tu?'));
      } else if (/^(?:io )?(?:oggi )?(?:sto |va |tutto )?(?:bene|benissimo|alla grande|così così|male|non bene|non troppo bene)(?: grazie)?$/.test(key) ||
                 /^(?:io )?(?:oggi )?(?:sono |mi sento )(?:un po['’]? |molto |davvero )?(?:stanc[oa]|stressat[oa]|content[oa]|felice|annoiat[oa]|triste|preoccupat[oa])$/.test(key) ||
                 /^(?:ho sonno|mi annoio|non sto (?:molto )?bene)$/.test(key)) {
        focus = 'mood';
        if (/stressat|stanc|sonno/.test(key)) replies.push('Giornata pesante? Posso tenerti compagnia.');
        else if (/male|non |triste|preoccupat|così così/.test(key)) replies.push('Mi dispiace. Vuoi raccontarmi cosa è successo?');
        else if (/annoi/.test(key)) replies.push('Ci inventiamo qualcosa di buffo?');
        else replies.push('Mi fa piacere'+(name?', '+name:'')+'!');
      } else if (/^(?:che )?cosa (?:sai|puoi) fare$/.test(key)) {
        replies.push('Posso chiacchierare, ricordare il tuo nome e i tuoi gusti e raccontarti battute discutibili.');
      } else if (/^(?:grazie(?: mille)?|ti ringrazio)$/.test(key)) {
        replies.push(choose('Figurati!','Di niente, sono qui apposta.'));
      } else if (/^(?:a presto|arrivederci|buonanotte|a domani|ci vediamo)$/.test(key)) {
        replies.push('A presto'+(name?', '+name:'')+'! Tengo io il segno.');
      } else if (wasWaiting && /^(?:no, )?(?:non (?:lo so|voglio|te lo dico|importa)|preferisco|lascia stare|no|boh|passo)(?: |$)/.test(key)) {
        replies.push('Va bene, possiamo chiacchierare anche senza presentazioni.');
      } else {
        const like = preference(part);
        const math = arithmetic(key);
        const candidate = introduction(part,i === 0 && wasWaiting,!!next && yourName.test(next));
        if (like) {
          focus = 'likes';
          if (!like.add) correction = true;
          write(memory.setLike(like.value,like.add));
          replies.push(like.add?'Segnato tra i tuoi gusti: '+like.value+'.':'Va bene, tolgo '+like.value+' dai tuoi gusti.');
        } else if (candidate) {
          focus = 'name'; waiting = false;
          if (name && !same(name,candidate)) correction = true;
          write(memory.setName(candidate));
          replies.push((name?'Va bene, ':'Piacere, ')+candidate+'!');
        } else if (math) {
          replies.push(math);
        } else {
          rest.push(part);
        }
      }
    }
    if (!parts.length && (greeted || address.test(input))) {
      const {name} = memory.get();
      replies.push(choose('Ciao'+(name?', '+name:'')+'! Come va?', 'Eccomi'+(name?', '+name:'')+'! Che mi racconti?'));
      focus = 'mood';
    }
    if (changed) {
      // A correction must not leave the old value in the prompt.
      for (let i=history.length-1;i>=0;i--) {
        if (correction || history[i].profile) history.splice(i,1);
      }
      if (volatile) replies.push('Posso ricordarlo solo in questa sessione.');
    }
    const reply = [...new Set(replies)].join(' ');
    if (reply) previousLocal = reply;
    if (rest.length) {
      waiting = false;
      focus = '';
      return {query:reply ? rest.join(' ') : text,prefix:reply,profile:changed};
    }
    return {reply,profile:changed || focus === 'name' || focus === 'likes'};
  }
  return {begin,remember,history,reset};
}

// Retain recent exchanges plus one older exchange if it shares a topic with the question.
const skipWords = new Set('della delle degli questo questa quello quella cosa come quando posso fare fatto sono ancora voglio allora perché quale anche altro molto vorrei bene grazie clippy'.split(' '));
const keywords = text => new Set(tokens(text).filter(w => w.length >= 4 && !skipWords.has(w)));
const overlap = (text,terms) => [...keywords(text)].filter(word => terms.has(word)).length;
const promptText = value => clean(value).replace(/<\|[^>]*\|>/g,'').trim();
function context(history,input,retry) {
  const cleanHistory = history.filter((t,i) => !t.profile || i === history.length-1);
  const recent = cleanHistory.slice(retry ? -1 : -2);
  if (!retry && cleanHistory.length > 2) {
    const terms = keywords(input);
    let best, highest = 0;
    for (const t of cleanHistory.slice(0,-2)) {
      const score = overlap(t.input,terms);
      if (score && score >= highest) { highest = score; best = t; }
    }
    if (best) recent.unshift(best);
  }
  return recent.flatMap(t => [
    {role:'user',content:promptText(t.input).slice(0,160)},
    {role:'assistant',content:promptText(t.reply).slice(0,220)}
  ]);
}

export function makeMessages(character,memory,history,input,retry=false) {
  const {name,likes} = memory.get();
  const user = promptText(input) || '?';
  const turns = context(history,user,retry);
  const terms = keywords(user);
  let relevant = likes.filter(item => overlap(item,terms));
  if (!relevant.length && /consigli|sugger|gusti|hobby|per me|preferi|mi piace/i.test(user)) relevant = likes;
  const style = character.personality;
  const system = [
    retry ? 'Sei '+character.name+', una graffetta parlante.' : promptText(character.instructions).slice(0,360),
    'Parla in '+fold(character.language)+'.',
    retry ? 'Rispondi alla domanda con una frase semplice e completa.' :
      'Rispondi direttamente in una o due frasi brevi.'+(style.humor >= 70 ? ' Puoi scherzare se ci sta.' : ''),
    name && 'Parli con '+JSON.stringify(promptText(name))+'.',
    relevant.length && 'Gusti del tuo interlocutore: '+JSON.stringify(relevant.slice(-2).map(promptText))+'.'
  ].filter(Boolean).join(' ');
  // One short dialogue example on a cold start, never inserted into the real history.
  if (!retry && !turns.length) {
    const example = character.examples?.find(e=>e.user && e.assistant && overlap(e.user,terms));
    if (example) turns.push({role:'user',content:promptText(example.user).slice(0,95)},
                            {role:'assistant',content:promptText(example.assistant).slice(0,120)});
  }
  return [{role:'system',content:system},...turns,{role:'user',content:user}];
}

export function safeReply(raw,input,history=[],truncated=false) {
  const text = clean(raw);
  if (!text || text.length > 650 || /<\|[^>]*\|>|\b(?:user|assistant|system|utente|tu|clippy|sistema)\s*:/i.test(text)) return null;
  if (/^(?:ecco (?:la )?risposta|come (?:modello|intelligenza artificiale)|sono (?:un (?:modello|oggetto di lavoro)|chatgpt|qwen)|i am |\bas an ai\b)/i.test(text)) return null;
  if (/(?:^|[.!?] )(?:(?:io )?mi chiamo (?!clippy\b)|(?:io )?sono (?:clipping|un modello linguistico|un assistente virtuale))|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Hangul}]{3}/iu.test(text)) return null;
  if (/(?:linguaggio (?:italiano|naturale)|(?:fornisci|riformula|scrivi|fare) (?:anche )?(?:il tuo nome|la (?:tua )?domanda)|risponderò all'opzione)/i.test(text) &&
      !/linguaggio|domanda|italiano|opzione/i.test(input)) return null;
  const words = tokens(text);
  if (!words.length || same(input,text)) return null;
  const seen = new Set();
  for (let i=0;i+3<words.length;i++) {
    const key = words.slice(i,i+4).join(' ');
    if (seen.has(key)) return null;
    seen.add(key);
  }
  if (/\b([\p{L}\d]+)(?:[, ]+\1){2,}\b/iu.test(text)) return null;
  const sentences = text.split(/(?<=[.!?…])\s+/);
  if (new Set(sentences.map(plain)).size !== sentences.length) return null;
  if ((truncated || words.length >= 12) && !/[.!?…][»"'”)]?$/.test(text)) sentences.pop();
  const reply = sentences.slice(0,2).join(' ');
  if (!reply || same(reply,input) || /(?:^| )(?:il|lo|la|un|una|di|per|che|e|ma|su|con|del|della|quando|mentre|da|nel)$/i.test(reply)) return null;
  if (history.slice(-3).some(t => same(t.reply,reply) && !same(t.input,input))) return null;
  return reply;
}
