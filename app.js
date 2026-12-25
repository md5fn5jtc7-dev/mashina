'use strict';
const VER = 4, KEY = 'mashina-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const dk = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pk = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d); };
const isDate = k => { if(!/^\d{4}-\d{2}-\d{2}$/.test(k || '')) return false; return dk(pk(k)) === k; };
const now0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const tk = () => dk(now0());
const addD = (k,n) => { const d = pk(k); return dk(new Date(d.getFullYear(), d.getMonth(), d.getDate()+n)); };
const addM = (k,n) => { const d = pk(k), t = new Date(d.getFullYear(), d.getMonth()+n, 1), last = new Date(t.getFullYear(), t.getMonth()+1, 0).getDate(); return dk(new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), last))); };
const diff = (a,b) => Math.round((pk(b) - pk(a)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const MG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MN = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const fd = k => { const d = pk(k); return `${d.getDate()} ${MG[d.getMonth()]} ${d.getFullYear()}`; };
const num = n => Math.round(n).toLocaleString('ru-RU');
const won = n => num(n) + ' ₩';
const pl = (n,a,b,c) => { const x = Math.abs(n)%100, y = x%10; return x>10&&x<20 ? c : y===1 ? a : y>=2&&y<=4 ? b : c; };
const days = n => `${num(n)} ${pl(n,'день','дня','дней')}`;
// Готовые категории, затем свои, «Прочее» всегда последнее
const cats = () => [...CATS.slice(0,-1), ...S.cats.map(x => [x.id,x.name]), CATS[CATS.length-1]];
const catName = c => (cats().find(x => x[0]===c) || CATS[CATS.length-1])[1];

/* ===== Данные ===== */
let S = load(), ui = {tab:'home', hs:'main', cy: now0().getFullYear(), cm: now0().getMonth(), cd: tk(), seg:'plan', per:'year', y: now0().getFullYear(), m: now0().getMonth()};
function load(){
  const raw = localStorage.getItem(KEY); let s = null;
  if(raw) try { s = JSON.parse(raw); } catch(e){ localStorage.setItem(KEY + '-broken', raw); }
  return normalize(s);
}
function normalize(s){
  s = s && typeof s === 'object' ? s : {}; s.version = 1;
  s.cars = Array.isArray(s.cars) ? s.cars : []; s.cats = Array.isArray(s.cats) ? s.cats.filter(x => x && x.id && x.name) : [];
  for(const c of s.cars){ for(const k of ['odo','works','log','terms','docs','fuel','exp','tires','plans','oil']) if(!Array.isArray(c[k])) c[k] = []; for(const k of ['tax','checks']) if(!c[k] || typeof c[k] !== 'object') c[k] = {}; c.yearKm = +c.yearKm || 15000; if(!Object.keys(TPL).includes(c.tpl)) c.tpl = c.works.some(w => w.asap) ? 'sonata' : 'empty'; }
  const k = s.look && typeof s.look === 'object' ? s.look : {}; s.look = {bg: BG.LIST.some(x => x[0] === k.bg) ? k.bg : 'none', tone: Object.keys(BG.TONES).includes(k.tone) ? k.tone : 'auto', glass: !!k.glass};
  if(!s.cars.some(c => c.id === s.cur)) s.cur = s.cars[0] ? s.cars[0].id : null;
  return s;
}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch(e){ alert('Не удалось сохранить: на устройстве закончилось место. Сделай копию данных и освободи память.'); return false; } }
const car = () => S.cars.find(c => c.id === S.cur) || null;
const tp = c => TPL[c.tpl];

/* ===== Пробег ===== */
function points(c){
  const p = [];
  if(c.bought && c.buyKm != null) p.push({d:c.bought, km:c.buyKm, ref:'buy'});
  for(const x of c.odo) p.push({d:x.d, km:x.km, ref:x.id});
  for(const x of [...c.log, ...c.fuel, ...c.oil]) if(x.km != null) p.push({d:x.d, km:x.km, ref:x.id});
  return p.sort((a,b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.km - b.km);
}
const lastOdo = c => { const p = points(c); return p[p.length-1] || (c.buyKm != null ? {d:c.created, km:c.buyKm} : null); };
// Сколько км в день: по записям за последние полгода; пока данных меньше двух недель — по указанному «км в год»
function rate(c){
  const p = points(c); if(p.length > 1){ const b = p[p.length-1], from = addD(b.d, -180), a = p.find(x => x.d >= from), n = diff(a.d, b.d); if(n >= 14 && b.km > a.km) return Math.min(400, Math.max(1, (b.km-a.km)/n)); }
  return c.yearKm / 365;
}
function estKm(c){ const l = lastOdo(c); if(!l) return 0; return c.bought ? l.km + Math.max(0, diff(l.d, tk())) * rate(c) : l.km; }
function kmAt(c, d){
  const p = points(c); if(!p.length) return null;
  if(d <= p[0].d) return p[0].km; const z = p[p.length-1]; if(d >= z.d) return z.km;
  for(let i = p.length-1; i > 0; i--) if(p[i-1].d <= d){ const a = p[i-1], b = p[i], n = diff(a.d,b.d); return n ? a.km + (b.km-a.km)*diff(a.d,d)/n : b.km; }
  return z.km;
}
function kmProblem(c, d, km, ref){
  const p = points(c).filter(x => x.ref !== ref);
  const before = p.filter(x => x.d < d).pop(), after = p.find(x => x.d > d);
  const same = p.find(x => x.d === d && Math.abs(x.km - km) > 1500); if(same) return `В этот же день уже записано ${num(same.km)} км, а сейчас ${num(km)} км.`;
  if(before && km < before.km) return `Пробег ${num(km)} км меньше, чем был ${fd(before.d)}: ${num(before.km)} км.`;
  if(after && km > after.km) return `Пробег ${num(km)} км больше, чем стал ${fd(after.d)}: ${num(after.km)} км.`;
  if(before && km - before.km > Math.max(3000, diff(before.d,d)*600)) return `С ${fd(before.d)} получилось сразу +${num(km-before.km)} км.`;
  return '';
}

/* ===== Сроки ===== */
function lastWork(c, w){
  let b = null;
  for(const e of c.log) if(e.works.includes(w.id) && (!b || e.d >= b.d)) b = {d:e.d, km:e.km};
  if(w.base && isDate(w.base.d) && (!b || w.base.d > b.d)) b = w.base;
  if(!b && c.bought && w.from){
    if(w.from === 'buy') b = {d:c.bought, km:c.buyKm};
    else { const y = +c.bought.slice(0,4), k = `${y}-${w.from}`; b = {d: k <= c.bought ? k : `${y-1}-${w.from}`, km:null}; }
  }
  return b;
}
const status = n => n < 0 ? 'late' : n <= 30 ? 'soon' : 'ok';
function calcWork(c, w){
  const last = lastWork(c, w), o = {key:'w-'+w.id, act:'work', id:w.id, title:w.name, last};
  if(!w.km && !w.mon && !(w.asap === 2 && !last && c.bought)) return {...o, st:'none', left:'срок не задан', sub: w.note || ''};
  if(!last){
    if(w.asap && c.bought){ const due = addD(c.bought, 14), n = diff(tk(), due); return {...o, st: n < 0 ? 'late':'soon', asap:1, due, n, frac: 1, left:'сделать сразу', sub:'После покупки, чтобы была точка отсчёта'}; }
    return {...o, st:'unknown', left:'нет данных', sub:'Укажи, когда делали последний раз'};
  }
  const t = tk(), byT = w.mon ? addM(last.d, w.mon) : null; let byK = null, kmLeft = null, kmDue = null;
  if(w.km && last.km != null){ kmDue = last.km + w.km; kmLeft = kmDue - estKm(c); byK = addD(t, kmLeft > 0 ? Math.min(7300, Math.floor(kmLeft/rate(c))) : -1); }
  if(!byT && !byK) return {...o, st:'unknown', left:'нет данных', sub:'Укажи пробег последней замены'};
  const useK = byK && (!byT || byK < byT), due = useK ? byK : byT, n = diff(t, due);
  const frac = Math.max(kmLeft != null ? 1 - kmLeft/w.km : 0, byT ? diff(last.d,t)/diff(last.d,byT) : 0);
  const left = useK ? (kmLeft <= 0 ? `перебег ~${num(-kmLeft)} км` : `~${num(kmLeft)} км`) : n < 0 ? `просрочено на ${days(-n)}` : n === 0 ? 'сегодня' : days(n);
  return {...o, st: status(n), due, n, frac, left, sub: [kmDue != null ? `на ${num(kmDue)} км` : '', byT ? `${kmDue != null ? 'или ' : ''}до ${fd(byT)}` : ''].filter(Boolean).join(' ')};
}
const leftDays = n => n < 0 ? `просрочено на ${days(-n)}` : n === 0 ? 'сегодня' : days(n);
function dateItem(o, total){ const n = diff(tk(), o.due); return {...o, n, st: status(n), frac: 1 - n/total, left: leftDays(n)}; }
function taxItems(c, every = false){
  if(!c.bought) return []; const t = tk(), from = c.bought > c.created ? c.bought : c.created, out = [];
  for(let y = +from.slice(0,4); y <= +t.slice(0,4)+1; y++){
    const p = c.tax[y] || {}; if(p.y === 1) continue;
    for(const [k,md,name,win] of [['y','01-31','Автоналог сразу за год (연납)','Со скидкой, оплата 16–31 января'],['h1','06-30','Автоналог, 1-й платёж','Оплата 16–30 июня'],['h2','12-31','Автоналог, 2-й платёж','Оплата 16–31 декабря']]){
      const due = `${y}-${md}`; if(p[k] || due < from || (k === 'y' && due < t)) continue;
      out.push(dateItem({key:`t-${y}-${k}`, act:'tax', id:`${y}|${k}`, title:name, sub:`${win} ${y}`, due}, 180));
    }
  }
  if(every) return out; const late = out.filter(x => x.n < 0), next = out.find(x => x.n >= 0); return next ? [...late, next] : late;
}
const termItems = c => c.terms.filter(x => !x.done && isDate(x.d)).map(x => dateItem({key:'d-'+x.id, act:'term', id:x.id, title:x.name, sub:`${x.every ? 'до' : 'срок'} ${fd(x.d)}${x.cost ? ' · ' + won(x.cost) : ''}`, due:x.d}, x.every ? x.every*30.4 : 90));
const washes = c => c.exp.filter(e => e.wash).sort((a,b) => a.d < b.d ? 1 : -1);
function washItem(c){
  const w = washes(c), under = w.find(x => x.under);
  if(c.snow && (!under || under.d < c.snow)) return dateItem({key:'snow', act:'wash', id:'', title:'Помыть днище после снега (하부세차)', sub:'Соль разъедает кузов', due:addD(c.snow,3)}, 3);
  if(!w.length || c.plans.length) return null; const m = now0().getMonth()+1, int = m >= 9 && m <= 11 ? 21 : 14;
  if(diff(tk(), addD(w[0].d,int)) > 3) return null;
  return dateItem({key:'wash', act:'wash', id:'', title:'Мойка', sub:`Последняя ${fd(w[0].d)}`, due:addD(w[0].d,int)}, int);
}
// Мойки, которые пользователь назначил сам. every — повтор в днях
const planItems = c => c.plans.map(p => dateItem({key:'wp-'+p.id, act:'wplan', id:p.id, title: p.under ? 'Мойка с днищем' : 'Мойка', sub:`${fd(p.d)}${p.every ? ' · ' + repName(p.every) : ''}${p.note ? ' · ' + p.note : ''}`, due:p.d}, p.every || 14));
const REP = [['0','Без повтора'],['7','Раз в неделю'],['14','Раз в 2 недели'],['21','Раз в 3 недели'],['30','Раз в 30 дней']];
const repName = e => ((REP.find(x => +x[0] === e) || [])[1] || `раз в ${days(e)}`).toLowerCase();
// Масло по щупу (моторы GDI): напоминание раз в 1 500 км или 30 дней и сколько долито с последней замены
const lit = x => String(Math.round(x*100)/100).replace('.',',') + ' л';
const oilName = e => e.l ? `Долив масла ${lit(e.l)}` : 'Масло по щупу: норма';
function oilState(c){
  const w = c.works.find(x => x.id === 'oil'), z = w && lastWork(c,w), from = z && z.d >= c.bought ? {d:z.d, km:z.km, own:true} : {d:c.bought, km:c.buyKm};
  const L = c.oil.filter(e => from.own ? e.d > from.d || (e.d === from.d && from.km != null && e.km > from.km) : e.d >= from.d).sort((a,b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.km-b.km), sum = L.reduce((s,e) => s+e.l,0), km = L.length && from.km != null ? L[L.length-1].km - from.km : 0;
  const per = km >= 500 ? sum/km*1000 : null, st = per != null && per > 1 ? 'late' : sum > .5 ? 'soon' : 'ok';
  return {from, n:L.length, sum, km, per, st, text: st === 'late' ? 'Больше 1 л на 1 000 км: нужна диагностика. Проверь синий дым из выхлопа и масло на свечах.' : st === 'soon' ? 'Больше обычных 0,5 л между заменами. Проверяй уровень чаще и следи, растёт ли расход.' : L.length ? 'Для такого пробега это нормально.' : 'Записей с последней замены ещё нет.'};
}
function dipItem(c){
  if(!tp(c).oil || !c.bought) return null; const e = [...c.oil].sort((a,b) => a.d < b.d ? 1 : -1)[0], last = e ? e.d : oilState(c).from.d;
  const x = dateItem({key:'dip', act:'oil', id:'', title:'Проверить масло щупом', sub: e ? `Последний раз ${fd(e.d)}` : 'Каждые 1 000–2 000 км', due:addD(last, Math.min(30, Math.max(3, Math.round(1500/rate(c)))))}, 30);
  return {...x, st: x.n < 0 ? 'late' : x.n <= 5 ? 'soon' : 'ok'};
}
const curTire = c => c.tires.find(t => t.on);
function tireAge(t){ const m = /^(\d{2})(\d{2})$/.exec(t.dot || ''); if(!m || +m[1] < 1 || +m[1] > 53) return null; const k = dk(new Date(2000 + +m[2], 0, 1 + (+m[1]-1)*7)); return {made:k, old:addM(k,72), years: diff(k, tk())/365.25}; }
function tireItems(c){
  const t = curTire(c), out = []; if(!t) return out;
  const m = [...(t.mm||[])].sort((a,b) => a.d < b.d ? 1 : -1)[0], a = tireAge(t);
  if(m && m.mm <= 3) out.push({key:'tread', act:'tires', id:'', title:'Заменить шины: износ', sub: m.mm <= 1.6 ? `Протектор ${String(m.mm).replace('.',',')} мм — это ниже законного минимума` : `Протектор ${String(m.mm).replace('.',',')} мм, на мокрой дороге тормозят хуже`, due:tk(), n:-1, st:'late', frac:1, left:'пора менять'});
  else if(a) out.push(dateItem({key:'tage', act:'tires', id:'', title:'Заменить шины: возраст 6 лет', sub:`Выпущены в ${a.made.slice(0,4)} году`, due:a.old}, 2190));
  const mo = now0().getMonth()+1, need = mo === 11 || mo === 12 ? 'winter' : mo === 3 || mo === 4 ? 'summer' : null;
  if(need && c.tires.some(x => x.type === need) && t.type !== need && t.type !== 'all'){ const y = now0().getFullYear(); out.push(dateItem({key:'tseason', act:'tires', id:'', title: need === 'winter' ? 'Поставить зимние шины' : 'Поставить летние шины', sub:'Сезонная смена', due: need === 'winter' ? `${y}-11-30` : `${y}-04-10`}, 60)); }
  return out;
}
function items(c, group = true){
  if(!c.bought) return [...termItems(c), ...planItems(c)].sort((x,y) => x.n - y.n);
  let w = c.works.filter(x => x.on !== false).map(x => calcWork(c,x)).filter(x => x.due);
  const a = w.filter(x => x.asap);
  if(group && a.length > 1) w = [{...a[0], key:'base', act:'base', id:a.map(x => x.id).join(','), title:'Базовое ТО после покупки', sub:a.map(x => x.title).join(', '), left:`${a.length} ${pl(a.length,'работа','работы','работ')}`}, ...w.filter(x => !x.asap)];
  return [...w, ...taxItems(c), ...termItems(c), ...tireItems(c), ...planItems(c), dipItem(c), washItem(c)].filter(Boolean).sort((x,y) => x.n - y.n);
}

/* ===== Расходы и топливо ===== */
const workNames = (c,e) => [...e.works.map(id => (c.works.find(w => w.id === id) || {}).name).filter(Boolean), e.title].filter(Boolean).join(', ') || 'Работа';
function costs(c){
  return [...c.log.filter(e => e.cost).map(e => ({d:e.d, cat:e.cat || 'service', cost:e.cost, title:workNames(c,e), act:'log', id:e.id})),
    ...c.fuel.map(e => ({d:e.d, cat:'fuel', cost:e.cost, title:`Заправка ${e.l.toLocaleString('ru-RU')} л`, act:'fuel', id:e.id})),
    ...c.exp.filter(e => e.cost || e.wash).map(e => ({d:e.d, cat:e.cat, cost:e.cost || 0, title:e.note || (e.under ? 'Мойка с днищем' : catName(e.cat)), act: e.wash ? 'wash' : 'exp', id:e.id}))].sort((a,b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
}
// Расход считается от полного бака до полного; доливки между ними учитываются. Пропуск записи обрывает цепочку.
function economy(c){
  const f = [...c.fuel].sort((a,b) => a.km - b.km || (a.d < b.d ? -1 : 1)), out = []; let start = null, l = 0;
  const plain = c.exp.filter(e => e.cat === 'fuel').map(e => e.d); // заправки, записанные одной суммой
  for(const x of f){ if(x.miss || (start && plain.some(d => d > start.d && d <= x.d))){ start = null; l = 0; } if(start) l += x.l; if(x.full){ if(start && x.km > start.km && l > 0) out.push({d:x.d, v:(x.km-start.km)/l, id:x.id}); start = x; l = 0; } }
  return out;
}
function ecoState(c){
  const e = economy(c); if(!e.length) return null; const last = e[e.length-1].v, prev = e.slice(-7,-1), avg = prev.length ? prev.reduce((s,x) => s+x.v,0)/prev.length : null;
  return {last, avg, n:e.length, bad: prev.length >= 3 && last < avg*0.85};
}
// Всё, что показывает календарь: планы (done:false) и сделанное с тратами (done:true)
function calEvents(c, upto){
  const plan = [...items(c).filter(x => x.act !== 'tax'), ...taxItems(c,true)].map(x => ({d:x.due, title:x.title, sub:x.sub, act:x.act, id:x.id, late:x.n < 0}));
  for(const p of c.plans) if(p.every) for(let d = addD(p.d,p.every), i = 0; d <= upto && i < 400; d = addD(d,p.every), i++) plan.push({d, title: p.under ? 'Мойка с днищем' : 'Мойка', sub:'по повтору', act:'wplan', id:p.id});
  const done = costs(c).map(x => ({d:x.d, title:x.title, sub:catName(x.cat) === x.title ? '' : catName(x.cat), act:x.act, id:x.id, cost:x.cost, done:true}));
  for(const e of c.log) if(!e.cost) done.push({d:e.d, title:workNames(c,e), sub:'Работа', act:'log', id:e.id, done:true});
  for(const e of c.oil) done.push({d:e.d, title:oilName(e), sub:`${num(e.km)} км`, act:'oil-edit', id:e.id, done:true});
  for(const t of c.terms) if(t.done && !t.paid) done.push({d:t.done, title:t.name, sub:'Выполнено', act:'term', id:t.id, done:true});
  if(c.bought) done.push({d:c.bought, title:'Покупка машины', sub:c.price ? 'Не входит в расходы' : 'Цена не указана', act:'car-edit', id:'', cost:c.price || 0, buy:true, done:true});
  return [...plan, ...done].sort((a,b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
}
function period(){ if(ui.per === 'all') return ['0000-01-01','9999-12-31']; if(ui.per === 'year') return [`${ui.y}-01-01`,`${ui.y}-12-31`]; const a = dk(new Date(ui.y,ui.m,1)); return [a, dk(new Date(ui.y,ui.m+1,0))]; }

/* ===== Фото (IndexedDB) ===== */
let dbP = null;
const db = () => dbP = dbP || new Promise((ok,no) => { const r = indexedDB.open('mashina-photos',1); r.onupgradeneeded = () => r.result.createObjectStore('p',{keyPath:'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(r.error); }; });
async function idb(mode, fn){ const d = await db(); return new Promise((ok,no) => { const t = d.transaction('p',mode), r = fn(t.objectStore('p')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); }
const getP = id => idb('readonly', s => s.get(id));
const putP = o => idb('readwrite', s => s.put(o));
const delP = ids => ids.length ? idb('readwrite', s => { ids.forEach(i => s.delete(i)); }).catch(() => {}) : null;
const toBlob = p => new Blob([p.buf], {type:p.type});
const loadImg = url => new Promise((ok,no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
async function addPhoto(file){
  const id = uid();
  if(file.type === 'application/pdf'){ if(file.size > 15e6) throw new Error('PDF больше 15 МБ'); await putP({id, type:file.type, name:file.name, buf:await file.arrayBuffer()}); return id; }
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImg(url), k = Math.min(1, 1800/Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth*k); cv.height = Math.round(im.naturalHeight*k); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,cv.width,cv.height); x.drawImage(im,0,0,cv.width,cv.height);
    const b = await new Promise(r => cv.toBlob(r,'image/jpeg',.82)); await putP({id, type:'image/jpeg', name:file.name, buf:await b.arrayBuffer()}); return id;
  } finally { URL.revokeObjectURL(url); }
}
let urls = [];
async function fillPhotos(root){
  for(const el of root.querySelectorAll('[data-ph]')){
    const p = await getP(el.dataset.ph).catch(() => null);
    if(!p) el.textContent = 'нет на этом устройстве'; else if(p.type === 'application/pdf') el.textContent = '📄 PDF';
    else { const u = URL.createObjectURL(toBlob(p)); urls.push(u); el.innerHTML = `<img src="${u}" alt="Фото">`; }
  }
}
async function viewPhoto(id){
  const p = await getP(id).catch(() => null); if(!p) return toast('Файла нет на этом устройстве');
  if(p.type === 'application/pdf') return giveFile(toBlob(p), p.name || 'document.pdf');
  const u = URL.createObjectURL(toBlob(p)), v = document.createElement('div'); v.className = 'view'; v.innerHTML = `<button>Закрыть</button><div><img src="${u}" alt="Фото"></div>`;
  v.onclick = () => { v.remove(); URL.revokeObjectURL(u); }; document.body.appendChild(v);
}
function download(blob, name){ const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
async function giveFile(blob, name){
  let f = null; try { f = new File([blob], name, {type:blob.type}); } catch(e){}
  if(f && navigator.canShare && navigator.canShare({files:[f]}) && navigator.maxTouchPoints > 0){ try { await navigator.share({files:[f]}); return true; } catch(e){ if(e.name === 'AbortError') return false; } }
  download(blob, name); return true;
}

/* ===== Экран-форма и панели ===== */
let form = null, homeY = 0;
const fDate = (id,l,v) => `<label class="f"><span>${l}</span><input class="in" type="date" id="${id}" value="${v || ''}"></label>`;
const fNum = (id,l,v,ph='') => `<label class="f"><span>${l}</span><input class="in" inputmode="decimal" autocomplete="off" id="${id}" value="${v ?? ''}" placeholder="${ph}"></label>`;
const fText = (id,l,v,ph='') => `<label class="f"><span>${l}</span><input class="in" autocomplete="off" id="${id}" value="${esc(v || '')}" placeholder="${esc(ph)}" maxlength="120"></label>`;
const fArea = (id,l,v) => `<label class="f"><span>${l}</span><textarea class="in" id="${id}" maxlength="1000">${esc(v || '')}</textarea></label>`;
const fChips = (id,l,opts,v,multi) => `<div class="flab">${l}</div><div class="chips" id="${id}" data-multi="${multi ? 1 : ''}" style="margin-bottom:14px">${opts.map(([k,t]) => { const on = multi ? v.includes(k) : v === k; return `<button type="button" class="chip ${on?'on':''}" data-act="chip" data-v="${esc(k)}" aria-pressed="${on}">${esc(t)}</button>`; }).join('')}</div>`;
const chips = id => [...$(id).querySelectorAll('.on')].map(b => b.dataset.v);
const val = id => $(id) ? $(id).value.trim() : '';
function n(id){ const s = val(id).replace(/[\s\u00a0₩]/g,'').replace(',','.'); if(!s) return null; const x = Number(s); return isFinite(x) && x >= 0 ? x : NaN; }
const fPhotos = () => `<div class="flab">Фото и файлы</div><div class="ph" id="phBox"></div>`;
function drawPhotos(){ const b = $('phBox'); if(!b) return; b.innerHTML = form.photos.map(id => `<div class="p"><button type="button" data-act="ph-view" data-id="${id}" data-ph="${id}" style="width:100%;height:100%;text-align:center" aria-label="Открыть фото"></button><button type="button" class="x" data-act="ph-del" data-id="${id}" aria-label="Убрать фото">×</button></div>`).join('') + `<button type="button" class="p add" data-act="ph-add">+ Фото</button>`; fillPhotos(b); }
function openForm(o){
  closeSheet(); if(form) dropForm(); else homeY = scrollY;
  form = {...o, orig:(o.photos || []).filter(i => !(o.added || []).includes(i)), photos:[...(o.photos || [])], added:[...(o.added || [])], dirty:!!o.added};
  $('app').classList.add('hidden'); $('screen').classList.remove('hidden'); $('screen').classList.toggle('see',!!o.see);
  $('screen').innerHTML = `<div class="wrap"><div class="bar-top"><button data-act="cancel" ${S.cars.length ? '' : 'disabled'}>${o.save ? 'Отмена' : '‹ Назад'}</button><b>${esc(o.title)}</b><button data-act="save" ${o.save ? '' : 'disabled'}>${o.save ? 'Сохранить' : ''}</button></div>${o.body}${o.save ? `<button class="btn p" data-act="save">${o.saveText || 'Сохранить'}</button>` : ''}${o.del ? `<button class="btn red" data-act="del">Удалить</button>` : ''}</div>`;
  scrollTo(0,0); drawPhotos(); if(o.init) o.init();
}
function dropForm(){ delP(form.added); form = null; }
function closeForm(){ form = null; $('screen').classList.remove('see'); $('screen').classList.add('hidden'); $('screen').innerHTML = ''; $('app').classList.remove('hidden'); render(); scrollTo(0,homeY); }
function cancelForm(){ if(form.dirty && !confirm('Закрыть без сохранения?')) return; dropForm(); closeForm(); }
function saveForm(){
  if(!form.save || form.busy) return; const r = form.save(form.photos);
  if(typeof r === 'string'){ toast(r); return; } if(r === false) return;
  if(!save()) return; delP([...form.orig, ...form.added].filter(i => !form.photos.includes(i))); const after = form.after; closeForm(); toast('Сохранено'); if(after) after();
}
function sheet(html){ $('sheet').innerHTML = `<div class="bd" data-act="bd"><div class="sheet">${html}</div></div>`; document.body.style.overflow = 'hidden'; }
function closeSheet(){ $('sheet').innerHTML = ''; document.body.style.overflow = ''; }
let tt; function toast(m){ const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); }
const kmOk = (c,d,km,ref) => { const p = kmProblem(c,d,km,ref); return !p || confirm(p + '\n\nВсё равно сохранить?'); };
const upsert = (arr,old,o) => { if(old) Object.assign(old,o); else arr.push({id:uid(), ...o}); };
const remover = (c,key,e) => e && (() => { c[key] = c[key].filter(x => x !== e); delP(e.photos || []); });
const badDate = d => !isDate(d) ? 'Укажи дату' : d > tk() ? 'Дата ещё не наступила' : '';

const fPrice = v => `${fNum('cPrice','Цена покупки, ₩', v || '', 'можно пропустить')}<p class="hint" id="cPH"></p>`;
function priceHint(){ const f = () => { const x = n('cPrice'); $('cPH').textContent = x ? `= ${won(x)}` : ''; }; $('cPrice').addEventListener('input',f); f(); }

/* ===== Формы ===== */
function carForm(c){
  const T0 = c ? c.tpl : S.cars.some(x => x.tpl === 'avante') ? (S.cars.some(x => x.tpl === 'sonata') ? 'empty' : 'sonata') : 'avante', D = TPL[T0].car; tplWas = T0;
  const opts = Object.keys(TPL).filter(k => !c || k !== 'empty' || c.tpl === 'empty').map(k => [k,TPL[k].name]);
  openForm({title: c ? 'Машина' : 'Новая машина', saveText: c ? '' : 'Начать',
    body: `${!S.cars.length ? '<div class="top"><h1>Моя машина</h1></div><p class="muted">Выбери регламент: данные заполнятся из твоего документа. Проверь и поправь.</p>' : ''}
      ${fChips('cTpl','Регламент ТО',opts,T0)}
      ${fText('cName','Название', c ? c.name : D[0],'Например, Avante')}
      <div class="row2">${fNum('cYear','Год', c ? c.year : D[1])}${fNum('cPlan','Км в год', c ? c.yearKm : 15000)}</div>
      ${!c ? fChips('cBuy','Уже куплена?',[['no','Ещё нет'],['yes','Да']], 'no') : ''}
      ${!c || c.bought ? `<div id="buyBox">${fDate('cDate','Дата покупки', c ? c.bought : tk())}</div>` : ''}
      ${fNum('cKm', c && c.bought ? 'Пробег при покупке, км' : 'Пробег, км', c ? c.buyKm : D[2])}
      ${fPrice(c && c.price)}
      ${!c ? `<div id="insBox">${fDate('cIns','Страховка до','')}${fDate('cInsp','Техосмотр до (자동차 검사)','')}<p class="hint">Не знаешь — оставь пустым, добавишь позже.</p></div>` : fText('cPlate','Номер', c.plate) + fText('cVin','VIN', c.vin)}`,
    init: () => { if(!c) buyToggle(); priceHint(); },
    save: () => {
      const name = val('cName'), km = n('cKm'), yk = n('cPlan'), yr = n('cYear'), price = n('cPrice'); if(!name) return 'Напиши название'; if(km == null || isNaN(km)) return 'Укажи пробег числом'; if(!yk || yk > 200000) return 'Проверь «км в год»'; if(Number.isNaN(yr)) return 'Проверь год'; if(Number.isNaN(price)) return 'Проверь цену покупки';
      const buy = c ? !!c.bought : chips('cBuy')[0] === 'yes', d = buy ? val('cDate') : ''; if(buy){ const e = badDate(d); if(e) return e; }
      const tpl = chips('cTpl')[0] || T0;
      if(c && tpl !== c.tpl){ if(!confirm(`Перейти на регламент «${TPL[tpl].name}»? Интервалы работ, чек-листы и памятка заменятся. Журнал, расходы, документы и даты последних работ останутся.`)) return false; setTpl(c,tpl); }
      if(c){ Object.assign(c,{name, year:yr, yearKm:yk, buyKm:km, bought:d, price:price || null, plate:val('cPlate'), vin:val('cVin')}); return; }
      const x = normalize({cars:[{id:uid(), tpl, name, year:yr, yearKm:yk, buyKm:km, bought:d, price:price || null, created:tk(), works:TPL[tpl].works.map(w => tpl !== 'empty' ? {...w, on:true} : {id:w.id, name:w.name, km:null, mon:null, on:true})}]}).cars[0];
      if(buy) firstTerms(x, val('cIns'), val('cInsp')); S.cars.push(x); S.cur = x.id; ui.tab = 'home';
    },
    del: c && (() => { const ids = [...c.log,...c.docs,...c.exp,...c.fuel,...c.terms].flatMap(e => e.photos || []); S.cars = S.cars.filter(x => x !== c); normalize(S); delP(ids); }), delText: 'Удалить машину со всеми записями и фото? Вернуть их можно будет только из копии.'});
}
// Смена регламента у готовой машины: свои работы, отметки «последний раз» и всё, что есть в журнале, остаются
function setTpl(c,k){
  const nw = TPL[k].works.map(w => { const o = c.works.find(x => x.id === w.id); return {...w, on: o ? o.on !== false : true, ...(o && o.base ? {base:o.base} : {})}; });
  c.works = [...nw, ...c.works.filter(x => !nw.some(w => w.id === x.id) && (!isTplWork(x.id) || x.base || c.log.some(e => e.works.includes(x.id))))]; c.tpl = k;
}
const isTplWork = id => Object.values(TPL).some(t => t.works.some(w => w.id === id));
// Нажали другой регламент в форме: меняем только поля, которые человек не правил
let tplWas = '';
function tplFill(){
  const k = chips('cTpl')[0], a = TPL[tplWas].car, b = TPL[k].car, c = car(), edit = form.title === 'Машина'; tplWas = k;
  ['cName','cYear','cKm'].forEach((id,i) => { if(id === 'cKm' && edit && c.bought) return; if(!val(id) || val(id) === String(a[i])) $(id).value = b[i]; });
}
function buyToggle(){ const y = chips('cBuy')[0] === 'yes'; $('buyBox').classList.toggle('hidden',!y); $('insBox').classList.toggle('hidden',!y); }
function firstTerms(c, ins, insp){
  if(isDate(ins)) c.terms.push({id:uid(), kind:'ins', name:'Продлить страховку', d:ins, every:12, lead:14});
  if(isDate(insp)) c.terms.push({id:uid(), kind:'check', name:'Техосмотр (자동차 검사)', d:insp, every:24, lead:30});
}
function boughtForm(){
  const c = car(); openForm({title:'Машина куплена', body: `${fDate('bD','Дата покупки',tk())}${fNum('bK','Пробег при покупке, км',c.buyKm)}${fPrice(c.price)}${fDate('bI','Страховка до',addM(tk(),12))}<p class="hint">Страховка оформляется в день покупки, дальше раз в год. Проверь дату по полису.</p>${fDate('bT','Техосмотр до (자동차 검사)','')}<p class="hint">Точная дата в техпаспорте или в сервисе Автомобиль 365.</p>`, init: priceHint,
    save: () => { const d = val('bD'), km = n('bK'), price = n('cPrice'), e = badDate(d); if(e) return e; if(km == null || isNaN(km)) return 'Укажи пробег числом'; if(Number.isNaN(price)) return 'Проверь цену покупки'; c.bought = d; c.buyKm = km; c.price = price || null; firstTerms(c,val('bI'),val('bT')); }});
}
function odoForm(){
  const c = car(), l = lastOdo(c); openForm({title:'Пробег', body: `${fNum('oK','Сейчас на одометре, км','', '≈ ' + num(estKm(c)))}<p class="hint">Последняя запись: ${num(l.km)} км, ${fd(l.d)}.</p>${fDate('oD','Дата',tk())}`, init: () => $('oK').focus(),
    save: () => { const d = val('oD'), km = n('oK'), e = badDate(d); if(e) return e; if(!km) return 'Укажи пробег числом'; if(!kmOk(c,d,km)) return false; c.odo.push({id:uid(),d,km}); }});
}
function logForm(e, pre = [], from = {}){
  const c = car(), sel = e ? e.works : pre;
  openForm({title: e ? 'Запись в журнале' : 'Новая работа', photos: e ? e.photos : from.photos, added: from.added,
    body: `${fDate('lD','Дата', e ? e.d : from.d || tk())}${fNum('lK','Пробег, км', e ? e.km : '', '≈ ' + num(estKm(c)))}
      ${fChips('lW','Что сделано',c.works.filter(w => w.on !== false || sel.includes(w.id)).map(w => [w.id,w.name]),sel,true)}${fText('lT','Другая работа', e && e.title,'Например, замена лампы')}
      ${fText('lP','Где', e && e.place,'블루핸즈, мастерская…')}${fNum('lC','Стоимость, ₩', e ? e.cost : from.cost || '')}<p class="hint" id="lHint"></p>${fChips('lCat','Категория расхода',['service','repair','tires'].map(k => [k,catName(k)]), e ? e.cat || 'service' : from.cat || 'service')}${fArea('lN','Заметка', e && e.note)}${fPhotos()}`,
    init: logHint,
    save: ph => { const d = val('lD'), km = n('lK'), cost = n('lC'), works = chips('lW'), title = val('lT'), er = badDate(d); if(er) return er; if(Number.isNaN(km) || Number.isNaN(cost)) return 'Пробег и цена должны быть числами'; if(!works.length && !title) return 'Выбери или напиши, что сделано';
      if(km == null){ const w = c.works.find(x => works.includes(x.id) && x.km); if(w) return `Укажи пробег: по нему считается «${w.name}»`; } else if(!kmOk(c,d,km,e && e.id)) return false;
      upsert(c.log,e,{d,km,works,title,place:val('lP'),cost:cost || 0,cat:chips('lCat')[0] || 'service',note:val('lN'),photos:ph}); },
    del: remover(c,'log',e)});
}
function logHint(){ const c = car(), p = c.works.filter(w => chips('lW').includes(w.id) && w.price); $('lHint').textContent = p.length ? `Ориентир на 2026 год: ~${won(p.reduce((s,w) => s+w.price,0))}, для Sonata обычно на 10–15% больше.` : ''; }
function fuelForm(e, from = {}){
  const c = car(), last = [...c.fuel].sort((a,b) => a.d < b.d ? 1 : -1)[0];
  openForm({title:'Заправка', photos: e ? e.photos : from.photos, added: from.added, body: `${fDate('gD','Дата', e ? e.d : from.d || tk())}${fNum('gK','Пробег, км', e ? e.km : '', '≈ ' + num(estKm(c)))}
      <div class="row2">${fNum('gL','Литры', e ? String(e.l).replace('.',',') : '')}${fNum('gP','Цена за литр, ₩', e ? Math.round(e.cost/e.l) : last ? Math.round(last.cost/last.l) : '')}</div>${fNum('gC','Сумма, ₩', e ? e.cost : from.cost || '')}
      ${fChips('gF','Бак',[['full','До полного'],['part','Не до полного']], e && !e.full ? 'part' : 'full')}${fChips('gM','Прошлую заправку записал?',[['no','Да'],['miss','Нет, пропустил']], e && e.miss ? 'miss' : 'no')}<p class="hint">Расход считается между двумя заправками до полного бака.</p>${fPhotos()}`,
    init: () => { const calc = () => { const l = n('gL'), p = n('gP'); if(l && p) $('gC').value = Math.round(l*p); }; $('gL').addEventListener('input',calc); $('gP').addEventListener('input',calc); $('gC').addEventListener('input',() => { const l = n('gL'), s = n('gC'); if(l && s) $('gP').value = Math.round(s/l); }); },
    save: ph => { const d = val('gD'), km = n('gK'), l = n('gL'), cost = n('gC'), er = badDate(d); if(er) return er; if(!km) return 'Укажи пробег числом'; if(!l || l > 200) return 'Проверь литры'; if(!cost) return 'Укажи сумму'; if(!kmOk(c,d,km,e && e.id)) return false; upsert(c.fuel,e,{d,km,l,cost,full:chips('gF')[0] !== 'part',miss:chips('gM')[0] === 'miss',photos:ph}); },
    del: remover(c,'fuel',e)});
}
function expForm(e, cat, day){
  const c = car(), cur = e ? e.cat : cat; openForm({title:'Расход', photos: e && e.photos, body: `${fDate('eD','Дата', e ? e.d : day || tk())}${fNum('eC','Сумма, ₩', e ? e.cost : '')}<div id="eBox">${catChips(cur)}</div><div id="eNew" class="hidden">${fText('eNewN','Новая категория','','Например, Аксессуары')}<button type="button" class="btn" style="margin:-4px 0 16px" data-act="cat-add">Добавить категорию</button></div><div id="eHint"></div>${fText('eN','Что это', e && e.note,'Можно не заполнять')}${fPhotos()}`, init: () => { form.isNew = !e; expHint(); },
    save: ph => { const d = val('eD'), cost = n('eC'), k = chips('eK')[0], er = badDate(d); if(er) return er; if(!cost) return 'Укажи сумму'; if(!k) return 'Выбери категорию'; upsert(c.exp,e,{d,cost,cat:k,note:val('eN'),photos:ph}); }, del: remover(c,'exp',e)});
}
const catChips = v => fChips('eK','Категория',cats(),v).replace(/<\/div>$/,'<button type="button" class="chip" data-act="cat-open">+ Своя</button></div>');
// Заправку и ремонт можно записать просто суммой, но подсказываем более полезную форму
function expHint(){
  const k = chips('eK')[0], b = $('eHint'); if(!form.isNew || !['fuel','service','repair'].includes(k)){ b.innerHTML = ''; return; }
  b.innerHTML = `<div class="card"><p class="sm" style="margin:0">${k === 'fuel' ? 'Если указать литры и пробег, приложение посчитает расход топлива.' : 'Если записать это как работу, она попадёт в журнал и обновит сроки ТО.'}</p><button type="button" class="btn" data-act="exp-more" data-id="${k}">${k === 'fuel' ? 'Указать литры' : 'Записать как работу'}</button></div>`;
}
function expMore(k){ const from = {d:val('eD'), cost:n('eC') || '', cat:k, photos:form.photos, added:form.added}; if(form.busy) return toast('Фото ещё добавляется'); form.added = []; if(k === 'fuel') fuelForm(null,from); else logForm(null,[],from); }
const sameCat = (name, not) => cats().find(x => x[0] !== not && x[1].toLowerCase() === name.toLowerCase());
function addCat(){
  const name = val('eNewN').slice(0,30); if(!name) return toast('Напиши название категории'); let k = (sameCat(name) || [])[0];
  if(!k){ k = 'c' + uid(); S.cats.push({id:k,name}); if(!save()) return; } $('eBox').innerHTML = catChips(k); $('eNew').classList.add('hidden'); $('eNewN').value = ''; form.dirty = true; expHint();
}
const catUse = k => S.cars.reduce((s,c) => s + [...c.exp,...c.log].filter(e => e.cat === k).length, 0);
function catsScreen(){
  openForm({title:'Категории', body: `<div class="h">Мои</div><div class="card">${S.cats.map(x => { const q = catUse(x.id); return `<button class="it" data-act="cat" data-id="${x.id}"><div class="r"><span class="t">${esc(x.name)}</span><span class="v muted">${q ? `${q} ${pl(q,'запись','записи','записей')}` : ''} ›</span></div></button>`; }).join('') || '<p class="muted" style="margin:0">Своих категорий пока нет.</p>'}</div><button class="btn p" data-act="cat" data-id="">Добавить категорию</button><div class="h">Готовые</div><div class="card">${CATS.map(x => `<div class="it"><div class="r"><span class="t">${x[1]}</span></div></div>`).join('')}</div>`});
}
function catForm(x){
  openForm({title: x ? 'Категория' : 'Новая категория', body: fText('kaN','Название', x && x.name,'Например, Аксессуары'), init: () => { if(!x) $('kaN').focus(); }, after: catsScreen, delText:'Удалить категорию? Записи останутся и перейдут в «Прочее».',
    save: () => { const name = val('kaN').slice(0,30); if(!name) return 'Напиши название'; if(sameCat(name, x && x.id)) return 'Такая категория уже есть'; if(x) x.name = name; else S.cats.push({id:'c'+uid(),name}); },
    del: x && (() => { for(const c of S.cars) for(const e of [...c.exp,...c.log]) if(e.cat === x.id) e.cat = 'other'; S.cats = S.cats.filter(z => z !== x); })});
}
// plan — назначенная мойка, которую закрывает эта запись. Без неё берём ближайшую: просроченную или до 3 дней вперёд
function washForm(e, plan, day){
  const c = car(), near = !e && !plan ? [...c.plans].sort((a,b) => a.d < b.d ? -1 : 1).find(p => p.d <= addD(tk(),3)) : null, p = plan || near;
  openForm({title:'Мойка', photos: e && e.photos, body: `${fDate('wD','Дата', e ? e.d : day || tk())}${fChips('wU','Днище (하부세차)',[['no','Без днища'],['yes','С днищем']], (e ? e.under : c.snow || (p && p.under)) ? 'yes' : 'no')}${fNum('wC','Стоимость, ₩', e ? e.cost : '')}${p ? `<p class="hint">Отметит выполненной мойку, назначенную на ${fd(p.d)}${p.every ? ', и назначит следующую' : ''}.</p>` : ''}`,
    save: ph => { const d = val('wD'), cost = n('wC'), er = badDate(d); if(er) return er; if(Number.isNaN(cost)) return 'Проверь стоимость'; const under = chips('wU')[0] === 'yes'; upsert(c.exp,e,{d,cost:cost || 0,cat:'wash',wash:true,under,note:'',photos:ph}); if(under && c.snow && d >= c.snow) delete c.snow;
      if(p && (plan || d >= addD(p.d,-3))){ if(p.every) p.d = addD(d,p.every); else c.plans = c.plans.filter(x => x !== p); } }, del: remover(c,'exp',e)});
}
function planForm(p, day){
  const c = car(), w = washes(c)[0], T = tk(), next = w && addD(w.d,14) > T ? addD(w.d,14) : addD(T,1);
  openForm({title: p ? 'Назначенная мойка' : 'Назначить мойку', body: `${p ? `<div class="card"><b>${fd(p.d)}</b><br><span class="${p.d < T ? 'bad' : 'muted'}">${leftDays(diff(T,p.d))}</span>${c.bought ? `<button class="btn p" data-act="wplan-done" data-id="${p.id}">Помыл</button>` : ''}</div>` : ''}
      ${fDate('qD', p ? 'Новая дата' : 'Дата', p ? p.d : day || next)}<div class="chips" style="margin:-4px 0 14px">${[['1','На день позже'],['7','На неделю позже']].map(([k,t]) => `<button type="button" class="chip" data-act="shift" data-id="${k}">${t}</button>`).join('')}</div>
      ${fChips('qU','Днище (하부세차)',[['no','Без днища'],['yes','С днищем']], p && p.under ? 'yes' : 'no')}${fChips('qE','Повтор',REP, String(p && p.every || 0))}<p class="hint">С повтором следующая мойка назначится сама, считая от дня, когда ты помыл. Перенос даты сдвигает и следующие.</p>${fText('qN','Заметка', p && p.note,'Например, где мыть')}`,
    save: () => { const d = val('qD'), every = +chips('qE')[0] || null; if(!isDate(d)) return 'Укажи дату'; if(d < T && !(p && p.d === d)) return 'Эта дата уже прошла';
      if(p && c.cal && c.cal.m && (p.d !== d || (p.every || null) !== every)) delete c.cal.m['wp-'+p.id]; upsert(c.plans,p,{d,every,under:chips('qU')[0] === 'yes',note:val('qN')}); },
    del: remover(c,'plans',p), delText:'Убрать эту мойку из плана?'});
}
function workForm(w){
  const c = car(), r = w && calcWork(c,w), b = w && w.base;
  openForm({title: w ? 'Работа' : 'Своя работа', body: `${w ? `<div class="card"><b>${esc(w.name)}</b><p class="muted sm" style="margin:4px 0 0">${esc(w.note || '')}</p><p style="margin:8px 0 0">${r.st === 'none' ? 'Срок не задан' : `Следующий раз: <b>${esc(r.left)}</b>${r.sub ? `<br><span class="muted sm">${esc(r.sub)}</span>` : ''}`}</p>${r.last ? `<p class="muted sm" style="margin:6px 0 0">Отсчёт от ${fd(r.last.d)}${r.last.km != null ? `, ${num(r.last.km)} км` : ''}</p>` : ''}${w.price ? `<p class="muted sm" style="margin:6px 0 0">Ориентир: ~${won(w.price)}</p>` : ''}<button class="btn p" data-act="done-work" data-id="${w.id}">Сделано, записать</button></div>` : ''}
      ${fText('kN','Название', w && w.name)}<div class="row2">${fNum('kK','Каждые, км', w ? w.km : '')}${fNum('kM','Каждые, месяцев', w ? w.mon : '')}</div><p class="hint">Сработает то, что наступит раньше. Можно заполнить одно поле.</p>
      <div class="flab">Последний раз до начала журнала, если известно</div><div class="row2">${fDate('kD','Дата', b && b.d)}${fNum('kB','Пробег, км', b ? b.km : '')}</div>${fChips('kO','Следить за сроком',[['yes','Да'],['no','Нет']], w && w.on === false ? 'no' : 'yes')}`,
    save: () => { const name = val('kN'), km = n('kK'), mon = n('kM'), d = val('kD'), bk = n('kB'); if(!name) return 'Напиши название'; if([km,mon,bk].some(Number.isNaN)) return 'Интервалы и пробег должны быть числами'; if(!d && bk != null) return 'Укажи и дату последней работы'; if(d && badDate(d)) return badDate(d);
      const o = {name, km:km || null, mon:mon ? Math.max(1,Math.round(mon)) : null, base:d ? {d,km:bk} : null, on:chips('kO')[0] !== 'no'}; upsert(c.works,w,o); },
    del: w && !isTplWork(w.id) && !c.log.some(e => e.works.includes(w.id)) && (() => { c.works = c.works.filter(x => x !== w); })});
}
const TK = [['ins','Страховка'],['check','Техосмотр'],['fine','Штраф'],['other','Другое']];
const TDEF = {ins:['Продлить страховку',12,14],check:['Техосмотр (자동차 검사)',24,30],fine:['Оплатить штраф','',7],other:['','',14]};
function termForm(t, kind = 'ins', day = ''){
  const c = car(), df = TDEF[t ? t.kind : kind];
  openForm({title: t ? 'Срок' : 'Новый срок', photos: t && t.photos, body: `${t && !t.done ? `<div class="card"><b>${esc(t.name)}</b><br><span class="muted">${fd(t.d)}, ${leftDays(diff(tk(),t.d))}</span><button class="btn p" data-act="term-done" data-id="${t.id}">${t.kind === 'fine' ? 'Оплачено' : 'Готово'}</button></div>` : ''}${fChips('tK','Вид',TK, t ? t.kind : kind)}${fText('tN','Название', t ? t.name : df[0])}${fDate('tD','Срок', t ? t.d : day)}<div class="row2">${fNum('tE','Повтор, месяцев', t ? t.every || '' : df[1],'нет')}${fNum('tL','Напомнить за, дней', t ? t.lead : df[2])}</div>${fNum('tC','Сумма, ₩', t ? t.cost || '' : '')}${fPhotos()}`,
    save: ph => { const name = val('tN'), d = val('tD'), ev = n('tE'), ld = n('tL'), cost = n('tC'); if(!name) return 'Напиши название'; if(!isDate(d)) return 'Укажи срок'; if([ev,ld,cost].some(Number.isNaN)) return 'Проверь числа'; upsert(c.terms,t,{kind:chips('tK')[0] || 'other',name,d,every:ev ? Math.round(ev) : null,lead:Math.round(ld ?? 14),cost:cost || null,photos:ph}); }, del: remover(c,'terms',t)});
}
function paidForm(title, cat, next, cost, onSave){
  const c = car(); openForm({title:'Готово', body: `<p style="font-weight:700">${esc(title)}</p>${fDate('pD','Когда сделано',tk())}${fNum('pC','Сколько заплатил, ₩',cost || '','можно пропустить')}${next ? fDate('pN','Следующий срок',next) : ''}`,
    save: () => { const d = val('pD'), x = n('pC'), er = badDate(d); if(er) return er; if(Number.isNaN(x)) return 'Проверь сумму'; const nx = next ? val('pN') : ''; if(next && !isDate(nx)) return 'Укажи следующий срок'; if(x) c.exp.push({id:uid(),d,cost:x,cat,note:title,photos:[]}); onSave(nx,d,x); }});
}
function termDone(id){ const c = car(), t = c.terms.find(x => x.id === id); if(!t) return; paidForm(t.name, t.kind, t.every ? addM(t.d,t.every) : '', t.cost, (nx,d,x) => { if(t.every) t.d = nx; else { t.done = d; t.paid = !!x; } }); }
function taxSheet(id){ const [y,k] = id.split('|'), nm = {y:'Автоналог за год',h1:'Автоналог, 1-й платёж',h2:'Автоналог, 2-й платёж'}[k] + ' ' + y;
  sheet(`<h2>${nm}</h2><p class="muted">${k === 'y' ? 'Если оплатить в январе сразу за год, будет скидка, а платежи в июне и декабре не понадобятся.' : 'Если уже оплатил за весь год, выбери это, и напоминания за этот год исчезнут.'}</p><button class="btn p" data-act="tax-pay" data-id="${id}">Оплатил</button>${k !== 'y' ? `<button class="btn" data-act="tax-year" data-id="${y}">Уже оплачен за весь год</button>` : ''}<button class="btn" data-act="tax-skip" data-id="${id}">${k === 'y' ? 'Буду платить в июне и декабре' : 'Не нужно платить'}</button><button class="btn" data-act="close">Закрыть</button>`); }
const setTax = (y,k,v) => { const c = car(); c.tax[y] = {...(c.tax[y] || {}), [k]:v}; };
const DK = [['reg','Техпаспорт'],['ins','Полис'],['check','Отчёт осмотра'],['rcpt','Чек'],['other','Другое']];
function docForm(x){
  const c = car(); openForm({title: x ? 'Документ' : 'Новый документ', photos: x && x.photos, body: `${fChips('dK','Вид',DK, x ? x.kind : 'reg')}${fText('dN','Название', x && x.name,'Можно не заполнять')}${fDate('dD','Дата', x ? x.d : tk())}${fPhotos()}<p class="hint">Файлы хранятся только на этом устройстве. Делай копию с фото в разделе «Ещё».</p>`,
    save: ph => { if(!ph.length) return 'Добавь фото или PDF'; const k = chips('dK')[0] || 'other'; upsert(c.docs,x,{kind:k,name:val('dN') || DK.find(z => z[0] === k)[1],d:val('dD'),photos:ph}); }, del: remover(c,'docs',x)});
}
function oilForm(e){
  const c = car(); openForm({title: e ? 'Проверка масла' : 'Масло по щупу', body: `<p class="hint" style="margin-top:0">Машина на ровном месте, 5–10 минут после остановки двигателя.</p>${fDate('mD','Дата', e ? e.d : tk())}${fNum('mK','Пробег, км', e ? e.km : '', '≈ ' + num(estKm(c)))}${fNum('mL','Сколько долил, л', e && e.l ? String(e.l).replace('.',',') : '','0, если уровень в норме')}`,
    save: () => { const d = val('mD'), km = n('mK'), l = n('mL'), er = badDate(d); if(er) return er; if(!km) return 'Укажи пробег числом'; if(Number.isNaN(l)) return 'Литры должны быть числом'; if(l > 6) return 'Проверь литры: в моторе всего около 4 л'; if(!kmOk(c,d,km,e && e.id)) return false; upsert(c.oil,e,{d,km,l:l || 0}); }, after: oilScreen, del: remover(c,'oil',e)});
}
function oilScreen(){
  const c = car(), o = oilState(c), L = [...c.oil].sort((a,b) => a.d < b.d ? 1 : a.d > b.d ? -1 : b.km-a.km);
  openForm({title:'Расход масла', body: `<div class="card"><div class="muted sm">Долито ${o.from.own ? 'с замены' : 'с покупки'} ${fd(o.from.d)}</div><div class="big">${lit(o.sum)}</div>${o.per != null ? `<div class="muted sm">${lit(o.per)} на 1 000 км</div>` : ''}<p class="${o.st === 'late' ? 'bad' : o.st === 'soon' ? 'wrn' : o.n ? 'good' : 'muted'}" style="margin:8px 0 0">${o.text}</p></div><button class="btn p" data-act="oil-edit" data-id="">Записать проверку</button>
    ${L.length ? `<div class="h">Записи</div><div class="card">${L.map(e => `<button class="it" data-act="oil-edit" data-id="${e.id}"><div class="r"><span class="t">${fd(e.d)}</span><span class="v">${e.l ? '+' + lit(e.l) : 'норма'}</span></div><small>${num(e.km)} км</small></button>`).join('')}</div>` : ''}<p class="muted sm">До 0,5 л между заменами обычно для мотора 1.6 GDI с большим пробегом. Записи попадут в PDF для продажи.</p>`});
}
const TT = [['all','Всесезонные'],['summer','Летние'],['winter','Зимние']];
function tireForm(t){
  const c = car(); openForm({title: t ? 'Шины' : 'Новый комплект', body: `${fChips('sT','Тип',TT, t ? t.type : 'all')}${fText('sN','Марка и размер', t && t.name)}${fNum('sD','Дата выпуска, 4 цифры на боковине', t && t.dot,'2423')}<p class="hint">2423 — это 24-я неделя 2023 года.</p>${fDate('sI','Установлены', t ? t.inst : tk())}${fNum('sM','Протектор сейчас, мм', '', t && t.mm && t.mm.length ? 'последний: ' + t.mm[t.mm.length-1].mm : '')}<p class="hint">Меряй в самом стёртом месте. Около 3 мм пора менять, законный минимум 1,6 мм.</p>${fChips('sO','Стоят на машине',[['yes','Да'],['no','Лежат на хранении']], t && !t.on ? 'no' : 'yes')}`,
    save: () => { const dot = val('sD'), mm = n('sM'); if(dot && !tireAge({dot})) return 'Дата выпуска: 4 цифры, неделя и год'; if(Number.isNaN(mm) || mm > 20) return 'Проверь протектор'; const on = chips('sO')[0] !== 'no'; if(on) c.tires.forEach(x => x.on = false); const m = [...((t && t.mm) || [])]; if(mm) m.push({d:tk(),mm}); upsert(c.tires,t,{type:chips('sT')[0] || 'all',name:val('sN'),dot,inst:val('sI'),on,mm:m}); }, after: tiresScreen, del: remover(c,'tires',t)});
}

/* ===== Дополнительные экраны ===== */
function tiresScreen(){
  const c = car(), rot = c.works.find(w => w.id === 'rot'), r = rot && calcWork(c,rot);
  openForm({title:'Шины', body: `${r && c.bought ? `<button class="card" style="width:100%" data-act="work" data-id="rot"><div class="it"><div class="r"><span class="t">Ротация шин</span><span class="v">${esc(r.left)}</span></div><small>${esc(r.sub)}</small></div></button>` : ''}
    ${c.tires.map(t => { const a = tireAge(t), m = (t.mm || [])[(t.mm || []).length-1]; return `<button class="card" style="width:100%" data-act="tire" data-id="${t.id}"><div class="it"><div class="r"><span class="t">${esc(t.name || 'Комплект шин')}</span><span class="v">${t.on ? '<span class="good">стоят</span>' : 'на хранении'}</span></div><small>${TT.find(x => x[0] === t.type)[1]}${a ? ` · возраст ${a.years.toFixed(1).replace('.',',')} г.` : ''}${m ? ` · протектор ${String(m.mm).replace('.',',')} мм` : ''}</small></div></button>`; }).join('') || '<p class="muted">Комплектов пока нет. Добавь шины, которые стоят сейчас.</p>'}<button class="btn p" data-act="tire" data-id="">Добавить комплект</button>`});
}
function lampsScreen(){
  const CL = [['red','Красные: остановиться или срочно в сервис'],['yel','Жёлтые: ехать можно, но разобраться'],['grn','Зелёные и синие: просто включено']];
  openForm({title:'Что за лампочка?', body: CL.map(([k,t]) => `<div class="h">${t}</div><div class="card">${LAMPS.filter(l => l[0] === k || (k === 'grn' && l[0] === 'blu')).map(l => `<div class="lamp">${l[1].replace('class="L"',`class="L-${l[0]}"`).replace('class="tx L"',`class="tx L-${l[0]}"`)}<div><b>${l[2]}</b><p>${l[3]}</p><p class="do">${l[4]}${Object.entries(tp(car()).lamp).filter(([k]) => l[2].startsWith(k)).map(([,t]) => ' ' + t).join('')}</p></div></div>`).join('')}</div>`).join('') + '<p class="muted sm">Рисунки упрощённые. Точный значок сверяй с руководством к машине.</p>'});
}
function guideScreen(){ openForm({title:'Памятка', body: tp(car()).guide.map(([t,l]) => `<div class="h">${t}</div><div class="card"><ul class="pl">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}); }
/* ===== Оформление ===== */
const mqDark = matchMedia('(prefers-color-scheme: dark)');
const mixHex = (a,b,k) => '#' + [1,3,5].map(i => Math.round(parseInt(a.slice(i,i+2),16)*(1-k) + parseInt(b.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
let artKey = '';
function applyLook(){
  const L = S.look, R = document.documentElement, dark = mqDark.matches, art = L.bg !== 'none', tone = L.tone === 'auto' ? BG.AUTO[L.bg] : L.tone, own = art || tone !== 'plain';
  R.classList.toggle('art',art); R.classList.toggle('tone',own); R.classList.toggle('glass',art && L.glass);
  const card = BG.TONES[tone][dark ? 2 : 1], ink = dark ? '#000000' : '#123E49', set = (k,v) => own ? R.style.setProperty(k,v) : R.style.removeProperty(k);
  set('--card',card); set('--bg',dark ? mixHex(card,ink,.4) : mixHex(card,ink,.06)); set('--field',dark ? mixHex(card,'#FFFFFF',.09) : mixHex(card,ink,.08)); set('--line',dark ? mixHex(card,'#FFFFFF',.14) : mixHex(card,ink,.16));
  document.querySelectorAll('meta[name=theme-color]').forEach((m,i) => m.content = art ? BG.color(L.bg,!!i) : tone !== 'plain' ? (i ? mixHex(BG.TONES[tone][2],'#000000',.4) : mixHex(BG.TONES[tone][1],'#123E49',.06)) : ['#F2F2F7','#000000'][i]);
  R.style.background = art ? BG.color(L.bg,dark) : '';
  const key = art ? [L.bg,dark,innerWidth].join() : ''; if(key === artKey) return; artKey = key;
  $('bg').innerHTML = art ? `<img alt="" src="${BG.url(L.bg, 860*$('bg').clientWidth/Math.max(1,$('bg').clientHeight), dark)}">` : '';
}
mqDark.addEventListener('change', () => { applyLook(); if(form && form.see) drawLook(); });
addEventListener('resize', applyLook);
const lookName = () => (BG.LIST.find(x => x[0] === S.look.bg) || ['','без рисунка'])[1];
function lookScreen(){ openForm({title:'Оформление', see:true, body:'<div id="lookBox"></div>', init:drawLook}); }
function drawLook(){
  const L = S.look, dark = mqDark.matches, box = $('lookBox'); if(!box) return;
  const pic = (id,t) => `<button class="${L.bg === id ? 'on' : ''}" data-act="look" data-k="bg" data-v="${id}" aria-pressed="${L.bg === id}">${id === 'none' ? '<em>Без рисунка</em>' : `<img alt="" src="${BG.url(id,440,dark)}">`}<span>${t}</span></button>`;
  const sw = (id,t,c) => `<button class="${L.tone === id ? 'on' : ''}" style="background:${c}" data-act="look" data-k="tone" data-v="${id}" aria-pressed="${L.tone === id}"><b>${t}</b><span>${id === 'auto' ? 'под рисунок' : '45 230 км'}</span></button>`;
  box.innerHTML = `<div class="h">Фон</div><div class="pics">${BG.LIST.map(x => pic(...x)).join('')}${pic('none','Обычный')}</div>
    <div class="h">Фон надписей</div><div class="tones">${sw('auto','Авто',BG.TONES[BG.AUTO[L.bg]][dark ? 2 : 1])}${Object.entries(BG.TONES).map(([k,v]) => sw(k,v[0],v[dark ? 2 : 1])).join('')}</div>
    ${L.bg !== 'none' ? `<div class="seg" style="margin-top:12px">${[['','Сплошной'],['1','Полупрозрачный']].map(([v,t]) => `<button class="${!!v === L.glass ? 'on' : ''}" data-act="look" data-k="glass" data-v="${v}" aria-pressed="${!!v === L.glass}">${t}</button>`).join('')}</div>` : ''}
    <p class="muted sm">Выбор сохраняется сразу. В тёмной теме iPhone рисунок становится ночным. В формах, где ты вводишь данные, рисунка нет, чтобы он не мешал.</p>`;
}
const monthKey = () => 'm' + tk().slice(0,7);
function listState(c,l){ const s = c.checks[l.id] || {}, done = l.items.filter(i => s.items && s.items[i]).length; return {s, done, last:s.last}; }
function listsScreen(){
  const c = car(), m = now0().getMonth()+1; openForm({title:'Чек-листы', body: `<div class="card">${[...tp(c).lists].sort((a,b) => ((b.months || []).includes(m)) - ((a.months || []).includes(m))).map(l => { const q = listState(c,l); return `<button class="it" data-act="list" data-id="${l.id}"><div class="r"><span class="t">${l.name}</span><span class="v">${q.done ? `${q.done} из ${l.items.length}` : ''}</span></div><small>${(l.months || []).includes(m) ? '<span class="wrn">Сейчас самое время</span> · ' : ''}${l.sub}${q.last ? ` · пройден ${fd(q.last)}` : ''}</small></button>`; }).join('')}</div>`});
}
function listScreen(id){
  const c = car(), l = tp(c).lists.find(x => x.id === id), q = listState(c,l);
  openForm({title:l.name, body: `<div class="card">${l.items.map((x,i) => { const on = !!(q.s.items && q.s.items[x]); return `<button class="chk ${on?'on':''}" data-act="check" data-l="${id}" data-i="${i}" aria-pressed="${on}"><i>✓</i><span>${esc(x)}</span></button>`; }).join('')}</div><button class="btn p" data-act="list-done" data-id="${id}">Всё проверено</button><p class="muted sm">Запомню дату и сниму галочки к следующему разу.</p>`});
}

/* ===== Главные вкладки ===== */
const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS = [['home','Скоро',ic('<path d="M4 16v-4l2-5.5A2 2 0 0 1 8 5h8a2 2 0 0 1 2 1.5L20 12v4zM4 12h16M6 16v2.5M18 16v2.5M7.5 14h.1M16.5 14h.1"/>')],['to','ТО',ic('<path d="M14.5 6.5a4 4 0 0 1 5-1l-2.7 2.7 1 2 2.2.4L21 8.5a4.2 4.2 0 0 1-5.7 4.6L8 20.4a2 2 0 0 1-3-3l7.300-7.200a4 4 0 0 1 2.200-3.700z"/>')],['cost','Расходы',ic('<path d="M4 20V11M10 20V5M16 20v-7M21 20H2"/>')],['docs','Документы',ic('<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>')],['more','Ещё',ic('<path d="M4 7h16M4 12h16M4 17h16"/>')]];
const itemRow = (x,bar=true) => `<button class="it" data-act="${x.act}" data-id="${esc(x.id)}"><div class="r"><span class="t">${esc(x.title)}</span><span class="v ${x.st === 'late' ? 'bad' : x.st === 'soon' ? 'wrn' : x.due ? '' : 'muted'}">${esc(x.left)}</span></div>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}${bar && x.due ? `<div class="bar"><i class="${x.st}" style="width:${Math.round(Math.min(1,Math.max(.02,x.frac))*100)}%"></i></div>` : ''}</button>`;
const head = (t,sub='') => `<div class="top"><div><h1>${t}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${S.cars.length > 1 ? `<button class="pill" data-act="cars">${esc(car().name.slice(0,16))} ▾</button>` : ''}</div>`;
const evRow = x => `<button class="it" data-act="${x.act}" data-id="${esc(x.id)}"><div class="r"><i class="dot ${x.done ? 'd' : x.late ? 'l' : 'p'}"></i><span class="t">${esc(x.title)}</span><span class="v">${x.cost ? won(x.cost) : x.late ? '<span class="bad">просрочено</span>' : ''}</span></div>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</button>`;
function viewCal(c){
  const T = tk(), y = ui.cy, m = ui.cm, pre = `${y}-${pad(m+1)}`, last = new Date(y,m+1,0).getDate(), shift = (new Date(y,m,1).getDay()+6)%7, E = calEvents(c,`${pre}-${pad(last)}`).filter(x => x.d.startsWith(pre)), by = {};
  for(const x of E) (by[x.d] = by[x.d] || []).push(x);
  if(ui.cd && !ui.cd.startsWith(pre)) ui.cd = null; const sum = E.reduce((s,x) => s + (x.done && !x.buy && x.cost || 0),0);
  const cells = Array.from({length:last},(_,i) => { const k = `${pre}-${pad(i+1)}`, l = by[k] || [], dots = [l.some(x => x.late) && 'l', l.some(x => !x.done && !x.late) && 'p', l.some(x => x.done) && 'd'].filter(Boolean); return `<button class="${k === ui.cd ? 'on' : ''} ${k === T ? 'now' : ''}" data-act="cal-day" data-id="${k}" aria-pressed="${k === ui.cd}" aria-label="${i+1} ${MG[m]}${l.length ? `, записей: ${l.length}` : ''}"><b>${i+1}</b><span>${dots.map(d => `<i class="dot ${d}"></i>`).join('')}</span></button>`; });
  let h = `<div class="card"><div class="mon"><button class="sbtn g" data-act="cal-step" data-id="-1" aria-label="Прошлый месяц">‹</button><b>${MN[m]} ${y}</b><button class="sbtn g" data-act="cal-step" data-id="1" aria-label="Следующий месяц">›</button></div><div class="cal">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x => `<em>${x}</em>`).join('')}${'<u></u>'.repeat(shift)}${cells.join('')}</div><div class="leg"><span><i class="dot p"></i>план</span><span><i class="dot d"></i>сделано и траты</span><span><i class="dot l"></i>просрочено</span></div></div>`;
  h += `<div class="card"><div class="r" style="display:flex;justify-content:space-between;gap:10px"><span>Траты за месяц</span><b>${won(sum)}</b></div></div>`;
  if(ui.cd){ const k = ui.cd, btn = (a,t,x='') => `<button class="btn" data-act="${a}" data-id="" data-d="${k}" ${x}>${t}</button>`;
    h += `<div class="h">${pk(k).getDate()} ${MG[m]}<button data-act="cal-day" data-id="${k}">Весь месяц</button></div><div class="card">${(by[k] || []).map(evRow).join('') || '<p class="muted" style="margin:0">На этот день ничего нет.</p>'}</div><div class="row2">${k <= T && c.bought ? btn('exp','+ Расход') : ''}${k >= T ? btn('term','+ Дело','data-kind="other"') + btn('wplan','+ Мойка') : ''}</div>`; }
  else h += `<div class="h">Весь месяц</div>${Object.keys(by).length ? Object.keys(by).sort().map(k => `<div class="flab">${pk(k).getDate()} ${MG[m]}</div><div class="card">${by[k].map(evRow).join('')}</div>`).join('') : '<div class="card muted">В этом месяце ничего нет.</div>'}`;
  return h;
}
function viewWash(c){
  const P = planItems(c).sort((a,b) => a.n-b.n), W = washes(c), y = tk().slice(0,4), Y = W.filter(x => x.d.startsWith(y)), sum = Y.reduce((s,x) => s + (x.cost || 0),0);
  let h = `<div class="h">Назначены</div><div class="card">${P.map(x => itemRow(x)).join('') || '<p class="muted" style="margin:0">Мойки пока не назначены. По плану: ${tp(c).wash}.</p>'}</div>`;
  if(P.length) h += '<p class="muted sm" style="margin:-4px 2px 8px">Нажми на мойку, чтобы перенести дату.</p>';
  h += '<button class="btn p" data-act="wplan" data-id="">Назначить мойку</button>';
  if(c.bought) h += `<div class="row2"><button class="btn" data-act="wash" data-id="">Помыл</button><button class="btn" data-act="snow">${c.snow ? 'Снег отмечен' : 'Был снег'}</button></div>${c.snow ? '<p class="muted sm">После снега помой днище: соль разъедает кузов.</p>' : ''}`;
  if(W.length) h += `<div class="h">Уже помыто</div><p class="muted sm" style="margin:-4px 2px 10px">В ${y} году: ${Y.length}, на ${won(sum)}</p><div class="card">${W.slice(0,100).map(x => `<button class="it" data-act="wash" data-id="${x.id}"><div class="r"><span class="t">${fd(x.d)}</span><span class="v">${x.cost ? won(x.cost) : ''}</span></div><small>${x.under ? 'С днищем' : 'Без днища'}</small></button>`).join('')}</div>`;
  return h;
}
function calStale(c){ const m = c.cal && c.cal.m; if(!m) return false; return items(c).some(x => !['wash','snow','dip'].includes(x.key) && x.n >= 0 && (!m[x.key] || x.act !== 'wplan' && Math.abs(diff(m[x.key],x.due)) > 10)); }
function viewHome(c){
  const l = lastOdo(c), old = diff(l.d,tk()), all = items(c), e = ecoState(c), m = now0().getMonth()+1; let h = head(esc(c.name), [c.year, c.plate && esc(c.plate)].filter(Boolean).join(' · ')) + `<div class="seg">${[['main','Главное'],['cal','Календарь'],['wash','Мойки']].map(([k,t]) => `<button class="${ui.hs===k?'on':''}" data-act="hs" data-id="${k}">${t}</button>`).join('')}</div>`;
  if(ui.hs === 'cal') return h + viewCal(c); if(ui.hs === 'wash') return h + viewWash(c);
  const top = all.filter(x => x.act !== 'wplan' || x.n <= 3).slice(0,3);
  if(!c.bought){ const q = listState(c,tp(c).lists[0]); h += `<div class="card banner"><b>Машина ещё не куплена</b><p>До оплаты проверь страховую историю, отзывные кампании и шины. Сроки начнут считаться с даты покупки.</p><button class="btn p" data-act="bought">Машина куплена</button><button class="btn" data-act="list" data-id="buy">Чек-лист покупки: ${q.done} из ${tp(c).lists[0].items.length}</button></div>`; if(top.length) h += `<div class="card">${top.map(x => itemRow(x)).join('')}</div>`; return h; }
  h += `<div class="card ${old >= 14 ? 'banner' : ''}"><div class="odo"><div class="n"><b>${old ? '≈ ' : ''}${num(estKm(c))} км</b><div class="muted sm">${old >= 14 ? `Пробег не обновлялся ${days(old)}` : `Записано ${num(l.km)} км, ${old ? fd(l.d) : 'сегодня'}`}</div></div><button class="sbtn" data-act="odo">Обновить</button></div></div>`;
  h += `<div class="h">Ближайшие дела${all.length > top.length ? `<button data-act="all">Все: ${all.length}</button>` : ''}</div><div class="card">${top.map(x => itemRow(x)).join('') || '<p class="muted">Срочных дел нет.</p>'}</div>`;
  if(e && e.bad) h += `<div class="card"><b class="wrn">Расход топлива вырос</b><p class="sm" style="margin:4px 0 0">Последний раз ${e.last.toFixed(1).replace('.',',')} км/л, обычно ${e.avg.toFixed(1).replace('.',',')}. Проверь давление в шинах и воздушный фильтр. Зимой и в пробках расход тоже растёт.</p></div>`;
  if(calStale(c)) h += `<div class="card banner"><b>Сроки изменились</b><p>В Календаре остались старые даты.</p><button class="btn p" data-act="cal">Обновить напоминания</button></div>`;
  else if(!c.cal) h += `<div class="card banner"><b>Включи напоминания</b><p>Добавь сроки в Календарь iPhone, и он напомнит заранее.</p><button class="btn p" data-act="cal">Добавить в Календарь</button></div>`;
  if(S.cars.some(x => x.log.length + x.fuel.length + x.docs.length > 2) && (!S.backupAt || Date.now() - S.backupAt > 30*864e5)) h += `<div class="card"><b>Пора сделать копию</b><p class="muted sm" style="margin:4px 0 0">Данные хранятся только на этом устройстве.</p><button class="btn" data-act="backup">Сохранить копию</button></div>`;
  const chk = tp(c).lists.filter(x => x.every).map(x => ({x, last:(c.checks[x.id] || {}).last})).filter(o => !o.last || diff(o.last,tk()) >= o.x.every);
  if(chk.length) h += `<div class="h">Проверить самому</div><div class="card">${chk.map(o => `<button class="it" data-act="list" data-id="${o.x.id}"><div class="r"><span class="t">${o.x.name}</span><span class="v muted">${o.x.sub}</span></div><small>${o.last ? 'Последний раз ' + fd(o.last) : 'Ещё не отмечал'}</small></button>`).join('')}</div>`;
  const ms = c.checks[monthKey()] || {}; h += `<div class="h">${MN[m-1]}: что сделать</div><div class="card">${tp(c).months[m].map((t,i) => `<button class="chk ${ms[t]?'on':''}" data-act="mcheck" data-i="${i}" aria-pressed="${!!ms[t]}"><i>✓</i><span>${esc(t)}</span></button>`).join('')}</div>`;
  const w = washes(c)[0], np = [...c.plans].sort((a,b) => a.d < b.d ? -1 : 1)[0]; h += `<div class="card"><b>Мойка</b> <span class="muted sm">${w ? `последняя ${fd(w.d)}` : 'ещё не отмечена'}${np ? `, следующая ${fd(np.d)}` : ''}</span><div class="row2"><button class="btn" data-act="wash" data-id="">Помыл</button><button class="btn" data-act="snow">${c.snow ? 'Снег отмечен' : 'Был снег'}</button></div></div>`;
  return h;
}
function viewTo(c){
  let h = head('Обслуживание') + `<div class="seg">${[['plan','Регламент'],['log','Журнал']].map(([k,t]) => `<button class="${ui.seg===k?'on':''}" data-act="seg" data-id="${k}">${t}</button>`).join('')}</div>`;
  if(ui.seg === 'log'){ const L = [...c.log].sort((a,b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0); h += L.length ? `<div class="card">${L.map(e => `<button class="it" data-act="log" data-id="${e.id}"><div class="r"><span class="t">${esc(workNames(c,e))}</span><span class="v">${e.cost ? won(e.cost) : ''}</span></div><small>${fd(e.d)}${e.km != null ? ` · ${num(e.km)} км` : ''}${e.place ? ' · ' + esc(e.place) : ''}${e.photos && e.photos.length ? ` · фото: ${e.photos.length}` : ''}</small></button>`).join('')}</div>` : '<div class="card"><b>Журнал пуст</b><p class="muted">Записывай сюда каждую работу и прикладывай чек. С этой историей машину проще продать.</p></div>'; return h + `<button class="btn p" data-act="log" data-id="">Записать работу</button>${L.length + c.oil.length ? '<button class="btn" data-act="pdf">История в PDF</button>' : ''}`; }
  const a = c.works.filter(w => w.on !== false).map(w => calcWork(c,w)), dated = a.filter(x => x.due).sort((x,y) => x.n-y.n), rest = a.filter(x => !x.due), off = c.works.filter(w => w.on === false);
  if(tp(c).oil && c.bought){ const o = oilState(c); h += `<div class="card">${itemRow({act:'oil', id:'', title:'Расход масла', left:lit(o.sum), st:o.st, due:1, sub:`Долито ${o.from.own ? 'с замены' : 'с покупки'} ${fd(o.from.d)}`},false)}</div>`; }
  if(!c.bought) h += '<p class="muted">Сроки появятся, когда отметишь покупку.</p>';
  if(dated.length) h += `<div class="card">${dated.map(x => itemRow(x)).join('')}</div>`;
  if(rest.length) h += `<div class="h">${c.bought ? 'Нужно уточнить' : 'Работы'}</div><div class="card">${rest.map(x => itemRow(c.bought ? x : {...x, left:[c.works.find(w => w.id === x.id).km && num(c.works.find(w => w.id === x.id).km) + ' км', c.works.find(w => w.id === x.id).mon && c.works.find(w => w.id === x.id).mon + ' мес.'].filter(Boolean).join(' / ') || 'срок не задан', sub:''},false)).join('')}</div>`;
  if(off.length) h += `<div class="h">Не отслеживаются</div><div class="card">${off.map(w => itemRow({act:'work',id:w.id,title:w.name,left:'',sub:''},false)).join('')}</div>`;
  return h + `<button class="btn" data-act="work" data-id="">Добавить свою работу</button><p class="muted sm">Интервалы для тяжёлых условий: город, пробки, холодная зима. Сверь их с сервисной книжкой или приложением myHyundai.</p>`;
}
function viewCost(c){
  const all = costs(c), [a,b] = period(), L = all.filter(x => x.d >= a && x.d <= b), sum = L.reduce((s,x) => s+x.cost,0), T = tk(), p = points(c), e = ecoState(c);
  const from = p.length && p[0].d > a ? p[0].d : a, to = b > T ? T : b, km = p.length && from < to ? kmAt(c,to) - kmAt(c,from) : 0;
  const first = all.length ? all[all.length-1].d : T, st = first > a ? first : a, mons = ui.per === 'month' ? 1 : Math.max(1,(pk(to).getFullYear()-pk(st).getFullYear())*12 + pk(to).getMonth()-pk(st).getMonth()+1);
  let h = head('Расходы') + `<div class="seg">${[['month','Месяц'],['year','Год'],['all','Всё время']].map(([k,t]) => `<button class="${ui.per===k?'on':''}" data-act="per" data-id="${k}">${t}</button>`).join('')}</div>`;
  h += `<div class="card">${ui.per !== 'all' ? `<div class="r" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><button class="sbtn g" data-act="step" data-id="-1" aria-label="Раньше">‹</button><b>${ui.per === 'year' ? ui.y : MN[ui.m] + ' ' + ui.y}</b><button class="sbtn g" data-act="step" data-id="1" aria-label="Позже">›</button></div>` : ''}<div class="big">${won(sum)}</div><div class="stats"><div><b>${ui.per === 'month' ? num(km) + ' км' : won(sum/mons)}</b><span>${ui.per === 'month' ? 'проехал' : 'в среднем за месяц'}</span></div><div><b>${km >= 50 && sum ? won(sum/km) : '—'}</b><span>на 1 км</span></div><div><b>${e ? e.last.toFixed(1).replace('.',',') + ' км/л' : '—'}</b><span>последний расход</span></div><div><b>${e && e.avg ? e.avg.toFixed(1).replace('.',',') + ' км/л' : '—'}</b><span>обычный расход</span></div></div></div>`;
  if(ui.per !== 'all'){ const v = MN.map((_,i) => all.filter(x => x.d.startsWith(`${ui.y}-${pad(i+1)}`)).reduce((s,x) => s+x.cost,0)), mx = Math.max(...v); if(mx) h += `<div class="card"><b>${ui.y} по месяцам</b><div class="muted sm" style="margin-bottom:8px">Нажми на столбик, чтобы открыть месяц. Самый высокий: ${won(mx)}</div><div class="chart">${v.map((x,i) => `<button class="${ui.per === 'year' || i === ui.m ? 'on' : ''}" data-act="bar" data-id="${i}" title="${MN[i]}: ${won(x)}" aria-label="${MN[i]}: ${won(x)}"><i style="height:${x ? Math.max(2,x/mx*100) : 0}%"></i></button>`).join('')}</div><div class="cx">${MN.map(x => `<span>${x[0]}</span>`).join('')}</div></div>`; }
  const by = cats().map(([k,t]) => ({t, s:L.filter(x => x.cat === k).reduce((q,x) => q+x.cost,0)})).filter(x => x.s).sort((x,y) => y.s-x.s);
  if(by.length) h += `<div class="h">По категориям</div><div class="card">${by.map(x => `<div class="it"><div class="r"><span class="t">${esc(x.t)}</span><span class="v">${won(x.s)} · ${Math.round(x.s/sum*100)}%</span></div><div class="bar"><i style="width:${Math.max(1,x.s/by[0].s*100)}%"></i></div></div>`).join('')}</div>`;
  const ec = Object.fromEntries(economy(c).map(x => [x.id,x.v]));
  h += `<div class="h">Записи</div>${L.length ? `<div class="card">${L.slice(0,200).map(x => `<button class="it" data-act="${x.act}" data-id="${x.id}"><div class="r"><span class="t">${esc(x.title)}</span><span class="v">${won(x.cost)}</span></div><small>${fd(x.d)} · ${esc(catName(x.cat))}${ec[x.id] ? ` · ${ec[x.id].toFixed(1).replace('.',',')} км/л` : ''}</small></button>`).join('')}</div>` : '<div class="card muted">За это время записей нет. Добавь заправку или расход кнопкой «+».</div>'}`;
  h += '<button class="btn" data-act="cats">Категории расходов</button>'; const total = all.reduce((s,x) => s+x.cost,0);
  return h + `<div class="h">Покупка машины${c.price ? '<button data-act="car-edit">Изменить</button>' : ''}</div>` + (c.price ? `<div class="card"><div class="it"><div class="r"><span class="t">Цена покупки</span><span class="v">${won(c.price)}</span></div></div><div class="it"><div class="r"><span class="t">Вместе со всеми расходами</span><span class="v"><b>${won(c.price+total)}</b></span></div></div></div><p class="muted sm">Цена машины не входит в итоги за месяц и год.</p>` : '<button class="btn" style="margin-top:0" data-act="car-edit">Указать цену покупки</button>');
}
function viewDocs(c){
  const t = [...taxItems(c), ...termItems(c)].sort((a,b) => a.n-b.n), has = k => c.terms.some(x => x.kind === k && !x.done);
  let h = head('Документы') + `<div class="h">Сроки<button data-act="term" data-id="" data-kind="other">Добавить</button></div>`;
  h += `<div class="card">${t.map(x => itemRow(x)).join('')}${!has('ins') ? `<button class="it" data-act="term" data-id="" data-kind="ins"><div class="r"><span class="t">Страховка</span><span class="v muted">указать дату</span></div></button>` : ''}${!has('check') ? `<button class="it" data-act="term" data-id="" data-kind="check"><div class="r"><span class="t">Техосмотр (자동차 검사)</span><span class="v muted">указать дату</span></div><small>Раз в 2 года. Дата в техпаспорте или в сервисе Автомобиль 365</small></button>` : ''}</div>`;
  h += `<div class="h">Файлы<button data-act="doc" data-id="">Добавить</button></div>${c.docs.length ? `<div class="card">${[...c.docs].reverse().map(x => `<button class="it" data-act="doc" data-id="${x.id}"><div class="r"><span class="t">${esc(x.name)}</span><span class="v">${x.photos.length} ${pl(x.photos.length,'файл','файла','файлов')}</span></div><small>${(DK.find(z => z[0] === x.kind) || DK[4])[1]}${isDate(x.d) ? ' · ' + fd(x.d) : ''}</small></button>`).join('')}</div>` : '<div class="card"><p class="muted" style="margin:0">Сфотографируй техпаспорт, полис и отчёт осмотра, чтобы они были под рукой.</p></div>'}`;
  return h + '<p class="muted sm">Фото не покидают это устройство, пока ты сам не сохранишь копию.</p>';
}
function viewMore(c){
  const row = (a,t,s) => `<button class="it" data-act="${a}"><div class="r"><span class="t">${t}</span><span class="v muted">›</span></div><small>${s}</small></button>`;
  return head('Ещё') + `<div class="card">${row('lamps','Что за лампочка?','Значки на приборной панели и что делать')}${row('lists','Чек-листы','Покупка, зима, лето, дальняя поездка, продажа')}${row('tires','Шины','Комплекты, протектор, возраст, ротация')}${row('guide','Памятка','Когда сразу в сервис, правила мойки, где чинить')}</div>
    <div class="card">${row('cal','Напоминания в Календарь',c.cal ? 'Добавлены ' + fd(c.cal.at) : 'Ещё не добавлены')}${row('pdf','История в PDF','Для продажи: все работы с датами и пробегом')}</div>
    <div class="card">${row('cars','Мои машины',S.cars.map(x => esc(x.name)).join(', '))}${row('car-edit','Данные машины','Название, номер, VIN, цена покупки')}${row('looks','Оформление','Фон: ' + lookName())}</div>
    <div class="card">${row('backup','Сохранить копию',S.backupAt ? 'Последняя ' + fd(dk(new Date(S.backupAt))) : 'Копии ещё нет')}${row('restore','Восстановить из копии','Заменит данные на этом устройстве')}</div><p class="muted sm" style="text-align:center">Машина · версия ${VER}</p>`;
}
function render(){
  if(form) return; const c = car(); if(!c){ carForm(null); return; }
  $('main').innerHTML = {home:viewHome, to:viewTo, cost:viewCost, docs:viewDocs, more:viewMore}[ui.tab](c);
  $('tabs').innerHTML = TABS.map(([k,t,i]) => `<button class="${ui.tab===k?'on':''}" data-act="tab" data-id="${k}" ${ui.tab===k?'aria-current="page"':''}>${i}<span>${t}</span></button>`).join('');
}

/* ===== Календарь ===== */
const icsEsc = s => String(s).replace(/([\\;,])/g,'\\$1').replace(/\n/g,'\\n');
function fold(l){ const enc = new TextEncoder(); let out = '', cur = '', len = 0; for(const ch of l){ const b = enc.encode(ch).length; if(len + b > 73){ out += cur + '\r\n '; cur = ''; len = 1; } cur += ch; len += b; } return out + cur; }
function ics(c){
  const T = tk(), stamp = new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''), seq = Math.floor(Date.now()/1000) - 1.7e9, ev = [], m = {};
  const add = (key,d,t,desc,al,rule) => { const f = d.replace(/-/g,''); ev.push('BEGIN:VEVENT',`UID:${c.id}-${key}@mashina`,`DTSTAMP:${stamp}`,`SEQUENCE:${seq}`,`DTSTART:${f}T090000`,'DURATION:PT15M',...(rule ? [rule] : []),`SUMMARY:${icsEsc(t)}`,`DESCRIPTION:${icsEsc(desc)}`); for(const x of al) ev.push('BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${icsEsc(t)}`,`TRIGGER:${x ? `-P${x}D` : 'PT0M'}`,'END:VALARM'); ev.push('END:VEVENT'); };
  for(const x of items(c)){
    if(['wash','snow'].includes(x.key)) continue; m[x.key] = x.due; const t = x.act === 'term' && c.terms.find(z => z.id === x.id), p = x.act === 'wplan' && c.plans.find(z => z.id === x.id), lead = t ? t.lead : x.act === 'tax' ? 14 : p ? 1 : 7, d = x.due > T ? x.due : addD(T,1), left = diff(T,d);
    add(x.key, d, `${c.name}: ${x.title}`, x.sub, (z => z.length ? z : [0])([...new Set([lead,1])].filter(q => q > 0 && q < left)), p && p.every ? `RRULE:FREQ=DAILY;INTERVAL=${p.every}` : x.key === 'dip' ? 'RRULE:FREQ=DAILY;INTERVAL=30' : '');
  }
  if(c.bought) add('odo', addD(T,14), `${c.name}: записать пробег`, 'Открой «Машину» и нажми «Обновить»', [0], 'RRULE:FREQ=WEEKLY;INTERVAL=2');
  return {m, text:['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mashina//RU','CALSCALE:GREGORIAN','METHOD:PUBLISH',...ev,'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'};
}
function calSheet(){
  const c = car(), k = items(c).filter(x => !['wash','snow'].includes(x.key)).length + (c.bought ? 1 : 0); if(!k) return toast('Пока нет сроков для напоминаний');
  sheet(`<h2>Напоминания в Календарь</h2><p>В файле ${k} ${pl(k,'событие','события','событий')}. Календарь напомнит в 9:00: заранее и ещё раз за день до срока. Раз в 2 недели он попросит записать пробег.</p><p class="muted sm">Создай в Календаре отдельный календарь «Машина» и добавляй события туда. Перед обновлением удали его и создай заново, иначе старые даты могут остаться рядом с новыми.</p><button class="btn p" data-act="cal-open">Добавить в Календарь</button><button class="btn" data-act="cal-file">Не открылось? Сохранить файлом</button><button class="btn" data-act="close">Закрыть</button>`);
}
function calGo(file){
  const c = car(), r = ics(c), b = new Blob([r.text],{type:'text/calendar'}); 
  if(file || !/iPhone|iPad/.test(navigator.userAgent)) giveFile(b,'mashina.ics'); else { const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u),60000); }
  c.cal = {at:tk(), m:r.m}; save(); render();
}

/* ===== PDF: страницы рисуются картинками, поэтому русский и корейский текст всегда на месте ===== */
function pdfSheet(){
  const c = car(); if(!c.log.length && !c.oil.length) return toast('Сначала запиши хотя бы одну работу');
  sheet(`<h2>История в PDF</h2>${fChips('xC','Стоимость работ',[['yes','Показать'],['no','Скрыть']],'no')}${fChips('xP','Фото чеков',[['yes','Приложить'],['no','Без фото']],'no')}${fChips('xV','Номер и VIN',[['yes','Показать'],['no','Скрыть']],'no')}<button class="btn p" data-act="pdf-go">Собрать PDF</button><button class="btn" data-act="close">Закрыть</button>`);
}
async function makePdf(c, o){
  const W = 1240, H = 1754, M = 90, pages = []; let x, y;
  const F = (s,w=400) => x.font = `${w} ${s}px -apple-system,"Helvetica Neue","Apple SD Gothic Neo",Arial,sans-serif`;
  const page = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0,0,W,H); x.fillStyle = '#111'; x.textBaseline = 'top'; pages.push(cv); y = M; };
  const wrap = (t,w) => { const out = []; let l = ''; for(let q of String(t || '').split(/\s+/)){ while(x.measureText(q).width > w){ let i = q.length; while(i > 1 && x.measureText(q.slice(0,i)).width > w) i--; if(l){ out.push(l); l = ''; } out.push(q.slice(0,i)); q = q.slice(i); } const z = l ? l + ' ' + q : q; if(l && x.measureText(z).width > w){ out.push(l); l = q; } else l = z; } if(l) out.push(l); return out; };
  const cols = o.cost ? [['Дата',150],['Пробег',150],['Что сделано',400],['Где',200],['Цена',160]] : [['Дата',150],['Пробег',150],['Что сделано',480],['Где',280]];
  const row = (cells,bold) => { F(23,bold ? 700 : 400); const w = cells.map((t,i) => wrap(t,cols[i][1]-16)), h = Math.max(1,...w.map(l => l.length))*31+18; if(y+h > H-M-30){ page(); row(cols.map(k => k[0]),true); F(23,bold ? 700 : 400); } let cx = M; w.forEach((l,i) => { l.forEach((s,j) => x.fillText(s,cx,y+9+j*31)); cx += cols[i][1]; }); y += h; x.fillStyle = '#ccc'; x.fillRect(M,y,W-2*M,bold ? 2 : 1); x.fillStyle = '#111'; };
  page(); F(46,700); for(const s of wrap('История обслуживания: ' + c.name,W-2*M)){ x.fillText(s,M,y); y += 56; } y += 10; F(25); const last = lastOdo(c), L = [...c.log].sort((a,b) => a.d < b.d ? 1 : -1);
  for(const s of [c.year && `Год выпуска: ${c.year}`, `Пробег: ${num(last.km)} км на ${fd(last.d)}`, c.bought && `Во владении с ${fd(c.bought)}`, o.vin && c.plate && `Номер: ${c.plate}`, o.vin && c.vin && `VIN: ${c.vin}`, `Записей: ${L.length + c.oil.length}`]) if(s) for(const q of wrap(s,W-2*M)){ x.fillText(q,M,y); y += 35; }
  y += 24; row(cols.map(k => k[0]),true); const short = k => k.split('-').reverse().join('.');
  for(const e of [...L, ...c.oil.map(q => ({...q, name:oilName(q)}))].sort((a,b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0)) row([short(e.d), e.km != null ? num(e.km) + ' км' : '—', e.name || workNames(c,e), e.place || '—', ...(o.cost ? [e.cost ? won(e.cost) : '—'] : [])]);
  if(o.photos) for(const e of L) for(const id of e.photos || []){ const p = await getP(id).catch(() => null); if(!p || p.type === 'application/pdf') continue; const u = URL.createObjectURL(toBlob(p)); try { const im = await loadImg(u); page(); F(25,700); for(const s of wrap(`${short(e.d)} · ${workNames(c,e)}`,W-2*M)){ x.fillText(s,M,y); y += 35; } y += 15; const k = Math.min((W-2*M)/im.width,(H-M-40-y)/im.height); x.drawImage(im,M,y,im.width*k,im.height*k); } finally { URL.revokeObjectURL(u); } }
  pages.forEach((cv,i) => { x = cv.getContext('2d'); F(20); x.fillStyle = '#666'; x.fillText(`${i+1} / ${pages.length}`,W-M-60,H-60); });
  const enc = new TextEncoder(), parts = [], off = []; let pos = 0; const put = b => { if(typeof b === 'string') b = enc.encode(b); parts.push(b); pos += b.length; }, obj = (i,f) => { off[i] = pos; put(`${i} 0 obj\n`); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); obj(1,() => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2,() => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_,i) => `${3+i*3} 0 R`).join(' ')}]>>`));
  for(let i = 0; i < pages.length; i++){ const a = 3+i*3, jpg = new Uint8Array(await (await new Promise(r => pages[i].toBlob(r,'image/jpeg',.9))).arrayBuffer()), s = `q 595 0 0 842 0 0 cm /I Do Q`;
    obj(a,() => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${a+2} 0 R>>>>/Contents ${a+1} 0 R>>`)); obj(a+1,() => put(`<</Length ${s.length}>>stream\n${s}\nendstream`)); obj(a+2,() => { put(`<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); put(jpg); put('\nendstream'); }); }
  const xr = pos, cnt = 3+pages.length*3; put(`xref\n0 ${cnt}\n0000000000 65535 f \n${Array.from({length:cnt-1},(_,i) => String(off[i+1]).padStart(10,'0') + ' 00000 n \n').join('')}trailer<</Size ${cnt}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts,{type:'application/pdf'});
}
let ready = null;
function readySheet(t, blob, name, after){ ready = {blob,name,after}; sheet(`<h2>${t}</h2><p class="muted">${esc(name)}, ${(blob.size/1048576).toFixed(1).replace('.',',')} МБ</p><button class="btn p" data-act="give">Сохранить или отправить</button><button class="btn" data-act="close">Закрыть</button>`); }

/* ===== Копия ===== */
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for(let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i,i+32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s),c => c.charCodeAt(0)).buffer;
async function makeBackup(photos){
  const ph = photos ? (await idb('readonly', s => s.getAll())).map(p => ({id:p.id,type:p.type,name:p.name,b:b64(p.buf)})) : null;
  return new Blob([JSON.stringify({mashina:1,date:new Date().toISOString(),data:S,...(ph ? {photos:ph} : {})})],{type:'application/json'});
}
async function restore(text){
  let o; try { o = JSON.parse(text); } catch(e){ return alert('Это не файл копии «Машины».'); }
  if(!o || o.mashina !== 1 || !o.data || !Array.isArray(o.data.cars)) return alert('Это не файл копии «Машины».');
  if(!confirm(`Восстановить копию от ${fd(dk(new Date(o.date)))}? Машин в ней: ${o.data.cars.length}. Данные на этом устройстве будут заменены.${o.photos ? '' : '\n\nВ этой копии нет фото.'}`)) return;
  try { for(const p of o.photos || []) await putP({id:p.id,type:p.type,name:p.name,buf:unb64(p.b)}); } catch(e){ return alert('Не хватило места для фото. Данные не изменены.'); }
  const old = S; S = normalize(o.data); if(!save()){ S = old; return; } ui.tab = 'home'; applyLook(); render(); toast('Копия восстановлена');
}

/* ===== Нажатия ===== */
const find = (k,id) => car()[k].find(x => x.id === id) || null;
const A = {
  hs: t => { ui.hs = t.dataset.id; if(ui.hs === 'cal'){ const d = now0(); ui.cy = d.getFullYear(); ui.cm = d.getMonth(); ui.cd = tk(); } render(); },
  'cal-step': t => { const d = new Date(ui.cy,ui.cm + +t.dataset.id,1); ui.cy = d.getFullYear(); ui.cm = d.getMonth(); ui.cd = null; render(); }, 'cal-day': t => { ui.cd = ui.cd === t.dataset.id ? null : t.dataset.id; render(); },
  wplan: t => planForm(find('plans',t.dataset.id), t.dataset.d), 'wplan-done': t => washForm(null, find('plans',t.dataset.id)), shift: t => { const d = val('qD'); if(isDate(d)){ $('qD').value = addD(d,+t.dataset.id); form.dirty = true; } },
  cats: catsScreen, cat: t => catForm(S.cats.find(x => x.id === t.dataset.id)), 'cat-open': () => { $('eNew').classList.remove('hidden'); $('eNewN').focus(); }, 'cat-add': addCat, 'exp-more': t => expMore(t.dataset.id),
  tab: t => { ui.tab = t.dataset.id; if(ui.tab === 'home') ui.hs = 'main'; render(); scrollTo(0,0); }, seg: t => { ui.seg = t.dataset.id; render(); }, per: t => { ui.per = t.dataset.id; render(); },
  step: t => { const s = +t.dataset.id; if(ui.per === 'year') ui.y += s; else { const d = new Date(ui.y,ui.m+s,1); ui.y = d.getFullYear(); ui.m = d.getMonth(); } render(); },
  bar: t => { ui.per = 'month'; ui.m = +t.dataset.id; render(); },
  chip: t => { const g = t.parentElement; if(g.dataset.multi) t.classList.toggle('on'); else g.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === t)); g.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed',x.classList.contains('on'))); if(form) form.dirty = true;
    if(g.id === 'cBuy') buyToggle(); if(g.id === 'cTpl') tplFill(); if(g.id === 'eK') expHint(); if(g.id === 'lW'){ if(t.dataset.v === 'oil' && t.classList.contains('on')){ const i = g.querySelector('[data-v=insp]'); if(i){ i.classList.add('on'); i.setAttribute('aria-pressed',true); } } logHint(); }
    if(g.id === 'tK' && !form.title.startsWith('Срок')){ const d = TDEF[t.dataset.v]; if(!val('tN') || Object.values(TDEF).some(q => q[0] === val('tN'))) $('tN').value = d[0]; $('tE').value = d[1]; $('tL').value = d[2]; } },
  cancel: cancelForm, save: saveForm, del: () => { if(!confirm(form.delText || 'Удалить запись? Отменить это нельзя.')) return; form.del(); delP(form.added); const after = form.title === 'Категория' ? form.after : null; if(save()){ closeForm(); toast('Удалено'); if(after) after(); } },
  looks: lookScreen, look: t => { const {k,v} = t.dataset, old = S.look; S.look = {...old, [k]: k === 'glass' ? !!v : v}; if(!save()){ S.look = old; return; } applyLook(); drawLook(); },
  close: closeSheet, bd: (t,e) => { if(e.target === t) closeSheet(); },
  add: () => { const c = car(); if(!c.bought) return toast('Сначала отметь, что машина куплена'); sheet(`<h2>Добавить</h2><div class="grid">${[['odo','Пробег','с одометра'],['fuel','Заправка','литры и сумма'],['log','Работа','ТО или ремонт'],['wash','Мойка',''],['exp','Расход','Hi-pass, налог, ремонт…'],['fine','Штраф','со сроком оплаты'],['term','Дело','с датой и напоминанием'],['wplan','План мойки','назначить дату'],...(tp(c).oil ? [['oil-edit','Масло','щуп и долив']] : [])].map(([a,t,s]) => `<button data-act="${a}" data-id="">${t}<small>${s}</small></button>`).join('')}</div><button class="btn" data-act="close">Закрыть</button>`); },
  odo: odoForm, bought: boughtForm, fuel: t => fuelForm(find('fuel',t.dataset.id)), log: t => logForm(find('log',t.dataset.id)), exp: t => expForm(find('exp',t.dataset.id), undefined, t.dataset.d), wash: t => washForm(find('exp',t.dataset.id)), fine: () => termForm(null,'fine'),
  base: t => logForm(null,t.dataset.id.split(',')), work: t => workForm(find('works',t.dataset.id)), 'done-work': t => logForm(null,t.dataset.id === 'oil' ? ['oil','insp'] : [t.dataset.id]),
  oil: oilScreen, 'oil-edit': t => oilForm(find('oil',t.dataset.id)),
  term: t => termForm(find('terms',t.dataset.id), t.dataset.kind || 'other', t.dataset.d), 'term-done': t => termDone(t.dataset.id), tax: t => taxSheet(t.dataset.id),
  'tax-pay': t => { const [y,k] = t.dataset.id.split('|'); paidForm('Автоналог ' + y,'tax','',null,() => setTax(y,k,1)); }, 'tax-year': t => { setTax(t.dataset.id,'y',1); save(); closeSheet(); render(); }, 'tax-skip': t => { const [y,k] = t.dataset.id.split('|'); setTax(y,k,2); save(); closeSheet(); render(); },
  doc: t => docForm(find('docs',t.dataset.id)), tires: tiresScreen, tire: t => tireForm(find('tires',t.dataset.id)), lamps: lampsScreen, guide: guideScreen, lists: listsScreen, list: t => listScreen(t.dataset.id),
  check: t => { const c = car(), l = tp(c).lists.find(x => x.id === t.dataset.l), k = l.items[+t.dataset.i], s = c.checks[l.id] = c.checks[l.id] || {}; s.items = s.items || {}; if(s.items[k]) delete s.items[k]; else s.items[k] = 1; save(); t.classList.toggle('on',!!s.items[k]); t.setAttribute('aria-pressed',!!s.items[k]); },
  'list-done': t => { car().checks[t.dataset.id] = {last:tk(), items:{}}; save(); closeForm(); toast('Отмечено'); },
  mcheck: t => { const c = car(), k = tp(c).months[now0().getMonth()+1][+t.dataset.i], s = c.checks[monthKey()] = c.checks[monthKey()] || {}; if(s[k]) delete s[k]; else s[k] = 1; save(); render(); },
  snow: () => { const c = car(); if(c.snow) delete c.snow; else c.snow = tk(); save(); render(); toast(c.snow ? 'Напомню помыть днище' : 'Отметка снята'); },
  all: () => sheet(`<h2>Все сроки</h2><div class="card">${items(car()).map(x => itemRow(x)).join('')}</div><button class="btn" data-act="close">Закрыть</button>`),
  cars: () => sheet(`<h2>Мои машины</h2><div class="card">${S.cars.map(c => `<button class="it" data-act="car-sel" data-id="${c.id}"><div class="r"><span class="t">${esc(c.name)}</span><span class="v good">${c.id === S.cur ? 'выбрана' : ''}</span></div></button>`).join('')}</div><button class="btn" data-act="car-new">Добавить машину</button><button class="btn" data-act="close">Закрыть</button>`),
  'car-sel': t => { S.cur = t.dataset.id; save(); closeSheet(); render(); }, 'car-new': () => carForm(null), 'car-edit': () => carForm(car()),
  cal: calSheet, 'cal-open': () => { closeSheet(); calGo(false); }, 'cal-file': () => { closeSheet(); calGo(true); }, pdf: pdfSheet,
  'pdf-go': async t => { const o = {cost:chips('xC')[0] === 'yes', photos:chips('xP')[0] === 'yes', vin:chips('xV')[0] === 'yes'}; t.disabled = true; t.textContent = 'Собираю…'; try { readySheet('PDF готов', await makePdf(car(),o), `istoriya-${tk()}.pdf`); } catch(e){ closeSheet(); toast('Не удалось собрать PDF'); } },
  backup: () => sheet(`<h2>Сохранить копию</h2><p class="muted">Файл сохрани в iCloud или «Файлы». Копия с фото больше, но в ней есть чеки и документы. В ней могут быть личные данные, не отправляй её посторонним.</p><button class="btn p" data-act="bk" data-id="1">С фото</button><button class="btn" data-act="bk" data-id="">Без фото</button><button class="btn" data-act="close">Закрыть</button>`),
  bk: async t => { t.disabled = true; t.textContent = 'Готовлю…'; try { readySheet('Копия готова', await makeBackup(!!t.dataset.id), `mashina-${tk()}.json`, () => { S.backupAt = Date.now(); save(); render(); }); } catch(e){ closeSheet(); toast('Не удалось собрать копию'); } },
  give: async () => { const r = ready; if(!r) return; if(await giveFile(r.blob,r.name)){ closeSheet(); if(r.after) r.after(); ready = null; } },
  restore: () => $('fileIn').click(), 'ph-add': () => $('photoIn').click(), 'ph-view': t => viewPhoto(t.dataset.id), 'ph-del': t => { form.photos = form.photos.filter(i => i !== t.dataset.id); form.dirty = true; drawPhotos(); }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if(!t) return; const f = A[t.dataset.act]; if(f) f(t,e); });
document.addEventListener('input', e => { if(form && $('screen').contains(e.target)) form.dirty = true; });
$('photoIn').addEventListener('change', async e => {
  const fs = [...e.target.files], f = form; e.target.value = ''; if(!f || !fs.length) return; f.busy = true; toast('Добавляю…');
  for(const x of fs){ try { const id = await addPhoto(x); if(form !== f){ delP([id]); return; } f.photos.push(id); f.added.push(id); f.dirty = true; } catch(er){ alert(`Не удалось добавить «${x.name}». ${er && er.message || ''}`); } }
  f.busy = false; if(form === f){ drawPhotos(); toast('Готово'); }
});
$('fileIn').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if(f) restore(await f.text()); });
let shown = tk();
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && !form && !$('sheet').innerHTML && shown !== tk()){ shown = tk(); render(); } });
if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
applyLook(); render();
