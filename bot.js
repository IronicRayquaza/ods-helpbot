const fs = require('fs');
const path = require('path');
const { parseEnv, loadConfig } = require('./config.js');
const { isMod, parseCommand, shouldConsider } = require('./guard.js');
const { classify } = require('./classify.js');
const { add, findByAuthor, update, due, remove } = require('./waitlist.js');
const { noteMessage } = require('./cancel.js');
const { buildReply } = require('./reply.js');
const { sendMessage } = require('./rest.js');
const { connect } = require('./gateway.js');

const envPath = process.argv[2] || path.join(__dirname, '.env');
const cfg = loadConfig(fs.existsSync(envPath) ? parseEnv(fs.readFileSync(envPath, 'utf8')) : process.env);
cfg.modelKey = cfg.modelKeyFile ? fs.readFileSync(cfg.modelKeyFile, 'utf8').trim() : (process.env.MODEL_KEY || '');
const topics = JSON.parse(fs.readFileSync(path.join(__dirname, 'answers.json'), 'utf8')).topics;
const state = { paused: false, lastReply: {} }; let list = [];

function log(text) { console.log(new Date().toISOString() + ' ' + text); }

function say(channelId, content) { sendMessage(channelId, { content: content, allowed_mentions: { parse: [] } }, cfg, fetch).catch(e => log('send failed: ' + e.message)); }

function runCommand(command, msg) {
  if (command === 'off') { state.paused = true; list = []; say(msg.channel_id, 'Help bot paused.'); }
  else if (command === 'on') { state.paused = false; say(msg.channel_id, 'Help bot running.'); }
  else if (command === 'status') { say(msg.channel_id, 'Help bot is ' + (state.paused ? 'paused' : 'running') + ', ' + list.length + ' waiting.'); }
}

async function onMessage(msg) {
  if (msg.author.bot) return;
  list = noteMessage(list, msg, cfg);
  if (!cfg.channels.includes(msg.channel_id)) return;
  if (msg.type === 7) {
    if (topics.find(t => t.id === 'welcome')) list = add(list, msg, 'welcome', Date.now(), cfg);
    return;
  }
  const command = parseCommand(msg.content || '');
  if (command && isMod(msg, cfg)) { runCommand(command, msg); return; }
  const waiting = findByAuthor(list, msg.channel_id, msg.author.id);
  if (waiting) {
    const text = waiting.text + '\n' + msg.content;
    const result = await classify(text, topics, cfg, fetch);
    list = update(list, waiting.messageId, result.intent === 'chatter' ? { text: text } : { text: text, intent: result.intent });
    log('merged into ' + waiting.messageId + ', now ' + result.intent + ' (' + result.by + ')');
    return;
  }
  if (!shouldConsider(msg, cfg, state, Date.now())) return;
  const result = await classify(msg.content, topics, cfg, fetch);
  log('message ' + msg.id + ' is ' + result.intent + ' (' + result.by + ')');
  if (result.intent === 'chatter') return;
  if (findByAuthor(list, msg.channel_id, msg.author.id)) return;
  list = add(list, msg, result.intent, Date.now(), cfg);
}

async function tick() {
  const now = Date.now();
  for (const entry of due(list, now)) {
    list = remove(list, entry.messageId);
    const topic = topics.find(t => t.id === entry.intent) || null;
    if (!topic) fs.appendFileSync(path.join(__dirname, 'unanswered.log'), new Date().toISOString() + ' ' + entry.text.replace(/\n/g, ' / ') + '\n');
    if (entry.intent !== 'welcome') state.lastReply[entry.authorId] = now;
    try { await sendMessage(entry.channelId, buildReply(entry, topic, cfg), cfg, fetch); log('replied to ' + entry.messageId + ' with ' + entry.intent); }
    catch (e) { log('reply failed: ' + e.message); }
  }
}

const handlers = { onReady: user => log('connected as ' + user.username + ', watching ' + cfg.channels.length + ' channel(s), ' + topics.length + ' topics'), onMessage: msg => onMessage(msg).catch(e => log('error: ' + e.stack)), onFatal: text => { log(text); process.exit(1); } };

setInterval(tick, 30000);
connect(cfg, url => new WebSocket(url), handlers, { setInterval: setInterval, clearInterval: clearInterval, setTimeout: setTimeout });