function identifyPayload(token) { return { op: 2, d: { token: token, intents: 33281, properties: { os: 'windows', browser: 'ods-helpbot', device: 'ods-helpbot' } } }; }

function heartbeatPayload(seq) { return { op: 1, d: seq }; }

function handlePacket(seq, packet) {
    const newSeq = packet.s === null || packet.s === undefined ? seq : packet.s;
    if (packet.op === 10) {
        return { seq: newSeq, actions: [{ type: 'heartbeat', every: packet.d.heartbeat_interval }, { type: 'identify' }] };
    }
    if (packet.op === 1) {
        return { seq: newSeq, actions: [{ type: 'beat' }] };
    }
    if (packet.op === 7 || packet.op === 9) {
        return { seq: newSeq, actions: [{ type: 'reconnect' }] };
    }
    if (packet.op === 0 && packet.t === 'READY') {
        return { seq: newSeq, actions: [{ type: 'ready', user: packet.d.user }] };
    }
    if (packet.op === 0 && packet.t === 'MESSAGE_CREATE') {
        return { seq: newSeq, actions: [{ type: 'message', message: packet.d }] };
    }
    return { seq: newSeq, actions: [] };
}

function closeAdvice(code) {
    if (code === 4004) {
        return 'Discord rejected the token. Reset it on the Bot page of the Developer Portal and update DISCORD_TOKEN in .env.';
    }
    if (code === 4014) {
        return 'Message Content Intent is off. Turn it on on the Bot page of the Developer Portal.';
    }
    return null;
}

module.exports = { identifyPayload, heartbeatPayload, handlePacket, closeAdvice };