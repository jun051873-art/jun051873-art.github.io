(() => {
  'use strict';
  const publicConfig=window.TwigLineConfig??{};
  const liffId=/^[0-9]+-[\w-]+$/.test(publicConfig.liffId??'') ? publicConfig.liffId : '';
  const origin='https://jun051873-art.github.io';
  const gameUrl=origin+'/pick-twigs/';
  const liffUrl=liffId?'https://liff.line.me/'+liffId:'';
  const account=/^@[a-z0-9]+$/i.test(publicConfig.officialAccount??'')?publicConfig.officialAccount:'@aks3101u';
  const endpoint=typeof publicConfig.syncEndpoint==='string' &&
    /^https:\/\/[a-z0-9.-]+\.(?:cloudfunctions\.net|run\.app)(?:\/[a-zA-Z0-9/_-]*)?$/.test(publicConfig.syncEndpoint)
      ? publicConfig.syncEndpoint : '';
  const sdkUrl='https://static.line-scdn.net/liff/edge/2/sdk.js';
  let sdkPromise;
  async function sdk() {
    if (!liffId) return null;
    if (!sdkPromise) sdkPromise=(async()=>{
      if (!window.liff) await new Promise((resolve,reject)=>{
        const tag=document.createElement('script');
        tag.src=sdkUrl;tag.async=true;
        const timeout=setTimeout(()=>{tag.remove();reject(Error('line-unavailable'));},6500);
        tag.onload=()=>{clearTimeout(timeout);resolve();};
        tag.onerror=()=>{clearTimeout(timeout);tag.remove();reject(Error('line-unavailable'));};
        document.head.append(tag);
      });
      await window.liff.init({liffId,withLoginOnExternalBrowser:false});
      return window.liff;
    })().catch(()=>{sdkPromise=null;return null;});
    return sdkPromise;
  }
  async function connect() {
    const line=await sdk();
    if (!line) return false;
    if (line.isLoggedIn()) return true;
    if (!line.isInClient()) {
      line.login({redirectUri:gameUrl});
      return false;
    }
    return false;
  }
  function canClose() { return !!window.liff?.isInClient?.(); }
  function close() {
    if (!canClose()) return false;
    try {window.liff.closeWindow();return true;}catch{return false;}
  }
  function shareBody(item) {
    return ['《撿樹枝》收藏紀念卡',item.reward,'里程碑 · '+item.title,
      '已抵達 '+item.world,'累積撿拾 '+item.total+' 次',liffUrl||gameUrl].join('\n');
  }
  async function share(item) {
    const line=await sdk();
    if (!line?.isLoggedIn() || !line.isApiAvailable('shareTargetPicker')) return null;
    return !!(await line.shareTargetPicker([{type:'text',text:shareBody(item)}]));
  }
  function officialUrl(item) {
    return 'https://line.me/R/oaMessage/'+encodeURIComponent(account)+'/?'+encodeURIComponent(shareBody(item));
  }
  async function copy(item) {
    const body=shareBody(item);
    try {await navigator.clipboard.writeText(body);return true;}catch{return false;}
  }
  function card(item, config) {
    const canvas=document.createElement('canvas');
    canvas.width=960;canvas.height=1200;
    const ctx=canvas.getContext('2d');
    const colors=TwigArt.palette(config);
    const fill=ctx.createLinearGradient(0,0,960,1200);
    colors.forEach((color,index)=>fill.addColorStop(index/2,color));
    ctx.fillStyle=fill;ctx.fillRect(0,0,960,1200);
    for(let i=0;i<350;i++){
      ctx.fillStyle=i%2?'#fff8d18c':'#172b3840';
      ctx.fillRect((i*61)%960,(i*103)%1200,2+(i%4),2+(i%3));
    }
    ctx.fillStyle='#fff7eae8';ctx.fillRect(58,225,844,750);
    ctx.strokeStyle='#87774a';ctx.lineWidth=1;ctx.strokeRect(77,244,806,712);
    ctx.textAlign='center';ctx.fillStyle='#293f33';
    const write=(text,y,size)=>{ctx.font=size+'px system-ui, sans-serif';ctx.fillText(text,480,y,740);};
    write('撿樹枝  ·  收藏紀念卡',337,34);
    write('✦',466,72);
    write(item.reward,575,64);
    write(item.title,651,38);
    write(item.world+' · 累積 '+item.total+' 次',789,32);
    write('專屬空間 Exclusive Space',910,29);
    canvas.toBlob(blob=>{
      if (!blob) return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download='pick-twigs-achievement.png';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),45000);
    },'image/png');
  }
  window.TwigLine={sdk,connect,canClose,close,share,shareBody,officialUrl,copy,card,liffUrl,endpoint};
})();
