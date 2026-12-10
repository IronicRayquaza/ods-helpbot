const test = require('node:test');
const assert = require('node:assert');
const { keywordIntent, classify } = require('./classify.js');

const topics = [{ id: 'port-in-use', about: 'A port is already in use', keywords: ['already in use', 'port 3000', 'eaddrinuse'] }, { id: 'install-windows', about: 'Installing ODS on Windows', keywords: ['windows', 'install.ps1', 'powershell'] }];
const cfg = { modelUrl: 'http://model/v1/chat/completions', modelKey: 'k' };

test('keywordIntent basic tests', () => {
    assert.strictEqual(keywordIntent('Port 3000 already IN USE', topics), 'port-in-use');
    assert.strictEqual(keywordIntent('install.ps1 fails in powershell', topics), 'install-windows');
    assert.strictEqual(keywordIntent('good morning everyone', topics), 'chatter');
});

let calls = [];
async function fakeFetch(url, opts) {
    calls.push({ url, opts });
    return { ok: true, text: async () => JSON.stringify({ choices: [{ message: { content: '{"intent":"port-in-use"}' } }] }) };
}

test('classify with successful fetch', async () => {
    assert.deepStrictEqual(await classify('something is using my port', topics, cfg, fakeFetch), { intent: 'port-in-use', by: 'model' });
    assert.deepStrictEqual(calls[0].url, cfg.modelUrl);
    assert.strictEqual(calls[0].opts.headers.Authorization, 'Bearer k');
});

let calls2 = [];
async function fakeFetch2(url, opts) {
    calls2.push({ url, opts });
    throw new Error('connect ECONNREFUSED');
}

test('classify with connection error', async () => {
    assert.deepStrictEqual(await classify('port 3000 already in use', topics, cfg, fakeFetch2), { intent: 'port-in-use', by: 'keywords' });
    assert.deepStrictEqual(await classify('good morning everyone', topics, cfg, fakeFetch2), { intent: 'chatter', by: 'keywords' });
    assert.deepStrictEqual(calls2[0].url, cfg.modelUrl);
    assert.deepStrictEqual(calls2[1].url, cfg.modelUrl);
});

let calls3 = [];
async function fakeFetch3(url, opts) {
    calls3.push({ url, opts });
    return { ok: false, status: 401, text: async () => 'Unauthorized' };
}

async function fakeFetch4(url, opts) {
    calls3.push({ url, opts });
    return { ok: true, text: async () => 'oops' };
}

test('classify with 401 error', async () => {
    assert.deepStrictEqual(await classify('install.ps1 fails on windows', topics, cfg, fakeFetch3), { intent: 'install-windows', by: 'keywords' });
    assert.deepStrictEqual(calls3[0].url, cfg.modelUrl);
    assert.strictEqual(calls3[0].opts.headers.Authorization, 'Bearer k');
});

test('classify with bad response', async () => {
    assert.deepStrictEqual(await classify('install.ps1 fails on windows', topics, cfg, fakeFetch4), { intent: 'install-windows', by: 'keywords' });
    assert.deepStrictEqual(calls3[1].url, cfg.modelUrl);
    assert.strictEqual(calls3[1].opts.headers.Authorization, 'Bearer k');
});