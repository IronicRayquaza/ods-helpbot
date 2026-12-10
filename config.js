function parseEnv(text) {
    const env = {};
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (line === '' || line.startsWith('#')) {
            continue;
        }
        const eq = line.indexOf('=');
        if (eq === -1) {
            continue;
        }
        const key = line.slice(0, eq).trim();
        const value = line.slice(eq + 1).split(' #')[0].trim();
        env[key] = value;
    }
    return env;
}

function list(value) {
    return value.split(',').map(s => s.trim()).filter(s => s !== '');
}

function loadConfig(env) {
    const required = ['DISCORD_TOKEN', 'WATCH_CHANNELS', 'MOD_ROLES', 'MODEL_URL', 'DOCS_URL', 'SEARCH_URL'];
    for (const key of required) {
        if (!env[key]) {
            throw new Error('Missing ' + key + ' in .env');
        }
    }
    return {
        token: env.DISCORD_TOKEN,
        channels: list(env.WATCH_CHANNELS),
        modRoles: list(env.MOD_ROLES),
        waitMs: Number(env.WAIT_MINUTES || 10) * 60000,
        cooldownMs: Number(env.COOLDOWN_MINUTES || 30) * 60000,
        modelUrl: env.MODEL_URL,
        modelKeyFile: env.MODEL_KEY_FILE || '',
        docsUrl: env.DOCS_URL,
        searchUrl: env.SEARCH_URL
    };
}

module.exports = { parseEnv, loadConfig };