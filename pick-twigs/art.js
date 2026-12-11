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
  function atmosphere(ctx,w,h,t,effect) {
    ctx.drawImage(terrain,0,0,w,h);
    if(effect==='still')return;
    const seconds=t/1000;
    const wrap=(value,max)=>((value%max)+max)%max;
    const scale=Math.max(.72,Math.min(1.5,w/430));
    ctx.fillStyle='rgba(18,28,48,'+(.10+.045*Math.sin(t/54000))+')';
    ctx.fillRect(0,0,w,h);
    switch(effect) {
      case 'leaves':
        for(let i=0;i<13;i++){
          const y=wrap(i*127+seconds*(8+i%4*3),h+48)-24;
          const x=wrap(i*83+seconds*7+Math.sin(seconds*.90+i)*34,w+28)-14;
          const tilt=seconds*.52+i;
          ellipse(ctx,x,y,(3+i%3)*scale,1.5*scale,i%2?'#e7b56776':'#afcc8470',tilt);
        }
        break;
      case 'tide':
        for(let i=0;i<4;i++){
          const y=h*(.555+i*.017)+Math.sin(seconds*.55+i*.48)*8;
          ctx.beginPath();ctx.moveTo(0,y);
          ctx.bezierCurveTo(w*.26,y+h*.026,w*.64,y+h*.035,w,y-h*.031);
          ctx.strokeStyle=i%2?'#d5e9db53':'#f8f1dc91';ctx.lineWidth=i===0?2:1;ctx.stroke();
          for(let j=0;j<7;j++){
            const x=w*(j+.45)/7+Math.sin(seconds*.7+j)*9;
            ellipse(ctx,x,y+h*.027*Math.sin(x/w*Math.PI*1.6),1.7,.7,'#fff5d665');
          }
        }
        break;
      case 'mist':
        for(let i=0;i<3;i++){
          const y=h*(.27+i*.16)+Math.sin(seconds*.18+i)*17;
          const gradient=ctx.createLinearGradient(0,y-44,0,y+44);
          gradient.addColorStop(0,'#edf1e300');
          gradient.addColorStop(.5,i===1?'#edf1e352':'#edf1e32b');
          gradient.addColorStop(1,'#edf1e300');
          ctx.fillStyle=gradient;ctx.fillRect(0,y-44,w,88);
        }
        break;
      case 'rain':
        ctx.strokeStyle='#e5f1ef59';ctx.lineWidth=.8;
        ctx.beginPath();
        for(let i=0;i<38;i++){
          const y=wrap(i*79+seconds*(92+i%3*13),h+14)-7;
          const x=wrap(i*71+seconds*13,w);
          ctx.moveTo(x,y);ctx.lineTo(x-3,y+10);
        }
        ctx.stroke();
        for(let i=0;i<9;i++){
          const ripple=(seconds*.62+i*.317)%1;
          const x=w*(.12+(i*31%77)/100),y=h*(.52+(i*13%31)/100);
          ctx.beginPath();ctx.ellipse(x,y,2+ripple*20,1+ripple*6,0,0,Math.PI*2);
          ctx.strokeStyle='rgba(223,241,234,'+(.34*(1-ripple))+')';ctx.stroke();
        }
        break;
      case 'snow':
        for(let i=0;i<30;i++){
          const near=i%4===0;
          const y=wrap(i*121+seconds*(near?25:11),h);
          const x=wrap(i*67+seconds*4+Math.sin(seconds*.48+i)*13,w);
          ellipse(ctx,x,y,near?2.2:1.15,near?2:1,near?'#fffdf0b6':'#f1f5ed77');
        }
        break;
      case 'clouds':
        for(let i=0;i<8;i++){
          const x=wrap(i*w*.22+seconds*(4+i%3),w+170)-85;
          const y=h*(.22+(i*11%45)/100);
          ellipse(ctx,x,y,(38+i%3*20)*scale,7+i%3*4,i%2?'#fff6d92b':'#f2f8e949');
          ellipse(ctx,x+30,y-3,36*scale,8,'#fff9e323');
        }
        for(let i=0;i<8;i++){
          const x=wrap(i*73+seconds*4+Math.sin(seconds*.35+i)*26,w);
          const y=wrap(i*101-seconds*7,h);
          ellipse(ctx,x,y,1.7,2.6,'#fff9df77',.5);
        }
        break;
      case 'sand':
        ctx.lineWidth=1;ctx.strokeStyle='#fff0c05d';ctx.beginPath();
        for(let i=0;i<27;i++){
          const x=wrap(i*71+seconds*(24+i%5*8),w+25)-12;
          const y=h*(.40+(i*17%52)/100)+Math.sin(seconds*.48+i)*4;
          ctx.moveTo(x,y);ctx.lineTo(x+4+i%4*4,y-.9);
        }
        ctx.stroke();
        break;
      case 'drift':
        for(let i=0;i<21;i++){
          const x=wrap(i*67+seconds*(2+i%3)+Math.sin(seconds*.27+i)*12,w);
          const y=h*(.22+(i*37%70)/100)+Math.sin(seconds*.42+i)*12;
          ellipse(ctx,x,y,1+i%4*.48,1.0+i%4*.39,i%3?'#d5dbe881':'#f1dccb9c');
        }
        break;
      case 'meteors':
        for(let i=0;i<28;i++){
          const a=.18+.22*(1+Math.sin(seconds*.9+i))/2;
          ellipse(ctx,wrap(i*99,w),wrap(i*73,h),i%6===0?1.6:1,1,'rgba(239,235,255,'+a+')');
        }
        for(let i=0;i<2;i++){
          const phase=wrap(seconds+i*8,17);
          if(phase>2.1)continue;
          const x=w*(.12+phase*.31),y=h*(.16+i*.20+phase*.11);
          const gradient=ctx.createLinearGradient(x-40,y-15,x,y);
          gradient.addColorStop(0,'#e0e0ff00');gradient.addColorStop(1,'#f4ebffb8');
          path(ctx,[[x-40,y-15],[x,y]],gradient,1.25);
        }
        break;
      case 'aurora':
        for(let i=0;i<4;i++){
          const y=h*(.24+i*.05)+Math.sin(seconds*.25+i)*20;
          ctx.beginPath();ctx.moveTo(-8,y+24);
          ctx.bezierCurveTo(w*.23,y-40,w*.64,y+72,w+8,y-22);
          ctx.strokeStyle=['#a1e4cb64','#b0a8ef4b','#e1bbdb2f','#9adfe42c'][i];
          ctx.lineWidth=2+i*5;ctx.stroke();
        }
    }
  }
  function makeSprite(shape, variation) {
    const canvas = document.createElement('canvas');
    canvas.width=144;canvas.height=144;
    const ctx=canvas.getContext('2d');
    ctx.translate(72,72);ctx.scale(96,96);
    let [color, light, dark] = subject[shape];
    const lean=variation%5-2;
    const tint=['#d0987f','#a6b58b','#9c94b1','#dfb882','#b47c67','#7c9ea0','#d2baa2','#9ba688','#b78c9f','#ac805d'];
    if(shape==='pebble')color=tint[variation];
    ctx.scale(.90+(variation%5)*.05,.86+Math.floor(variation/2)*.065);
    ctx.rotate(lean*.035);
    ellipse(ctx,0,.105,.48,.12,'#19273031');
    ctx.lineCap='round';ctx.lineJoin='round';
    const outline = points => {path(ctx,points,color);path(ctx,[...points,points[0]],dark,.023);};
    const line = (pts, ink = light, width = .018) => path(ctx,pts,ink,width);
    switch (shape) {
      case 'wood':
        line([[-.49,.05],[-.19,-.01],[.09,.045],[.49,-.03]],dark,.119);
        line([[-.49,.037],[-.19,-.014],[.09,.035],[.49,-.05]],color,.084);
        line([[-.46,.014],[-.2,-.035],[.1,.01],[.42,-.05]],light,.017);
        line([[.08,.02],[.24,-.14-variation*.019],[.34,-.20]],color,.047);
        if(variation>=5)line([[-.22,.012],[-.35,.13+lean*.018]],color,.04);
        break;
      case 'shell':
        outline([[-.40,.19],[-.47,-.09],[-.31,-.32],[-.11,-.37],[.04,-.42],[.28,-.33],[.44,-.16],[.43,.08],[.23,.27],[-.14,.29]]);
        for(let j=-2-(variation%2);j<=2+(variation%2);j++)
          line([[.01,.23],[j*.095,-.04],[j*.125,-.24+lean*.014]],j%2?light:dark,.024);
        break;
      case 'stone':
      case 'pebble':
      case 'space': {
        let pts=shape==='space'?[[-.49,.11],[-.42,-.25],[-.17,-.21],[.06,-.40],[.41,-.23],[.48,.13],[.16,.31],[-.18,.26]]:
          [[-.46,.09],[-.33,-.19],[-.09,-.30],[.26,-.23],[.46,.03],[.30,.22],[-.19,.28]];
        pts=pts.map(([x,y],i)=>[x+Math.sin(i*3+variation)*.049,y+Math.cos(i*2+variation)*.047]);
        outline(pts);
        path(ctx,[pts[0],pts[1],pts[2],pts[3],[.14,.07]],light+'a0');
        if(shape==='space') for(let j=0;j<3;j++) ellipse(ctx,(j-1)*.20,.14-j*.09,.054,.037,dark+'94');
        break;
      }
      case 'leaf':
      case 'chime':
        ctx.beginPath();ctx.moveTo(-.50,.12);ctx.bezierCurveTo(-.37,-.28+lean*.029,.08,-.29,.48,-.12);ctx.bezierCurveTo(.30,.23,-.20,.24+variation*.014,-.50,.12);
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
        outline(Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=i%2?.12+variation*.006:.42+Math.sin(i+variation)*.045;return [Math.cos(a)*r,Math.sin(a)*r];}));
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
