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
  let draft, live, selected=0, ready=false, dirty=false, prepared, previewTimer, music=false, soundVariant=0;
  const localMusic=new Map();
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
  fillOptions(document.querySelector('[data-scene=atmosphere]'),Object.entries(settings.atmosphereLabels));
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
    scene.atmosphere??=TwigDefaults.scenes[selected].atmosphere;
    sceneFields.forEach(field=>setValue(field,scene[field.dataset.scene]));
    document.querySelector('[data-scene=unlock]').readOnly=selected===0;
    $('localMusic').value='';
    const personal=localMusic.get(scene.id);
    $('localTrackName').textContent=personal?personal.name+' · 僅供本機試聽':'';
    $('clearLocalMusic').hidden=!personal;
    showDuration(scene.track);
    $('customPalette').checked=scene.palette.length===3;
    colors.forEach((field,i)=>{
      field.disabled=!$('customPalette').checked;
      field.value=(scene.palette.length?scene.palette:settings.palettes[scene.tone])[i];
    });
  }
  function showDuration(track) {
    const seconds=Math.round(TwigAudio.duration(track));
    $('trackDuration').textContent='內建配樂每輪約 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒';
  }
  function switchScene(index) {
    if(music)stopPreviewMusic();
    selected=index;
    soundVariant=0;
    $('scenes').value=selected;
    fillScene();sendPreview();
  }
  function overview() {
    const milestones=settings.normalize(draft).milestones;
    $('overviewRows').replaceChildren(...draft.scenes.map((scene,index)=>{
      const row=document.createElement('tr');
      const name=document.createElement('button');
      name.type='button';name.textContent=scene.name||'未命名';
      name.onclick=()=>{switchScene(index);$('sceneEditor').scrollIntoView({block:'start'});};
      const cell=document.createElement('th');cell.scope='row';cell.append(name);row.append(cell);
      const awards=milestones.filter(item=>item.at===scene.unlock).map(item=>item.item).join('、');
      for(const value of [scene.unlock===0?'起點':scene.unlock?.toLocaleString('zh-TW')??'待填',
        scene.object,scene.musicUrl?(scene.music||'自訂音檔')+'（自訂）':scene.music,awards||'—']){
        const td=document.createElement('td');td.textContent=value;row.append(td);
      }
      return row;
    }));
  }
  function stopPreviewMusic() {TwigAudio.stop();music=false;$('testMusic').textContent='播放配樂';}
  function rewardCards() {
    $('milestones').replaceChildren(...draft.milestones.map((milestone,index)=>{
      const detail=document.createElement('details');detail.className='reward';
      const heading=document.createElement('summary');
      heading.textContent=(milestone.at?.toLocaleString('zh-TW')||'未設定')+' · '+milestone.item;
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
      const threshold=body.querySelector('input[type=number]');
      const linked=document.createElement('label');linked.textContent='與場景同時解鎖';
      const selector=document.createElement('select');
      fillOptions(selector,[['','使用獨立門檻'],...draft.scenes.slice(1).map(scene=>[scene.id,scene.name])]);
      selector.value=milestone.sceneId??'';
      threshold.readOnly=!!selector.value;
      selector.onchange=()=>{
        milestone.sceneId=selector.value;
        if(selector.value)milestone.at=draft.scenes.find(scene=>scene.id===selector.value).unlock;
        setValue(threshold,milestone.at);threshold.readOnly=!!selector.value;
        heading.textContent=(milestone.at?.toLocaleString('zh-TW')||'未設定')+' · '+milestone.item;
        change();
      };
      linked.append(selector);body.append(linked);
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
    if(ready && draft) $('preview').contentWindow.postMessage({type:'twig-preview',scene:draft.scenes[selected].id,config:settings.normalize(draft),previewMusic:localMusic.get(draft.scenes[selected].id)?.url??''},location.origin);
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
    fillScene();rewardCards();overview();sendPreview();
  }
  function change() {
    dirty=true;
    prepared=undefined;
    $('downloadRelease').disabled=true;$('copyRelease').disabled=true;$('releaseText').hidden=true;
    clearTimeout(previewTimer);
    previewTimer=setTimeout(()=>{overview();sendPreview();},100);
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
      if(scene.musicUrl?.trim()&&!settings.audioUrl(scene.musicUrl)) throw Error('「'+scene.name+'」請填可直連的音檔網址，例如 HTTPS 的 MP3。');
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
    if(key==='unlock' || key==='name'){
      for(const milestone of draft.milestones)if(milestone.sceneId===scene.id && Number.isSafeInteger(scene.unlock))milestone.at=scene.unlock;
      rewardCards();
    }
    if(key==='musicUrl'&&music)stopPreviewMusic();
    if(key==='track'){
      scene.music=TwigDefaults.scenes.find(value=>value.id===scene.track).music;
      document.querySelector('[data-scene=music]').value=scene.music;
      showDuration(scene.track);
      if(music)stopPreviewMusic();
    }
    change();
  });
  $('scenes').onchange=()=>switchScene(Number($('scenes').value));
  $('localMusic').onchange=()=>{
    const file=$('localMusic').files[0];
    if(!file)return;
    if(!file.type.startsWith('audio/')&&!/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name)){
      $('audioStatus').textContent='請選擇 MP3、M4A 等音檔。';return;
    }
    stopPreviewMusic();
    const id=draft.scenes[selected].id;
    const previous=localMusic.get(id);
    if(previous)URL.revokeObjectURL(previous.url);
    localMusic.set(id,{url:URL.createObjectURL(file),name:file.name});
    fillScene();sendPreview();
    $('audioStatus').textContent='音檔已準備好，只在這次後台試聽。';
  };
  $('clearLocalMusic').onclick=()=>{
    stopPreviewMusic();
    const id=draft.scenes[selected].id;
    URL.revokeObjectURL(localMusic.get(id).url);
    localMusic.delete(id);
    fillScene();sendPreview();
    $('audioStatus').textContent='已取消本機音檔。';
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
    if(music){stopPreviewMusic();return;}
    const scene=draft.scenes[selected];
    const custom=localMusic.get(scene.id)?.url||settings.audioUrl(scene.musicUrl);
    const external=custom?TwigAudio.music(scene.track,draft.musicVolume,custom):null;
    const active=await TwigAudio.resume();
    if(custom && !await external) {stopPreviewMusic();$('audioStatus').textContent='音檔無法播放，請檢查格式、網址或媒體音量。';return;}
    if(!custom && !active){$('audioStatus').textContent='音訊待啟動，請確認媒體音量後再試。';return;}
    if(!custom)TwigAudio.music(scene.track,draft.musicVolume);
    music=true;$('testMusic').textContent='停止試聽';
    $('audioStatus').textContent=custom?'自訂音檔試聽中。':'內建旋律試聽中。';
  };
  $('testSound').onclick=async()=>{
    if(await TwigAudio.resume()){
      TwigAudio.pick(draft.scenes[selected].sound,draft.fxVolume,soundVariant);
      $('audioStatus').textContent='正在試聽撿拾聲 '+(soundVariant+1)+'／10。';
      soundVariant=(soundVariant+1)%10;
    }
    else $('audioStatus').textContent='音訊待啟動，請確認媒體音量後再試。';
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){TwigAudio.pause();music=false;$('testMusic').textContent='播放配樂';}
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
      draft=stored;
      if(stored.version<4){
        const previousTitles=["苔蘚上的光", "潮聲以外", "山在呼吸", "雨停以後", "白色的慢歌", "雲的另一邊", "沙丘晚風", "月面慢慢走", "星光緩緩", "仍然有光"];
        for(const scene of draft.scenes){
          const preset=TwigDefaults.scenes.find(item=>item.id===scene.id);
          if(!scene.atmosphere)scene.atmosphere=preset.atmosphere;
          if(!scene.musicUrl && scene.track===scene.id && previousTitles.includes(scene.music))scene.music=preset.music;
        }
      }
      if(stored.version<3 && stored.version>=2 && Array.isArray(draft.milestones)) {
        for(const milestone of draft.milestones){
          const preset=TwigDefaults.milestones.find(item=>item.id===milestone.id);
          if(preset?.sceneId && milestone.at===preset.at && milestone.sceneId===undefined)milestone.sceneId=preset.sceneId;
        }
        for(const preset of TwigDefaults.milestones.filter(item=>['snow','desert','moon','stars'].includes(item.sceneId))){
          if(!draft.milestones.some(item=>item.id===preset.id)) draft.milestones.push({...preset});
        }
        draft.milestones.sort((a,b)=>a.at-b.at);
      }
    }else draft=settings.normalize(live??TwigDefaults);
    try{fill();}
    catch{draft=settings.normalize(live??TwigDefaults);fill();}
    historyList();status(live?'可開始調整草稿。':'目前使用內建設定，正式版讀取失敗。',!live);
  }
  load();
})();

function showStudioSection() {
  const target = document.getElementById(location.hash.slice(1));
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
    target.scrollIntoView({block:'start'});
  }
  for (const link of document.querySelectorAll('.admin-nav a')) {
    if (link.hash === location.hash) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
for (const link of document.querySelectorAll('.admin-nav a')) {
  link.addEventListener('click',() => {
    if (link.hash === location.hash) showStudioSection();
  });
}
window.addEventListener('hashchange',showStudioSection);
showStudioSection();
