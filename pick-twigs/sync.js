(() => {
  'use strict';
  const prefix='twig_cloud_v7:';
  const ownerKey=prefix+'owner', firstKey=prefix+'first';
  const waitBetween=180_000, exitBetween=60_000;
  const playerId=/^[a-f0-9]{64}$/;
  const read=key=>TwigState.read(key);
  const put=(key,value)=>{
    try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
  };
  const erase=key=>{try{localStorage.removeItem(key);}catch{}};
  const writer=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const rowSize=row=>new TextEncoder().encode(JSON.stringify(row)).byteLength+1;
  const floor=state=>({total:state.total,progress:state.progress});
  const validOwner=value=>typeof value==='string'&&playerId.test(value);
  const user=()=>validOwner(read(ownerKey))?read(ownerKey):'guest';
  const dataKey=profile=>prefix+'state:'+profile;
  const rowPrefix=profile=>prefix+'row:'+profile+':';
  const sum=value=>Object.values(value).reduce((a,b)=>a+b,0);

  function create(callbacks) {
    const enabled=!!(TwigLine.liffUrl&&TwigLine.endpoint);
    let profile=user(), active=null, session='', inFlight=null, authFlight=null;
    const managed=enabled||profile!=='guest'||!!read(dataKey(profile));
    let lastAttempt=0, timer, retry=0, started=false, mode=enabled?'本機紀錄':'';
    const notify=value=>{mode=value;callbacks.status(value);};
    function initial(config) {
      if (!managed) return TwigState.load(config);
      const cached=read(dataKey(profile));
      if (cached) return TwigState.clean(cached,config);
      if(profile!=='guest') return TwigState.clean({},config);
      const legacy=TwigState.load(config);
      if(!read(prefix+'legacy') && (legacy.total||read(TwigState.key)||read('twig_forest_v4')||read('slow_pick_v5'))) {
        const id=writer();
        const key=rowPrefix('guest')+id;
        const row={id,rev:1,picks:{},legacy:floor(legacy),details:details(legacy,{music:{value:legacy.music,at:1},fx:{value:legacy.fx,at:1},scene:{value:legacy.scene,at:1}}),sealed:true,at:Date.now()};
        if(put(key,row)) put(prefix+'legacy',id);
      }
      return legacy;
    }
    function details(state, prefs={}, minimum=null) {
      return {earned:Object.fromEntries(Object.entries(state.earned).slice(0,160)),unlocked:state.unlocked,
        events:Object.fromEntries(Object.entries(state.events).slice(0,320)),prefs,minimum,trail:[state.woodland,state.woodlandPicks]};
    }
    function add(kind,state,field) {
      if (!managed) return;
      if(active && read(active.key)?.sealed) active=null;
      if(!active) {
        const id=writer();
        active={key:rowPrefix(profile)+id,row:{id,rev:0,picks:{},details:{},sealed:false,at:0}};
      }
      const {key,row}=active;
      if (kind==='pick') {
        row.picks[field]=(row.picks[field]??0)+1;
        if(field==='forest')row.details.trail=[state.woodland,state.woodlandPicks];
      }
      else if(kind==='pref') {
        row.details.prefs??={};
        const previous=read(prefix+'pref:'+profile+':'+field);
        const at=Math.max(Date.now(),(previous?.at??0)+1);
        const pref={value:state[field],at};
        put(prefix+'pref:'+profile+':'+field,pref);
        row.details.prefs[field]=pref;
      } else {
        row.details=details(state,row.details.prefs,kind==='import'?floor(state):row.details.minimum);
      }
      row.rev++;
      row.at=Date.now();
      if(!put(key,row)) notify('本機儲存空間不足，請先匯出備份');
      schedule();
    }
    function seal() {
      if (!active) return;
      const {key,row}=active;
      if (read(key)?.rev===row.rev) put(key,{...row,sealed:true});
      active=null;
    }
    function rows() {
      let keys;
      try {keys=Object.keys(localStorage);}catch{return [];}
      const scopes=[rowPrefix(profile)];
      if(profile!=='guest' && read(firstKey)===profile) scopes.push(rowPrefix('guest'));
      return keys.filter(key=>scopes.some(scope=>key.startsWith(scope))).flatMap(key=>{
        const row=read(key);
        return row?.rev ? [{key,row}] : [];
      }).sort((a,b)=>a.row.at-b.row.at);
    }
    async function request(input, token, keepalive=false) {
      const body=JSON.stringify(input);
      const ctrl=new AbortController();
      const timeout=setTimeout(()=>ctrl.abort(),10000);
      try{
        const r=await fetch(TwigLine.endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
          headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
          body,keepalive:keepalive&&new Blob([body]).size<60000,signal:ctrl.signal});
        if(!r.ok) throw Object.assign(Error('request-failed'),{status:r.status});
        return await r.json();
      }finally{clearTimeout(timeout);}
    }
    async function authorize(line) {
      const idToken=line?.getIDToken();
      if (!idToken) return false;
      const result=await request({action:'auth',token:idToken});
      if (!validOwner(result.player) || typeof result.session!=='string') return false;
      const target=result.player;
      if(profile!==target) {
        seal();
        if(profile==='guest' && !read(firstKey)) put(firstKey,target);
        const adopt=profile==='guest' && read(firstKey)===target;
        profile=target;
        put(ownerKey,target);
        callbacks.switchProfile(read(dataKey(profile)),adopt);
      }
      session=result.session;
      return true;
    }
    function authenticate(manual=false) {
      if(authFlight) return authFlight;
      authFlight=(async()=>{
        const line=await TwigLine.sdk();
        if(!line) {if(manual)notify('暫時無法連線 LINE');return false;}
        if(!line.isLoggedIn()) {
          if(manual) await TwigLine.connect();
          else if (enabled) notify('本機紀錄 · 可連結 LINE');
          return false;
        }
        if(!enabled) return false;
        if(!await authorize(line)) {notify('本機紀錄 · 尚未取得 LINE 授權');return false;}
        return true;
      })().catch(()=>{notify('本機紀錄 · LINE 雲端暫時無法連線');return false;})
        .finally(()=>{authFlight=null;});
      return authFlight;
    }
    async function flush({opening=false,exit=false,manual=false}={}) {
      if (!enabled || navigator.onLine===false) return;
      if (!session && !await authenticate(manual)) return;
      if(inFlight) return inFlight;
      if (lastAttempt && Date.now()-lastAttempt<(opening||manual?20000:exit?exitBetween:waitBetween)) {
        if(manual)notify('LINE 已連結 · 稍後會再同步');
        schedule();
        return;
      }
      const work=async locked=>{
        if(locked===null) {schedule();return;}
        seal();
        const pending=rows();
        const batch=[];
        let size=24;
        for(const item of pending) {
          if (batch.length>=12) break;
          if(!item.row.sealed && Date.now()-item.row.at<waitBetween) continue;
          const bytes=rowSize(item.row);
          if(size+bytes>495000) break;
          size+=bytes;batch.push(item);
        }
        if(!batch.length && !(opening||manual)){if(pending.length)schedule();return;}
        lastAttempt=Date.now();
        try {
          const response=await request({action:'sync',batches:batch.map(x=>x.row)},session,exit);
          const accepted=response.accepted;
          if(!response.state || !Array.isArray(accepted)) throw Error('bad-response');
          const receipts=new Map(accepted.map(value=>[value.id,value.rev]));
          for(const {key,row} of batch) {
            if (receipts.get(row.id)===row.rev && read(key)?.rev===row.rev) erase(key);
          }
          const projected=response.state;
          if (navigator.locks) for(const {row} of rows()) {
            const baseline=batch.find(item=>item.row.id===row.id && receipts.get(row.id)===item.row.rev)?.row.picks;
            for(const [id,value] of Object.entries(row.picks)) {
              const local=Math.max(0,value-(baseline?.[id]??0));
              projected.total+=local;projected.progress[id]=(projected.progress[id]??0)+local;
            }
          }
          callbacks.merge(projected);
          retry=0;
          const stillPending=rows().length;
          notify(stillPending?'LINE 已連結 · 有待同步紀錄':'LINE 雲端已同步');
          if(stillPending) schedule();
        } catch(error){
          if(error.status===401) session='';
          retry=Math.min(retry+1,4);
          notify('LINE 雲端暫未同步 · 已保留本機紀錄');
          if(!exit) schedule();
        }
      };
      const key='twig-cloud-v7:'+profile;
      inFlight=Promise.resolve(navigator.locks?navigator.locks.request(key,{ifAvailable:true},work):work())
        .finally(()=>{inFlight=null;});
      return inFlight;
    }
    function schedule() {
      if (!enabled || (!session&&!lastAttempt) || timer) return;
      const delay=Math.max(Date.now()+1000,lastAttempt+waitBetween, retry?Date.now()+waitBetween*retry:0)-Date.now();
      timer=setTimeout(()=>{timer=null;if(!document.hidden)void flush();},delay);
    }
    function acceptPreference(field, preference) {
      if (!preference || !Number.isSafeInteger(preference.at)) return false;
      const key=prefix+'pref:'+profile+':'+field;
      if ((read(key)?.at??0)>=preference.at) return false;
      put(key,preference);
      return true;
    }
    function start() {
      if(started) return;
      started=true;
      if(!TwigLine.liffUrl) return;
      addEventListener('online',()=>{if(enabled)void flush({opening:true});});
      void (enabled?flush({opening:true}):TwigLine.sdk().then(()=>callbacks.status(mode)));
    }
    return {
      enabled, initial, add, start, seal, flush, schedule, acceptPreference,
      store:state=>put(managed?dataKey(profile):TwigState.key,state),
      loadShared:()=>read(managed?dataKey(profile):TwigState.key),
      status:()=>mode,
      localKey:()=>managed?dataKey(profile):TwigState.key
    };
  }
  window.TwigCloud={create};
})();
