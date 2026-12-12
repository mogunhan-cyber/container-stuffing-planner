/* Container stuffing planner packing engine. (c) 2026 Mohan Ekanathan. All rights reserved.
   Extreme-point 3D heuristic with cargo handling rules: allowed rotations, door clearance,
   non-stackable tops, stack-layer limits, floor-only pieces, no heavier piece on a lighter one,
   minimum base support, payload. Several strategies are tried and the fullest container kept. */
(function(){
let items=[],clr=0,payCap=1e9,boxCost=k=>({'20GP':1,'40GP':1.6,'40HC':1.65})[k];
const T={carton:{n:'Carton',rot:'any',rk:3},pallet:{n:'Pallet',rot:'up',rk:2},crate:{n:'Wooden crate',rot:'up',rk:1},drum:{n:'Drum',rot:'up',rk:2,cyl:1},ibc:{n:'IBC tank',rot:'up',rk:1},bag:{n:'Bag',rot:'up',rk:3},long:{n:'Long item',rot:'len',rk:0},mach:{n:'Machinery',rot:'up',rk:0,floor:1},coil:{n:'Coil',rot:'up',rk:0,floor:1,cyl:1},oog:{n:'Out of gauge',rot:'up',rk:0,floor:1}};
const C={'20GP':{k:'20GP',n:"20' standard",L:589.8,W:235.2,H:239.3,dW:234,dH:228,pay:28200},'40GP':{k:'40GP',n:"40' standard",L:1203.2,W:235.2,H:239.3,dW:234,dH:228,pay:26700},'40HC':{k:'40HC',n:"40' high cube",L:1203.2,W:235.2,H:269.8,dW:234,dH:258.5,pay:26500}};

function orients(p,c){const L=p.L,W=p.W,H=p.H,t=p.ori||(T[p.type]||T.carton).rot;let a;
 if(t==='fixed')a=[[L,W,H]];else if(t==='any')a=[[L,W,H],[W,L,H],[L,H,W],[H,L,W],[W,H,L],[H,W,L]];else if(t==='len')a=[[Math.max(L,W),Math.min(L,W),H],[Math.max(L,W),H,Math.min(L,W)]];else a=[[L,W,H],[W,L,H]];
 const seen=new Set(),E=0.01;return a.filter(o=>{const k=o.join();if(seen.has(k))return false;seen.add(k);if(!(o[0]<=c.L+E&&o[1]<=c.W+E&&o[2]<=c.H+E))return false;
  if(c.fr)return true;const door=o[1]<=c.dW+E&&o[2]<=c.dH+E;if(c.top){const roof=o[0]<=c.rL+E&&o[1]<=c.rW+E;return +p.top?roof:(door||roof)}return door});}
function pieces(){const out=[];items.forEach(it=>{const t=T[it.type]||T.carton;for(let n=1;n<=it.q;n++)out.push({...it,n,floor:it.fl!==undefined?(+it.fl?1:0):(t.floor||it.kg>=2000?1:0),fr:+it.fr?1:0,cyl:t.cyl||0,rk:t.rk,vol:it.L*it.W*it.H})});
 return out.sort((a,b)=>(b.floor-a.floor)||(a.fr-b.fr)||(a.rk-b.rk)||(b.vol-a.vol)||(b.kg-a.kg)||(a.li-b.li)||(a.n-b.n));}

function packOne(list,c,mode,rev){const placed=[],eps=[[0,0,0]],left=[];let kg=0;const E=0.01;
 /* Speed: placed boxes are indexed in 60 cm slices along the length, and an extreme point that a line's piece
    could not use because of size or overlap (which never gets better as more cargo is placed) is skipped for the next piece of that line. */
 const SL=60,slices=[],near=(x0,x1)=>{const out=[],a=Math.max(0,Math.floor(x0/SL)),b=Math.floor(x1/SL);stamp++;for(let k=a;k<=b;k++){const arr=slices[k];if(!arr)continue;for(const q of arr){if(q._s!==stamp){q._s=stamp;out.push(q)}}}return out};let stamp=0;
 const dead=new Map();
 for(const p of list){
  if(kg+p.kg>Math.min(c.pay,payCap)){left.push({p,why:'payload'});continue}
  const ors=rev?orients(p,c).reverse():orients(p,c);if(!ors.length){left.push({p,why:'size'});continue}
  eps.sort(mode===2?(a,b)=>(a[1]-b[1])||(a[0]-b[0])||(a[2]-b[2]):mode?(a,b)=>(a[0]-b[0])||(a[1]-b[1])||(a[2]-b[2]):(a,b)=>(a[0]-b[0])||(a[2]-b[2])||(a[1]-b[1]));
  const sig=(p.li??p.name)+'|'+p.L+'|'+p.W+'|'+p.H+'|'+p.kg;let D=dead.get(sig);if(!D){D=new Set();dead.set(sig,D)}
  if(D.full===placed.length){left.push({p,why:'space'});continue}
  let done=null;
  for(const ep of eps){const[x,y,z]=ep;if(z>0&&p.floor)continue;const ek=x+','+y+','+z;if(D.has(ek))continue;let hard=true;
   for(const o of ors){const h=o[2],l=o[0]+clr,w=o[1]+clr;if(c.hg&&z>E&&z+h>c.hg+E)continue;
    if(x+o[0]>c.L+E||y+o[1]>c.W+E||z+h>c.H+E)continue;
    const nb=near(x,x+l);let hit=false;for(const b of nb){if(x<b.x+b.l-E&&x+l>b.x+E&&y<b.y+b.w-E&&y+w>b.y+E&&z<b.z+b.h-E&&z+h>b.z+E){hit=true;break}}
    if(hit)continue;
    let cnt=1,ok=true;
    if(z>E){let area=0;
     for(const b of nb){if(Math.abs(b.z+b.h-z)>0.5)continue;const ix=Math.min(x+l,b.x+b.l)-Math.max(x,b.x),iy=Math.min(y+w,b.y+b.w)-Math.max(y,b.y);if(ix<=E||iy<=E)continue;
      if(!b.st||b.fr||b.kg<p.kg-E){ok=false;break}
      area+=ix*iy;cnt=Math.max(cnt,b.cnt+1);const lims=[b.lay,p.lay].filter(v=>v>0);if(lims.length&&cnt>Math.min(...lims)){ok=false;break}}
     if(!ok||area<(p.cyl?0.9:0.75)*l*w-E){hard=false;continue}}
    done={x,y,z,l,w,h,cnt,ol:o[0],ow:o[1]};break}
   if(done)break;if(hard)D.add(ek)}
  if(!done){D.full=placed.length;left.push({p,why:'space'});continue}
  const b={...p,...done};placed.push(b);kg+=p.kg;for(let k=Math.floor(b.x/SL);k<=Math.floor((b.x+b.l)/SL);k++)(slices[k]||(slices[k]=[])).push(b);
  const i=eps.findIndex(e=>e[0]===done.x&&e[1]===done.y&&e[2]===done.z);if(i>=0)eps.splice(i,1);
  for(let j=eps.length-1;j>=0;j--){const e=eps[j];if(e[0]>=b.x-E&&e[0]<b.x+b.l-E&&e[1]>=b.y-E&&e[1]<b.y+b.w-E&&e[2]>=b.z-E&&e[2]<b.z+b.h-E)eps.splice(j,1)}
  for(const e of [[b.x+b.l,b.y,b.z],[b.x,b.y+b.w,b.z],[b.x,b.y,b.z+b.h]]){if(e[0]<c.L-1&&e[1]<c.W-1&&e[2]<c.H-1&&!eps.some(q=>q[0]===e[0]&&q[1]===e[1]&&q[2]===e[2]))eps.push(e)}}
 return{placed,left,kg};}
function cog(pl,c){let m=0,n=0,k=0;pl.forEach(b=>{m+=b.kg*(b.x+b.l/2);n+=b.kg*(b.y+b.w/2);k+=b.kg});return k?Math.abs(m/k-c.L/2)/c.L+3*Math.abs(n/k-c.W/2)/c.W:0}
let wallM=0;const effC=c=>wallM?{...c,L:c.L-wallM,W:c.W-wallM,H:c.H-wallM,dW:c.dW!=null?c.dW-wallM:c.dW,dH:c.dH!=null?c.dH-wallM:c.dH,rL:c.rL!=null?c.rL-wallM:c.rL,rW:c.rW!=null?c.rW-wallM:c.rW,hg:c.hg!=null?c.hg-wallM:c.hg}:c;
function bestPack(rest,c){c=effC(c);const cands=[];for(const mode of [1,0,2])for(const ord of [0,1])for(const rev of [0,1]){const Ls=ord?[...rest].sort((a,b)=>(b.floor-a.floor)||(Math.max(b.L,b.W)-Math.max(a.L,a.W))||(b.vol-a.vol)):rest;const t=packOne(Ls,c,mode,rev);const v=t.placed.reduce((q,b)=>q+b.vol,0);cands.push({t,v})}
 const vb=Math.max(...cands.map(q=>q.v));const full=cands.filter(q=>q.v>=vb*0.98-1);full.sort((p,q)=>(Math.round(q.v/Math.max(1,vb)*50)-Math.round(p.v/Math.max(1,vb)*50))||(cog(p.t.placed,c)-cog(q.t.placed,c)));const r=full[0].t;r.v=full[0].v;return r}
const MAXBOX=40;const TEU={'20GP':1,'40GP':2,'40HC':2,'20OT':1,'40OT':2,'20FR':1,'40FR':2};const ORDER=['20GP','40GP','40HC'];
function packAll(k){const c=C[k],boxes=[];let rest=pieces(),never=[];
 for(let i=0;i<MAXBOX&&rest.length;i++){const r=bestPack(rest,c);
  if(!r.placed.length){never=r.left;rest=[];break}
  boxes.push({c,placed:r.placed,kg:r.kg});rest=r.left.map(x=>x.p);}
 const nf=never.length?never:rest.map(p=>({p,why:'limit'}));
 return{k,c,boxes,nf,teu:boxes.reduce((q,b)=>q+TEU[b.c.k],0),cost:boxes.length*boxCost(k)};}
/* Mixed plan: fill the big box first, then put the remainder in the smallest box that takes all of it. */
function packMix(big){const boxes=[];let rest=pieces(),never=[];
 for(let i=0;i<MAXBOX&&rest.length;i++){let done=null;
  const rv=rest.reduce((q,x)=>q+x.vol,0),rk=rest.reduce((q,x)=>q+x.kg,0);
  for(const k of ORDER){const c=C[k];if(rv>c.L*c.W*c.H||rk>c.pay)continue;const r=bestPack(rest,c);if(r.placed.length&&!r.left.length){done={k,r};break}}
  if(done){boxes.push({c:C[done.k],placed:done.r.placed,kg:done.r.kg});rest=[];break}
  let pick=null;for(const k of [big,'40HC','40GP','20GP']){const r=bestPack(rest,C[k]);if(r.placed.length&&(!pick||r.v>pick.r.v*1.02)){pick={k,r}}if(pick&&k===big)break}
  if(!pick){never=rest.map(p=>({p,why:'size'}));rest=[];break}
  boxes.push({c:C[pick.k],placed:pick.r.placed,kg:pick.r.kg});rest=pick.r.left.map(x=>x.p);}
 const nf=never.length?never:rest.map(p=>({p,why:'limit'}));
 const ks=[...new Set(boxes.map(b=>b.c.k))];
 return{k:ks.length===1?ks[0]:'MIX',c:boxes[0]&&boxes[0].c,boxes,nf,teu:boxes.reduce((q,b)=>q+TEU[b.c.k],0),cost:boxes.reduce((q,b)=>q+boxCost(b.c.k),0)};}
/* All options, best first: fewest pieces left out, then fewest TEU, then fewest boxes, then standard over high cube. */
function plans(){const out=[...ORDER.map(packAll),packMix('40GP'),packMix('40HC')].filter(p=>p.boxes.length);
 const seen=new Set();const uniq=out.filter(p=>{const key=label(p);if(seen.has(key))return false;seen.add(key);return true});
 uniq.sort((a,b)=>(a.nf.length-b.nf.length)||(a.teu-b.teu)||(a.boxes.length-b.boxes.length)||(hc(a)-hc(b)));return uniq}
function hc(p){return p.boxes.filter(b=>b.c.k==='40HC').length}
function label(p){const m={};p.boxes.forEach(b=>m[b.c.k]=(m[b.c.k]||0)+1);return ['40HC','40GP','20GP'].filter(k=>m[k]).map(k=>m[k]+' × '+k).join(' + ')}
function stats(bx){const c=bx.c,pl=bx.placed;let v=0,mx=0,my=0,mz=0,kg=0,len=0,fa=0;pl.forEach(b=>{if(b.z<1)fa+=(b.ol||b.l)*(b.ow||b.w)});
 pl.forEach(b=>{v+=(b.ol||b.l)*(b.ow||b.w)*b.h;kg+=b.kg;mx+=b.kg*(b.x+b.l/2);my+=b.kg*(b.y+b.w/2);mz+=b.kg*(b.z+b.h/2);len=Math.max(len,b.x+(b.ol||b.l))});if(pl.length)len-=Math.max(0,Math.min(...pl.map(b=>b.x)));
 const cx=kg?mx/kg:0,cy=kg?my/kg:0,cz=kg?mz/kg:0;
 return{floor:fa/(c.L*c.W)*100,vol:v/1e6,util:v/(c.L*c.W*c.H)*100,kg,wt:kg/c.pay*100,len,cx,cy,cz,dx:(cx-c.L/2)/c.L*100,dy:(cy-c.W/2)/c.W*100};}


/* How many more pieces of the main line would fit in the last container. */
function room(plan){const bx=plan.boxes[plan.boxes.length-1];if(!bx||!bx.placed.length)return null;const cnt={};bx.placed.forEach(b=>cnt[b.li]=(cnt[b.li]||0)+1);
 const li=+Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];const proto=bx.placed.find(b=>b.li===li);const base=bx.placed.map(b=>({...b}));let n=0;
 for(let k=1;k<=40;k++){const extra=Array.from({length:k},(_,i)=>({...proto,n:9000+i}));const r=bestPack([...base,...extra].sort((a,b)=>(b.floor-a.floor)||(a.rk-b.rk)||(b.vol-a.vol)),bx.c);if(r.left.length)break;n=k}
 return{n,name:proto.name,k:bx.c.k}}
/* ---------- Open top and flat rack ----------
   Typical Hapag-Lloyd published figures (inside sizes in cm, payload in kg). Units vary by maker:
   always check the data plate. ring = lashing point rating in kg (1,000 kg box/open top, 5,000 kg flat rack D-rings). */
const SPC={
'20OT':{k:'20OT',n:"20' open top",L:589.5,W:235.0,H:234.0,dW:233.8,dH:228.0,pay:30050,top:1,rL:533.8,rW:223.0,ring:1000},
'40OT':{k:'40OT',n:"40' open top",L:1202.9,W:235.0,H:234.4,dW:234.0,dH:227.6,pay:28450,top:1,rL:1155.2,rW:223.0,ring:1000},
'20FR':{k:'20FR',n:"20' flat rack",L:563.8,W:243.8,H:223.3,pay:42100,fr:1,ring:5000},
'40FR':{k:'40FR',n:"40' flat rack",L:1165.2,W:234.7,H:226.5,pay:49100,fr:1,ring:5000}};
const GAUGE_W=243.8;
['20GP','40GP','40HC'].forEach(k=>{C[k].ring=1000});
/* Sort cargo into closed boxes, open tops, flat racks and breakbulk. */
/* Floor rating for a heavy piece in a standard box (Hapag-Lloyd wooden floor: 4.8 t per running metre in 20', 3 t in 40';
   bedding beams may spread the load at most 100 cm beyond each end of the piece). */
function floorOk(it){const k=ORDER.find(k=>orients(it,C[k]).length);if(!k)return null;const c=C[k],rate=k==='20GP'?4.8:3.0,len=Math.max(it.L,it.W)/100,t=it.kg/1000;
 const need=t/rate,max=Math.min(len+2,c.L/100);return{k,rate,need,len,ok:need<=max+1e-9&&it.kg<=c.pay,bed:need>len+1e-9}}
/* Apply the user's answers: eq = 'box', 'fr' or 'ot'. Without an answer the recommended option is used. */
const KIND=k=>!k||k==='auto'?null:/OT$/.test(k)?'ot':/FR$/.test(k)?'fr':'box';
const MAXFR=()=>Math.max(SPC['20FR'].pay,SPC['40FR'].pay);
/* Which kinds of unit can physically take this line. Top-loading cargo cannot go in a closed box. */
function feas(it){return{box:!+it.top&&ORDER.some(k=>orients(it,C[k]).length),ot:['20OT','40OT'].some(k=>orients(it,{...SPC[k],H:1e4}).length),fr:true}}
function lineOpts(it){if(it.kg>MAXFR())return['bb'];const f=feas(it);return['auto',...['box','ot','fr'].filter(k=>f[k])]}
const stackCand=it=>!+it.st&&!+it.fr&&!+it.fl&&['pallet','crate','ibc'].includes(it.type);
/* Your call answers. eqA = the user's answer for this line, rec = the tool's recommendation. Questions only for lines left on Auto. */
function applyAns(list,ans,o){ans=ans||{};const heavy=+(o&&o.heavy)||5000,ship=KIND(o&&o.equip);
 list.forEach(it=>{delete it.eqA;delete it.ask;delete it.rec;if(it.kg>MAXFR())return;const f=feas(it),manual=it.eqL&&it.eqL!=='auto';
  if(f.box&&it.kg>=heavy){const fo=floorOk(it);it.rec=fo&&fo.ok?'box':'fr';if(!manual&&!ship){it.ask='heavy';it.eqA=ans['h'+it.id]}return}
  if(!f.box&&!+it.top&&f.ot&&it.kg<heavy){it.rec='ot';if(!manual&&!ship){it.ask='tall';it.eqA=ans['t'+it.id]}return}
  if(f.box&&(it.type==='long'||Math.max(it.L,it.W)>=400)&&it.kg<heavy){it.rec=(it.kg>2000||!orients(it,C['20GP']).length)&&f.ot?'ot':'box';if(!manual&&!ship){it.ask='pipe';it.eqA=ans['p'+it.id]}}});
 return list}
function special(list,o){o=o||{};const heavy=+o.heavy||5000,maxFR=MAXFR(),ship=KIND(o.equip);
 const out={closed:[],ot:[],fr:[],bb:[],why:{},nope:{}};const put=(k,it,w)=>{(k==='box'?out.closed:out[k]).push(it);if(w)out.why[it.li]=w};
 list.forEach(it=>{const key=it.li;
  if(it.kg>maxFR){out.bb.push(it);out.why[key]='over '+maxFR+' kg';return}
  const f=feas(it),manual=it.eqL&&it.eqL!=='auto'?it.eqL:null,pref=manual||it.eqA||ship;
  if(pref){if(f[pref]){put(pref,it,'choice');return}out.nope[key]=pref}
  const inBox=f.box||(!+it.top&&ORDER.some(k=>orients(it,C[k]).length));
  if(f.box&&(it.kg<heavy||it.rec==='box')){out.closed.push(it);return}
  if(it.kg>=heavy){out.fr.push(it);out.why[key]='heavy';return}
  if(f.ot&&it.rec!=='fr'){out.ot.push(it);out.why[key]=inBox?'top':'height';return}
  out.fr.push(it);out.why[key]='size'});
 return out}
/* Pack a group on open tops or flat racks. Over-height is allowed on the floor only; nothing is stacked above the gauge height.
   Flat rack loads are centred on the deck, as carriers require. */
function planSp(group,kind,only){if(!group.length)return null;const keep=items;items=group;
 const mx=f=>Math.max(...group.map(f));
 const tall=mx(p=>p.H),long=mx(p=>Math.max(p.L,p.W)),wide=mx(p=>Math.min(p.L,p.W));
 const res=(kind==='ot'?['20OT','40OT']:['20FR','40FR']).filter(k=>!only||!SPC[only]||k===only||(SPC[only]&&KIND(only)!==kind)).map(k=>{const b=SPC[k];
  const c=kind==='ot'?{...b,H:Math.max(b.H,tall),hg:b.H}:{...b,L:Math.max(b.L,long),W:Math.max(b.W,GAUGE_W,wide),H:Math.max(b.H,tall),hg:b.H};
  const boxes=[];let rest=pieces(),never=[];
  for(let i=0;i<MAXBOX&&rest.length;i++){const r=bestPack(rest,c);if(!r.placed.length){never=r.left;rest=[];break}
   let back=[];if(kind==='fr'){const alw=pl=>{const sp=Math.max(...pl.map(q=>q.x+(q.ol||q.l)))-Math.min(...pl.map(q=>q.x));return b.pay*Math.min(1,0.5+0.5*Math.max(0,Math.min(sp,b.L)-100)/(b.L-100))};
    while(r.placed.length>1&&r.placed.reduce((q,x)=>q+x.kg,0)>alw(r.placed)){const x=r.placed.pop();back.push(x)}r.kg=r.placed.reduce((q,x)=>q+x.kg,0)}
   boxes.push({c:b,placed:r.placed,kg:r.kg,sp:kind});rest=[...back.map(x=>{const {x:_x,y,z,l,w,h,cnt,ol,ow,...p}=x;return p}),...r.left.map(x=>x.p)]}
  const nf=never.length?never:rest.map(p=>({p,why:'limit'}));
  boxes.forEach(bx=>{const pl=bx.placed;
   if(kind==='fr'){const x0=Math.min(...pl.map(q=>q.x)),x1=Math.max(...pl.map(q=>q.x+(q.ol||q.l))),y0=Math.min(...pl.map(q=>q.y)),y1=Math.max(...pl.map(q=>q.y+(q.ow||q.w)));
    const dx=(b.L-(x1-x0))/2-x0,dy=(b.W-(y1-y0))/2-y0;pl.forEach(q=>{q.x+=dx;q.y+=dy});}
   const top=Math.max(...pl.map(q=>q.z+q.h)),xs=Math.min(...pl.map(q=>q.x)),xe=Math.max(...pl.map(q=>q.x+(q.ol||q.l))),ys=Math.min(...pl.map(q=>q.y)),ye=Math.max(...pl.map(q=>q.y+(q.ow||q.w)));
   const cy=(ys+ye)/2-b.W/2;
   bx.oh={h:Math.max(0,top-b.H),w:kind==='fr'?Math.max(0,(ye-ys-GAUGE_W)/2+Math.abs(cy)):0,l:Math.max(0,xe-b.L)+Math.max(0,-xs),len:xe-xs};
   if(kind==='fr'){const span=Math.min(bx.oh.len,b.L);bx.allow=b.pay*Math.min(1,0.5+0.5*Math.max(0,span-100)/(b.L-100))}});
  return{k,c:b,boxes,nf,teu:boxes.reduce((q,x)=>q+TEU[k],0)}});
 items=keep;
 const ol=r=>r.boxes.filter(b=>b.oh.l>0).length;res.sort((a,b)=>(a.nf.length-b.nf.length)||(ol(a)-ol(b))||(a.teu-b.teu)||(a.boxes.length-b.boxes.length));return res[0]}

/* ---------- Lashing: CTU Code, sea area C ----------
   Accelerations (CTU Code ch. 5, sea area C, Hs > 12 m): lengthwise cx 0.4 with cz 0.2; sideways cy 0.8 with cz 1.0.
   Friction (CTU Annex 7 App. 2): timber or pallet on plywood/timber floor 0.45; unlisted pairs at most 0.3; rubber mat 0.6; oily or slip sheet 0.1.
   Direct lashing (CTU Annex 7): friction taken at 75%. Top-over lashing: vertical force 1.8 x pretension. Tipping when c x d >= cz x b. */
const rowsFill=(pl,blk)=>blk.reduce((q,b)=>q+Object.values(b).filter(v=>v===2).length,0);
const LASH={sea:{L:{c:0.4,cz:0.2},T:{c:0.8,cz:1.0}},
 types:{web:{n:'Web lashing 50 mm (LC 20 kN, STF 3 kN)',msl:20,pt:3},ch10:{n:'Chain 10 mm grade 8 (LC 63 kN)',msl:63,pt:10},ch13:{n:'Chain 13 mm grade 8 (MSL 100 kN)',msl:100,pt:10},wire:{n:'Wire rope 12 mm, single use (MSL 57.6 kN)',msl:57.6,pt:10}}};
const MU={pallet:.45,crate:.45,ibc:.45,carton:.3,bag:.3,drum:.3,long:.3,mach:.3,coil:.3,oog:.3};
function lash(bx,o){o=Object.assign({type:'auto',msl:null,pt:null,mu:null,a:45,b:30,at:75,min2:1},o||{});const c=bx.c,pl=bx.placed,g=9.81,R=Math.PI/180,tol=Math.max(3,clr+3);
 const fr=!!(c.fr||bx.sp==='fr');const lt=o.type==='auto'?(fr||pl.some(p=>p.kg>=2000)?'ch10':'web'):o.type;const T0=LASH.types[lt]||LASH.types.web;
 const msl=+o.msl||T0.msl,pt=+o.pt||T0.pt,ring=(c.ring||(fr?5000:1000))*g/1000,eff=Math.min(msl,ring);
 const ca=Math.cos(o.a*R),sa=Math.sin(o.a*R),cb=Math.cos(o.b*R),st=Math.sin(o.at*R);
 const D=pl.map(p=>({x0:p.x,x1:p.x+(p.ol||p.l),y0:p.y,y1:p.y+(p.ow||p.w),z0:p.z,z1:p.z+p.h}));
 const ov=(a0,a1,b0,b1)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));
 const dirs=['fwd','aft','left','right'],FILL=60,fills=[],fillAt=[];const blk=pl.map(()=>({fwd:0,aft:0,left:0,right:0}));
 if(!fr){const touch=(i,j,d)=>{const a=D[i],b=D[j];const face=d==='fwd'||d==='aft'?ov(a.y0,a.y1,b.y0,b.y1)*ov(a.z0,a.z1,b.z0,b.z1)/((a.y1-a.y0)*(a.z1-a.z0)):ov(a.x0,a.x1,b.x0,b.x1)*ov(a.z0,a.z1,b.z0,b.z1)/((a.x1-a.x0)*(a.z1-a.z0));
   if(face<0.5)return false;const gap={fwd:a.x0-b.x1,aft:b.x0-a.x1,left:a.y0-b.y1,right:b.y0-a.y1}[d];return gap>=-0.5&&gap<=tol};
  pl.forEach((p,i)=>{const a=D[i];if(a.x0<=tol)blk[i].fwd=1;if(a.x1>=c.L-tol)blk[i].aft=1;if(a.y0<=tol)blk[i].left=1;if(a.y1>=c.W-tol)blk[i].right=1});
  const prop=()=>{for(let it=0;it<pl.length+2;it++){let ch=0;for(let i=0;i<pl.length;i++)for(const d of dirs){if(blk[i][d])continue;for(let j=0;j<pl.length;j++){if(i!==j&&blk[j][d]&&touch(i,j,d)){blk[i][d]=1;ch=1;break}}}if(!ch)break}};prop();
  /* Gaps up to FILL cm towards a wall or a blocked piece are filled with dunnage or dunnage bags: that is blocking too. */
  const gapTo=(i,d)=>{const a=D[i];let best={fwd:a.x0,left:a.y0,right:c.W-a.y1,aft:1e9}[d];
   for(let j=0;j<pl.length;j++){if(j===i||!blk[j][d])continue;const b=D[j];const face=d==='fwd'||d==='aft'?ov(a.y0,a.y1,b.y0,b.y1)*ov(a.z0,a.z1,b.z0,b.z1)/((a.y1-a.y0)*(a.z1-a.z0)):ov(a.x0,a.x1,b.x0,b.x1)*ov(a.z0,a.z1,b.z0,b.z1)/((a.x1-a.x0)*(a.z1-a.z0));if(face<0.5)continue;
    const gp={fwd:a.x0-b.x1,aft:b.x0-a.x1,left:a.y0-b.y1,right:b.y0-a.y1}[d];if(gp>=-0.5&&gp<best)best=gp}return best};
  for(let pass=0;pass<4;pass++){let ch=0;pl.forEach((p,i)=>{for(const d of dirs){if(blk[i][d])continue;const gp=gapTo(i,d);if(gp<=FILL){blk[i][d]=gp>tol?2:1;if(gp>tol){fills.push(gp);fillAt.push({i,d,gp})}ch=1}}});prop();if(!ch)break}}
 const len=Math.max(0,...D.map(d=>d.x1));const fence=!fr&&len<c.L-tol;let fenceKg=0,fenceF=0;
 const rows=pl.map((p,i)=>{const mu=o.mu!=null?+o.mu:(MU[p.type]??0.3),m=p.kg,W=m*g,l=D[i].x1-D[i].x0,w=D[i].y1-D[i].y0,h=p.h;
  const need={},n={};let nd=0,nt=0,tip={L:0,T:0};
  for(const d of dirs){const ax=d==='fwd'||d==='aft'?'L':'T',A=LASH.sea[ax],b=(ax==='L'?l:w)/2;
   const fs=W*(A.c-mu*A.cz),fd=W*(A.c-0.75*mu*A.cz),mt=W*(A.c*h/2-A.cz*b);if(mt>0)tip[ax]=1;need[d]=Math.max(0,fd);
   const free=!blk[i][d]&&!(d==='aft'&&fence&&blk[i].fwd&&blk[i].left&&blk[i].right);
   if(d==='aft'&&!blk[i][d]&&!free){fenceKg+=m;fenceF+=W*Math.max(0,LASH.sea.L.c-mu*LASH.sea.L.cz)}
   if(!free||(fd<=0&&mt<=0)){n[d]=0;continue}
   const rS=eff*1000*(ca*cb+0.75*mu*sa),nS=fd>0?Math.ceil(fd/rS):0,nT=mt>0?Math.ceil(mt/(eff*1000*ca*cb*h)):0;let k=Math.max(nS,nT);if(k&&o.min2)k=Math.max(2,k);n[d]=k;nd+=k;
   const tS=fs>0?Math.ceil(fs/(1.8*pt*1000*mu*st||1)):0,tT=mt>0?Math.ceil(mt/(1.8*pt*1000*st*b)):0;nt=Math.max(nt,tS,tT)}
  const maxTop=Math.max(2,Math.floor(l/40));const topOk=nt>0&&nt<=maxTop&&mu>0&&m<2000&&!fr;
  let method=nd===0?(dirs.every(d=>blk[i][d]||(d==='aft'&&fence))?'blocked':'friction'):(topOk&&nt<nd?'top':'direct');const cnt=method==='top'?nt:method==='direct'?nd:0;
  return{i,name:p.name,li:p.li,kg:m,mu,blk:blk[i],need,n,nd,nt,tip,method,cnt}});
 const fenceN=fenceKg?Math.max(2,Math.ceil(fenceF/(Math.min(LASH.types.web.msl,ring)*1000))):0;
 const M=pl.reduce((q,p)=>q+p.kg,0),side=pl.reduce((q,p)=>q+p.kg*(LASH.sea.T.c-(o.mu!=null?+o.mu:(MU[p.type]??0.3))),0),wallOk=fr||side<=0.6*c.pay;
 const fillN=fills.length;return{fillN,fillAt,fillMax:fills.length?Math.max(...fills):0,type:lt,tname:T0.n,msl,pt,ring,eff,rows,fence:fenceKg>0,fenceKg,fenceF,fenceN,total:rows.reduce((q,r)=>q+r.cnt,0)+fenceN,
  direct:rows.filter(r=>r.method==='direct').reduce((q,r)=>q+r.cnt,0),top:rows.filter(r=>r.method==='top').reduce((q,r)=>q+r.cnt,0),blocked:rows.filter(r=>r.method==='blocked').length,wallOk,sideF:side*g,wallF:0.6*c.pay*g,M}}

window.OLP={KIND,feas,lineOpts,stackCand,setWall:m=>{wallM=+m||0},floorOk,applyAns,setPayCap:v=>{payCap=+v||1e9},SPC,special,planSp,lash,LASH,MU,room,T,C,orients,pieces,packOne,packAll,packMix,plans,label,stats,setItems:x=>{items=x},setCost:f=>{boxCost=f},setClear:v=>{clr=Math.max(0,+v||0)}};
})();
