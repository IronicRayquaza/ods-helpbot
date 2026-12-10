const test = require('node:test');
const assert = require('node:assert');
const { connect } = require('./gateway.js');

function setup() {
  const sockets = [];
  const makeSocket = url => {
    const s = { url: url, sent: [], send(text) { this.sent.push(JSON.parse(text)); }, close(code) { this.closedWith = code; } };
    sockets.push(s);
    return s;
  };
  const timers = {
    intervals: [], timeouts: [], cleared: [],
    setInterval(fn, ms) { this.intervals.push({ fn: fn, ms: ms }); return this.intervals.length; },
    clearInterval(id) { this.cleared.push(id); },
    setTimeout(fn, ms) { this.timeouts.push({ fn: fn, ms: ms }); }
  };
  const seen = { messages: [], fatal: [], ready: [] };
  const handlers = { onMessage: m => seen.messages.push(m), onFatal: t => seen.fatal.push(t), onReady: u => seen.ready.push(u) };
  connect({ token: 't0k' }, makeSocket, handlers, timers);
  return { sockets: sockets, timers: timers, seen: seen };
}

function deliver(socket, packet) { socket.onmessage({ data: JSON.stringify(packet) }); }

test('Hello starts the heartbeat and sends identify', () => {
  const { sockets, timers } = setup();
  assert.strictEqual(sockets[0].url, 'wss://gateway.discord.gg/?v=10&encoding=json');
  deliver(sockets[0], { op: 10, s: null, d: { heartbeat_interval: 41250 } });
  assert.strictEqual(timers.intervals[0].ms, 41250);
  assert.strictEqual(sockets[0].sent[0].op, 2);
  assert.strictEqual(sockets[0].sent[0].d.intents, 33281);
});

test('a message reaches onMessage and the heartbeat keeps running', () => {
  const { sockets, timers, seen } = setup();
  deliver(sockets[0], { op: 10, s: null, d: { heartbeat_interval: 41250 } });
  deliver(sockets[0], { op: 0, s: 5, t: 'MESSAGE_CREATE', d: { id: 'm1' } });
  assert.deepStrictEqual(seen.messages, [{ id: 'm1' }]);
  assert.deepStrictEqual(timers.cleared, [null]);
  timers.intervals[0].fn();
  assert.deepStrictEqual(sockets[0].sent[sockets[0].sent.length - 1], { op: 1, d: 5 });
});

test('close code 4014 stops, other codes reconnect after 5 s', () => {
  const a = setup();
  a.sockets[0].onclose({ code: 4014 });
  assert.strictEqual(a.seen.fatal.length, 1);
  assert.strictEqual(a.timers.timeouts.length, 0);
  const b = setup();
  b.sockets[0].onclose({ code: 1006 });
  assert.strictEqual(b.seen.fatal.length, 0);
  assert.strictEqual(b.timers.timeouts[0].ms, 5000);
  b.timers.timeouts[0].fn();
  assert.strictEqual(b.sockets.length, 2);
});

test('op 7 closes the socket so it can reconnect', () => {
  const { sockets } = setup();
  deliver(sockets[0], { op: 7, s: null });
  assert.strictEqual(sockets[0].closedWith, 4000);
});