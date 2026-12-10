const { identifyPayload, heartbeatPayload, handlePacket, closeAdvice } = require('./packets.js');
const GATEWAY_URL = 'wss://gateway.discord.gg/?v=10&encoding=json';

function connect(cfg, makeSocket, handlers, timers) {
  let seq = null;
  let beat = null;
  let acked = true;
  const ws = makeSocket(GATEWAY_URL);
  const send = payload => ws.send(JSON.stringify(payload));

  ws.onmessage = event => {
    const packet = JSON.parse(event.data);
    if (packet.op === 11) acked = true;
    const result = handlePacket(seq, packet);
    seq = result.seq;
    for (const action of result.actions) {
      if (action.type === 'heartbeat') {
        timers.clearInterval(beat);
        acked = true;
        beat = timers.setInterval(() => {
          if (!acked) {
            timers.clearInterval(beat);
            ws.onmessage = null;
            ws.onclose = null;
            ws.close(4000);
            timers.setTimeout(() => connect(cfg, makeSocket, handlers, timers), 5000);
            return;
          }
          acked = false;
          send(heartbeatPayload(seq));
        }, action.every);
      } else if (action.type === 'identify') {
        send(identifyPayload(cfg.token));
      } else if (action.type === 'beat') {
        send(heartbeatPayload(seq));
      } else if (action.type === 'reconnect') {
        ws.close(4000);
      } else if (action.type === 'ready') {
        handlers.onReady(action.user);
      } else if (action.type === 'message') {
        handlers.onMessage(action.message);
      }
    }
  };

  ws.onclose = event => {
    timers.clearInterval(beat);
    const advice = closeAdvice(event.code);
    if (advice) {
      handlers.onFatal(advice);
      return;
    }
    timers.setTimeout(() => connect(cfg, makeSocket, handlers, timers), 5000);
  };

  return ws;
}

module.exports = { connect };