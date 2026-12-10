const test = require('node:test');
const assert = require('node:assert');
const { intentConfidence } = require('./confidence.js');

function raw(tokens) { return JSON.stringify({ choices: [{ message: { content: tokens.map(t => t.token).join('') }, logprobs: { content: tokens } }] }); }

const tokens = [{ token: '{"intent": "', logprob: Math.log(0.01) }, { token: 'port', logprob: Math.log(0.9) }, { token: '-in-use', logprob: Math.log(0.5) }, { token: '"}', logprob: Math.log(0.2) }];

test('int confidence for port-in-use', () => {
   assert(Math.abs(intentConfidence(raw(tokens), 'port-in-use') - 0.45) < 1e-9);
});

test('returns 1 for none intent', () => {
   assert(intentConfidence(JSON.stringify({ choices: [{ message: { content: '{"intent":"none"}' } }] }), 'none') === 1);
});

test('returns 1 for unknown intent', () => {
   assert(intentConfidence(raw(tokens), 'welcome') === 1);
});