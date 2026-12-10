const test = require('node:test');
const assert = require('node:assert');
const config = require('./config.js');

// a comment
const text = [
  '# a comment',
  '',
  'DISCORD_TOKEN=abc',
  'WATCH_CHANNELS=111, 222',
  'MOD_ROLES=333',
  'WAIT_MINUTES=2   # use 1 while testing',
  'MODEL_URL=http://127.0.0.1:8080/v1/chat/completions',
  'DOCS_URL=https://d/',
  'SEARCH_URL=https://s/'
].join('\r\n');

test('Object.keys(parseEnv(text)).length is 7, and parseEnv(text).DISCORD_TOKEN is abc', () => {
  const result = config.parseEnv(text);
  assert.strictEqual(Object.keys(result).length, 7);
  assert.strictEqual(result.DISCORD_TOKEN, 'abc');
});

test('parseEnv(text).WAIT_MINUTES is 2', () => {
  const result = config.parseEnv(text);
  assert.strictEqual(result.WAIT_MINUTES, '2');
});

test('loadConfig returns correct values', () => {
  const cfg = config.loadConfig(config.parseEnv(text));
  assert.deepStrictEqual(cfg.channels, ['111', '222']);
  assert.deepStrictEqual(cfg.modRoles, ['333']);
  assert.strictEqual(cfg.waitMs, 120000);
  assert.strictEqual(cfg.cooldownMs, 1800000);
  assert.strictEqual(cfg.modelKeyFile, '');
});

test('loadConfig throws error when DISCORD_TOKEN is missing', () => {
  const env = config.parseEnv(text);
  delete env.DISCORD_TOKEN;
  assert.throws(() => config.loadConfig(env), /DISCORD_TOKEN/);
});
