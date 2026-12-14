const {onRequest} = require('firebase-functions/v2/https');
const {defineSecret} = require('firebase-functions/params');
const {initializeApp} = require('firebase-admin/app');
const {getFirestore} = require('firebase-admin/firestore');
const {verifyLineToken, changeActivity, recentActivity, isOwner, windowMs} = require('./activity');

initializeApp();
const owner = defineSecret('TWIG_ACTIVITY_OWNER');
const origin = 'https://jun051873-art.github.io';
const channel = '2013116742';

exports.twigActivity = onRequest({
  region:'asia-east1', minInstances:0, maxInstances:2, memory:'256MiB', timeoutSeconds:15, secrets:[owner]
}, async (req,res) => {
  res.set('Cache-Control','no-store');
  if (req.get('origin') !== origin) return res.sendStatus(403);
  res.set('Access-Control-Allow-Origin',origin);
  res.set('Vary','Origin');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods','POST, OPTIONS');
    res.set('Access-Control-Allow-Headers','content-type, authorization');
    return res.sendStatus(204);
  }
  if (req.method !== 'POST') return res.sendStatus(405);
  if (!req.is('application/json')) return res.sendStatus(415);
  if (req.rawBody?.length > 4096) return res.sendStatus(413);
  try {
    const player = await verifyLineToken(req.get('authorization')?.replace(/^Bearer /,''),channel);
    if (!player) return res.status(401).json({error:'line-auth-required'});
    const input = req.body ?? {};
    const db = getFirestore();
    const rows = db.collection('twigNamedActivity');
    if (input.action === 'recent') {
      if (!isOwner(player,owner.value())) return res.status(403).json({error:'store-owner-only'});
      const now = Date.now();
      const snapshot = await rows.where('at','>=',now-windowMs).orderBy('at','desc').get();
      return res.json({items:recentActivity(snapshot.docs.map(doc=>doc.data()),now)});
    }
    const ref = rows.doc(player.key);
    const result = await db.runTransaction(async tx => {
      const previous = (await tx.get(ref)).data();
      const decision = changeActivity(previous,player,input,Date.now());
      if (decision.remove) tx.delete(ref);
      if (decision.data) tx.set(ref,decision.data);
      return decision;
    });
    return res.status(result.status ?? 200).json(result.body);
  } catch {
    return res.status(503).json({error:'activity-unavailable'});
  }
});
