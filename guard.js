function isMod(msg, cfg) {
    const roles = (msg.member && msg.member.roles) || [];
    return roles.some(r => cfg.modRoles.includes(r));
}

function parseCommand(text) {
    const m = text.trim().toLowerCase().match(/^!helpbot (on|off|status)$/);
    return m ? m[1] : null;
}

function shouldConsider(msg, cfg, state, now) {
    // Check in order and return false at the first that matches
    if (state.paused === true) {
        return false;
    }
    if (!cfg.channels.includes(msg.channel_id)) {
        return false;
    }
    if (msg.author.bot === true) {
        return false;
    }
    if (isMod(msg, cfg) === true) {
        return false;
    }
    if ((msg.content || '').trim().length < 15) {
        return false;
    }
    if (msg.referenced_message !== undefined || (msg.mentions || []).length > 0) {
        return false;
    }
    const last = state.lastReply[msg.author.id];
    if (last !== undefined && now - last < cfg.cooldownMs) {
        return false;
    }
    return true;
}

module.exports = { isMod, parseCommand, shouldConsider };