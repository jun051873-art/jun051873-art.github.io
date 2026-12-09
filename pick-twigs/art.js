(() => {
  const {palettes} = TwigSettings;
  const subject = {
    wood:['#b78c60','#e5bb8a','#5a412e'], shell:['#efcfac','#fff0db','#a77870'],
    stone:['#838e86','#bcc5b2','#4a5453'], leaf:['#b77c46','#e4b679','#745341'],
    cone:['#996943','#c59568','#543e32'], chime:['#e5eee7','#fff8df','#829dad'],
    pebble:['#ce987f','#f4cca2','#805976'], space:['#a2a2b9','#d2c7d4','#575d78'],
    star:['#e8d195','#fff1c6','#8f779c'], glass:['#93c9c0','#d8f0e1','#6672a3']
  };
  const motion = {wood:[1.4,-2.5,.10,.045],shell:[.7,-2.0,.12,.035],stone:[.7,-1.4,.19,.052],
    leaf:[1.4,-1.8,.022,.028],cone:[1.3,-1.7,.16,.08],chime:[.9,-2,.018,.024],
    pebble:[1.7,-1.75,.17,.065],space:[.5,-1.25,.045,.031],star:[.55,-1.5,.009,.032],glass:[.95,-1.95,.04,.05]};
  const terrain = document.createElement('canvas');
  const scenery = terrain.getContext('2d', {alpha:false});
  const sprites = new Map();
  function palette(scene) { return scene.palette.length === 3 ? scene.palette : palettes[scene.tone]; }
  function ellipse(ctx,x,y,a,b,color,angle=0) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.ellipse(x,y,a,b,angle,0,Math.PI * 2);
    ctx.fill();
  }
  function path(ctx, points, color, line = 0) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (line) {
      ctx.strokeStyle = color;
      ctx.lineWidth = line;
      ctx.stroke();
    } else { ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
  }
  function backdrop(width, height, scene, woodland) {
    terrain.width = Math.ceil(width);
    terrain.height = Math.ceil(height);
    const ctx = scenery;
    const [dark, middle, light] = palette(scene);
    const w = width, h = height;
    const tone = scene.tone;
    let seed = 5221 + woodland % 6 * 420 + Object.keys(palettes).indexOf(tone) * 109;
    const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
    const gradient = ctx.createLinearGradient(0, 0, w * .56, h);
    gradient.addColorStop(0, dark);
    gradient.addColorStop(.53, middle);
    gradient.addColorStop(1, light);
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,w,h);
    const wash = (x,y,r,color) => {
      const glow = ctx.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,color); glow.addColorStop(1,color.slice(0,7)+'00');
      ctx.fillStyle = glow; ctx.fillRect(0,0,w,h);
    };
    const band = (y, height, color, phase = 0) => {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0,h); ctx.lineTo(0,y);
      for (let x = 0; x <= w + 15; x += 12) ctx.lineTo(x, y + height * Math.sin(x / w * 4.3 + phase));
      ctx.lineTo(w,h); ctx.fill();
    };
    wash(w*.74,h*.20,Math.max(w,h)*.42,light+'88');
    switch (tone) {
      case 'forest':
      case 'garden':
        band(h*.49,h*.085,dark+'55',.8);
        band(h*.67,h*.086,middle+'97',2.7);
        for (let i=0;i<34;i++) {
          const x = rand()*w, y = h*(.19+rand()*.38), s = 10+rand()*33;
          if (tone === 'forest') {
            path(ctx,[[x-s*.10,y],[x+s*.09,y],[x+s*.01,y-s*3]],dark+'98');
            for(let j=0;j<4;j++) path(ctx,[[x,y-s*(3.7-j*.59)],[x-s*(.53+j*.12),y-s*(2.8-j*.59)],[x+s*(.53+j*.12),y-s*(2.84-j*.59)]],dark+'63');
          } else {
            ellipse(ctx,x,y,s*1.12,s*.45,middle+'98');
            for(let j=0;j<5;j++) ellipse(ctx,x+rand()*s-s*.5,y-rand()*s*.37,2+rand()*4,2,'#e6bea379');
          }
        }
        if (tone === 'forest' && woodland % 6 === 2) band(h*.81,h*.063,'#a3c7b982',.5);
        else band(h*.84,h*.062,light+'4b',1+woodland%6);
        break;
      case 'coast':
        band(h*.35,h*.025,dark+'60',.4);
        band(h*.50,h*.04,middle+'bc',2.1);
        band(h*.57,h*.044,'#e4e9d49a',2.1);
        band(h*.58,h*.045,light,2.1);
        wash(w*.22,h*.79,h*.35,'#e8c89c87');
        break;
      case 'mountain':
      case 'snow':
        for(let i=0;i<4;i++) {
          const y = h*(.40+i*.066);
          const peaks = [[0,y],[w*.12,y-h*(.19-i*.017)],[w*.30,y-h*.054],[w*.51,y-h*(.23-i*.025)],[w*.70,y-h*.062],[w*.83,y-h*.139],[w,y],[w,h],[0,h]];
          path(ctx,peaks,(tone==='snow'?light:i%2?middle:dark)+['77','8e','85','67'][i]);
        }
        band(h*.66,h*.058,light+'73',1.2);
        break;
      case 'sky':
        for(let i=0;i<24;i++) {
          const x=rand()*w,y=h*(.19+rand()*.52),r=17+rand()*w*.13;
          ellipse(ctx,x,y,r,r*.20,'#f8f2de51');
        }
        path(ctx,[[w*.16,h*.69],[w*.31,h*.59],[w*.67,h*.60],[w*.87,h*.70],[w*.60,h*.89],[w*.40,h*.91]],middle+'a9');
        ellipse(ctx,w*.50,h*.67,w*.36,h*.095,light+'ae');
        break;
      case 'desert':
        ellipse(ctx,w*.76,h*.24,w*.12,w*.12,light+'b1');
        for(let i=0;i<6;i++) band(h*(.40+i*.10),h*.073,i%2?dark+'39':light+'65',i*1.45);
        break;
      case 'moon':
        ellipse(ctx,w*.77,h*.23,w*.105,w*.105,'#a5c4d5bc');
        ellipse(ctx,w*.74,h*.21,w*.067,w*.035,'#b9c8ab80',-.43);
        band(h*.48,h*.038,light+'74',1.1); band(h*.60,h*.062,middle,1.6);
        for(let i=0;i<22;i++) {
          const x=rand()*w,y=h*(.57+rand()*.39),r=9+rand()*w*.093;
          ellipse(ctx,x,y,r,r*.31,light+'59',-.13);
          ellipse(ctx,x,y+1,r*.80,r*.24,dark+'69',-.13);
        }
        break;
      default:
        for(let i=0;i<8;i++) wash(w*(.1+rand()*.8),h*(.2+rand()*.58), h*(.17+rand()*.13), (i%2?middle:light)+'39');
        if (tone==='cosmos') {
          for(let i=0;i<10;i++) ellipse(ctx,w*.51,h*.32,w*(.28+i*.046),h*(.019+i*.013), i%2?'#d7c4ce13':'#8dadd21c',-.56);
          wash(w*.52,h*.33,w*.32,'#e5ccba74');
        } else {
          for(let i=0;i<8;i++) path(ctx,[[w*.53,h*.29],[w*(i/7),h]],'#a3c7d320',1);
        }
        for(let i=0;i<150;i++) ellipse(ctx,rand()*w,rand()*h,.3+rand()*1.1,.3+rand()*.9,'#efe9dc60');
    }
    for(let i=0;i<2400;i++) {
      const x=rand()*w,y=rand()*h;
      ctx.fillStyle = i%2?'#f9efcf14':'#15252413';
      ctx.fillRect(x,y,1+rand()*2,1+rand()*2);
    }
  }
  function atmosphere(ctx,w,h,t,tone,weather) {
    ctx.drawImage(terrain,0,0,w,h);
    ctx.fillStyle = 'rgba(18,28,48,'+(.13+.09*Math.sin(t/54000))+')';
    ctx.fillRect(0,0,w,h);
    if(tone==='coast') {
      for(let i=0;i<3;i++) {
        const y=h*(.573+i*.018)+Math.sin(t/5200+i)*4;
        ctx.beginPath(); ctx.moveTo(0,y);
        ctx.quadraticCurveTo(w*.39,y+h*.040,w,y-h*.038);
        ctx.strokeStyle='#f6e9da66'; ctx.lineWidth=i===0?2:.7; ctx.stroke();
      }
    }
    if(weather==='細雨') {
      ctx.strokeStyle='#e9ecec30';ctx.lineWidth=.8;ctx.beginPath();
      for(let i=0;i<29;i++) {
        const x=(i*71+t*.014)%w,y=(i*103+t*.054)%h;
        ctx.moveTo(x,y);ctx.lineTo(x-3,y+9);
      }
      ctx.stroke();
    } else {
      const snow=tone==='snow', star=['moon','stars','cosmos'].includes(tone);
      for(let i=0;i<(snow?26:13);i++) {
        const y=(i*121+(snow?t*.013:0))%h;
        const x=(i*67+t*.004+Math.sin(t*.0005+i)*16+w)%w;
        const a=38+Math.round((1+Math.sin(t*.0011+i))*28);
        ellipse(ctx,x,y,snow?1.7:1,1.1,(star?'#fff2d8':'#ebe9bb')+a.toString(16));
      }
    }
    if(weather==='薄霧'||tone==='mountain'||tone==='sky') {
      const y=h*.38+Math.sin(t*.00025)*27;
      const fog=ctx.createLinearGradient(0,y-65,0,y+65);
      fog.addColorStop(0,'#e9ede200');fog.addColorStop(.5,'#e9ede235');fog.addColorStop(1,'#e9ede200');
      ctx.fillStyle=fog;ctx.fillRect(0,y-65,w,130);
    }
  }
  function makeSprite(shape, variation) {
    const canvas = document.createElement('canvas');
    canvas.width=144;canvas.height=144;
    const ctx=canvas.getContext('2d');
    ctx.translate(72,72);ctx.scale(96,96);
    let [color, light, dark] = subject[shape];
    if(shape==='pebble') color=['#d0987f','#a6b58b','#9c94b1','#dfb882'][variation];
    ellipse(ctx,0,.105,.48,.12,'#19273031');
    ctx.lineCap='round';ctx.lineJoin='round';
    const outline = points => {path(ctx,points,color);path(ctx,[...points,points[0]],dark,.023);};
    const line = (pts, ink = light, width = .018) => path(ctx,pts,ink,width);
    switch (shape) {
      case 'wood':
        line([[-.49,.05],[-.19,-.01],[.09,.045],[.49,-.03]],dark,.119);
        line([[-.49,.037],[-.19,-.014],[.09,.035],[.49,-.05]],color,.084);
        line([[-.46,.014],[-.2,-.035],[.1,.01],[.42,-.05]],light,.017);
        line([[.08,.02],[.24,-.14-variation*.036],[.34,-.20]],color,.047);
        break;
      case 'shell':
        outline([[-.40,.19],[-.47,-.09],[-.31,-.32],[-.11,-.37],[.04,-.42],[.28,-.33],[.44,-.16],[.43,.08],[.23,.27],[-.14,.29]]);
        for(let j=-2;j<=2;j++) line([[.01,.23],[j*.105,-.04],[j*.17,-.25]],j%2?light:dark,.024);
        break;
      case 'stone':
      case 'pebble':
      case 'space': {
        const pts=shape==='space'?[[-.49,.11],[-.42,-.25],[-.17,-.21],[.06,-.40],[.41,-.23],[.48,.13],[.16,.31],[-.18,.26]]:
          [[-.46,.09],[-.33,-.19],[-.09,-.30],[.26,-.23],[.46,.03],[.30,.22],[-.19,.28]];
        outline(pts);
        path(ctx,[pts[0],pts[1],pts[2],pts[3],[.14,.07]],light+'a0');
        if(shape==='space') for(let j=0;j<3;j++) ellipse(ctx,(j-1)*.20,.14-j*.09,.054,.037,dark+'94');
        break;
      }
      case 'leaf':
      case 'chime':
        ctx.beginPath();ctx.moveTo(-.50,.12);ctx.bezierCurveTo(-.37,-.28,.08,-.29,.48,-.12);ctx.bezierCurveTo(.30,.23,-.20,.30,-.50,.12);
        ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=dark;ctx.lineWidth=.026;ctx.stroke();
        line([[-.53,.17],[-.22,.08],[.09,.02],[.43,-.13]],shape==='leaf'?dark:light,.023);
        for(let i=0;i<5;i++){
          const x=-.29+i*.14;
          line([[x,.09-i*.037],[x+.095,-.13-i*.008]],light,.016);
          line([[x,.09-i*.037],[x+.155,.19-i*.042]],light,.016);
        }
        break;
      case 'cone':
        outline([[-.40,-.06],[-.29,-.21],[.04,-.32],[.36,-.19],[.48,.08],[.33,.25],[-.02,.29],[-.33,.15]]);
        for(let j=0;j<4;j++) for(let k=-1;k<=1;k++){
          const x=-.25+j*.17,y=k*.125+(j%2)*.032;
          line([[x-.05,y-.04],[x+.02,y+.037],[x+.09,y-.023]],k%2?light:dark,.035);
        }
        break;
      case 'star':
        outline(Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=i%2?.13:.44;return [Math.cos(a)*r,Math.sin(a)*r];}));
        ellipse(ctx,0,0,.13,.12,light);
        break;
      case 'glass':
        outline([[-.37,.08],[-.14,-.31],[.17,-.39],[.42,-.14],[.30,.18],[.01,.32]]);
        path(ctx,[[-.14,-.31],[.17,-.39],[.06,.02],[-.37,.08]],light);
        path(ctx,[[.06,.02],[.42,-.14],[.30,.18],[.01,.32]],dark+'77');
        break;
    }
    return canvas;
  }
  function object(ctx,o,shape) {
    const key=shape+o.variant;
    if(!sprites.has(key)) sprites.set(key,makeSprite(shape,o.variant));
    const size=o.size*1.5;
    ctx.save();
    ctx.globalAlpha=o.life;
    ctx.translate(o.x,o.y);
    ctx.rotate(o.angle);
    ctx.drawImage(sprites.get(key),-size/2,-size/2,size,size);
    ctx.restore();
  }
  window.TwigArt={palette,backdrop,atmosphere,object,motion};
})();
