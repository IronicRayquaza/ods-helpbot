function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function sendMessage(channelId, body, cfg, fetchFn, sleepFn = wait) {
    const url = 'https://discord.com/api/v10/channels/' + channelId + '/messages';
    const opts = { method: 'POST', headers: { 'Authorization': 'Bot ' + cfg.token, 'Content-Type': 'application/json', 'User-Agent': 'DiscordBot (ods-helpbot, 1.0)' }, body: JSON.stringify(body) };
    let res = await fetchFn(url, opts);
    if (res.status === 429) {
        const data = await res.json();
        await sleepFn(data.retry_after * 1000);
        res = await fetchFn(url, opts);
    }
    if (!res.ok) {
        throw new Error('Discord send failed: ' + res.status + ' ' + (await res.text()));
    }
    return res.status;
}

module.exports = { sendMessage };