(() => {
  const {id, number, tokens, text} = TwigSettings;
  const key = 'slow_pick_v6';
  const count = (value, fallback = 0) => number(Number(value ?? fallback), fallback);
  const time = value => Math.min(Date.now(), count(value, Date.now()));
  function clean(raw, config) {
    const ground = {};
    const progress = {};
    for (const scene of tokens) {
      const entry = raw.ground?.[scene];
      if (entry && typeof entry === 'object') ground[scene] = {count: Math.min(400, count(entry.count)), at: time(entry.at)};
      progress[scene] = count(raw.progress?.[scene]);
    }
    const earned = Object.create(null);
    const events = Object.create(null);
    for (const [key, at] of Object.entries(raw.events ?? {}).slice(0, 320)) {
      if (id(key) && count(at)) events[key] = time(at);
    }
    for (const [key, reward] of Object.entries(raw.earned ?? {}).slice(0, 2000)) {
      if (id(key) && reward && typeof reward === 'object') {
        earned[key] = {at:count(reward.at), title:text(reward.title), item:text(reward.item), description:text(reward.description, '', 300), earnedAt:count(reward.earnedAt) ? time(reward.earnedAt) : 0};
      }
    }
    if (Array.isArray(raw.claimed)) {
      for (const at of raw.claimed.slice(0, 2000)) {
        const amount = count(at);
        const reward = config.milestones.find(item => item.id === 'm-' + amount);
        if (amount && !earned['m-' + amount]) earned['m-' + amount] = reward ??
          {at:amount,title:'里程碑',item:'紀念品',description:''};
      }
    }
    return {
      format:'pick-twigs-save', version:1, total:count(raw.total), scene:tokens.includes(raw.scene) ? raw.scene : 'forest',
      ground, earned, events, progress, unlocked: [...new Set(['forest', ...(Array.isArray(raw.unlocked) ? raw.unlocked.filter(value => tokens.includes(value)) : [])])],
      music: typeof raw.music === 'boolean' ? raw.music : config.musicDefault,
      fx: typeof raw.fx === 'boolean' ? raw.fx : config.soundDefault,
      woodland:count(raw.woodland), woodlandPicks:count(raw.woodlandPicks), visits:count(raw.visits)
    };
  }
  function read(name) {
    try { return JSON.parse(localStorage.getItem(name)); }
    catch { return null; }
  }
  function unlock(state, config, observedAt = 0) {
    for (const scene of config.scenes) {
      if (state.total >= scene.unlock && !state.unlocked.includes(scene.id)) state.unlocked.push(scene.id);
    }
    const rewards = [];
    for (const milestone of config.milestones) {
      if (state.total < milestone.at || state.earned[milestone.id]) continue;
      state.earned[milestone.id] = {...milestone,earnedAt:observedAt};
      rewards.push(milestone);
    }
    return rewards;
  }
  function load(config) {
    const current = read(key);
    const v5 = read('slow_pick_v5');
    const v4 = read('twig_forest_v4');
    let state;
    if (current?.format === 'pick-twigs-save' && current.version === 1) {
      state = clean(current, config);
    } else {
      const earlyCount = count(read('twig_game_count_v1'));
      const index = count(v5?.sceneIdx);
      const active = tokens[index] || 'forest';
      const oldGround = v4?.ground !== undefined ? {forest:{count:v4.ground, at:v4.stamp}} : {};
      if (v5?.ground !== undefined) oldGround[active] = {count:v5.ground, at:v5.savedAt};
      state = clean({
        total:Math.max(count(v5?.total), count(v4?.total), earlyCount), scene:active,
        ground:oldGround, claimed:v5?.collected, progress:v5?.progress,
        woodland:v4?.scene ?? read('twig_game_scene_v2'), woodlandPicks:v4?.scenePicks, visits:v4?.visit,
        fx:v5?.fxOn ?? v4?.fx, music:v5?.musicOn
      }, config);
    }
    unlock(state, config);
    if (!state.unlocked.includes(state.scene)) state.scene = 'forest';
    return state;
  }
  function merge(state, incoming) {
    state.total = Math.max(state.total, incoming.total);
    state.unlocked = [...new Set([...state.unlocked, ...incoming.unlocked])];
    for (const [key,reward] of Object.entries(incoming.earned)) {
      const previous=state.earned[key];
      if (!previous) state.earned[key]=reward;
      else if (reward.earnedAt && (!previous.earnedAt || reward.earnedAt<previous.earnedAt)) previous.earnedAt=reward.earnedAt;
    }
    for (const [key,at] of Object.entries(incoming.events)) {
      if (!state.events[key] || at<state.events[key]) state.events[key]=at;
    }
    for (const scene of tokens) state.progress[scene] = Math.max(state.progress[scene], incoming.progress[scene]);
    if (incoming.woodland > state.woodland) {
      state.woodland = incoming.woodland;
      state.woodlandPicks = incoming.woodlandPicks;
    } else if (incoming.woodland === state.woodland) {
      state.woodlandPicks = Math.max(state.woodlandPicks, incoming.woodlandPicks);
    }
    state.visits = Math.max(state.visits, incoming.visits);
  }
  function importSave(raw, state, config) {
    if (raw?.format !== 'pick-twigs-save' || raw.version !== 1 || !Number.isSafeInteger(raw.total) || raw.total < 0) {
      throw Error('這不是可用的《撿樹枝》玩家備份');
    }
    const incoming = clean(raw, config);
    merge(state, incoming);
    for (const scene of tokens) {
      const entry = incoming.ground[scene];
      if (entry && (!state.ground[scene] || entry.at >= state.ground[scene].at)) state.ground[scene] = entry;
    }
    state.scene = incoming.scene;
    state.fx = incoming.fx;
    state.music = incoming.music;
    unlock(state, config);
    if (!state.unlocked.includes(state.scene)) state.scene = 'forest';
  }
  window.TwigState = {key, clean, load, read, merge, unlock, importSave};
})();
