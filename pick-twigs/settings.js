(() => {
  const defaults = window.TwigDefaults;
  const palettes = {
    forest:['#263f36','#617858','#b3ad7e'], coast:['#38768a','#7baeb0','#ddc8a5'],
    mountain:['#3d5559','#839a90','#b9bca0'], garden:['#395951','#819879','#b9a286'],
    snow:['#57768b','#a4b8c5','#e3e9e2'], sky:['#577fa8','#9dbed2','#e5dcc3'],
    desert:['#8d6053','#c69b6b','#eed3aa'], moon:['#222c4a','#667286','#b0adba'],
    stars:['#182746','#4b5e89','#9ba4c3'], cosmos:['#101d39','#494470','#8e9db5']
  };
  const atmosphereLabels = {
    leaves:'落葉穿過樹影',tide:'潮水與浪花',mist:'流動的山霧',rain:'細雨與水窪漣漪',
    snow:'兩層飄雪',clouds:'浮雲與上升的微風',sand:'吹過的細沙',drift:'緩慢漂浮的月塵',
    meteors:'偶爾掠過的流星',aurora:'流動的極光',still:'靜止背景'
  };
  const tokens = defaults.scenes.map(scene => scene.id);
  const materials = defaults.scenes.map(scene => scene.sound);
  const text = (value, fallback = '', max = 160) =>
    typeof value === 'string' ? value.trim().slice(0, max) : fallback;
  const number = (value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) =>
    typeof value === 'number' && Number.isSafeInteger(value)
      ? Math.min(max, Math.max(min, value)) : fallback;
  const option = (value, list, fallback) => list.includes(value) ? value : fallback;
  const id = value => typeof value === 'string' && /^[a-z0-9-]{1,48}$/.test(value);
  const bool = (value, fallback) => typeof value === 'boolean' ? value : fallback;
  const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  function audioUrl(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 1000) return '';
    try {
      const source=value.trim();
      const url=new URL(source,location.href);
      if (!/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(url.pathname)) return '';
      if (/^\.\/music\/[a-z0-9._-]+$/i.test(source)) return source;
      if (!source.startsWith('https://') || url.username || url.password) return '';
      return url.href;
    } catch { return ''; }
  }
  function normalize(input = defaults) {
    if (!input || typeof input !== 'object' || !Array.isArray(input.scenes)) throw Error('設定檔格式不符');
    const scenes = defaults.scenes.map((base, index) => {
      const raw = input.scenes.find(scene => scene?.id === base.id) ?? base;
      return {
        id: base.id, name: text(raw.name, base.name) || base.name,
        place: text(raw.place, base.place), object: text(raw.object, base.object) || base.object,
        message: text(raw.message, base.message),
        unlock: index ? number(raw.unlock, base.unlock, 1) : 0,
        tone: option(raw.tone, tokens, base.tone),
        atmosphere: option(raw.atmosphere,Object.keys(atmosphereLabels),base.atmosphere),
        palette: Array.isArray(raw.palette) && raw.palette.length === 3 && raw.palette.every(color) ? raw.palette : [],
        shape: option(raw.shape, materials, base.shape), size: number(raw.size, base.size, 18, 72),
        sound: option(raw.sound, materials, base.sound),
        track: option(raw.track, tokens, base.track), music: text(raw.music, base.music), musicUrl: audioUrl(raw.musicUrl),
        spawnSeconds: number(raw.spawnSeconds, null, 1, 600),
        maxGround: number(raw.maxGround, null, 1, 400)
      };
    });
    const seen = new Set();
    const milestones = (Array.isArray(input.milestones) ? input.milestones : defaults.milestones)
      .slice(0, 120).flatMap(raw => {
        if (!raw || !Number.isSafeInteger(raw.at) || raw.at < 1) return [];
        const key = id(raw.id) ? raw.id : 'm-' + raw.at;
        if (seen.has(key)) return [];
        seen.add(key);
        const sceneId = scenes.find(scene => scene.id === raw.sceneId && scene.unlock > 0)?.id ?? '';
        const at = sceneId ? scenes.find(scene => scene.id === sceneId).unlock : raw.at;
        return [{id:key, at, sceneId, title:text(raw.title,'新里程碑') || '新里程碑',
          item:text(raw.item,'紀念品') || '紀念品', description:text(raw.description, '', 300)}];
      }).sort((a, b) => a.at - b.at);
    return {
      version: number(input.version, 2, 1), releasedAt: text(input.releasedAt, '', 40),
      gameTitle: text(input.gameTitle, defaults.gameTitle) || defaults.gameTitle,
      gameSubtitle: text(input.gameSubtitle, defaults.gameSubtitle),
      spawnSeconds: number(input.spawnSeconds, 9, 1, 600),
      maxGround: number(input.maxGround, 220, 1, 400),
      soundDefault: bool(input.soundDefault, true), musicDefault: bool(input.musicDefault, false),
      musicVolume: number(input.musicVolume, 55, 0, 100), fxVolume: number(input.fxVolume, 82, 0, 100),
      scenes, milestones
    };
  }
  async function published() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch('./config.json', {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw Error('無法讀取正式設定');
      return normalize(await response.json());
    } finally { clearTimeout(timeout); }
  }
  function download(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 45000);
  }
  async function readFile(file) {
    if (!file || file.size > 1024 * 1024) throw Error('請選擇小於 1 MB 的 JSON 備份');
    return JSON.parse(await file.text());
  }
  window.TwigSettings = {normalize, published, download, readFile, palettes, atmosphereLabels, tokens, materials, number, id, text, audioUrl};
})();
