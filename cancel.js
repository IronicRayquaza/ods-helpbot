const { isMod } = require('./guard.js');
const DONE = /\b(nvm|never ?mind|fixed|solved|got it|works now)\b/i;

function cancels(entry, msg, cfg) {
    if (msg.channel_id !== entry.channelId) {
        return false;
    }
    if (isMod(msg, cfg)) {
        return true;
    }
    if (msg.author.id === entry.authorId) {
        return DONE.test(msg.content || '');
    }
    const repliedTo = msg.referenced_message && msg.referenced_message.author && msg.referenced_message.author.id;
    if (repliedTo === entry.authorId) {
        return true;
    }
    return (msg.mentions || []).some(u => u.id === entry.authorId);
}

function noteMessage(list, msg, cfg) {
    return list.filter(e => !cancels(e, msg, cfg));
}

module.exports = { cancels, noteMessage };