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
    intervals: [], timeouts: [],
    setInterval(fn, ms) { this.intervals.push({ fn: fn, ms: ms }); return this.intervals.length; },
    clearInterval() {},
    setTimeout(fn, ms) { this.timeouts.push({ fn: fn, ms: ms }); }
  };
  const handlers = { onMessage() {}, onFatal() {}, onReady() {} };
  connect({ token: 't0k' }, makeSocket, handlers, timers);
  return { sockets: sockets, timers: timers };
}

function deliver(socket, packet) { socket.onmessage({ data: JSON.stringify(packet) }); }

test('an acknowledged heartbeat keeps the connection', () => {
  const { sockets, timers } = setup();
  deliver(sockets[0], { op: 10, s: null, d: { heartbeat_interval: 41250 } });
  timers.intervals[0].fn();
  deliver(sockets[0], { op: 11, s: null });
  timers.intervals[0].fn();
  const beats = sockets[0].sent.filter(p => p.op === 1);
  assert.strictEqual(beats.length, 2);
  assert.strictEqual(sockets[0].closedWith, undefined);
  assert.strictEqual(timers.timeouts.length, 0);
});

test('a missing heartbeat ACK closes the socket and reconnects once', () => {
  const { sockets, timers } = setup();
  deliver(sockets[0], { op: 10, s: null, d: { heartbeat_interval: 41250 } });
  timers.intervals[0].fn();
  timers.intervals[0].fn();
  assert.strictEqual(sockets[0].closedWith, 4000);
  assert.strictEqual(sockets[0].onclose, null);
  assert.strictEqual(timers.timeouts.length, 1);
  assert.strictEqual(timers.timeouts[0].ms, 5000);
  timers.timeouts[0].fn();
  assert.strictEqual(sockets.length, 2);
});