let brain;
self.onmessage=async({data})=>{
 try{
 if(data.type==='load'){
 const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
 env.allowLocalModels=false;env.backends.onnx.wasm.numThreads=1;
 brain=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{dtype:'q8',device:'wasm',progress_callback:p=>{if(p.status==='progress')self.postMessage({type:'progress',progress:p.progress,file:p.file});}});
 self.postMessage({type:'ready'});
 }else if(data.type==='generate'){
 if(!brain)throw Error('Modello non caricato');
 const prompt=brain.tokenizer.apply_chat_template(data.messages,{tokenize:false,add_generation_prompt:true});
 const out=await brain(prompt,{return_full_text:false,add_special_tokens:false,max_new_tokens:56,do_sample:false,repetition_penalty:1.15,no_repeat_ngram_size:4});
 const reply=String(out[0].generated_text??'').trim();
 if(!reply)throw Error('Risposta vuota');
 self.postMessage({type:'reply',reply});
 }
 }catch(e){self.postMessage({type:'error',message:String(e.message||e)});}
};