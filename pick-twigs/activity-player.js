(() => {
  const api = window.TwigActivityApi;
  if (!api) return;

  const key = 'pick_twigs_activity_consent_v1';
  let choice = null;
  try { choice = JSON.parse(localStorage.getItem(key)); } catch {}
  let started = false;
  let updating = false;
  let pendingEvent = Promise.resolve();

  function store(value) {
    choice = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    window.TwigPresence?.preferenceChanged();
  }

  function record(event) {
    const grant = choice?.grant;
    if (!grant || choice.pending) return;
    if (event === 'start') {
      if (started) return;
      started = true;
    }
    pendingEvent = pendingEvent.then(async () => {
      if (choice?.grant !== grant || choice.pending) return;
      try {
        const sdk = await api.signIn();
        if (sdk.isInClient() && choice?.grant === grant && !choice.pending) await api.post(event,grant);
      }
      catch (error) {
        if (error.message === 'consent-required' && choice?.grant === grant && !choice.pending) store({anonymous:true});
      }
    });
  }

  function privacy(dialog, node, button, close) {
    const status = node('p',undefined);
    status.setAttribute('role','status');
    const named = button('同意顯示名稱',()=>change(true),'compact-action');
    const anonymous = button('匿名繼續',()=>change(false),'compact-action');
    function update() {
      named.disabled=updating || Boolean(choice?.grant && !choice.pending);
      anonymous.disabled=updating || Boolean(choice?.anonymous && !choice.pending);
      anonymous.textContent=choice?.pending?'重試移除具名活動':choice?.grant?'撤回並匿名繼續':'匿名繼續';
      status.textContent=choice?.pending?'已停止傳送新活動。請重試移除先前的具名活動。':
        choice?.grant?'目前已同意顯示名稱。':choice?.anonymous?'目前以匿名遊玩。':'';
    }
    async function change(namedChoice) {
      if (updating) return;
      updating=true;
      update();
      try {
        if (namedChoice) {
          const sdk = await api.signIn();
          if (!sdk.isInClient()) {
            status.textContent='請從官方 LINE 圖文選單的《撿樹枝》進入後再同意。';
            return;
          }
          const {grant} = await api.post('consent');
          store({grant});
          started=false;
        } else {
          const grant=choice?.grant;
          if (grant) {
            store({grant,pending:true});
            await api.post('revoke');
          }
          store({anonymous:true});
        }
        if (status.isConnected) close();
      } catch (error) {
        updating=false;
        update();
        if (error.message==='profile-required') status.textContent='LINE 尚未提供顯示名稱。你可以匿名繼續。';
        else if (!choice?.pending) status.textContent='暫時無法更新。你可以重試或匿名繼續。';
        return;
      } finally {
        if (updating) {
          const message=status.textContent;
          updating=false;
          update();
          if (namedChoice && !choice?.grant && message) status.textContent=message;
        }
      }
    }
    update();
    dialog('活動隱私',[
      node('p','如果你同意，店家可以在管理後台看到你的 LINE 顯示名稱，以及你最近何時開始遊玩或查看收藏。你也可以匿名繼續。即時使用統計只顯示分頁數與正在使用的功能。'),
      named, anonymous, status
    ]);
  }

  window.TwigPlayerActivity={record,privacy,firstOpen:() => !choice, presenceGrant:() => choice?.pending ? undefined : choice?.grant};
})();
