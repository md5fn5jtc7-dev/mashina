'use strict';
// Японские фоны «Машины». Каждый рисуется кодом под размер экрана: H всегда 860, ширина W зависит от экрана.
// У каждого фона есть дневной и ночной вид.
const BG = (() => {
  const DAY = {paper:'#EFDCB4', far:'#A9C4B0', mid:'#5F9A93', teal:'#28707A', deep:'#17505C', line:'#123E49', cream:'#F6E8C8', sun:'#C73A1C', coral:'#E58A66', coral2:'#C9583A', gold:'#DDA545', branch:'#1D4A54'};
  const NIGHT = {paper:'#0F1E29', far:'#17323D', mid:'#1F4A55', teal:'#1A5560', deep:'#103A45', line:'#050E14', cream:'#C9BC97', sun:'#A93A22', coral:'#C06E54', coral2:'#8E3F2B', gold:'#B08637', branch:'#2E606B'};
  let P = DAY, W = 400, seed = 1; const H = 860, f = n => Math.round(n*10)/10;
  const rnd = (a = 0, b = 1) => { seed = (seed*16807) % 2147483647; return a + (b-a)*(seed/2147483647); };
  const path = (d, fill = 'none', st = '', w = 0, x = '') => `<path d="${d}" fill="${fill}"${st ? ` stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''} ${x}/>`;
  const circ = (x,y,r,fill,st = '',w = 0) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"${st ? ` stroke="${st}" stroke-width="${w}"` : ''}/>`;
  const at = (x,y,s,rot,body,flip) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${flip ? -s : s} ${s})">${body}</g>`;
  // плавная кривая через точки
  const curve = (p, n = 14) => { const out = []; for(let i = 0; i < p.length-1; i++){ const a = p[i-1] || p[i], b = p[i], c = p[i+1], d = p[i+2] || c; for(let k = 0; k < n; k++){ const t = k/n, q = j => .5*(2*b[j] + (c[j]-a[j])*t + (2*a[j]-5*b[j]+4*c[j]-d[j])*t*t + (3*b[j]-a[j]-3*c[j]+d[j])*t*t*t); out.push([q(0),q(1)]); } } out.push(p[p.length-1]); return out; };
  const norm = c => c.map((p,i) => { const a = c[Math.max(0,i-1)], b = c[Math.min(c.length-1,i+1)], dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx,dy) || 1; return [-dy/l, dx/l]; });
  const poly = p => 'M' + p.map(q => f(q[0]) + ' ' + f(q[1])).join('L');
  const ribbon = (c, w, from = -1, to = 1) => { const m = norm(c), g = k => c.map((p,i) => { const r = w(i/(c.length-1)); return [p[0]+m[i][0]*r*k, p[1]+m[i][1]*r*k]; }); return poly([...g(from), ...g(to).reverse()]) + 'Z'; };

  /* ---- детали ---- */
  const sun = (x,y,r) => circ(x,y,r,P.sun);
  function flower(x,y,r,rot = rnd(0,72)){
    let s = ''; for(let i = 0; i < 5; i++) s += `<path transform="rotate(${i*72})" d="M0 0C-9 -5 -11 -15 -5 -21L0 -17L5 -21C11 -15 9 -5 0 0Z" fill="${P.coral}" stroke="${P.line}" stroke-width="1.7" stroke-linejoin="round"/>`;
    for(let i = 0; i < 10; i++){ const a = i*36*Math.PI/180, l = i%2 ? 7 : 10; s += `<path d="M0 0L${f(Math.sin(a)*l)} ${f(-Math.cos(a)*l)}" stroke="${P.line}" stroke-width="1"/>` + circ(Math.sin(a)*l,-Math.cos(a)*l,1.2,P.line); }
    return at(x,y,r/21,rot,s);
  }
  const bud = (x,y,r,rot) => at(x,y,r/10,rot,path('M0 2C-7 -2 -6 -11 0 -15C6 -11 7 -2 0 2Z',P.coral,P.line,1.7) + path('M-4 1C-2 -3 2 -3 4 1L0 5Z',P.branch,P.line,1.2));
  const limb = (p,w) => path(ribbon(curve(p,8), t => w*(1-t*.82)), P.branch);
  // ветка сакуры: растёт из (0,0) влево-вниз
  function sakura(x,y,s,rot,flip){
    const b = limb([[30,-14],[0,0],[-38,14],[-70,12],[-112,34],[-160,30]],6) + limb([[-38,14],[-52,44],[-84,66],[-112,72]],3.6) + limb([[0,0],[-6,36],[-26,62],[-30,92]],3.6) + limb([[-70,12],[-92,-10],[-124,-18]],3) + limb([[-20,8],[-40,-16],[-48,-38]],3);
    const fl = [[-60,14,21],[-104,36,19],[-30,64,20],[-82,64,18],[-94,-10,17],[-46,-30,17],[-6,22,18]].map(q => flower(...q)).join('');
    const bd = [[-160,30,9,-80],[-136,16,8,-40],[-112,76,9,-110],[-126,-20,8,-70],[-30,96,9,180],[-52,-50,8,-20],[-140,42,8,-130],[-14,84,8,150]].map(q => bud(...q)).join('');
    return at(x,y,s,rot,b+bd+fl,flip);
  }
  function fuji(cx,base,w,h){
    const t = w*.09, y = base-h, side = d => `C${f(cx+d*w*.16)} ${f(base-h*.62)} ${f(cx+d*w*.3)} ${f(base-h*.2)} ${f(cx+d*w*.5)} ${base}`;
    const body = `M${f(cx-t)} ${f(y)}Q${f(cx-t*.4)} ${f(y+5)} ${cx} ${f(y+1)}T${f(cx+t)} ${f(y)}${side(1)}L${f(cx-w*.5)} ${base}C${f(cx-w*.3)} ${f(base-h*.2)} ${f(cx-w*.16)} ${f(base-h*.62)} ${f(cx-t)} ${f(y)}Z`;
    // снежная шапка с языками
    const n = 9, half = w*.2, pts = []; for(let i = 0; i <= n*2; i++){ const u = -1 + i/n; pts.push([cx+u*half*1.02, y+h*(.43 - .1*Math.abs(u)*-1) - (i%2 ? h*rnd(.1,.2) : 0) - h*.05]); }
    const id = 'f' + Math.round(cx) + Math.round(h); let str = '';
    for(let i = 0; i < 26; i++){ const u = rnd(-.8,.8), v = rnd(.42,.9), sx = cx+u*w*(.1+v*.36), sy = y+h*v, l = h*rnd(.06,.13); str += path(`M${f(sx)} ${f(sy)}q${f(u*l*.5+2)} ${f(l*.4)} ${f(u*l*1.3)} ${f(l)}q${f(-u*l*.8-4)} ${f(-l*.5)} ${f(-u*l*1.3)} ${f(-l)}Z`,P.deep); }
    return `<clipPath id="${id}"><path d="${body}"/></clipPath>` + path(body,P.teal) + `<g clip-path="url(#${id})">${path(`M${f(cx-half*1.3)} ${f(y-10)}L` + pts.map(q => f(q[0])+' '+f(q[1])).join('L') + `L${f(cx+half*1.3)} ${f(y-10)}Z`,P.cream)}${str}${[-.35,-.05,.28].map(u => path(`M${f(cx+u*t*1.4)} ${f(y+h*.08)}q${f(u*8)} ${f(h*.07)} ${f(u*24)} ${f(h*.15)}`,'none',P.teal,2.6)).join('')}</g>` + path(body,'none',P.line,2.4);
  }
  // холмы с кудрявым краем
  function hills(y,amp,fill,edge,step = 26,ph = 0){
    let d = `M-20 ${H}V${f(y)}`; for(let x = -20; x < W+20; x += step){ const y2 = y - amp*(.5+.5*Math.sin((x+step)/90+ph)), up = step*.62; d += `Q${f(x+step*.5)} ${f(y2-up)} ${f(x+step)} ${f(y2)}`; } return path(d+`V${H}Z`,fill,edge,1.8);
  }
  function water(y0,y1,col,n,a = 1){ let s = ''; for(let i = 0; i < n; i++){ const v = i/n, y = y0+(y1-y0)*Math.pow(v,1.15), l = rnd(24,70)*(.7+v), x = rnd(-20,W), t = 1.2+v*2.4; s += path(`M${f(x)} ${f(y)}q${f(l/2)} ${f(-t*2)} ${f(l)} 0q${f(-l/2)} ${f(t*1.4)} ${f(-l)} 0Z`,col); } return `<g opacity="${a}">${s}</g>`; }
  function torii(x,y,s,c = P.deep){
    const L = P.line; return at(x,y,s,0, path('M-46 0L-42 -112H-30L-32 0ZM46 0L42 -112H30L32 0Z',c,L,2.2) + path('M-66 -92H66V-78H-66Z',c,L,2.2) + path('M-7 -112H7V-92H-7Z',c,L,2.2) + path('M-84 -140Q0 -118 84 -140L78 -120Q0 -104 -78 -120Z',c,L,2.2) + path('M-88 -146Q0 -124 88 -146L85 -137Q0 -116 -85 -137Z',P.sun,L,2) + path('M-50 0H-28V-9H-50ZM28 0H50V-9H28Z',P.line));
  }
  function pinePad(x,y,r){ let s = path(`M${f(-r)} 3Q${f(-r*.9)} ${f(-r*.55)} 0 ${f(-r*.6)}T${f(r)} 3Q0 ${f(r*.22)} ${f(-r)} 3Z`,P.teal,P.cream,2); for(let i = -8; i <= 8; i++){ const a = i*10*Math.PI/180; s += path(`M${f(i*r*.045)} 3L${f(Math.sin(a)*r*.93)} ${f(-Math.cos(a)*r*.54+Math.abs(i)*.2)}`,'none',P.line,2); } return at(x,y,1,0,s); }
  function pine(x,y,s,flip){ return at(x,y,s,0, limb([[20,130],[6,90],[-4,54],[-34,36],[-30,0],[-62,-26],[-64,-58]],13) + limb([[-30,38],[-66,48],[-112,44]],6) + limb([[-36,4],[-6,-14],[14,-14]],5) + limb([[0,72],[-40,92],[-86,96]],6) + [[-116,46,42],[-72,44,36],[-92,96,46],[-40,92,34],[20,-14,38],[-64,-60,48],[-24,-36,32]].map(q => pinePad(...q)).join(''),flip); }
  // облако-завиток
  function cloud(x,y,s,fill = P.cream,flip){ const L = P.line; return at(x,y,s,0, path('M-92 22C-112 22 -112 -4 -90 -4C-92 -28 -58 -34 -50 -16C-46 -46 -2 -48 4 -20C18 -40 52 -30 48 -6C70 -14 90 2 78 22Z',fill,L,2.2) + path('M-78 10C-92 8 -86 -6 -76 0M-34 12C-54 10 -50 -14 -34 -10C-22 -6 -28 6 -36 2M22 12C2 10 4 -18 22 -14C36 -10 30 6 20 2M62 12C52 10 54 -2 62 0','none',L,2),flip); }
  function mist(y,col,o){ let s = ''; for(let i = 0; i < 4; i++){ const x = rnd(-60,W-80), l = rnd(120,220); s += `<rect x="${f(x)}" y="${f(y+i*15)}" width="${f(l)}" height="11" rx="5.500" fill="${col}"/>`; } return `<g opacity="${o}">${s}</g>`; }
  // гребень волны с пеной-когтями, смотрит вправо
  function claw(x,y,s,flip){
    const L = P.line, body = 'M-150 120C-140 20 -96 -70 -8 -92C48 -104 98 -78 108 -30C90 -52 64 -56 46 -40C20 -18 24 30 60 62C84 84 120 104 160 120Z';
    let foam = '', c = curve([[-96,-34],[-56,-78],[-8,-98],[48,-98],[92,-68],[110,-24]],7); c.forEach((p,i) => { if(i%2) return; const r = 9+5*Math.sin(i*1.7); foam += circ(p[0],p[1],r,P.cream,L,2); });
    const tip = [[104,-22,20],[92,-36,60],[76,-46,80],[58,-44,100],[42,-32,120]].map(([a,b,q]) => `<g transform="translate(${a} ${b}) rotate(${q-60})">${path('M-7 -4C-8 8 -2 14 -6 26C4 20 10 10 7 -4Z',P.cream,L,1.8)}</g>`).join('');
    const st = [[-128,112,-112,14,-62,-56,0,-74],[-104,114,-88,30,-46,-36,10,-58],[-78,116,-62,44,-32,-10,18,-38],[-50,117,-38,60,-18,20,14,-8],[-18,118,-12,80,-2,56,16,34],[18,119,20,100,26,88,40,74]].map(q => path(`M${q[0]} ${q[1]}C${q[2]} ${q[3]} ${q[4]} ${q[5]} ${q[6]} ${q[7]}`,'none',P.cream,4)).join('');
    return at(x,y,s,0,path(body,P.teal,L,2.6)+st+tip+foam,flip);
  }
  function swell(y,amp,len,fill,ph = 0){
    let d = `M${-len} ${H}V${y}`, st = '', fo = ''; for(let x = -len+ph; x < W+len; x += len){ d += `C${f(x+len*.3)} ${f(y+2)} ${f(x+len*.5)} ${f(y-amp)} ${f(x+len*.72)} ${f(y-amp)}C${f(x+len*.86)} ${f(y-amp)} ${f(x+len*.84)} ${f(y)} ${f(x+len)} ${f(y)}`;
      for(let k = 1; k < 5; k++) st += path(`M${f(x+len*(.12+k*.02))} ${f(y+12*k)}C${f(x+len*.42)} ${f(y+11*k)} ${f(x+len*.52)} ${f(y-amp+13*k)} ${f(x+len*.74)} ${f(y-amp+13*k)}`,'none',P.cream,2.4);
      for(let k = 0; k < 5; k++) fo += circ(x+len*(.6+k*.055),y-amp+Math.abs(k-1.500)*3.500,7-k*.5,P.cream,P.line,1.6); }
    return path(d+`V${H}Z`,fill,P.line,2.4) + `<g opacity=".8">${st}</g>` + fo;
  }

  /* ---- дракон ---- */
  function dragonHead(x,y,s,rot){
    const L = P.line, G = P.gold, B = P.teal;
    const flame = (a,b,q,l,c) => `<g transform="translate(${a} ${b}) rotate(${q})">${path(`M0 -11C${l*.3} -17 ${l*.55} -2 ${l} -12C${l*.75} 6 ${l*.35} 14 0 11Z`,c,L,2)}</g>`;
    return at(x,y,s,rot,
      [[8,-26,-62,58],[16,-14,-38,70],[20,0,-14,76],[20,12,10,70],[14,24,34,62],[2,32,58,48]].map((q,i) => flame(...q,i%2 ? P.coral : P.sun)).join('') +
      path('M-14 -34C-6 -58 14 -66 20 -92C28 -72 24 -60 16 -50C30 -54 38 -64 46 -80C48 -56 30 -36 4 -26Z',P.cream,L,2.2) + path('M-32 -34C-30 -56 -16 -66 -16 -88C-6 -72 -8 -50 -16 -32Z',P.cream,L,2.2) +
      path('M-34 6L-92 2L-86 24L-30 24Z',P.coral2,L,1.500) +
      path('M-40 20C-58 10 -74 8 -92 16C-84 22 -70 24 -44 26Z',P.sun,L,1.6) +
      path('M20 16C-4 16 -26 12 -38 14C-50 24 -70 27 -84 22C-98 22 -100 36 -88 40C-60 52 -14 50 18 34Z',B,L,2.4) +
      path('M20 -30C2 -46 -22 -48 -40 -36C-50 -40 -62 -34 -70 -28C-80 -34 -96 -36 -104 -26C-114 -18 -112 -2 -100 0C-84 2 -70 -4 -58 2C-46 8 -40 14 -30 18C-14 22 6 22 22 18Z',B,L,2.4) +
      path('M-100 0L-96 11L-90 0ZM-84 -1L-80 8L-75 -2ZM-68 -1L-63 10L-57 2ZM-52 5L-47 13L-42 10ZM-86 22L-83 12L-77 23ZM-68 25L-63 15L-58 24Z',P.cream,L,1.300) +
      path('M-104 -14C-100 -22 -92 -20 -92 -13C-94 -8 -101 -8 -104 -14Z',P.coral2,L,1.600) + path('M-74 -14C-68 -18 -62 -16 -58 -10M-78 -8C-70 -10 -66 -6 -62 -2','none',L,1.800) +
      path('M-52 -20C-44 -34 -26 -34 -20 -20C-30 -10 -44 -10 -52 -20Z',P.cream,L,2.200) + circ(-38,-20,5.500,P.sun,L,1.500) + circ(-39,-20,2.200,L) +
      path('M-58 -26C-50 -42 -30 -46 -14 -34C-4 -40 8 -42 14 -38C8 -30 -2 -24 -12 -22C-26 -34 -44 -34 -58 -26Z',G,L,2) +
      path('M-8 -8C2 -14 12 -10 14 -2C10 6 0 8 -8 2','none',L,2) +
      path('M-66 42C-72 54 -66 62 -74 74C-60 70 -54 58 -54 46ZM-46 46C-50 58 -44 66 -50 78C-36 72 -32 58 -34 47ZM-26 46C-28 56 -20 62 -24 72C-12 66 -10 54 -14 44Z',G,L,1.800));
  }
  const whisk = (p,w = 2.600) => path(ribbon(curve(p,10), t => w*(1-t*.8)),P.gold,P.line,1);
  function leg(x,y,s,rot,flip){ const L = P.line, B = P.teal, cl = [[34,36,-10],[46,24,-50],[24,46,25],[44,46,-28]].map(([a,b,q]) => `<g transform="translate(${a} ${b}) rotate(${q})">${path('M-5 -4C-6 8 0 14 -4 25C7 18 9 6 6 -4Z',P.cream,L,1.800)}</g>`).join('');
    return at(x,y,s,rot,path('M-20 -14C0 -26 22 -14 26 4C34 10 48 14 50 26C46 40 30 48 20 42C16 30 6 26 -4 24C-18 20 -26 4 -20 -14Z',B,L,2.400)+cl+path('M-8 -8C4 -12 14 -4 16 6M-6 4C2 2 8 6 10 14','none',L,1.800)+path('M-18 -10C-34 -18 -40 -4 -56 -12C-46 6 -30 12 -14 8Z',P.coral,L,1.800),flip); }
  function dragonBody(pts,w){
    const c = curve(pts,26), m = norm(c), n = c.length-1, L = P.line, wd = t => w*Math.min(1,.62+t*2.2)*(t < .55 ? 1 : 1-(t-.55)/.45*.9); let sp = '', sc = '', be = '';
    let acc = 0, last = 0; for(let i = 2; i < n; i++){ acc += Math.hypot(c[i][0]-c[i-1][0],c[i][1]-c[i-1][1]); const r = wd(i/n), ang = Math.atan2(m[i][1],m[i][0])*180/Math.PI; if(acc-last < Math.max(6,r*.42)) continue; last = acc; const k = (sc.length/7|0), P2 = o => [c[i][0]+m[i][0]*r*o, c[i][1]+m[i][1]*r*o];
      const odd = Math.round(acc/Math.max(6,r*.42))%2, q = P2(-1.02); sp += `<g transform="translate(${f(q[0])} ${f(q[1])}) rotate(${f(ang)}) scale(${f(r/26*10)/10})">${path('M2 -9C-10 -8 -14 2 -24 6C-14 10 -4 10 2 8Z',P.sun,L,1.800)}</g>`;
      for(const o of odd ? [-.72,-.28,.16] : [-.5,-.06,.36]){ const a = P2(o); sc += `<path transform="translate(${f(a[0])} ${f(a[1])}) rotate(${f(ang)}) scale(${f(r/26*10)/10})" d="M-6.500 -3C-5 5 5 5 6.500 -3" />`; }
      const a = P2(.56), b = P2(.98); be += `M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}`; }
    return sp + path(ribbon(c,wd),P.teal,L,2.600) + path(ribbon(c,wd,.52,.97),P.cream) + path(be,'none',L,1.800) + `<g fill="none" stroke="${P.cream}" stroke-width="1.700" stroke-linecap="round" opacity=".85">${sc}</g>` + path(ribbon(c,wd,.5,.54),L);
  }

  /* ---- карпы, пагода, журавли ---- */
  function koi(x,y,s,rot,flip,c1,c2){
    const L = P.line, c = curve([[0,-92],[4,-60],[-6,-20],[-2,24],[14,62],[8,92]],10), wd = t => t < .3 ? 14+Math.sin(t/.3*Math.PI/2)*14 : 28*(1-(t-.3)/.7*.84), id = 'k'+Math.round(x*7+y); let sc = ''; const m = norm(c);
    for(let i = 14; i < c.length-6; i += 3){ const r = wd(i/(c.length-1)); for(const o of (i%2 ? [-.6,-.2,.2,.6] : [-.4,0,.4])) sc += path(`M${f(c[i][0]+m[i][0]*r*o-5)} ${f(c[i][1]+m[i][1]*r*o)}q5 7 10 0`,'none',L,1); }
    const fin = (a,b,q,k) => `<g transform="translate(${a} ${b}) rotate(${q}) scale(${k} 1)">${path('M0 -8C18 -14 38 -2 44 18C30 16 22 24 8 16Z',c1,L,2)}${path('M8 -2C20 0 30 6 36 14M6 6C16 8 22 12 26 18','none',L,1.300)}</g>`, b = ribbon(c,wd);
    return at(x,y,s,rot, fin(22,-46,8,1)+fin(-22,-46,-8,-1)+fin(10,18,20,.6)+fin(-16,18,-20,-.6) + path('M8 84C-6 104 -28 112 -36 134C-14 132 0 124 10 112C20 126 34 134 54 134C46 112 26 104 16 84Z',c1,L,2.200)+path('M4 98C-6 108 -16 116 -24 126M16 98C24 108 32 116 42 126','none',L,1.400) +
      `<clipPath id="${id}"><path d="${b}"/></clipPath>` + path(b,P.cream) + `<g clip-path="url(#${id})">${path('M-40 -78C-10 -88 10 -60 30 -70V-34C6 -26 -8 -44 -40 -40ZM-40 -6C-16 -18 6 6 30 -8V30C10 40 -10 14 -40 26ZM-20 52C0 42 10 58 34 50V74H-20Z',c2)}</g><g opacity=".55">${sc}</g>` + path(b,'none',L,2.400) + path('M0 -30C6 -8 4 10 0 30C-8 12 -8 -10 0 -30Z',c1,L,1.800) + circ(-13,-74,3,L)+circ(13,-74,3,L)+path('M-8 -90C-16 -96 -20 -104 -28 -104M8 -90C16 -96 20 -104 28 -104','none',L,1.800),flip);
  }
  const ripple = (x,y,r,n = 4) => Array.from({length:n},(_,i) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r*(i+1)/n)}" ry="${f(r*(i+1)/n*.62)}" fill="none" stroke="${P.cream}" stroke-width="2" opacity="${f(1-i*.2)}"/>`).join('');
  const pad = (x,y,r,rot) => at(x,y,r/40,rot,path('M0 0L36 -17A40 40 0 1 1 17 -36Z',P.mid,P.line,2.400)+[60,100,140,180,220,260].map(a => path(`M0 0L${f(Math.cos(a*Math.PI/180)*33)} ${f(Math.sin(a*Math.PI/180)*33)}`,'none',P.deep,1.800)).join(''));
  const lotus = (x,y,s) => at(x,y,s,0,[[-62,.9],[62,.9],[-36,1],[36,1],[-14,1.080],[14,1.080],[0,1]].map(([a,k]) => `<g transform="rotate(${a}) scale(${k})">${path('M0 4C-14 -8 -13 -28 0 -42C13 -28 14 -8 0 4Z',P.coral,P.line,2)}${path('M0 -4V-26','none',P.coral2,1.300)}</g>`).join(''));
  function pagoda(x,y,s){
    const L = P.line; let g = path('M-3 -388H3V-306H-3Z',P.deep,L,1.600)+[-376,-362,-348,-334].map(v => path(`M-9 ${v}H9`,'none',L,3.400)).join(''); 
    for(let i = 0; i < 5; i++){ const w = 78-i*9, b = -i*62, t = b-34; g = path(`M${-w*.62} ${b}V${t}H${w*.62}V${b}Z`,P.cream,L,2.200)+path(`M${-w*.62} ${b-9}H${w*.62}M${-w*.62} ${b-26}H${w*.62}`,'none',P.coral2,3)+[-.4,-.13,.13,.4].map(u => path(`M${f(w*u)} ${b}V${t}`,'none',P.coral2,3.400)).join('')+path(`M-8 ${b}V${b-22}H8V${b}Z`,P.deep,L,1.500) + path(`M${-w-24} ${t+4}C${-w*.8} ${t-2} ${-w*.5} ${t-16} ${-w*.42} ${t-30}H${w*.42}C${w*.5} ${t-16} ${w*.8} ${t-2} ${w+24} ${t+4}C${w} ${t+10} ${-w} ${t+10} ${-w-24} ${t+4}Z`,P.deep,L,2.200)+[-.7,-.45,-.2,.05,.3,.55].map(u => path(`M${f(w*(u+.075)*.55)} ${t-27}L${f(w*(u+.075)*1.150)} ${t+3}`,'none',P.mid,1.800)).join('') + g; }
    return at(x,y,s,0,g);
  }
  const maple = (x,y,s,rot,c) => at(x,y,s,rot,path('M0 12L-3 5L-13 10L-10 3L-21 1L-13 -4L-19 -13L-8 -10L-6 -15L0 -26L6 -15L8 -10L19 -13L13 -4L21 1L10 3L13 10L3 5Z',c,P.line,1.600)+path('M0 22V-16M0 4L-13 0M0 4L13 0M0 0L-11 -9M0 0L11 -9','none',P.line,1.200));
  function mapleBranch(x,y,s,flip){ let g = limb([[30,-20],[-10,6],[-60,18],[-120,50],[-168,58]],6)+limb([[-40,14],[-58,50],[-92,78]],3.600)+limb([[-10,6],[-14,46],[-36,84]],3.600); [[-60,16],[-88,30],[-118,46],[-146,54],[-172,62],[-56,48],[-76,68],[-98,84],[-12,34],[-24,62],[-40,92],[-30,10],[-104,22],[-134,72]].forEach((p,i) => g += maple(p[0],p[1],rnd(.8,1.150),rnd(120,240),i%3 ? P.sun : P.coral)); return at(x,y,s,0,g,flip); }
  function crane(x,y,s,rot,flip){ const L = P.line, C = P.cream; return at(x,y,s,rot,
      path('M4 -4C-14 -34 -20 -66 -52 -92C-46 -74 -48 -68 -42 -60C-50 -62 -54 -60 -58 -62C-50 -48 -46 -46 -40 -40C-48 -40 -50 -38 -54 -38C-42 -20 -26 -4 -8 6Z',C,L,2) + path('M46 6C62 2 74 10 92 4C82 14 66 18 50 14Z',L) +
      path('M-34 6C-62 -8 -70 -2 -92 6L-104 8L-92 11C-74 10 -60 4 -36 14C-14 22 20 24 50 12C32 0 -10 -4 -34 6Z',C,L,2) + path('M-92 6C-88 0 -80 -1 -76 1L-82 6Z',P.sun) + path('M-74 2C-60 -2 -48 2 -36 9','none',L,3.400) + path('M46 13L96 22M46 15L92 28','none',L,2) +
      path('M14 4C10 -30 28 -62 62 -84C58 -68 62 -62 56 -54C64 -56 68 -54 72 -56C64 -42 60 -40 52 -34C62 -34 64 -32 68 -30C54 -14 40 2 26 10Z',C,L,2) + path('M22 -6C24 -26 34 -44 48 -58M30 -2C36 -16 44 -26 54 -34','none',L,1.500) + path('M62 -84C60 -72 62 -64 56 -54L44 -46C48 -60 54 -72 62 -84Z',L),flip); }

  /* ---- картины ---- */
  const wide = () => W > 640;
  const SCENES = {
    fuji(){ const cx = wide() ? W*.5 : W*.56, bw = Math.max(520,W*.62); return sun(wide() ? W*.3 : W*.3,150,wide() ? 84 : 72) + fuji(cx,560,bw,330) + hills(560,34,P.mid,P.deep,30,1) + path(`M0 566H${W}V${H}H0Z`,P.paper) + water(574,H,P.mid,wide() ? 260 : 95) + torii(wide() ? W*.24 : W*.27,762,1.150) + water(764,800,P.deep,wide() ? 26 : 10,.8) + pine(W-8,560,1.050) + path(`M${W} ${H}V690C${W-50} 700 ${W-70} 740 ${W-120} 770C${W-170} 790 ${W-190} 830 ${W-240} ${H}Z`,P.deep,P.line,2.400) + sakura(W+4,64,1.150,-8) + sakura(-2,336,1,14,1); },
    dragon(){ const o = wide() ? W-470 : 0; return sun(o+W*0+(wide() ? 200 : 128),178,104) + mist(60,P.far,.6) + mist(470,P.far,.6) + cloud(o+330,96,.8,P.cream) +
      dragonBody([[o+178,196],[o+262,176],[o+338,226],[o+322,316],[o+212,352],[o+104,392],[o+70,486],[o+148,562],[o+264,574],[o+338,634],[o+300,716],[o+196,728]],33) + leg(o+320,330,1,20) + leg(o+92,452,1,120,1) + leg(o+300,590,.9,-10) +
      whisk([[o+82,186],[o+40,150],[o+52,96],[o+18,54],[o+36,22]]) + dragonHead(o+186,196,1.080,-6) + whisk([[o+90,196],[o+44,226],[o+50,286],[o+18,330]]) +
      cloud(o+360,452,.85) + cloud(o+36,566,.8,P.cream,1) + cloud(o+226,424,.5) + (wide() ? fuji(W*.24,760,560,300) + cloud(W*.12,300,1) + cloud(W*.42,180,.8,P.cream,1) : '') + swell(772,34,150,P.mid,10) + swell(818,36,170,P.teal,-60); },
    wave(){ return sun(W*(wide() ? .72 : .7),170,78) + mist(300,P.far,.7) + fuji(W*(wide() ? .66 : .68),620,wide() ? 420 : 250,wide() ? 190 : 130) + swell(610,30,190,P.far,40) + (wide() ? claw(W*.24,520,2.100) + claw(W*.9,640,1.200,1) : claw(118,486,1.420)) + swell(680,44,220,P.mid,-40) + (wide() ? claw(W*.52,720,1) : claw(330,690,.72,1)) + swell(748,46,200,P.teal,30) + swell(812,40,170,P.deep,-70) + crane(W*(wide() ? .5 : .3),120,.62,-8,1) + crane(W*(wide() ? .58 : .16),204,.42,-4,1); },
    koi(){ let s = path(`M0 0H${W}V${H}H0Z`,P.teal) + water(0,H,P.mid,wide() ? 260 : 90,.7) + sun(W*(wide() ? .8 : .74),150,70) + water(120,220,P.teal,wide() ? 0 : 0); const k = wide() ? 1.350 : 1.250, a = W*(wide() ? .4 : .34), b = W*(wide() ? .6 : .68);
      return s + ripple(a,330,150) + ripple(b,620,160) + koi(a,300,k,28,0,P.coral,P.sun) + koi(b,600,k,206,0,P.gold,P.line) + (wide() ? koi(W*.14,560,1.100,-60,0,P.coral,P.coral2) : '') + pad(30,96,52,20) + pad(104,60,34,200) + pad(W-26,392,46,100) + pad(24,742,60,300) + pad(112,800,42,60) + pad(W-60,810,50,150) + lotus(56,110,1) + lotus(74,772,1.150) + lotus(W-40,800,.8) + [[W*.46,96],[W*.88,300],[W*.12,470],[W*.5,470],[W*.42,760]].map((p,i) => flower(p[0],p[1],11+i%3*2)).join(''); },
    pagoda(){ const x = wide() ? W*.7 : W*.62; return sun(wide() ? W*.5 : W*.36,190,96) + mist(250,P.far,.7) + hills(600,70,P.far,P.mid,40,2) + mist(520,P.cream,.6) + hills(680,50,P.mid,P.deep,34,.4) + pagoda(x,712,1.080) + hills(740,34,P.teal,P.line,30,3) + pine(wide() ? W*.9 : -8,650,1,wide() ? 0 : 1) + hills(812,24,P.deep,P.line,26,1.500) + mapleBranch(W+4,50,1.150) + (wide() ? mapleBranch(-4,70,1.150,1) : '') + crane(W*(wide() ? .3 : .27),330,.7,-6,1) + crane(W*(wide() ? .38 : .14),420,.46,-2,1) + Array.from({length:wide() ? 16 : 7},() => maple(rnd(0,W),rnd(300,840),.6,rnd(0,360),P.sun)).join(''); }
  };
  const LIST = [['fuji','Фудзи и сакура'],['dragon','Дракон'],['wave','Большая волна'],['koi','Карпы кои'],['pagoda','Пагода и клёны']];
  // цвета карточек: [день, ночь]
  const TONES = {paper:['Рисовая бумага','#FBF1DA','#22241F'], sakura:['Сакура','#FBE3DC','#33211F'], matcha:['Маття','#EDF2DC','#1F2A20'], indigo:['Индиго','#E0E9F0','#152A3B'], plain:['Обычный','#FFFFFF','#1C1C1E']};
  const AUTO = {fuji:'paper', dragon:'paper', wave:'indigo', koi:'indigo', pagoda:'sakura', none:'plain'};
  function svg(id, w, dark){ P = dark ? NIGHT : DAY; W = Math.max(380,Math.min(2200,Math.round(w))); seed = 7; const body = SCENES[id]();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="${P.paper}"/>${body}</svg>`; }
  return {LIST, TONES, AUTO, svg, url:(id,w,dark) => 'data:image/svg+xml,' + encodeURIComponent(svg(id,w,dark)), color:(id,dark) => id === 'koi' ? (dark ? NIGHT : DAY).teal : (dark ? NIGHT : DAY).paper};
})();
