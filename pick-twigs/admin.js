(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const rootFields=[...document.querySelectorAll('[data-root]')];
  const sceneFields=[...document.querySelectorAll('[data-scene]')];
  const colors=[...document.querySelectorAll('[data-color]')];
  const settings=TwigSettings;
  const draftKey='slow_pick_admin_draft_v6', historyKey='slow_pick_admin_history_v6';
  const shapeNames=['樹枝','貝殼','小石頭','落葉','松果','光羽','彩色礫石','月岩','星塵','微光碎片'];
  const soundNames=['木頭','貝殼','石頭','乾葉','松果','柔鈴','礫石','低鳴','晶鈴','玻璃'];
  let draft, live, selected=0, ready=false, dirty=false, prepared, previewTimer, music=false;
  let history=read(historyKey);
  if(!Array.isArray(history)) history=[];
  function read(key) {
    try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
  }
  function status(message,error=false) {
    $('status').textContent=message;
    $('status').classList.toggle('error',error);
  }
  function displayPublished() {
    $('published').textContent=live?'正式版 v'+live.version+(live.releasedAt?' · '+live.releasedAt:''):'目前無法讀取正式版';
  }
  function fillOptions(field,entries) {
    field.replaceChildren(...entries.map(([value,label])=>new Option(label,value)));
  }
  const options=(key,label)=>TwigDefaults.scenes.map((scene,index)=>[scene[key],label(scene,index)]);
  fillOptions(document.querySelector('[data-scene=shape]'),options('shape',(_,i)=>shapeNames[i]));
  fillOptions(document.querySelector('[data-scene=sound]'),options('sound',(_,i)=>soundNames[i]));
  fillOptions(document.querySelector('[data-scene=track]'),options('track',scene=>scene.music));
  fillOptions(document.querySelector('[data-scene=tone]'),options('tone',scene=>scene.name));
  function setValue(field,value) {
    if(field.type==='checkbox')field.checked=!!value;
    else field.value=value??'';
  }
  function value(field) {
    if(field.type==='checkbox')return field.checked;
    if(['number','range'].includes(field.type))return field.value===''?null:Number(field.value);
    return field.value;
  }
  function fillScene() {
    const scene=draft.scenes[selected];
    sceneFields.forEach(field=>setValue(field,scene[field.dataset.scene]));
    document.querySelector('[data-scene=unlock]').readOnly=selected===0;
    $('customPalette').checked=scene.palette.length===3;
    colors.forEach((field,i)=>{
      field.disabled=!$('customPalette').checked;
      field.value=(scene.palette.length?scene.palette:settings.palettes[scene.tone])[i];
    });
  }
  function rewardCards() {
    $('milestones').replaceChildren(...draft.milestones.map((milestone,index)=>{
      const detail=document.createElement('details');detail.className='reward';
      const heading=document.createElement('summary');
      heading.textContent=milestone.at.toLocaleString('zh-TW')+' · '+milestone.item;
      detail.append(heading);
      const body=document.createElement('div');body.className='reward-body';
      for(const [key,name] of [['at','解鎖次數'],['title','里程碑名稱'],['item','收藏品名稱'],['description','說明']]){
        const label=document.createElement('label');label.textContent=name;
        const field=document.createElement('input');
        field.type=key==='at'?'number':'text';
        if(key==='at')field.min='1';else field.maxLength=key==='description'?300:80;
        setValue(field,milestone[key]);
        field.oninput=()=>{
          milestone[key]=value(field);
          heading.textContent=(milestone.at?.toLocaleString('zh-TW')||'未設定')+' · '+milestone.item;
          change();
        };
        label.append(field);body.append(label);
      }
      const remove=document.createElement('button');remove.type='button';remove.textContent='移除這項設定';
      remove.onclick=()=>{if(confirm('要從草稿移除「'+milestone.item+'」嗎？')){draft.milestones.splice(index,1);rewardCards();change();}};
      body.append(remove);detail.append(body);return detail;
    }));
  }
  function historyList() {
    $('history').replaceChildren(...history.map(item=>{
      const li=document.createElement('li');
      li.textContent='v'+item.version+' · '+new Date(item.at).toLocaleString('zh-TW')+' · 已產生設定';
      return li;
    }));
    if(!history.length){const li=document.createElement('li');li.textContent='目前沒有紀錄';$('history').append(li);}
  }
  function sendPreview() {
    if(ready && draft) $('preview').contentWindow.postMessage({type:'twig-preview',scene:draft.scenes[selected].id,config:settings.normalize(draft)},location.origin);
  }
  addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==$('preview').contentWindow||event.data?.type!=='twig-preview-ready')return;
    ready=true;sendPreview();
  });
  function fill() {
    rootFields.forEach(field=>setValue(field,draft[field.dataset.root]));
    fillOptions($('scenes'),draft.scenes.map((scene,index)=>[index,scene.name]));
    $('scenes').value=selected;
    $('musicLevel').value=draft.musicVolume+'%';
    $('fxLevel').value=draft.fxVolume+'%';
    fillScene();rewardCards();sendPreview();
  }
  function change() {
    dirty=true;
    prepared=undefined;
    $('downloadRelease').disabled=true;$('copyRelease').disabled=true;$('releaseText').hidden=true;
    clearTimeout(previewTimer);
    previewTimer=setTimeout(sendPreview,100);
  }
  function saveDraft(show=true) {
    if(!draft)return;
    try{localStorage.setItem(draftKey,JSON.stringify(draft));dirty=false;if(show)status('草稿已儲存。');}
    catch{if(show)status('這台裝置無法儲存草稿，請下載設定備份。',true);}
  }
  function valid() {
    const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
    if(!draft.gameTitle.trim() || !integer(draft.spawnSeconds,1,600) || !integer(draft.maxGround,1,400)) {
      throw Error('請填好遊戲名稱、預設生成秒數和堆積上限。');
    }
    for(const scene of draft.scenes){
      if(!scene.name.trim()||!scene.object.trim()||!integer(scene.unlock,scene.id==='forest'?0:1,Number.MAX_SAFE_INTEGER)
        ||!integer(scene.size,18,72)||(scene.spawnSeconds!==null&&!integer(scene.spawnSeconds,1,600))
        ||(scene.maxGround!==null&&!integer(scene.maxGround,1,400))) throw Error('請檢查「'+scene.name+'」的名稱、門檻、尺寸與生成設定。');
    }
    for(const milestone of draft.milestones){
      if(!integer(milestone.at,1,Number.MAX_SAFE_INTEGER)||!milestone.title.trim()||!milestone.item.trim()) {
        throw Error('每項里程碑需填妥正整數門檻、名稱和收藏品。');
      }
    }
    return settings.normalize(draft);
  }
  rootFields.forEach(field=>field.oninput=()=>{
    if(!draft)return;
    draft[field.dataset.root]=value(field);
    $('musicLevel').value=draft.musicVolume+'%';$('fxLevel').value=draft.fxVolume+'%';change();
  });
  sceneFields.forEach(field=>field.oninput=()=>{
    if(!draft)return;
    const scene=draft.scenes[selected];const key=field.dataset.scene;
    scene[key]=value(field);
    if(key==='name')$('scenes').options[selected].textContent=scene.name;
    if(key==='tone'&&!scene.palette.length)fillScene();
    if(key==='track'){
      scene.music=TwigDefaults.scenes.find(value=>value.id===scene.track).music;
      document.querySelector('[data-scene=music]').value=scene.music;
      if(music){TwigAudio.stop();music=false;$('testMusic').textContent='播放旋律';}
    }
    change();
  });
  $('scenes').onchange=()=>{
    selected=Number($('scenes').value);fillScene();sendPreview();
    if(music){TwigAudio.stop();music=false;$('testMusic').textContent='播放旋律';}
  };
  $('customPalette').onchange=()=>{
    draft.scenes[selected].palette=$('customPalette').checked?colors.map(field=>field.value):[];
    fillScene();change();
  };
  colors.forEach(field=>field.oninput=()=>{draft.scenes[selected].palette=colors.map(input=>input.value);change();});
  $('addM').onclick=()=>{
    if(draft.milestones.length>=120){status('目前最多可設定 120 項里程碑。',true);return;}
    const id='custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
    draft.milestones.push({id,at:Math.max(0,...draft.milestones.map(item=>item.at||0))+100,title:'新的紀念日',item:'新的收藏品',description:''});
    rewardCards();$('milestones').lastElementChild.open=true;change();
  };
  $('sortM').onclick=()=>{draft.milestones.sort((a,b)=>a.at-b.at);rewardCards();change();};
  $('testMusic').onclick=async()=>{
    if(music){TwigAudio.stop();music=false;$('testMusic').textContent='播放旋律';return;}
    if(!await TwigAudio.resume()){$('audioStatus').textContent='音訊待啟動，請確認媒體音量後再試。';return;}
    TwigAudio.music(draft.scenes[selected].track,draft.musicVolume);
    music=true;$('testMusic').textContent='停止試聽';$('audioStatus').textContent='旋律試聽中，可同時點「試聽撿拾聲」比較音量。';
  };
  $('testSound').onclick=async()=>{
    if(await TwigAudio.resume())TwigAudio.pick(draft.scenes[selected].sound,draft.fxVolume);
    else $('audioStatus').textContent='音訊待啟動，請確認媒體音量後再試。';
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){TwigAudio.pause();music=false;$('testMusic').textContent='播放旋律';}
  });
  $('saveDraft').onclick=()=>saveDraft();
  $('download').onclick=()=>{
    settings.download('pick-twigs-settings-backup.json',{format:'pick-twigs-settings',draft});
    status('設定備份已下載。');
  };
  $('restore').onclick=()=>$('restoreFile').click();
  $('restoreFile').onchange=async()=>{
    try{
      const file=await settings.readFile($('restoreFile').files[0]);
      const next=settings.normalize(file.format==='pick-twigs-settings'?file.draft:file);
      draft=next;selected=0;fill();change();saveDraft(false);status('備份已還原為草稿。');
    }catch(error){status(error.message,true);}
    finally{$('restoreFile').value='';}
  };
  $('reload').onclick=async()=>{
    if(!confirm('要用正式版設定取代這台裝置的草稿嗎？'))return;
    try{
      live=await settings.published();draft=structuredCopy(live);selected=0;fill();change();saveDraft(false);displayPublished();
      status('已載入正式版 v'+live.version+'。');
    }catch(error){status(error.message,true);}
  };
  function structuredCopy(value){return JSON.parse(JSON.stringify(value));}
  $('prepare').onclick=async()=>{
    $('prepare').disabled=true;
    try{
      live=await settings.published();displayPublished();
      const data=valid();
      data.version=Math.max(live.version,draft.version,...history.map(item=>item.version))+1;
      data.releasedAt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(Date.now());
      prepared=data;
      $('releaseText').value=JSON.stringify(data,null,2)+'\n';
      $('downloadRelease').disabled=false;$('copyRelease').disabled=false;
      history.unshift({version:data.version,at:new Date().toISOString()});history=history.slice(0,20);
      try{localStorage.setItem(historyKey,JSON.stringify(history));}catch{}
      historyList();saveDraft(false);
      status('已產生 v'+data.version+'。到 GitHub 提交後才會正式發布。');
    }catch(error){status(error.message,true);}
    finally{$('prepare').disabled=false;}
  };
  $('downloadRelease').onclick=()=>{if(prepared)settings.download('config.json',prepared);};
  $('copyRelease').onclick=async()=>{
    try{await navigator.clipboard.writeText($('releaseText').value);status('已複製，可貼到 GitHub 編輯器。');}
    catch{$('releaseText').hidden=false;$('releaseText').focus();$('releaseText').select();status('已選取發布設定，可用手機的「拷貝」。');}
  };
  addEventListener('pagehide',()=>{if(dirty)saveDraft(false);});
  async function load(){
    try{live=await settings.published();}catch{}
    displayPublished();
    const stored=read(draftKey)??read('slow_pick_admin_draft_v5');
    if(stored?.scenes?.length&&stored.scenes.every(scene=>scene&&settings.tokens.includes(scene.id))) {
      draft=stored.version>=2?stored:settings.normalize(stored);
    }else draft=settings.normalize(live??TwigDefaults);
    try{fill();}
    catch{draft=settings.normalize(live??TwigDefaults);fill();}
    historyList();status(live?'可開始調整草稿。':'目前使用內建設定，正式版讀取失敗。',!live);
  }
  load();
})();
