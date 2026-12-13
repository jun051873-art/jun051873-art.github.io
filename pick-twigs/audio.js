(() => {
  // Pitch offsets, including rests, are fixed for each composition.
  const tracks = {
    forest:[196,.83,[0,2,4,null,7,4,2,null,0,-3,0,2,4,null,2,null,0,4,7,null,9,7,4,null,2,4,2,null,0,-3,0,null],[0,5,-3,7,0,-5,5,0]],
    coast:[174.61,.91,[0,null,4,7,9,null,7,4,2,null,0,2,4,null,0,null,-3,0,4,null,7,9,7,null,4,2,0,null,-3,0,null,null],[0,7,5,0,-3,5,7,0]],
    mountain:[164.81,1.06,[0,null,2,null,5,7,null,5,2,null,-2,0,-5,null,-2,null,2,5,null,7,10,null,7,5,2,null,0,null,-2,0,null,null],[0,-5,-2,-7,5,0,-5,0]],
    garden:[220,.79,[0,3,null,5,7,null,5,3,0,null,-2,0,3,5,null,null,8,7,5,null,3,5,7,null,5,3,0,null,-2,0,null,null],[0,3,-2,5,3,-2,5,0]],
    snow:[185,1.09,[0,null,7,null,9,null,7,2,0,null,-5,null,-3,0,null,null,5,null,7,null,12,null,7,5,2,null,0,null,-3,-5,0,null],[0,-5,-3,5,0,5,-5,0]],
    sky:[261.63,.86,[0,4,null,9,11,null,9,7,4,0,null,2,7,null,11,null,14,11,7,null,9,7,4,null,2,4,7,null,4,2,0,null],[0,4,-3,7,2,-3,5,0]],
    desert:[196,.99,[0,2,3,null,7,3,2,null,0,null,-2,0,-5,null,-2,null,0,2,5,null,3,2,0,null,-2,0,3,null,2,-2,0,null],[0,-5,-2,3,0,5,-2,0]],
    moon:[146.83,1.15,[0,null,5,7,null,12,null,7,5,null,2,0,-3,null,2,null,7,null,10,12,14,null,12,10,7,null,5,null,2,0,null,null],[0,5,-3,0,7,-2,5,0]],
    stars:[174.61,.88,[0,3,null,7,10,null,7,3,0,null,-2,3,7,null,12,null,10,7,3,null,5,7,10,null,7,5,3,null,0,-2,0,null],[0,3,-2,5,3,7,-2,0]],
    cosmos:[196,1.1,[0,null,4,7,12,null,9,7,4,null,0,2,7,null,11,null,14,12,7,null,9,null,7,4,2,null,4,null,7,2,0,null],[0,-3,5,7,2,-3,5,0]]
  };
  // Four passes through each melody, with its own changes in register and texture.
  const arrangements = {
    forest:{lift:[0,5,0,0],wave:'triangle',glow:2,attack:.035,spread:.09},
    coast:{lift:[0,2,7,0],wave:'sine',glow:1.5,attack:.065,spread:.18},
    mountain:{lift:[0,-5,0,0],wave:'sine',glow:2,attack:.11,spread:.28},
    garden:{lift:[0,3,5,0],wave:'sine',glow:3,attack:.022,spread:.13},
    snow:{lift:[0,0,5,0],wave:'sine',glow:4,attack:.055,spread:.24},
    sky:{lift:[0,4,7,0],wave:'sine',glow:2,attack:.13,spread:.32},
    desert:{lift:[0,-2,5,0],wave:'triangle',glow:1.5,attack:.031,spread:.17},
    moon:{lift:[0,-5,-2,0],wave:'sine',glow:2.5,attack:.19,spread:.40},
    stars:{lift:[0,3,7,0],wave:'sine',glow:3,attack:.019,spread:.22},
    cosmos:{lift:[0,2,5,0],wave:'sine',glow:2.5,attack:.23,spread:.48}
  };
  const variants = [
    [-3,-.13,.90],[-2,.12,.93],[-1,-.06,1.12],[0,.08,.94],[1,-.10,1.17],
    [2,.04,1.05],[3,.13,.88],[-.55,.19,1.27],[1.55,-.17,.84],[.47,.22,1.32]
  ];
  const materials = {
    wood:[930,190,.12,.43,'triangle',.58], shell:[2090,630,.17,.36,'sine',1.47],
    stone:[690,140,.15,.48,'triangle',.68], leaf:[2500,360,.22,.34,'sine',.78],
    cone:[540,170,.24,.48,'triangle',.67], chime:[1760,740,.31,.22,'sine',1.50],
    pebble:[1250,325,.13,.40,'triangle',1.27], space:[450,120,.30,.37,'sine',.61],
    star:[2300,900,.24,.19,'sine',1.34], glass:[1620,570,.31,.32,'sine',1.67]
  };
  let context, master, effects, noiseBuffer, musicBus, playing, timer, next, beat, lastFx = -1;
  let media, mediaSource, mediaAttempt, resumeFailed;

  function init() {
    if (context) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw Error('Web Audio unavailable');
    context = new Audio();
    master = context.createDynamicsCompressor();
    master.threshold.value = -12;
    master.ratio.value = 4;
    master.connect(context.destination);
    effects = context.createGain();
    effects.connect(master);
    noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .35), context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    // Start a silent buffer while the original user gesture is still active.
    const primer = context.createBufferSource();
    primer.buffer = context.createBuffer(1, 1, context.sampleRate);
    primer.connect(context.destination);
    primer.start();
  }
  async function resume({gesture = true} = {}) {
    try {
      if (context?.state === 'closed' ||
          (gesture && context && context.state !== 'running' && (resumeFailed || context.state === 'interrupted'))) {
        const previous = context;
        stop();
        context = null;
        resumeFailed = false;
        lastFx = -1;
        if (previous.state !== 'closed') previous.close().catch(() => {});
      }
      init();
      const activeContext = context;
      if (activeContext.state !== 'running') {
        let timeout;
        try {
          await Promise.race([activeContext.resume().catch(() => {}), new Promise(resolve => { timeout = setTimeout(resolve, 700); })]);
        } finally { clearTimeout(timeout); }
      }
      if (context !== activeContext) return false;
      resumeFailed = activeContext.state !== 'running';
      return !resumeFailed;
    } catch { return false; }
  }
  function voice(bus, t, hz, duration, gain, type = 'sine', attack = .025, end = hz) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, t);
    oscillator.frequency.exponentialRampToValueAtTime(end, t + duration);
    envelope.gain.setValueAtTime(.0001, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(.0001, gain), t + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + duration);
    oscillator.connect(envelope);
    envelope.connect(bus);
    oscillator.start(t);
    oscillator.stop(t + duration + .008);
  }
  function pick(kind, volume, variant=0) {
    if (context?.state !== 'running' || !volume || context.currentTime - lastFx < .036) return;
    lastFx = context.currentTime;
    const t = context.currentTime + .009;
    const [mid, pitch, decay, gain, wave, ratio] = materials[kind] || materials.wood;
    const [interval,texture,tail]=variants[variant]||variants[0];
    const length=decay*tail;
    const hz=pitch*2**(interval/12);
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = mid*(1+texture);
    filter.Q.value = .75+texture;
    effects.gain.setValueAtTime(volume / 100, t);
    envelope.gain.setValueAtTime(.0001, t);
    envelope.gain.exponentialRampToValueAtTime(gain * .75, t + .011);
    envelope.gain.exponentialRampToValueAtTime(.0001, t + length * .87);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(effects);
    source.start(t);
    source.stop(t + length);
    voice(effects, t, hz, length, gain * (kind === 'leaf' ? .12 : .51), wave, .012, hz * (ratio < 1 ? ratio : .997));
    if (ratio > 1) voice(effects, t + .022, hz * ratio, length * 1.4, gain * .20, 'sine', .022);
    if (kind === 'cone' || kind === 'pebble' || (variant>=7 && ['wood','stone'].includes(kind))) {
      voice(effects, t + .044+variant*.002, hz * .88, .10, gain * .15, wave, .01);
    }
  }
  function duration(track) {
    const tune=tracks[track];
    return tune ? tune[1]*tune[2].length*arrangements[track].lift.length : 0;
  }
  function tick() {
    if (context.state !== 'running' || !playing) return;
    if (next < context.currentTime) next = context.currentTime + .035;
    const [root,step,notes,bass]=tracks[playing];
    const color=arrangements[playing];
    while(next<context.currentTime+.22) {
      const phrase=Math.floor(beat/notes.length)%color.lift.length;
      const index=beat%notes.length;
      const offset=color.lift[phrase];
      const semi=notes[index];
      if(semi!==null && !(phrase===3 && index>=24 && index%2===1)) {
        const hz=root*2**((semi+offset)/12);
        const lead=phrase===2?.075:color.wave==='triangle'?.079:.11;
        voice(musicBus,next,hz,step*(phrase===1?1.92:1.54),lead,color.wave,color.attack);
        voice(musicBus,next+color.spread,hz*color.glow,step*1.16,.015,'sine',.12);
        if(phrase===2 && index%4===0)voice(musicBus,next+.12,hz*1.5,step*2.7,.025,'sine',.22);
      }
      if(index%4===0) {
        const main=bass[index/4];
        const bassHz=root*2**((main+offset)/12);
        const tail=phrase===3&&index>=28?step*3.25:step*3.95;
        voice(musicBus,next,bassHz/2,tail,.073,'sine',.30);
        voice(musicBus,next+.08,bassHz*(phrase===2?2:1.5),tail*.96,.031,'sine',.42);
      }
      next+=step;
      beat++;
    }
  }
  function stop() {
    if(media) {
      media.pause();
      media.removeAttribute('src');
      media.load();
      media=null;
      mediaSource='';
      mediaAttempt=null;
    }
    clearInterval(timer);
    playing = null;
    if (!musicBus) return;
    const retiring = musicBus;
    musicBus = null;
    retiring.gain.setTargetAtTime(.0001, context.currentTime, .037);
    setTimeout(() => retiring.disconnect(), 240);
  }
  function builtIn(track, volume) {
    if (context?.state !== 'running' || !tracks[track]) return;
    if (playing === track) return;
    stop();
    musicBus = context.createGain();
    musicBus.gain.value = volume / 100 * .54;
    musicBus.connect(master);
    playing = track;
    beat = 0;
    next = context.currentTime + .035;
    tick();
    timer = setInterval(tick, 85);
  }
  function music(track, volume, source='') {
    if(!source) {builtIn(track,volume);return;}
    if(mediaSource!==source) {
      stop();
      media=new Audio(source);
      media.preload='none';
      media.loop=true;
      mediaSource=source;
    }
    media.volume=volume/100;
    if(!media.paused || mediaAttempt) return mediaAttempt;
    const playingMedia=media;
    mediaAttempt=playingMedia.play().then(()=>true,()=>{
      if(media!==playingMedia)return false;
      if(playingMedia.error){stop();builtIn(track,volume);}
      return false;
    }).finally(()=>{if(media===playingMedia)mediaAttempt=null;});
    return mediaAttempt;
  }
  function pause() {
    // Leave WebKit in charge of suspending the context during an app switch.
    stop();
  }
  window.TwigAudio = {resume, music, pick, stop, pause, duration, running:() => context?.state === 'running'};
})();
