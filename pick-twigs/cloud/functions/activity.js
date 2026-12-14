const {createHash, randomUUID} = require('node:crypto');

const actions = new Set(['start', 'collection']);
const windowMs = 24 * 60 * 60 * 1000;
const subjectPattern = /^U[0-9a-f]{32}$/i;

async function verifyLineToken(token, channel, verify = fetch) {
  if (typeof token !== 'string' || token.length > 8000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const response = await verify('https://api.line.me/oauth2/v2.1/verify', {
    method:'POST',
    body:new URLSearchParams({id_token:token, client_id:channel}),
    signal:AbortSignal.timeout(6000)
  });
  if (response.status === 400 || response.status === 401) return null;
  if (!response.ok) throw Error('line-unavailable');
  const claims = await response.json();
  if (claims.iss !== 'https://access.line.me' || claims.aud !== channel ||
      typeof claims.sub !== 'string' || !subjectPattern.test(claims.sub) ||
      !Number.isFinite(claims.exp) || claims.exp <= Date.now()/1000) return null;
  const name = typeof claims.name === 'string' ? Array.from(claims.name.trim()).slice(0, 100).join('') : '';
  return {subject:claims.sub, name, key:createHash('sha256').update(channel + ':' + claims.sub).digest('hex')};
}

function changeActivity(previous, player, input, now, issueGrant = randomUUID) {
  if (input.action === 'revoke') return {remove:true, body:{}};
  if (input.action === 'consent') {
    if (!player.name) return {status:422, body:{error:'profile-required'}};
    const grant = previous?.grant ?? issueGrant();
    return {data:{...previous, grant}, body:{grant}};
  }
  if (!actions.has(input.action)) return {status:400, body:{error:'unknown-action'}};
  if (!previous?.grant || input.grant !== previous.grant) return {status:409, body:{error:'consent-required'}};
  if (!player.name) return {status:422, body:{error:'profile-required'}};
  return {data:{grant:previous.grant, name:player.name, event:input.action, at:now}, body:{}};
}

function recentActivity(rows, now) {
  return rows.filter(row => actions.has(row.event) && typeof row.name === 'string' &&
    row.at >= now - windowMs && row.at <= now)
    .sort((a,b) => b.at - a.at)
    .map(({name,event,at}) => ({name,event,at}));
}

function isOwner(player, owner) {
  return subjectPattern.test(owner) && player.subject === owner;
}

module.exports = {verifyLineToken, changeActivity, recentActivity, isOwner, windowMs};
