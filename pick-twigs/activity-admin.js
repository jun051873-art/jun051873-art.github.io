(() => {
  const api=window.TwigActivityApi;
  const button=document.getElementById('activityRefresh');
  const status=document.getElementById('activityStatus');
  const list=document.getElementById('activityList');
  const format=new Intl.DateTimeFormat('zh-TW',{
    timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  });
  const labels={start:'開始遊玩',collection:'查看收藏'};

  if (!api) return;
  document.getElementById('activityNav').hidden=false;
  document.getElementById('recentActivity').hidden=false;
  button.addEventListener('click',async () => {
    button.disabled=true;
    list.replaceChildren();
    status.textContent='正在驗證 LINE 管理權限…';
    try {
      const sdk=await api.signIn();
      if (!sdk.isLoggedIn() && !sdk.isInClient()) {
        sdk.login({redirectUri:new URL('admin.html',location.href).href});
        status.textContent='登入後請再點一次「查看／刷新最近活動」。';
        return;
      }
      const {items}=await api.post('recent');
      for (const item of items) {
        const li=document.createElement('li');
        li.textContent=item.name+'｜'+format.format(new Date(item.at))+' '+labels[item.event];
        list.append(li);
      }
      status.textContent=items.length ? '過去 24 小時 · 台灣時間' : '過去 24 小時沒有具名活動。';
    } catch(error) {
      status.textContent=error.message==='store-owner-only' ? '這個 LINE 帳號沒有店家查閱權限。' :
        '目前無法讀取，請確認已登入 LINE 後再試一次。';
    } finally { button.disabled=false; }
  });
})();
