const test = require('node:test');
const assert = require('node:assert');
const { add, findByAuthor, update, due, remove } = require('./waitlist.js');

const cfg = { waitMs: 60000 };
const msg = { id: 'm1', channel_id: 'c1', author: { id: 'u1' }, content: 'port 3000 is in use' };

test('add creates correct entry', () => {
    const list = add([], msg, 'port-in-use', 1000, cfg);
    assert.deepStrictEqual(list, [{ messageId: 'm1', channelId: 'c1', authorId: 'u1', text: 'port 3000 is in use', intent: 'port-in-use', due: 61000 }]);
});

test('due filtering', () => {
    const list = add([], msg, 'port-in-use', 1000, cfg);
    assert.strictEqual(due(list, 60999).length, 0);
    assert.strictEqual(due(list, 61000).length, 1);
});

test('findByAuthor', () => {
    const list = add([], msg, 'port-in-use', 1000, cfg);
    assert.strictEqual(findByAuthor(list, 'c1', 'u1').messageId, 'm1');
    assert.strictEqual(findByAuthor(list, 'c2', 'u1'), undefined);
    assert.strictEqual(findByAuthor(list, 'c1', 'u9'), undefined);
});

test('update and remove', () => {
    const list = add([], msg, 'port-in-use', 1000, cfg);
    const changed = update(list, 'm1', { text: 'new text', intent: 'none' });
    assert.strictEqual(changed[0].text, 'new text');
    assert.strictEqual(changed[0].intent, 'none');
    assert.strictEqual(changed[0].due, 61000);
    assert.strictEqual(list[0].text, 'port 3000 is in use');
    assert.deepStrictEqual(remove(changed, 'm1'), []);
});