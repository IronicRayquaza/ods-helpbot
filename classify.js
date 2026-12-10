const { buildClassifyBody, readIntent } = require('./intents.js');
const { intentConfidence } = require('./confidence.js');

function keywordIntent(text, topics) {
    const low = text.toLowerCase();
    let best = 'chatter';
    let bestHits = 0;
    for (const t of topics) {
        const hits = t.keywords.filter(k => low.includes(k)).length;
        if (hits > bestHits) {
            best = t.id;
            bestHits = hits;
        }
    }
    return best;
}

async function classify(text, topics, cfg, fetchFn) {
    const ids = topics.map(t => t.id).concat(['chatter', 'none']);
    let raw;
    try {
        const res = await fetchFn(cfg.modelUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.modelKey }, body: JSON.stringify(buildClassifyBody(text, topics)), signal: AbortSignal.timeout(30000) });
        if (!res.ok) {
            return { intent: keywordIntent(text, topics), by: 'keywords' };
        }
        raw = await res.text();
    } catch (e) {
        return { intent: keywordIntent(text, topics), by: 'keywords' };
    }
    const intent = readIntent(raw, ids);
    if (intent === null) {
        return { intent: keywordIntent(text, topics), by: 'keywords' };
    }
    if (intent !== 'chatter' && intent !== 'none' && intentConfidence(raw, intent) < 0.85) {
        return { intent: 'none', by: 'model-unsure' };
    }
    return { intent, by: 'model' };
}

module.exports = { keywordIntent, classify };