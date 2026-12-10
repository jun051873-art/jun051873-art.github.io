const {onRequest} = require('firebase-functions/v2/https');
const {defineSecret, defineString} = require('firebase-functions/params');
const {initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {verifyLineToken,makeSession,sessionPlayer} = require('./identity');
const {batch,project,mergeBatch} = require('./model');

initializeApp();
const channel = defineString('TWIG_LINE_CHANNEL_ID');
const sessionKey = defineSecret('TWIG_SESSION_KEY');
const allowedOrigin='https://jun051873-art.github.io';
const maxBatches=12;

exports.twigSync=onRequest({
  region:'asia-east1', minInstances:0, maxInstances:3, concurrency:20,
  memory:'256MiB', timeoutSeconds:18, secrets:[sessionKey]
}, async (req,res)=>{
  res.set('Cache-Control','no-store');
  if (req.get('origin') !== allowedOrigin) return res.sendStatus(403);
  res.set('Access-Control-Allow-Origin',allowedOrigin);
  res.set('Vary','Origin');
  if (req.method==='OPTIONS') {
    res.set('Access-Control-Allow-Methods','POST, OPTIONS');
    res.set('Access-Control-Allow-Headers','content-type, authorization');
    res.set('Access-Control-Max-Age','3600');
    return res.sendStatus(204);
  }
  if (req.method!=='POST') return res.sendStatus(405);
  if (!req.is('application/json')) return res.sendStatus(415);
  if (req.rawBody?.length>500_000) return res.sendStatus(413);
  const input=req.body??{};
  const key=sessionKey.value();
  if (key.length<32) return res.status(503).json({error:'service-not-ready'});
  try {
    if (input.action==='auth') {
      const player=await verifyLineToken(input.token,channel.value());
      if (!player) return res.status(401).json({error:'line-auth-required'});
      return res.json({player,session:makeSession(player,key)});
    }
    if (input.action!=='sync') return res.sendStatus(400);
    const player=sessionPlayer(req.get('authorization')?.replace(/^Bearer /,''),key);
    if (!player) return res.status(401).json({error:'line-auth-required'});
    if (!Array.isArray(input.batches) || input.batches.length>maxBatches) return res.sendStatus(400);
    const batches=input.batches.map(value=>batch(value,Date.now()));
    if (batches.some(value=>!value) || new Set(batches.map(value=>value.id)).size!==batches.length) return res.sendStatus(400);
    const db=getFirestore();
    const ref=db.collection('twigPlayersV7').doc(player);
    if (!batches.length) return res.json({state:project((await ref.get()).data()),accepted:[]});
    const result=await db.runTransaction(async transaction=>{
      const cursors=batches.map(value=>ref.collection('writers').doc(value.id));
      const [playerDoc,...writerDocs]=await transaction.getAll(ref,...cursors);
      let state=playerDoc.data()??{};
      let changed=false;
      batches.forEach((value,i)=>{
        const merged=mergeBatch(state,value,writerDocs[i].data());
        if (!merged) return;
        changed=true;
        state=merged.data;
        transaction.set(cursors[i],merged.cursor);
      });
      if(changed) transaction.set(ref,state);
      return {state:project(state),accepted:batches.map(({id,rev})=>({id,rev}))};
    });
    return res.json(result);
  } catch {
    // Never log an authorization header, LINE token, player ID or save body.
    return res.status(503).json({error:'sync-unavailable'});
  }
});
