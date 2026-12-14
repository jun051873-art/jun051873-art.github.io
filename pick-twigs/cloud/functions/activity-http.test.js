const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {test} = require('node:test');
const model = require('./activity');
const owner = 'U'+'a'.repeat(32);
const guest = 'U'+'b'.repeat(32);

function route(items=[]) {
  let queries=0;
  const rows = {where:()=>{queries++;return rows;},orderBy:()=>rows,get:async()=>({docs:items.map(item=>({data:()=>item}))})};
  const getFirestore = ()=>({collection:()=>rows});
  const dependencies = {
    'firebase-functions/v2/https':{onRequest:(_, handler)=>handler},
    'firebase-functions/params':{defineSecret:()=>({value:()=>owner})},
    'firebase-admin/app':{initializeApp(){}},
    'firebase-admin/firestore':{getFirestore},
    './activity':{...model,verifyLineToken:async token=>token ? {subject:token} : null}
  };
  const context = {exports:{},require:name=>dependencies[name]};
  vm.runInNewContext(fs.readFileSync(__dirname+'/index.js','utf8'),context);
  async function list(subject) {
    const request = {
      get:name=>({origin:'https://jun051873-art.github.io',authorization:subject?'Bearer '+subject:undefined})[name],
      method:'POST',is:()=>true,body:{action:'recent'}
    };
    let status=200;
    return await context.exports.twigActivity(request,{
      set(){},
      status(code){status=code;return this;},
      json(body){return {status,body:JSON.parse(JSON.stringify(body))};}
    });
  }
  return {list,queries:()=>queries};
}

test('the hosted route checks sign-in and owner role before querying rows',async()=>{
  const backend=route();
  assert.equal((await backend.list()).status,401);
  assert.equal((await backend.list(guest)).status,403);
  assert.equal(backend.queries(),0);
});

test('the owner route returns only the three display fields for the past 24 hours',async()=>{
  const now=Date.now();
  const backend=route([
    {name:'昨天',event:'start',at:now-model.windowMs-2000},
    {name:'小林',event:'collection',at:now-500,grant:'private'}
  ]);
  assert.deepEqual(await backend.list(owner),{
    status:200,body:{items:[{name:'小林',event:'collection',at:now-500}]}
  });
  assert.equal(backend.queries(),1);
});
