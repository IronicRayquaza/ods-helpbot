const test = require('node:test');
const assert = require('node:assert');
const { sendMessage } = require('./rest.js');

const cfg = { token: 't0k' };
const body = { content: 'hi', allowed_mentions: { parse: [] } };
function fakeFetch(responses, calls) { return async (url, opts) => { calls.push({ url: url, opts: opts }); return responses.shift(); }; }
const ok = { ok: true, status: 200, json: async () => ({}), text: async () => '' };

test('basic send', async () => {
    const calls = [];
    await sendMessage('c1', body, cfg, fakeFetch([ok], calls), async () => {});
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://discord.com/api/v10/channels/c1/messages');
    assert.equal(calls[0].opts.method, 'POST');
    assert.equal(calls[0].opts.headers.Authorization, 'Bot t0k');
    assert.deepStrictEqual(JSON.parse(calls[0].opts.body), body);
});

test('rate limit retry', async () => {
    const slept = [];
    const limited = { ok: false, status: 429, json: async () => ({ retry_after: 1.5 }), text: async () => '' };
    const ok2 = { ok: true, status: 200, json: async () => ({}), text: async () => '' };
    const calls = [];
    await sendMessage('c1', body, cfg, fakeFetch([limited, ok2], calls), (ms) => { slept.push(ms); });
    assert.deepStrictEqual(slept, [1500]);
    assert.equal(calls.length, 2);
});

test('error on 403', async () => {
    const denied = { ok: false, status: 403, json: async () => ({}), text: async () => 'Missing Access' };
    await assert.rejects(sendMessage('c1', body, cfg, fakeFetch([denied], []), async () => {}), /403/);
});