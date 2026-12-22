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
 const out=await brain(data.messages,{max_new_tokens:64,do_sample:false,repetition_penalty:1.1});
 const reply=out[0].generated_text.at(-1).content.trim();
 if(!reply)throw Error('Risposta vuota');
 self.postMessage({type:'reply',reply});
 }
 }catch(e){self.postMessage({type:'error',message:String(e.message||e)});}
};