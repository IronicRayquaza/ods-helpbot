const ERROR_WORDS = /error|fail|cannot|can't|not found|denied|refused|exception|traceback|\[xx\]/i;

function searchText(text) {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l !== '');
    const line = lines.find(l => ERROR_WORDS.test(l)) || lines[0] || '';
    return line.slice(0, 200);
}

function buildReply(entry, topic, cfg) {
    const lines = [];
    if (topic) {
        lines.push(topic.answer);
        if (topic.channel) {
            lines.push('Start a support thread in <#' + topic.channel + '> for your problem, with your OS, GPU and the exact error.');
        }
        lines.push('Guide: <' + cfg.docsUrl + topic.link + '>');
    } else {
        lines.push('Please open a support thread related to this. A mod will follow up when one is around.');
        lines.push('This search covers the ODS docs and error messages:');
        lines.push('<' + cfg.searchUrl + '?q=' + encodeURIComponent(searchText(entry.text)) + '>');
    }
    if (topic && topic.id !== 'welcome') lines.push('A mod will follow up when one is around.');
    return { content: lines.join('\n'), message_reference: { message_id: entry.messageId, fail_if_not_exists: false }, allowed_mentions: { parse: [] } };
}

module.exports = { searchText, buildReply };