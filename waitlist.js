function add(list, msg, intent, now, cfg) {
    const entry = { messageId: msg.id, channelId: msg.channel_id, authorId: msg.author.id, text: msg.content, intent: intent, due: now + cfg.waitMs };
    return list.concat([entry]);
}

function findByAuthor(list, channelId, authorId) {
    return list.find(e => e.channelId === channelId && e.authorId === authorId);
}

function update(list, messageId, changes) {
    return list.map(e => e.messageId === messageId ? Object.assign({}, e, changes) : e);
}

function due(list, now) {
    return list.filter(e => e.due <= now);
}

function remove(list, messageId) {
    return list.filter(e => e.messageId !== messageId);
}

module.exports = { add, findByAuthor, update, due, remove };