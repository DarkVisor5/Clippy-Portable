import {generateReply} from './generation.js?v=0.5.1';

let brain, transformers;
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'load') {
      transformers = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
      const {pipeline,env} = transformers;
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      brain = await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{
        dtype:'q8', device:'wasm',
        progress_callback(p) {
          if (p.status === 'progress') self.postMessage({type:'progress',progress:p.progress,file:p.file});
        }
      });
      self.postMessage({type:'ready'});
    } else if (data.type === 'generate') {
      if (!brain) throw Error('Modello non caricato');
      const result = await generateReply(brain,transformers,data.messages,data.retry,data.start);
      self.postMessage({type:'reply',...result});
    }
  } catch (e) {
    self.postMessage({type:'error',message:String(e.message || e)});
  }
};
