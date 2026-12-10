const test = require('node:test');
const assert = require('node:assert');
const { identifyPayload, heartbeatPayload, handlePacket, closeAdvice } = require('./packets.js');

test('identifyPayload', () => {
    const p = identifyPayload('t0k');
    assert.strictEqual(p.op, 2);
    assert.strictEqual(p.d.token, 't0k');
    assert.strictEqual(p.d.intents, 33281);
    assert.deepStrictEqual(heartbeatPayload(7), { op: 1, d: 7 });
});

test('handlePacket heartbeat', () => {
    assert.deepStrictEqual(handlePacket(null, { op: 10, s: null, d: { heartbeat_interval: 41250 } }), { seq: null, actions: [{ type: 'heartbeat', every: 41250 }, { type: 'identify' }] });
});

test('handlePacket MESSAGE_CREATE and READY', () => {
    assert.deepStrictEqual(handlePacket(4, { op: 0, s: 5, t: 'MESSAGE_CREATE', d: { id: 'm1' } }), { seq: 5, actions: [{ type: 'message', message: { id: 'm1' } }] });
    assert.deepStrictEqual(handlePacket(5, { op: 0, s: 6, t: 'READY', d: { user: { username: 'helpbot' } } }).actions, [{ type: 'ready', user: { username: 'helpbot' } }]);
});

test('handlePacket other ops', () => {
    assert.deepStrictEqual(handlePacket(6, { op: 11, s: null }), { seq: 6, actions: [] });
    assert.deepStrictEqual(handlePacket(3, { op: 1, s: null }).actions, [{ type: 'beat' }]);
    assert.deepStrictEqual(handlePacket(3, { op: 7, s: null }).actions, [{ type: 'reconnect' }]);
    assert.deepStrictEqual(handlePacket(3, { op: 9, s: null, d: false }).actions, [{ type: 'reconnect' }]);
});

test('closeAdvice', () => {
    assert(closeAdvice(4004).includes('token'));
    assert(closeAdvice(4014).includes('Message Content Intent'));
    assert.strictEqual(closeAdvice(1006), null);
});
