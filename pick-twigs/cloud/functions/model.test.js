const assert=require('node:assert/strict');
const test=require('node:test');
const {batch,mergeBatch,project}=require('./model');
const {verifyLineToken,makeSession,sessionPlayer}=require('./identity');
const now=Date.now();
const A='a'.repeat(32), B='b'.repeat(32);
const secret='test secret with sufficient length for a signature';
const incoming=(id,rev,picks,options={})=>batch({id,rev,picks,...options},now);
function apply(state,row,cursor) {
  return mergeBatch(state,row,cursor);
}

test('legacy duplicates use the higher floor and independent offline counters are added',()=>{
  const first=apply({},incoming(A,1,{forest:34},{legacy:{total:100,progress:{forest:85}}}));
  assert.equal(project(first.data).total,134);
  const second=apply(first.data,incoming(B,1,{coast:19},{legacy:{total:123,progress:{forest:96}}}));
  assert.equal(project(second.data).total,176);
  assert.equal(project(second.data).progress.forest,130);
  assert.equal(project(second.data).progress.coast,19);
  assert.equal(apply(second.data,incoming(A,1,{forest:34}),first.cursor),null);
  const later=apply(second.data,incoming(A,2,{forest:40}),first.cursor);
  assert.equal(project(later.data).total,182);
  assert.equal(apply(later.data,incoming(A,1,{forest:34}),later.cursor),null);
});
test('backup restores a floor without counting totals twice, and oldest reward date is kept',()=>{
  const reward={at:100,item:'小木牌',earnedAt:now-1000};
  const first=apply({},incoming(A,1,{forest:100},{details:{earned:{'m-100':reward},
    unlocked:['forest','coast'],events:{'first-pick':now-1000},trail:[5,0]}}));
  const second=apply(first.data,incoming(B,1,{forest:5},{details:{minimum:{total:130,progress:{forest:130}},
    earned:{'m-100':{...reward,earnedAt:now-3000}},events:{'first-pick':now-3000},trail:[4,12]}}));
  assert.equal(project(second.data).total,130);
  assert.equal(project(second.data).progress.forest,130);
  assert.equal(project(second.data).earned['m-100'].earnedAt,now-3000);
  assert.equal(project(second.data).events['first-pick'],now-3000);
  assert.equal(project(second.data).woodland,5);
  assert.equal(project(second.data).woodlandPicks,0);
  const third=apply(second.data,incoming(A,2,{forest:106}),first.cursor);
  assert.equal(project(third.data).total,136);
});
test('preference updates only replace the same field if newer',()=>{
  const first=apply({},incoming(A,1,{},{details:{prefs:{music:{value:true,at:now-30},fx:{value:false,at:now-30}}}}));
  const second=apply(first.data,incoming(B,1,{},{details:{prefs:{music:{value:false,at:now-90},fx:{value:true,at:now-20}}}}));
  assert.deepEqual(project(second.data).prefs,{music:{value:true,at:now-30},fx:{value:true,at:now-20}});
});
test('server derives player from LINE claims and rejects wrong channel, tampering and expiration',async()=>{
  const subject='U'+'1'.repeat(32);
  let call;
  const provider=claims=>async (url,options)=>{
    call={url,options};return {status:200,ok:true,json:async()=>claims};
  };
  const claims={iss:'https://access.line.me',aud:'9',sub:subject,exp:Math.floor(now/1000)+60};
  const player=await verifyLineToken('header.body.sign','9',provider(claims));
  assert.match(player,/^[a-f0-9]{64}$/);
  assert.equal(call.url,'https://api.line.me/oauth2/v2.1/verify');
  assert.equal(call.options.body.get('client_id'),'9');
  assert.equal(await verifyLineToken('header.body.sign','8',provider(claims)),null);
  assert.equal(await verifyLineToken('header.body.sign','9',provider({...claims,sub:undefined})),null);
  assert.equal(await verifyLineToken('header.body.sign','9',provider({...claims,exp:1})),null);
  const signed=makeSession(player,secret,now);
  assert.equal(sessionPlayer(signed,secret,now),player);
  assert.equal(sessionPlayer(signed,secret+'2',now),null);
  assert.equal(sessionPlayer(signed,secret,now+8*3600000),null);
  assert.equal(sessionPlayer(signed.replace(/^./,'Z'),secret,now),null);
});
