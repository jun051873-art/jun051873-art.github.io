const assert = require('node:assert/strict');
const {test} = require('node:test');
const {verifyLineToken, changeActivity, recentActivity, isOwner, windowMs} = require('./activity');

const owner = 'U' + 'a'.repeat(32);
const guest = {subject:'U'+'b'.repeat(32),name:'小林'};
const now = 100000000;
const token = 'example.token.value';
const channel = '2013116742';
const claims = {iss:'https://access.line.me',aud:channel,sub:guest.subject,name:'小林',email:'private',picture:'private',exp:Date.now()/1000+60};

test('LINE verifies token audience and returns only the required claims', async () => {
  const result = await verifyLineToken(token,channel,async (url, options) => {
    assert.equal(url,'https://api.line.me/oauth2/v2.1/verify');
    assert.equal(options.body.get('id_token'),token);
    assert.equal(options.body.get('client_id'),channel);
    return {ok:true,json:async()=>claims};
  });
  assert.deepEqual(Object.keys(result).sort(),['key','name','subject']);
  assert.equal(result.name,'小林');
  assert.equal(await verifyLineToken(token,channel,async()=>({ok:true,json:async()=>({...claims,aud:'other'})})),null);
  assert.equal(await verifyLineToken(token,channel,async()=>({ok:true,json:async()=>({...claims,exp:1})})),null);
});

test('requires consent, uses the verified name, and keeps the last activity', () => {
  assert.equal(changeActivity(undefined,guest,{action:'start'},now).status,409);
  const allowed = changeActivity(undefined,guest,{action:'consent'},now,()=> 'grant');
  assert.deepEqual(allowed.data,{grant:'grant'});
  assert.deepEqual(recentActivity([allowed.data],now),[]);
  const first = changeActivity(allowed.data,guest,{action:'start',grant:'grant',name:'冒用名字'},now);
  assert.deepEqual(first.data,{grant:'grant',name:'小林',event:'start',at:now});
  const next = changeActivity(first.data,guest,{action:'collection',grant:'grant'},now+1);
  assert.equal(next.data.at,now+1);
  assert.equal(next.data.event,'collection');
  assert.equal(changeActivity(undefined,{...guest,name:''},{action:'consent'},now).status,422);
});

test('revoke deletes the row and a stale click cannot restore it', () => {
  const prior={grant:'old',name:'小林',event:'start',at:now};
  assert.deepEqual(changeActivity(prior,guest,{action:'revoke'},now),{remove:true,body:{}});
  const stale={action:'collection',grant:'old'};
  assert.equal(changeActivity(undefined,guest,stale,now).status,409);
  const next=changeActivity(undefined,guest,{action:'consent'},now,()=> 'new');
  assert.equal(changeActivity(next.data,guest,stale,now).status,409);
});

test('only the configured owner can query', () => {
  assert.equal(isOwner(guest,owner),false);
  assert.equal(isOwner({subject:owner},owner),true);
  assert.equal(isOwner({subject:''},''),false);
});

test('includes the 24-hour edge, sorts newest first, and excludes internal identifiers', () => {
  const base={grant:'private',name:'阿文',event:'collection'};
  const recent=recentActivity([
    {...base,at:now-windowMs},
    {...base,at:now-windowMs-1},
    {...base,at:now,name:'小林',event:'start'},
    {...base,at:now+1}
  ],now);
  assert.deepEqual(recent,[
    {name:'小林',event:'start',at:now},
    {name:'阿文',event:'collection',at:now-windowMs}
  ]);
});
