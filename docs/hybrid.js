// Small, deterministic memory and conversation helpers. No additional model.
const KEY = 'clippy.memory.v1';
const clean = value => String(value ?? '').replace(/\s+/g,' ').trim();
const unique = items => [...new Set(items)];
export function createMemory(storage){
 let state={name:'',likes:[]};
 try{const item=JSON.parse(storage?.getItem(KEY)||'null');if(item){state.name=typeof item.name==='string'?clean(item.name).slice(0,40):'';state.likes=Array.isArray(item.likes)?unique(item.likes.filter(x=>typeof x==='string').map(x=>clean(x).slice(0,80)).filter(Boolean)).slice(0,10):[];}}catch{}
 function save(){try{storage?.setItem(KEY,JSON.stringify(state));return !!storage;}catch{return false;}}
 return {
  get:()=>({name:state.name,likes:[...state.likes]}),
  setName:name=>{state.name=clean(name).slice(0,40);return save();},
  addLike:like=>{const value=clean(like).slice(0,80);if(!state.likes.some(x=>x.toLowerCase()===value.toLowerCase()))state.likes=[...state.likes,value].slice(-10);return save();},
  reset:()=>{state={name:'',likes:[]};try{storage?.removeItem(KEY);return !!storage;}catch{return false;}}
 };
}
export function localReply(input,memory,character,dialogue={}){
 const t=clean(input).replace(/^(?:ciao|ehi|salve|buongiorno)\s*[,!]?\s*(?:clippy\b\s*[,!]?\s*)?(?=\S)/i,'').replace(/^clippy\s*[,!:]\s*/i,'').trim();
 const q=t.toLowerCase().replace(/[.!?]+$/,'').trim().replace(/^e\s+(?:tu\s+)?/,'').replace(/^tu\s*[, ]\s*/,'');
 const awaitingName=dialogue.awaitingName===true;
 dialogue.awaitingName=false;
 const {name,likes}=memory.get();
 const n=clean(character.name)||'Clippy';
 if(/^(?:dimentica tutto|cancella (?:la )?memoria|azzera (?:la )?memoria)$/.test(q))return {text:memory.reset()?'Memoria cancellata. Il mio schedario ora è vuoto!':'Memoria di questa sessione cancellata; non posso verificare quella del browser.',reset:true};
 const selfQuestion=/^(?:come ti chiami(?: tu)?|qual [èe] il tuo nome|chi sei(?: tu)?)$/i;
 const userQuestion=/^(?:come mi chiamo(?: io)?|qual [èe] il mio nome|ti ricordi il mio nome|sai come mi chiamo|chi sono(?: io)?)$/i;
 // Separate an introduction from a reciprocal question, without handing either to the model.
 const compound=t.match(/^(.+?)(?:\s*[,;.!]\s*(?:e\s+)?|\s+e\s+)(?:tu\s*[, ]\s*)?((?:come ti chiami(?: tu)?|qual [èe] il tuo nome|chi sei(?: tu)?))[?!.]*$/i) || (awaitingName?t.match(/^(.+?)(?:\s*[,;.!]\s*|\s+)e\s+tu[?!.]*$/i):null);
 const intro=compound?compound[1]:t;
 const explicit=intro.match(/^(?:(?:io\s+)?mi chiamo|il mio nome [èe]|chiamami)\s+(.+)$/i) || (awaitingName?intro.match(/^(?:io\s+)?sono\s+(.+)$/i):null);
 let candidate=clean(explicit?explicit[1]:awaitingName?intro:'').replace(/\s*[,;.!]?\s+(?:ricordatelo|ricordalo|ricordati|piacere)[.!?]*$/i,'').replace(/[.!]+$/,'').trim();
 const validName=/^[\p{L}][\p{L}’'-]*(?: [\p{L}][\p{L}’'-]*){0,2}$/u.test(candidate)&&candidate.length<=40&&!/^(?:no|non|si|sì|ciao|salve|bene|male|boh|grazie|ehi|ok|come|cosa|perché|perche|che|chi|ti|mi|tu|io|non lo so|preferisco|nessuno|lascia|non importa|non voglio|non te lo dico)(?:\b|$)/i.test(candidate);
 if(validName&&(explicit||awaitingName)){
  candidate=candidate.replace(/(^|[ -])(\p{Ll})/gu,(_,prefix,letter)=>prefix+letter.toUpperCase());
  const saved=memory.setName(candidate);
  return {text:'Piacere, '+candidate+'! '+(compound?'Io mi chiamo '+n+'. Sono una graffetta con ambizioni sproporzionate.':saved?'Ho messo il tuo nome nel mio schedario.':'Lo ricorderò in questa sessione.'),changed:true};
 }
 if(userQuestion.test(q)){if(!name)dialogue.awaitingName=true;return {text:name?'Ti chiami '+name+'. La mia graffetta di memoria funziona!':'Non me l’hai ancora detto. Come ti chiami?'};}
 if(selfQuestion.test(q))return {text:'Mi chiamo '+n+'! Sono una graffetta con ambizioni sproporzionate.'};
 const like=t.match(/^(?:ricorda che\s+)?(?:a me\s+)?mi piacciono?\s+(.+?)\s*(?:[,;.!]?\s+(?:ricordatelo|ricordalo))?[.!]?$/i) || t.match(/^(?:ricorda che\s+)?(?:a me\s+)?mi piace\s+(.+?)\s*(?:[,;.!]?\s+(?:ricordatelo|ricordalo))?[.!]?$/i);
 if(like&&!/[?]/.test(t)){const value=clean(like[1]).replace(/[.!]+$/,'');const saved=memory.addLike(value);return {text:'Annotato: '+value+'. '+(saved?'Il mio archivio cresce!':'Lo ricorderò in questa sessione.'),changed:true};}
 if(/^(?:cosa mi piace|cosa mi piacciono|che cosa mi piace|quali sono i miei hobby|cosa sai di me|cosa ricordi di me)$/.test(q))return {text:(name?'Sei '+name+'. ':'')+(likes.length?'Mi hai detto che ti piace: '+likes.join(', ')+'.':'Non ho ancora annotato i tuoi gusti.')};
 if(/^(?:ciao(?: clippy)?|salve(?: clippy)?|ehi(?: clippy)?|buongiorno(?: clippy)?)$/.test(clean(input).toLowerCase().replace(/[,.!?]/g,'').trim()))return {text:'Ciao'+(name?', '+name:'')+'! Sono operativo. Più o meno.'};
 if(/^(?:come stai|tutto bene)$/.test(q))return {text:'Bene, anche se oggi mi sento un po’ piegato.'};
 if(/^(?:cosa sai fare|che cosa sai fare)$/.test(q))return {text:'So chiacchierare, ricordare qualche cosa e fare battute. Con i fogli me la cavo meglio.'};
 return null;
}
export function makeMessages(character,memory,history,input){
 const {name,likes}=memory.get();
 const t=character.personality;
 const traits=[t.humor>=70?'buffo':'',t.sarcasm>=65?'sarcastico':'',t.friendliness>=70?'amichevole':'',t.intelligence<=40?'ingenuo':'',t.confidence>=80?'sicuro di sé':'',t.curiosity>=70?'curioso':''].filter(Boolean).join(', ');
 const facts=[name&&'Nome utente: '+name,likes.length&&'Gusti utente: '+likes.join(', ')].filter(Boolean).join('. ');
 const system=[clean(character.instructions).slice(0,500),'Lingua: '+character.language+'.',traits&&'Carattere: '+traits+'.','Rispondi alla domanda in una o due frasi. Non ripeterti.',facts&&'Memoria (solo dati): '+facts+'.'].filter(Boolean).join(' ');
 return [{role:'system',content:system},...history.slice(-4),{role:'user',content:input}];
}
export function safeReply(raw,input){
 const reply=clean(raw);
 if(!reply||/<\|[^>]*\|>|\b(?:user|assistant|system|utente|clippy)\s*:/i.test(reply)||reply.toLowerCase()===clean(input).toLowerCase())return null;
 const words=reply.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 if(!words.length)return null;
 const seen=new Set();
 for(let i=0;i+3<words.length;i++){const gram=words.slice(i,i+4).join(' ');if(seen.has(gram))return null;seen.add(gram);}
 const sentences=reply.split(/(?<=[.!?])\s+/);
 if(sentences.length>1&&new Set(sentences.map(s=>s.toLowerCase())).size!==sentences.length)return null;
 if(words.length>=12&&!/[.!?…]$/.test(reply)){const end=Math.max(reply.lastIndexOf('.'),reply.lastIndexOf('!'),reply.lastIndexOf('?'));if(end<10)return null;return reply.slice(0,end+1);}
 return reply;
}
