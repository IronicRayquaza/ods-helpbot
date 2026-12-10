const test = require('node:test');
const assert = require('node:assert');
const { searchText, buildReply } = require('./reply.js');

const cfg = { docsUrl: 'https://d/', searchUrl: 'https://s/' };
const entry = { messageId: 'm1', channelId: 'c1', authorId: 'u1', text: 'hi all\nError: port 3000 is already in use\nany ideas?', intent: 'port-in-use' };
const topic = { id: 'port-in-use', answer: 'Another program is using that port.', link: 'docs/troubleshooting.html', channel: '555' };

test('buildReply with topic includes answer and links', () => {
    const body = buildReply(entry, topic, cfg);
    const lines = body.content.split('\n');
    assert.equal(lines[0], 'Another program is using that port.');
    assert.ok(body.content.includes('<#555>'));
    assert.ok(body.content.includes('<https://d/docs/troubleshooting.html>'));
    assert.equal(lines[lines.length - 1], 'A mod will follow up when one is around.');
});

test('buildReply message_reference and allowed_mentions', () => {
    const body = buildReply(entry, topic, cfg);
    assert.equal(body.message_reference.message_id, 'm1');
    assert.deepStrictEqual(body.allowed_mentions, { parse: [] });
});

test('the welcome topic has no mod line', () => {
    const body = buildReply(entry, { id: 'welcome', answer: 'Welcome!', link: 'docs/quickstart.html' }, cfg);
    assert.strictEqual(body.content.includes('A mod will follow up'), false);
    assert.ok(body.content.startsWith('Welcome!'));
});

test('buildReply without topic channel', () => {
    const body = buildReply(entry, { id: 'x', answer: 'A.', link: 'docs/faq.html' }, cfg);
    assert.ok(!body.content.includes('<#'));
});

test('buildReply intent none and searchText limits', () => {
    const body = buildReply({ ...entry, intent: 'none' }, null, cfg);
    assert.ok(body.content.includes('<https://s/?q=' + encodeURIComponent('Error: port 3000 is already in use') + '>'));
    assert.equal(searchText('just one line'), 'just one line');
    assert.equal(searchText('x'.repeat(300)).length, 200);
});