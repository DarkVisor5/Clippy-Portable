// Transformers.js 3.7.2 passes the whole prompt to logits processors on each step.
// Keep names, words from the question and previous turns outside the repetition filter.
export async function generateReply(brain, transformers, messages, retry = false, prefix = '') {
  const block = new transformers.NoRepeatNGramLogitsProcessor(4);
  const penalty = new transformers.RepetitionPenaltyLogitsProcessor(1.05);
  const limit = retry ? 36 : 64;
  let start, count = 0;
  function responseOnly(ids, scores) {
    start ??= ids[0].length;
    const generated = ids.map(row => row.slice(start));
    return block(generated, penalty(generated, scores));
  }
  function stopAtBoundary(ids) {
    return ids.map(row => {
      count = row.length - start;
      if (count < 4) return false;
      const text = brain.tokenizer.decode(row.slice(start).map(Number), {skip_special_tokens:true}).trim();
      if (/\n\s*(?:user|assistant|tu|utente|clippy)\s*:/i.test(text)) return true;
      if (!/[.!?…][»"'”)]?$/.test(text)) return false;
      return retry || count >= 30 || /[.!?…]\s+\S/u.test(text);
    });
  }
  const source = prefix
    ? brain.tokenizer.apply_chat_template(messages,{tokenize:false,add_generation_prompt:true}) + prefix
    : messages;
  const output = await brain(source,{
    ...(prefix ? {return_full_text:false,add_special_tokens:false} : {}),
    max_new_tokens:limit, do_sample:false, repetition_penalty:1, no_repeat_ngram_size:0,
    logits_processor:[responseOnly], stopping_criteria:[stopAtBoundary]
  });
  const result = output[0]?.generated_text;
  const last = Array.isArray(result) ? result.at(-1) : null;
  const reply = last?.role === 'assistant' ? last.content : typeof result === 'string' ? result : '';
  const completion = String(reply ?? '').trim();
  return {reply:completion && prefix ? prefix+' '+completion : completion,truncated:count >= limit};
}
