(() => {
  const config = window.TwigActivityConfig;
  if (!config?.endpoint || !config.liffId) return;
  let initializing;

  async function signIn() {
    if (!initializing) {
      initializing = (async () => {
        if (!window.liff) {
          await new Promise((resolve,reject) => {
            const script = document.createElement('script');
            script.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
            script.onload = resolve;
            script.onerror = () => { script.remove(); reject(Error('line-unavailable')); };
            document.head.append(script);
          });
        }
        await liff.init({liffId:config.liffId});
      })().catch(error => { initializing=null; throw error; });
    }
    await initializing;
    return window.liff;
  }

  async function post(action, grant) {
    const sdk = await signIn();
    const token = sdk.isLoggedIn() && sdk.getIDToken();
    if (!token) throw Error('line-auth-required');
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),17000);
    try {
      const response = await fetch(config.endpoint,{
        method:'POST',cache:'no-store',signal:controller.signal,
        headers:{'content-type':'application/json',authorization:'Bearer '+token},
        body:JSON.stringify({action,grant})
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'activity-unavailable');
      return data;
    } finally { clearTimeout(timeout); }
  }
  window.TwigActivityApi = {signIn,post};
})();
