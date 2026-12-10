const scenes = ['forest','coast','mountain','garden','snow','sky','desert','moon','stars','cosmos'];
const MAX_COUNT = 1e12;
const writerPattern = /^[a-f0-9]{32}$/;
const docKey = /^(?:m-[0-9]{1,16}|custom-[0-9a-z-]{1,42}|scene-[a-z]{1,12}|forest-path-[0-9]{1,12}|first-pick)$/;
const count = value => Number.isSafeInteger(value) && value >= 0 ? Math.min(value,MAX_COUNT) : 0;
const time = (value, now) => Number.isSafeInteger(value) && value > 0 ? Math.min(value,now) : 0;
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const copy = (value,n) => typeof value === 'string' ? value.slice(0,n) : '';
function counts(raw) {
  return Object.fromEntries(scenes.map(scene=>[scene,count(raw?.[scene])]));
}
function entries(raw, max) {
  return Object.entries(object(raw)).filter(([key])=>docKey.test(key)).slice(0,max);
}
function oldest(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  return Math.min(existing,incoming);
}
function batch(raw, now) {
  const input = object(raw);
  if (!writerPattern.test(input.id) || !count(input.rev)) return null;
  const details = object(input.details);
  return {
    id:input.id, rev:count(input.rev), picks:counts(input.picks),
    legacy:input.legacy ? {total:count(input.legacy.total), progress:counts(input.legacy.progress)} : null,
    minimum:details.minimum ? {total:count(details.minimum.total),progress:counts(details.minimum.progress)} : null,
    trail:Array.isArray(details.trail)?details.trail.slice(0,2).map(count):[],
    unlocked:Array.isArray(details.unlocked) ? scenes.filter(s=>details.unlocked.includes(s)) : [],
    earned:Object.fromEntries(entries(details.earned,160).map(([key,v])=>{
      const reward=object(v);
      return [key,{at:count(reward.at),title:copy(reward.title,160),item:copy(reward.item,160),
        description:copy(reward.description,300),earnedAt:time(reward.earnedAt,now)}];
    })),
    events:Object.fromEntries(entries(details.events,320).map(([id,value])=>[id,time(value,now)]).filter(([,at])=>at)),
    prefs:Object.fromEntries(['music','fx','scene'].flatMap(field=>{
      const preference=object(details.prefs?.[field]);
      const valid=field==='scene' ? scenes.includes(preference.value) : typeof preference.value==='boolean';
      const at=time(preference.at,now);
      return valid && at ? [[field,{value:preference.value,at}]] : [];
    }))
  };
}
function project(data = {}) {
  return {
    total:count(count(data.floor)+count(data.picked)),
    progress:Object.fromEntries(scenes.map(scene=>[scene,count(count(data.progressFloor?.[scene])+count(data.progressDelta?.[scene]))])),
    woodland:count(data.trail?.[0]),woodlandPicks:count(data.trail?.[1]),
    unlocked:data.unlocked??['forest'],earned:data.earned??{},events:data.events??{},prefs:data.prefs??{}
  };
}
function mergeBatch(current,batch,previous) {
  if (previous && previous.rev >= batch.rev) return null;
  const next = {
    floor:count(current.floor),picked:count(current.picked),
    progressFloor:counts(current.progressFloor),progressDelta:counts(current.progressDelta),
    trail:[count(current.trail?.[0]),count(current.trail?.[1])],
    unlocked:[...new Set(['forest',...(current.unlocked??[]),...batch.unlocked])],
    earned:{...current.earned},events:{...current.events},prefs:{...current.prefs}
  };
  if(batch.trail.length===2 && (batch.trail[0]>next.trail[0] ||
    (batch.trail[0]===next.trail[0] && batch.trail[1]>next.trail[1]))) next.trail=batch.trail;
  const cursor={rev:batch.rev,picks:counts(previous?.picks)};
  for (const scene of scenes) {
    const change=Math.max(0,batch.picks[scene]-cursor.picks[scene]);
    cursor.picks[scene]+=change;
    next.picked=count(next.picked+change);
    next.progressDelta[scene]=count(next.progressDelta[scene]+change);
    next.progressFloor[scene]=Math.max(next.progressFloor[scene],batch.legacy?.progress[scene]??0,
      (batch.minimum?.progress[scene]??0)-next.progressDelta[scene]);
  }
  next.floor=Math.max(next.floor,batch.legacy?.total??0,(batch.minimum?.total??0)-next.picked);
  for (const [id,reward] of Object.entries(batch.earned)) {
    const saved=next.earned[id];
    if (saved || Object.keys(next.earned).length<160) {
      next.earned[id]={...(saved??reward),earnedAt:oldest(saved?.earnedAt,reward.earnedAt)};
    }
  }
  for (const [id,at] of Object.entries(batch.events)) {
    if (next.events[id] || Object.keys(next.events).length<320) next.events[id]=oldest(next.events[id],at);
  }
  for (const [field,pref] of Object.entries(batch.prefs)) {
    if ((next.prefs[field]?.at??0)<pref.at) next.prefs[field]=pref;
  }
  return {data:next,cursor};
}
module.exports = {scenes,batch,project,mergeBatch};
