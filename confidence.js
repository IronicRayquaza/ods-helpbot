function intentConfidence(raw, intent) {
   const logprobs = JSON.parse(raw).choices[0].logprobs;
   if (!logprobs || !logprobs.content) { return 1; }
   const tokens = logprobs.content;
   const full = tokens.map(t => t.token).join('');
   const start = full.lastIndexOf('"' + intent + '"') + 1;
   if (start === 0) { return 1; }
   const end = start + intent.length;
   let pos = 0; let p = 1;
   for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      const a = pos;
      const b = pos + t.token.length;
      if (b > start && a < end) { p = p * Math.exp(t.logprob); }
      pos = b;
   }
   return p;
}
module.exports = { intentConfidence };