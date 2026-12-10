const test = require('node:test');
const assert = require('node:assert');
const { noteMessage } = require('./cancel.js');

const cfg = { modRoles: ['mod'] };
function msg(fields) { return Object.assign({ channel_id: 'c1', author: { id: 'u2' }, member: { roles: [] }, content: 'hello there', mentions: [] }, fields); }

test('mod role cancels message', () => {
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ member: { roles: ['mod'] } }), cfg).length, 0);
});

test('replied to and mentioned same author still cancels', () => {
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ referenced_message: { author: { id: 'u1' } } }), cfg).length, 0);
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ mentions: [{ id: 'u1' }] }), cfg).length, 0);
});

test('author with DONE content cancels message', () => {
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ author: { id: 'u1' }, content: 'nvm fixed it' }), cfg).length, 0);
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ author: { id: 'u1' }, content: 'Never mind, works now' }), cfg).length, 0);
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ author: { id: 'u1' }, content: 'it says port 3000 again' }), cfg).length, 1);
});

test('default behavior keeps message', () => {
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({}), cfg).length, 1);
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ channel_id: 'c2', member: { roles: ['mod'] } }), cfg).length, 1);
    assert.equal(noteMessage([{"messageId": 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000}], msg({ referenced_message: { author: { id: 'u7' } } }), cfg).length, 1);
});