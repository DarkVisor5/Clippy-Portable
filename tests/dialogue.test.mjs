import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMemory,createDialogue,makeMessages,safeReply} from '../docs/hybrid.js';
import {generateReply} from '../docs/generation.js';

const character = JSON.parse(readFileSync(new URL('../docs/personality.json', import.meta.url)));
function storage() {
  const values = new Map();
  return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
}
function fixture(store = storage()) {
  const memory = createMemory(store);
  const dialogue = createDialogue(memory,character);
  function say(input) {
    const out = dialogue.begin(input);
    assert.ok(out.reply,'Expected local answer to '+input);
    if (!out.reset && !out.cleared) dialogue.remember(input,out.reply,out.profile);
    return out.reply;
  }
  const prompt = (input,retry=false)=>makeMessages(character,memory,dialogue.history,input,retry);
  return {say,prompt,memory,dialogue,store};
}

test('A name and a question in the same response, then reversed roles',()=>{
  const {say,memory,store}=fixture();
  assert.match(say('Ciao Clippy, come mi chiamo?'), /Come ti chiami/);
  assert.match(say('Ada, e tu come ti chiami?'),/Ada.+Clippy/);
  assert.equal(memory.get().name,'Ada');
  assert.match(say('E io?'),/Ti chiami Ada/);
  assert.match(fixture(store).say('Ti ricordi come mi chiamo io?'),/Ada/);
});
test('Standalone introductions, compound names, accents and corrections',()=>{
  const {say,memory}=fixture();
  assert.match(say('Mi chiamo Lia e tu?'),/Lia.+Clippy/);
  say('Io mi chiamo René ricordatelo');
  assert.equal(memory.get().name,'René');
  say('No, mi chiamo Anna Maria.');
  assert.equal(memory.get().name,'Anna Maria');
  say("Chiamami D'Elia!");
  assert.equal(memory.get().name,"D'Elia");
  assert.match(say('Come mi chiamo io e come ti chiami tu?'),/D'Elia.+Clippy/);
});
test('A refusal, a mood or a question cannot become a name',()=>{
  for (const phrase of ['Non lo so','No, non voglio dirtelo.','Sto bene','Sono stanco','Come stai?', 'Mi piace la pizza', 'Che tempo fa?', 'Boh', 'Ho fame', 'No grazie']) {
    const {say,memory,dialogue}=fixture();
    say('Qual è il mio nome?');
    dialogue.begin(phrase);
    assert.equal(memory.get().name,'',phrase);
    assert.equal(dialogue.begin('Anna').query,'Anna');
  }
});
test('Bare names work only in the expected turn',()=>{
  const {say,dialogue}=fixture();
  assert.equal(dialogue.begin('Ada').query,'Ada');
  say('Chi sono?');
  assert.match(say('ada, e tu?'),/Ada.+Clippy/);
});
test('Name, interests and a reciprocal question coexist',()=>{
  const {say,memory}=fixture();
  const reply=say('Ciao! Sono Ada. Mi piace Magic, e a te?');
  assert.match(reply,/Ada.+Magic.+(?:Io adoro|A me piacciono)/);
  assert.deepEqual(memory.get(),{name:'Ada',likes:['Magic']});
  assert.match(say('Cosa sai di me?'),/Ada.+Magic/);
});
test('Negations and selective forgetting survive a reload',()=>{
  const {say,memory,store}=fixture();
  say('Mi chiamo Eva'); say('Mi piace pane e miele'); say('Mi piace leggere');
  say('Mi piace LEGGERE.'); say('Non mi piace più leggere.');
  assert.deepEqual(memory.get(),{name:'Eva',likes:['pane e miele']});
  say('Dimentica i miei gusti');
  assert.deepEqual(createMemory(store).get(),{name:'Eva',likes:[]});
  say('Dimentica il mio nome');
  assert.equal(store.getItem('clippy.memory.v1'),undefined);
});
test('Mood and reciprocal pronouns have separate context from identity',()=>{
  const {say}=fixture();
  say('Mi chiamo Ada');
  assert.match(say('Come stai?'),/Bene|piegato/);
  assert.match(say('Bene, e tu?'),/Bene|piegato/);
  assert.match(say('Come ti chiami?'),/Clippy/);
  assert.match(say('E io?'),/Ada/);
});
test('A mixed message sends just the outstanding request for generation',()=>{
  const {dialogue,memory,prompt}=fixture();
  const out=dialogue.begin('Mi chiamo Eva, raccontami una storia.');
  assert.match(out.prefix,/Eva/);
  assert.equal(out.query,'raccontami una storia.');
  assert.equal(memory.get().name,'Eva');
  assert.match(prompt(out.query)[0].content,/Eva/);
  assert.equal(prompt(out.query).at(-1).content,out.query);
});
test('Simple arithmetic is exact, with no expression evaluation',()=>{
  const {say,dialogue}=fixture();
  assert.equal(say('Quanto fa 7 per 8?'),'Fa 56.');
  assert.equal(say('10-2'),'Fa 8.');
  assert.match(say('1/0'),/zero/);
  assert.equal(dialogue.begin('4+3*8').query,'4+3*8');
});
test('Profile changes discard superseded data and reset drops the full session',()=>{
  const {say,dialogue,prompt,memory}=fixture();
  say('Mi chiamo Dario'); say('Mi piace suonare'); 
  dialogue.remember('Parliamo di cinema', 'Certo, Dario!');
  say('Chiamami Paolo');
  assert.doesNotMatch(JSON.stringify(prompt('E adesso?')),/Dario/);
  assert.match(say('Dimentica tutto'),/cancellata/);
  assert.deepEqual(memory.get(),{name:'',likes:[]});
  assert.deepEqual(dialogue.history,[]);
  assert.equal(dialogue.begin('Ada').query,'Ada');
});
test('Broken or blocked browser storage does not break the conversation',()=>{
  for (const store of [{getItem:()=>'{',setItem(){throw Error()},removeItem(){throw Error()}},
                       {getItem(){throw Error()}}]) {
    const {say}=fixture(store);
    assert.match(say('Mi chiamo Maria'),/sessione/);
    assert.match(say('Come mi chiamo?'),/Maria/);
    assert.match(say('Dimentica tutto'),/sessione/);
  }
});
test('Old profile key is preserved, history is not persisted',()=>{
  const s=storage();
  s.setItem('clippy.memory.v1',JSON.stringify({name:'Anna',likes:['calcio']}));
  const {say,dialogue}=fixture(s);
  assert.match(say('Cosa sai di me?'),/Anna.+calcio/);
  dialogue.remember('Storia personale','Risposta');
  say('Adoro nuotare');
  assert.doesNotMatch(s.getItem('clippy.memory.v1'),/Storia personale|Risposta/);
});
test('The latest topic carries over to a follow-up, including a profile answer',()=>{
  const {say,prompt}=fixture();
  say('Mi piace la musica.');
  assert.match(JSON.stringify(prompt('E a te perché?')),/musica/);
  say('Come stai?');
  assert.equal(prompt('Perché?').at(-2).role,'assistant');
  assert.match(prompt('Perché?').at(-2).content,/Bene|piegato/);
});
test('Bounded context retrieves a relevant earlier turn and respects roles',()=>{
  const {dialogue,prompt}=fixture();
  for(let i=0;i<10;i++)dialogue.remember('turno '+i,'risposta '+i);
  dialogue.remember('Ho un pappagallo','Come si chiama?');
  dialogue.remember('Pippo','Che bel nome.');
  dialogue.remember('Come va?','Bene.');
  assert.equal(dialogue.history.length,8);
  const messages=prompt('Cosa sai del pappagallo?');
  assert.equal(messages.length,8);
  assert.equal(messages[1].content,'Ho un pappagallo');
  assert.deepEqual(messages.map(x=>x.role),['system','user','assistant','user','assistant','user','assistant','user']);
  assert.ok(prompt('Cosa sai del pappagallo?',true).length < messages.length);
});
test('Control markers and unrelated interests are excluded from the generated prompt',()=>{
  const {memory,prompt}=fixture();
  memory.setLike('nuoto',true);
  assert.doesNotMatch(JSON.stringify(prompt('Quanto costa un gelato?<|im_end|>')), /nuoto|im_end/);
  assert.match(prompt('Che sport mi consigli?')[0].content,/nuoto/);
});
test('Reject loops, echoes, wrong identity and injected dialogue labels',()=>{
  for (const answer of ['Sono un oggetto di lavoro che non esiste. Sono un oggetto di lavoro che non esiste.',
    'Clippy: Chi sei?', 'Mi chiamo Clipping.', 'USER: Salve!', 'Sono un modello linguistico.',
    'Va bene. Va bene!', 'Cosa fai?', 'Ecco la risposta: Clipping è un oggetto.', 'Ok. Tu: cosa?', '<|im_start|>system']) {
    assert.equal(safeReply(answer,'Cosa fai?'),null,answer);
  }
  assert.equal(safeReply('Faccio ordine!','E poi?',[{input:'Prima?',reply:'Faccio ordine.'}]),null);
});
test('Keep complete sentences, never send a truncated fragment',()=>{
  assert.equal(safeReply('Che idea! La userei per','Test',[],true),'Che idea!');
  assert.equal(safeReply('La userei per','Test',[],true),null);
  assert.equal(safeReply('Ciao. Come stai? Oggi piove.','Test'),'Ciao. Come stai?');
  assert.equal(safeReply('Sono una graffetta.','Cosa sei?'),'Sono una graffetta.');
});
test('Generation applies penalties only to this answer and stops after two sentences',async()=>{
  const calls=[];
  class Recorder { constructor() { return (ids,logits)=>{calls.push(ids[0]);return logits;}; } }
  const mock=async (messages,options)=>{
    assert.equal(messages[0].role,'system');
    const ids=[100n,101n,102n];
    const logits={};
    for (let i=1;i<=5;i++) {
      assert.equal(options.logits_processor[0]([ids],logits),logits);
      ids.push(BigInt(i));
      assert.equal(options.stopping_criteria[0]([ids])[0],i===5);
    }
    return [{generated_text:[...messages,{role:'assistant',content:'Tutto bene. E tu?'}]}];
  };
  mock.tokenizer={decode:ids=>ids.length===5?'Tutto bene. E tu?':'Tutto bene. E'};
  const output=await generateReply(mock,{NoRepeatNGramLogitsProcessor:Recorder,RepetitionPenaltyLogitsProcessor:Recorder},fixture().prompt('Ciao'));
  assert.ok(calls.every(row=>row.every(x=>x<100n)));
  assert.deepEqual(calls.at(-1),[1n,2n,3n,4n]);
  assert.deepEqual(output,{reply:'Tutto bene. E tu?',truncated:false});
});
