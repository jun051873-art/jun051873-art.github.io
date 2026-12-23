(() => {
  const endpoint = window.TwigActivityConfig?.endpoint;
  if (!endpoint || !globalThis.crypto?.randomUUID) return;

  const url = new URL('/presence', endpoint);
  const tab = crypto.randomUUID();
  let sequence = 0;
  let feature = 'play';
  let visible = false;
  let started = false;
  let heartbeat;

  function publish() {
    const grant = visible ? window.TwigPlayerActivity?.presenceGrant() : '';
    const body = JSON.stringify({tab, feature, visible, sequence:++sequence, grant});
    if (!visible && navigator.sendBeacon?.(url,body)) return;
    void fetch(url,{
      method:'POST', body, keepalive:true, credentials:'omit',
      headers:{'Content-Type':'text/plain;charset=UTF-8'}
    }).catch(()=>{});
  }

  function changeVisibility(next) {
    if (!started || next === visible) return;
    visible=next;
    clearInterval(heartbeat);
    publish();
    if (visible) heartbeat=setInterval(()=>{
      if (!document.hidden) publish();
    },30_000);
  }
  function start() {
    if (started) return;
    started=true;
    document.addEventListener('visibilitychange',()=>changeVisibility(!document.hidden));
    addEventListener('pagehide',()=>changeVisibility(false));
    addEventListener('pageshow',()=>changeVisibility(!document.hidden));
    changeVisibility(!document.hidden);
  }

  window.TwigPresence={
    start,
    show(next) {
      if (next === feature) return;
      feature=next;
      if (visible) publish();
    },
    preferenceChanged() { if (visible) publish(); }
  };
})();
