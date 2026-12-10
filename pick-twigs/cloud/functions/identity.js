const {createHash, createHmac, timingSafeEqual} = require('node:crypto');

const issuer = 'https://access.line.me';
const playerPattern = /^[a-f0-9]{64}$/;
const MAX_SESSION_SECONDS = 8 * 3600;

async function verifyLineToken(token, channelId, fetchImpl = fetch) {
  if (typeof token !== 'string' || token.length > 8000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  const result = await fetchImpl('https://api.line.me/oauth2/v2.1/verify', {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({id_token:token, client_id:channelId}),
    signal:AbortSignal.timeout(6000)
  });
  if (result.status === 400 || result.status === 401) return null;
  if (!result.ok) throw Error('line-verification-unavailable');
  const claims = await result.json();
  if (claims.iss !== issuer || String(claims.aud) !== channelId || typeof claims.sub !== 'string' ||
    !/^U[0-9a-f]{32}$/i.test(claims.sub) || !(claims.exp > Date.now()/1000)) return null;
  return createHash('sha256').update(channelId + ':' + claims.sub).digest('hex');
}
function signature(value, key) {
  return createHmac('sha256', key).update(value).digest();
}
function makeSession(player, key, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify([player,Math.floor(now/1000)+MAX_SESSION_SECONDS])).toString('base64url');
  return payload + '.' + signature(payload,key).toString('base64url');
}
function sessionPlayer(token, key, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 400 || !/^[\w-]+\.[\w-]+$/.test(token)) return null;
  const [payload, mac] = token.split('.');
  const supplied = Buffer.from(mac,'base64url');
  const correct = signature(payload,key);
  if (supplied.length !== correct.length || !timingSafeEqual(supplied,correct)) return null;
  try {
    const [player, expires] = JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    return playerPattern.test(player) && Number.isSafeInteger(expires) && expires > now/1000 ? player : null;
  } catch { return null; }
}
module.exports = {verifyLineToken,makeSession,sessionPlayer};
