(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const canvas = $('world');
  const ctx = canvas.getContext('2d',{alpha:false});
  const groundLayer = document.createElement('canvas');
  const groundContext = groundLayer.getContext('2d');
  const params = new URLSearchParams(location.search);
  const preview = params.get('preview') === '1';
  const fmt = number => number.toLocaleString('zh-TW');
  const random = (min,max) => min + Math.random() * (max - min);
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const woodland = ['林間空地','潮濕小徑','石頭溪畔','蕨葉林地','樹影深處','老樹旁邊'];
  const symbols = {wood:'✣',shell:'◒',stone:'◆',leaf:'❧',cone:'✺',chime:'⟡',pebble:'◇',space:'☾',star:'✦',glass:'✧'};
  const settings = TwigSettings;
  let config,state,scene,width,height,weather='微風',weatherIndex=0;
  let objects=[], particles=[], groundCount=0, groundDirty=true, lastFrame=0, lastDraw=0, fieldTop=0,fieldBottom=0;
  let hintTimer, storageFailed=false, previousFocus, pointer, initialized=false, musicRevision=0, musicArmed=false;
  const line=TwigLine;
  const cloud=TwigCloud.create({
    status:message=>{const label=$('cloudStatus');if(label)label.textContent=message;},
    switchProfile: (cached,adopt)=>{
      if(!adopt) {
        state=TwigState.clean(cached??{},config);
        TwigState.unlock(state,config);
        TwigAudio.stop();musicRevision++;musicArmed=state.music;
        enter(state.scene);
      }
      save();
    },
    merge: applyCloud
  });
  function applyCloud(remote) {
    const incoming=TwigState.clean(remote,config);
    const oldWoodland=state.woodland;
    TwigState.merge(state,incoming);
    if(scene.id==='forest'&&oldWoodland!==state.woodland)fit();
    if(cloud.acceptPreference('music',remote.prefs?.music)) {
      state.music=remote.prefs.music.value;
      musicRevision++;musicArmed=state.music&&!TwigAudio.running();
      if(!state.music)TwigAudio.stop();
      else if(TwigAudio.running())TwigAudio.music(scene.track,config.musicVolume);
    }
    if(cloud.acceptPreference('fx',remote.prefs?.fx))state.fx=remote.prefs.fx.value;
    const entered=remote.prefs?.scene?.value;
    if(state.unlocked.includes(entered) && cloud.acceptPreference('scene',remote.prefs.scene) && state.scene!==entered) enter(entered);
    const previous=state.unlocked.length;
    const now=Date.now();
    const earned=TwigState.unlock(state,config,now);
    for(const id of state.unlocked.slice(previous))state.events['scene-'+id]??=now;
    if(earned.length||state.unlocked.length>previous)cloud.add('details',state);
    update();save();
  }

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    if (className) element.className = className;
    return element;
  }
  function button(value, action, className='card') {
    const element = node('button',value,className);
    element.type='button';
    element.onclick=action;
    return element;
  }
  function note(message, duration = 4000) {
    $('hint').textContent=message;
    $('hint').classList.add('show');
    clearTimeout(hintTimer);
    hintTimer=setTimeout(()=>$('hint').classList.remove('show'),duration);
  }
  function refreshStoredProgress() {
    if (preview) return;
    const stored=cloud.loadShared();
    if (!stored || stored.format!=='pick-twigs-save' || stored.version!==1) return;
    TwigState.merge(state,TwigState.clean(stored,config));
  }
  function save() {
    if (preview || !initialized) return;
    refreshStoredProgress();
    if (!cloud.store(state)) {
      if (!storageFailed) note('瀏覽器無法儲存紀錄，可從「⋯」下載備份。');
      storageFailed=true;
    }
  }
  function update() {
    $('title').textContent=config.gameTitle;
    $('subtitle').textContent=config.gameSubtitle;
    $('count').textContent=fmt(state.total);
    $('unit').textContent='累積撿拾 · '+scene.object;
    $('ground').textContent='地上還有 '+fmt(groundCount)+' 個'+scene.object;
    const place=scene.id==='forest' && scene.place==='林間空地' ? woodland[state.woodland%6] : scene.place;
    $('place').textContent=[scene.name,place,weather].filter(Boolean).join(' · ');
    for (const [id, label] of [['music','♫ 音樂'],['fx','◖ 音效']]) {
      const playing=id==='music' && state.music && !TwigAudio.running();
      $(id).textContent=label+(state[id]?(playing?'待啟動':'開'):'關');
      $(id).classList.toggle('active',state[id]);
      $(id).setAttribute('aria-pressed',String(state[id]));
    }
  }
  function fit() {
    const rect=canvas.getBoundingClientRect();
    width=Math.max(1,rect.width);height=Math.max(1,rect.height);
    const top=$('place').getBoundingClientRect().bottom;
    const bottom=$('count').getBoundingClientRect().top;
    const nextTop=Math.min(height*.48,Math.max(height*.17,top+17));
    const nextBottom=Math.max(nextTop+28,Math.min(height*.82,bottom-20));
    const oldTop=fieldTop,oldBottom=fieldBottom;
    fieldTop=nextTop;fieldBottom=nextBottom;
    const ratio=Math.min(devicePixelRatio||1,1.75);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    groundLayer.width=canvas.width;groundLayer.height=canvas.height;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    groundContext.setTransform(ratio,0,0,ratio,0,0);
    groundDirty=true;
    for(const object of objects) {
      object.x=object.u*width;
      object.y=fieldTop+clamp((object.y-oldTop)/Math.max(1,oldBottom-oldTop),0,1)*(fieldBottom-fieldTop);
    }
    if (scene) TwigArt.backdrop(width,height,scene,state.woodland);
  }
  function addObject() {
    const u=random(.085,.915);
    objects.push({u,x:u*width,y:random(fieldTop,fieldBottom),angle:random(-Math.PI,Math.PI),
      size:scene.size*random(.74,1.19), variant:Math.floor(random(0,4)), life:1});
    groundCount++;
    groundDirty=true;
  }
  function spawn(now=Date.now()) {
    const limit=scene.maxGround ?? config.maxGround;
    const interval=(scene.spawnSeconds ?? config.spawnSeconds)*1000;
    const entry=state.ground[scene.id];
    const elapsed=clamp(now-entry.at,0,8*3600000);
    const steps=Math.floor(elapsed/interval);
    const add=Math.min(limit-groundCount,steps);
    if (steps) {
      for(let i=0;i<add;i++) addObject();
      entry.at=now-(elapsed%interval);
    }
    if (groundCount===limit) entry.at=now;
    entry.count=groundCount;
    return add;
  }
  function enter(id) {
    scene=config.scenes.find(value=>value.id===id) ?? config.scenes[0];
    state.scene=scene.id;
    objects=[];particles=[];groundCount=0;
    weather='微風';weatherIndex=0;
    const max=scene.maxGround??config.maxGround;
    state.ground[id]??={count:Math.min(max,18),at:Date.now()};
    update();fit();
    const existing=Math.min(max,state.ground[id].count);
    for(let i=0;i<existing;i++) addObject();
    spawn();
    if(state.music && TwigAudio.running()) TwigAudio.music(scene.track,config.musicVolume);
    update();
  }
  async function activateAudio(withEffect=false) {
    if (!state.music && !(withEffect && state.fx)) return;
    const revision=musicRevision, sound=scene.sound;
    musicArmed=false;
    const active=await TwigAudio.resume();
    if(document.hidden || revision!==musicRevision) return;
    if(active) {
      if(state.music) TwigAudio.music(scene.track,config.musicVolume);
      if(withEffect && state.fx) TwigAudio.pick(sound,config.fxVolume);
    }
    update();
    return active;
  }
  function pickup(object,x,y) {
    object.picked=true;groundCount--;groundDirty=true;
    state.ground[scene.id].count=groundCount;
    const [drift,lift]=TwigArt.motion[scene.shape];
    object.vx=random(-drift,drift);
    object.vy=lift;
    object.spin=random(-1,1);
    if (!reducedMotion.matches) {
      for(let i=0;i<3;i++) particles.push({x,y,vx:random(-1.2,1.2),vy:random(-1.45,-.3),life:1});
      if(particles.length>60) particles.splice(0,particles.length-60);
    }
    if(preview) state.total++;
    else {
      refreshStoredProgress();
      state.total++;
      state.progress[scene.id]++;
      if(scene.id==='forest') state.woodlandPicks++;
      cloud.add('pick',state,scene.id);
      const previously=state.unlocked.length;
      const now=Date.now();
      const earned=TwigState.unlock(state,config,now);
      if(state.total===1) state.events['first-pick']??=now;
      for(const id of state.unlocked.slice(previously))state.events['scene-'+id]??=now;
      if(earned.length||state.unlocked.length>previously||state.total===1)cloud.add('details',state);
      if(earned.length) {
        const latest=earned[earned.length-1];
        const reward='收藏冊新增 · '+earned.map(item=>item.item).join('、');
        note([latest.description||latest.title,reward].join('\n'),5700);
      }
      else if(state.unlocked.length>previously) note('場景已解鎖 · '+config.scenes.find(item=>item.id===state.unlocked[state.unlocked.length-1]).name);
      else if(state.total===1) note('拾起了第一個'+scene.object+'。');
      else if(state.total%50===0 && scene.message) note(scene.message);
      else if(scene.id==='forest' && state.woodlandPicks===12) note('林間小路已開放，可從「場景」前往下一片林地。');
      save();
    }
    update();
    void activateAudio(true);
  }
  function hit(x,y) {
    let best,bestScore=Infinity;
    for(let i=objects.length-1;i>=0;i--) {
      const object=objects[i];
      if(object.picked) continue;
      const dx=x-object.x,dy=y-object.y,c=Math.cos(object.angle),s=Math.sin(object.angle);
      const u=dx*c+dy*s,v=-dx*s+dy*c;
      const long=['wood','leaf','chime'].includes(scene.shape);
      const score=Math.hypot(u/(object.size*.53+8),v/(object.size*(long?.20:.36)+10));
      if(score<=1 && score<bestScore) { best=object;bestScore=score; }
    }
    return best;
  }
  canvas.addEventListener('pointerdown',event=>{
    if(!initialized || !event.isPrimary || event.button!==0) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  canvas.addEventListener('pointercancel',()=>{pointer=null;});
  canvas.addEventListener('pointerup',event=>{
    if(!pointer || pointer.id!==event.pointerId) return;
    const start=pointer;pointer=null;
    if(Math.hypot(event.clientX-start.x,event.clientY-start.y)>14) return;
    const object=hit(event.clientX,event.clientY);
    if(object) pickup(object,event.clientX,event.clientY);
    else if(state.music && !TwigAudio.running()) void activateAudio();
  });
  canvas.addEventListener('keydown',event=>{
    if(!initialized || ![' ','Enter'].includes(event.key) || event.repeat) return;
    event.preventDefault();
    const object=objects.find(item=>!item.picked);
    if(object) pickup(object,object.x,object.y);
  });
  $('music').onclick=async()=>{
    if(!initialized) return;
    musicRevision++;
    // A saved preference is armed until the first interaction after reopening.
    state.music=musicArmed || !state.music;
    musicArmed=false;
    if(!state.music) TwigAudio.stop();
    if(!preview) cloud.add('pref',state,'music');
    update();save();
    if(state.music) {
      if(await activateAudio()) {
        if(state.music && scene.music) note('正在播放 · '+scene.music);
      } else if(state.music) note('音樂仍待啟動，可點一下撿拾區並確認媒體音量。');
    }
  };
  $('fx').onclick=()=>{
    if(!initialized) return;
    state.fx=!state.fx;
    if(!preview) cloud.add('pref',state,'fx');
    update();save();
    if(state.fx) void activateAudio(true);
  };
  function close() {
    $('modal').classList.remove('open');
    previousFocus?.focus();
  }
  function dialog(title,content) {
    if (!$('modal').classList.contains('open')) previousFocus=document.activeElement;
    const heading=node('h2',title);heading.id='modalTitle';
    const dismiss=button('回到遊戲',close,'close');
    $('modalBox').replaceChildren(heading,...content,dismiss);
    $('modalBox').scrollTop=0;
    $('modal').classList.add('open');
    dismiss.focus({preventScroll:true});
  }
  $('modal').onclick=event=>{if(event.target===$('modal')) close();};
  document.addEventListener('keydown',event=>{
    if(!$('modal').classList.contains('open')) return;
    if(event.key==='Escape') close();
    if(event.key!=='Tab') return;
    const focusable=[...$('modalBox').querySelectorAll('button:not(:disabled),input:not([hidden])')];
    const first=focusable[0],last=focusable[focusable.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  });
  $('scenes').onclick=()=>{
    if(!initialized) return;
    const cards=node('div',undefined,'grid');
    for (const value of config.scenes) {
      const unlocked=preview||state.unlocked.includes(value.id);
      const card=button(undefined,()=>{enter(value.id);if(!preview)cloud.add('pref',state,'scene');save();close();if(value.message) note(value.message);void activateAudio();});
      card.dataset.scene=value.id;
      card.disabled=!unlocked;
      if(value.id===scene.id) card.setAttribute('aria-current','true');
      card.append(node('span',symbols[value.shape]),node('strong',value.name),
        node('small',value.id===scene.id?'目前場景':unlocked?value.object:'累計 '+fmt(value.unlock)+' 次解鎖'));
      cards.append(card);
    }
    const content=[cards];
    if(scene.id==='forest' && !preview) {
      const trail=button(state.woodlandPicks>=12?'走到下一片林地':'林間小路 · 還差 '+(12-state.woodlandPicks)+' 根',()=>{
        state.woodland++;state.woodlandPicks=0;
        state.events['forest-path-'+state.woodland]=Date.now();
        cloud.add('details',state);
        enter('forest');save();close();note('這裡也有樹枝。');
      });
      trail.disabled=state.woodlandPicks<12;
      content.push(trail);
    }
    dialog('場景',content);
  };
  $('collection').onclick=()=>{
    if(!initialized) return;
    const listing=node('div');
    const items=[...config.milestones,...Object.entries(state.earned)
      .filter(([id])=>!config.milestones.some(item=>item.id===id))
      .map(([id,item])=>({...item,id}))].sort((a,b)=>a.at-b.at);
    for(const milestone of items) {
      const award=state.earned[milestone.id], details=award||milestone;
      const row=node('div',undefined,'achievement'+(award?'':' locked'));
      const copy=node('div');
      copy.append(node('strong',details.item),node('p',details.title+' · '+fmt(details.at)+' 次'),
        node('p',award?details.description:'尚未獲得'+(details.description?' · '+details.description:'')));
      if(award && !preview) {
        if(award.earnedAt)copy.append(node('p','收藏於 '+new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei'}).format(award.earnedAt)));
        copy.append(button('紀念卡與分享',()=>achievement(award),'share-chip'));
      }
      row.append(node('div',award?'✧':'○','symbol'),copy);listing.append(row);
    }
    dialog('收藏冊',[node('p','已收藏 '+fmt(Object.keys(state.earned).length)+' 件'),listing]);
  };
  function achievement(award) {
    const item={reward:award.item,title:award.title,world:scene.name,total:fmt(state.total)};
    const status=node('p');status.setAttribute('role','status');
    const details=node('div',undefined,'achievement-card');
    details.append(node('span','✦'),node('strong',item.reward),node('p',item.title),
      node('p',item.world+' · 累積 '+item.total+' 次'));
    const actions=node('div',undefined,'grid');
    actions.append(button('下載紀念卡',()=>line.card(item,scene)));
    const clipboard=async()=>{
      if(await line.copy(item)){status.textContent='分享文字已複製。';return;}
      const manual=node('textarea');
      manual.value=line.shareBody(item);manual.readOnly=true;manual.setAttribute('aria-label','分享文字');
      status.replaceChildren(manual);manual.focus();manual.select();
    };
    actions.append(button('分享給 LINE 好友',async()=>{
      try {
        const sent=await line.share(item);
        if(sent===null){await clipboard();return;}
        status.textContent=sent?'已分享。':'';
      } catch {await clipboard();}
    }));
    actions.append(button('開啟專屬空間對話',()=>{location.href=line.officialUrl(item);}));
    actions.append(button('複製分享文字',clipboard));
    dialog('收藏紀念卡',[details,actions,status,button('返回收藏冊',()=>$('collection').click(),'share-chip')]);
  }
  $('backup').onclick=()=>{
    if(!initialized) return;
    const help=node('p',cloud.enabled
      ? '連結 LINE 後，同一帳號可跨裝置接續。離線時會先保留本機進度，連線後再同步。'
      : '目前使用本機紀錄。LINE 和 Safari 可能各自保存，清除網站資料或換裝置前可下載備份。');
    if (preview) { dialog('草稿試玩',[node('p','試玩區獨立運作，正式遊玩紀錄可從客人入口備份。')]);return; }
    const status=node('p',storageFailed?'目前瀏覽器儲存失敗。':'');
    status.setAttribute('role','status');
    const cloudLabel=node('p',cloud.status());cloudLabel.id='cloudStatus';cloudLabel.setAttribute('role','status');
    const lineActions=node('div',undefined,'grid');
    if(line.liffUrl && !line.canClose())lineActions.append(button('使用 LINE 開啟遊戲',()=>{location.href=line.liffUrl;}));
    if(cloud.enabled)lineActions.append(button('連結 LINE／同步紀錄',()=>{void cloud.flush({manual:true});}));
    const exit=button(line.canClose()?'返回 LINE':'關閉指引',async()=>{
      if(!line.canClose()){status.textContent='請使用瀏覽器的返回鍵或關閉分頁。';return;}
      save();cloud.seal();
      await Promise.race([cloud.flush({exit:true}),new Promise(resolve=>setTimeout(resolve,800))]);
      if(!line.close())status.textContent='請點 LINE 視窗上方的關閉按鈕。';
    });
    if(line.liffUrl)lineActions.append(exit);
    const input=node('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
    const actions=node('div',undefined,'grid');
    actions.append(button('下載遊玩紀錄',()=>{
      refreshStoredProgress();settings.download('pick-twigs-save.json',state);status.textContent='遊玩紀錄已匯出。';
    }),button('匯入遊玩紀錄',()=>input.click()));
    input.onchange=async()=>{
      try {
        const source=await settings.readFile(input.files[0]);
        refreshStoredProgress();
        TwigState.importSave(source,state,config);
        cloud.add('import',state);
        for(const field of ['music','fx','scene'])cloud.add('pref',state,field);
        if(!state.music) {musicRevision++;TwigAudio.stop();}
        musicArmed=state.music && !TwigAudio.running();
        enter(state.scene);save();
        status.textContent='備份已合併，累積總數採用較高的紀錄。';
      } catch(error){status.textContent=error.message;}
      finally{input.value='';}
    };
    dialog('遊玩紀錄與備份',[help,cloudLabel,lineActions,actions,input,status]);
  };
  function draw(now) {
    requestAnimationFrame(draw);
    if(document.hidden || now-lastDraw<31) return;
    const time=reducedMotion.matches?0:now;
    const dt=clamp((now-lastFrame)/16.7,0,2.5);
    lastFrame=now;lastDraw=now;
    const nextWeather=Math.floor(now/47000);
    if(nextWeather!==weatherIndex) {
      const options=scene.tone==='garden'?['微風','細雨','薄霧']:scene.tone==='snow'?['微風','飄雪','薄霧']:
        ['moon','stars','cosmos'].includes(scene.tone)?['靜謐','微光','星影']:['微風','晴朗','薄霧'];
      weatherIndex=nextWeather;weather=options[nextWeather%options.length];update();
    }
    TwigArt.atmosphere(ctx,width,height,time,scene.tone,weather);
    if(groundDirty) {
      groundContext.clearRect(0,0,width,height);
      for(const item of objects) {
        if(!item.picked) TwigArt.object(groundContext,item,scene.shape);
      }
      groundDirty=false;
    }
    ctx.drawImage(groundLayer,0,0,width,height);
    const [,,gravity,spin]=TwigArt.motion[scene.shape];
    for(let i=0;i<objects.length;i++) {
      const item=objects[i];
      if(!item.picked)continue;
      item.life-=dt*(reducedMotion.matches?1:.052);
      if(item.life<=0){objects.splice(i--,1);continue;}
      item.x+=item.vx*dt;item.y+=item.vy*dt;item.vy+=gravity*dt;item.angle+=item.spin*spin*dt;
      TwigArt.object(ctx,item,scene.shape);
    }
    for(let i=particles.length-1;i>=0;i--) {
      const part=particles[i];
      part.life-=dt*.05;
      if(part.life<=0){particles.splice(i,1);continue;}
      part.x+=part.vx*dt;part.y+=part.vy*dt;part.vy+=dt*.04;
      ctx.fillStyle='rgba(248,230,190,'+part.life+')';ctx.fillRect(part.x,part.y,2,2);
    }
  }
  function boot(nextConfig, initial) {
    config=nextConfig;
    state=preview?TwigState.clean({},config):cloud.initial(config);
    if(!preview) {state.visits++;TwigState.unlock(state,config);}
    initialized=true;
    musicArmed=state.music;
    $('previewFlag').hidden=!preview;
    enter(initial||state.scene);
    save();
    if(!preview)cloud.start();
    requestAnimationFrame(draw);
    setInterval(()=>{
      if(document.hidden)return;
      if(spawn()>0){update();save();}
    },1000);
  }
  addEventListener('resize',()=>{if(initialized)fit();});
  addEventListener('pagehide',()=>{if(!initialized||preview)return;save();cloud.seal();if(cloud.enabled)void cloud.flush({exit:true});});
  addEventListener('storage',event=>{
    if(!initialized || preview || event.key!==cloud.localKey()) return;
    refreshStoredProgress();update();
  });
  document.addEventListener('visibilitychange',()=>{
    if(!initialized)return;
    if(document.hidden){save();musicRevision++;TwigAudio.pause();if(!preview&&cloud.enabled){cloud.seal();void cloud.flush({exit:true});}return;}
    refreshStoredProgress();spawn();update();save();
    if(state.music) void activateAudio();
    if(!preview)cloud.schedule();
  });
  window.addEventListener('message',event=>{
    if(!preview || event.source!==parent || event.origin!==location.origin || event.data?.type!=='twig-preview')return;
    const next=settings.normalize(event.data.config);
    const sceneId=settings.tokens.includes(event.data.scene)?event.data.scene:'forest';
    if(!initialized){boot(next,sceneId);return;}
    const oldScene=scene;
    const updated=next.scenes.find(item=>item.id===sceneId);
    config=next;
    if(sceneId!==oldScene.id || JSON.stringify(oldScene)!==JSON.stringify(updated)) enter(sceneId);
    else {scene=updated;update();}
  });
  if(preview && parent!==window) parent.postMessage({type:'twig-preview-ready'},location.origin);
  else settings.published().catch(()=>settings.normalize()).then(current=>boot(current,preview?
    settings.tokens[Number(params.get('scene'))] || 'forest':undefined));
})();
