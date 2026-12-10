function buildClassifyBody(text, topics) {
  const ids = topics.map(t => t.id).concat(['chatter', 'none']);
  const system = ['You sort messages from the ODS Discord server. ODS is a local AI stack that people install on their own PC.', 'Pick the one topic that fits the message best:'].concat(topics.map(t => t.id + ': ' + t.about)).concat(['chatter: not asking for help (greetings, thanks, jokes, news, opinions, showing off a build)', 'none: asking for help, but no topic above fits', 'Only pick a topic when the message is clearly about that topic. If you are unsure, pick none.', 'Reply with JSON only.']).join('\n');
  return { messages: [{ role: 'system', content: system }, { role: 'user', content: text.slice(0, 1500) }], temperature: 0, max_tokens: 30, logprobs: true, chat_template_kwargs: { enable_thinking: false }, response_format: { type: 'json_schema', json_schema: { name: 'intent', strict: true, schema: { type: 'object', properties: { intent: { type: 'string', enum: ids } }, required: ['intent'], additionalProperties: false } } } };
}

function readIntent(raw, ids) {
  try {
    const content = JSON.parse(raw).choices[0].message.content;
    const json = content.slice(content.lastIndexOf('{'), content.lastIndexOf('}') + 1);
    const intent = JSON.parse(json).intent;
    return ids.includes(intent) ? intent : null;
  } catch (e) {
    return null;
  }
}

module.exports = { buildClassifyBody, readIntent };