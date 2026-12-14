const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {test} = require('node:test');

const source = fs.readFileSync(path.join(__dirname,'../activity-player.js'),'utf8');
const flush = () => new Promise(setImmediate);

function launch(storage = new Map(), inClient = true) {
  let actions = [];
  let failRevoke = false;
  const calls = [];
  const localStorage = {
    getItem:key=>storage.get(key)??null,
    setItem:(key,value)=>storage.set(key,value)
  };
  const window = {TwigActivityApi:{
    signIn:async()=>({isInClient:()=>inClient}),
    post:async(action,grant)=>{
      calls.push([action,grant]);
      if (action === 'revoke' && failRevoke) throw Error('unavailable');
      return action === 'consent' ? {grant:'sample-grant'} : {};
    }
  }};
  vm.runInNewContext(source,{window,localStorage});
  const ui = () => window.TwigPlayerActivity.privacy(
    (_,content)=>{actions = content.filter(item=>item.click);},
    (_,textContent)=>({textContent,setAttribute(){}}),
    (textContent,click)=>({textContent,click})
  );
  return {activity:window.TwigPlayerActivity, calls, ui, action:index=>actions[index],
    offline:()=>{failRevoke=true;}, online:()=>{failRevoke=false;}};
}

test('anonymous preference persists without ever contacting LINE or the server', async () => {
  const storage = new Map();
  const first = launch(storage);
  assert(first.activity.firstOpen());
  first.ui();
  await first.action(1).click();
  const repeat = launch(storage);
  assert(!repeat.activity.firstOpen());
  repeat.activity.record('start');
  repeat.activity.record('collection');
  await flush();
  assert.deepEqual(first.calls,[]);
  assert.deepEqual(repeat.calls,[]);
});

test('same page records only the first pickup, then collection, then removes on revoke', async () => {
  const game = launch();
  game.ui();
  await game.action(0).click();
  assert.deepEqual(game.calls,[['consent',undefined]]);
  game.activity.record('start');
  game.activity.record('start');
  game.activity.record('collection');
  await flush();
  await game.action(1).click();
  game.activity.record('collection');
  await flush();
  assert.deepEqual(game.calls.map(([action])=>action),['consent','start','collection','revoke']);
});

test('failed revoke stops new reports and can be retried', async () => {
  const game = launch();
  game.ui();
  await game.action(0).click();
  game.offline();
  await game.action(1).click();
  assert.equal(game.action(1).textContent,'重試移除具名活動');
  game.activity.record('start');
  await flush();
  game.online();
  await game.action(1).click();
  assert.deepEqual(game.calls.map(([action])=>action),['consent','revoke','revoke']);
});

test('regular browser cannot grant named consent', async () => {
  const game = launch(new Map(),false);
  game.ui();
  await game.action(0).click();
  game.activity.record('start');
  await flush();
  assert.deepEqual(game.calls,[]);
});
