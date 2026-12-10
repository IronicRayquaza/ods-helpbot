const test = require('node:test');
const assert = require('node:assert');
const { buildClassifyBody, readIntent } = require('./intents.js');

const topics = [{ id: 'port-in-use', about: 'A port is already in use' }, { id: 'install-windows', about: 'Installing ODS on Windows' }];
const ids = ['port-in-use', 'install-windows', 'chatter', 'none'];
function wrap(content) { return JSON.stringify({ choices: [{ message: { content: content } }] }); }

test('buildClassifyBody produces correct structure', () => {
  const body = buildClassifyBody('port 3000 is taken', topics);
  assert.deepStrictEqual(body.response_format.json_schema.schema.properties.intent.enum, ids);
  assert.strictEqual(body.temperature, 0);
  assert.strictEqual(body.messages[1].content, 'port 3000 is taken');
  assert(body.messages[0].content.includes('install-windows: Installing ODS on Windows'));
});

test('readIntent parses valid intent responses', () => {
  assert.strictEqual(readIntent(wrap('{"intent":"port-in-use"}'), ids), 'port-in-use');
  assert.strictEqual(readIntent(wrap('Let me check.\n{"intent":"chatter"}'), ids), 'chatter');
});

test('readIntent returns null for invalid responses', () => {
  assert.strictEqual(readIntent(wrap('{"intent":"pizza"}'), ids), null);
  assert.strictEqual(readIntent(wrap('{"intent":'), ids), null);
  assert.strictEqual(readIntent('not json', ids), null);
});