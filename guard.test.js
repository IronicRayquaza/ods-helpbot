const test = require('node:test');
const assert = require('node:assert');
const guard = require('./guard.js');

const cfg = { channels: ['c1'], modRoles: ['mod'], cooldownMs: 60000 };
const state = { paused: false, lastReply: { u2: 1000 } };
const msg = { channel_id: 'c1', author: { id: 'u1', bot: false }, member: { roles: ['r1'] }, content: 'how do I install ODS on windows?' };

test('shouldConsider(msg, cfg, state, 5000) is true', () => {
    assert.strictEqual(guard.shouldConsider(msg, cfg, state, 5000), true);
});

test('shouldConsider is false for bot, mod, short content, and wrong channel', () => {
    const msgBot = { ...msg, author: { ...msg.author, bot: true } };
    const msgMod = { ...msg, member: { ...msg.member, roles: ['mod'] } };
    const msgShort = { ...msg, content: 'help pls' };
    const msgWrongChannel = { ...msg, channel_id: 'c2' };
    
    assert.strictEqual(guard.shouldConsider(msgBot, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgMod, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgShort, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgWrongChannel, cfg, state, 5000), false);
});

test('shouldConsider is false for referenced_message and mentions, true for empty mentions', () => {
    const msgRef = { ...msg, referenced_message: { author: { id: 'u5' } } };
    const msgMentions = { ...msg, mentions: [{ id: 'u5' }] };
    const msgEmptyMentions = { ...msg, mentions: [] };
    
    assert.strictEqual(guard.shouldConsider(msgRef, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgMentions, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgEmptyMentions, cfg, state, 5000), true);
});

test('shouldConsider cooldown and paused state', () => {
    const msgU2 = { ...msg, author: { id: 'u2', bot: false } };
    assert.strictEqual(guard.shouldConsider(msgU2, cfg, state, 5000), false);
    assert.strictEqual(guard.shouldConsider(msgU2, cfg, state, 70000), true);
    assert.strictEqual(guard.shouldConsider(msg, cfg, { paused: true, lastReply: {} }, 5000), false);
});

test('isMod and parseCommand', () => {
    assert.strictEqual(guard.isMod({ member: { roles: ['x', 'mod'] } }, cfg), true);
    assert.strictEqual(guard.isMod({}, cfg), false);
    assert.strictEqual(guard.parseCommand('!helpbot off'), 'off');
    assert.strictEqual(guard.parseCommand('  !HelpBot Status '), 'status');
    assert.strictEqual(guard.parseCommand('helpbot off'), null);
    assert.strictEqual(guard.parseCommand('!helpbot dance'), null);
});
