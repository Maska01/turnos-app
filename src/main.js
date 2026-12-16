import {Capacitor} from "@capacitor/core";
import {Share} from "@capacitor/share";
import {Filesystem,Directory} from "@capacitor/filesystem";
{
const BASE="plantilla.jpg";
const DAYS=["LUN","MAR","MIE","JUE","VIE","SAB","DOM"];
// Zona libre de la plantilla (900x1600) donde se dibujan los días activos
const AREA={top:378,bottom:1472,cx:236,bx:330,bw:410};
const KEY="turnos.v1",BKEY="turnos.base.v1";

const blank=()=>({version:1,semana:null,dias:DAYS.map(d=>({dia:d,activo:d!=="DOM",descanso:false,turnos:[]}))});
const sample=()=>({version:1,semana:null,dias:[
 {dia:"LUN",descanso:false,turnos:["17:00","18:10","19:20","20:30"].map(h=>({hora:h,ocupado:true}))},
 {dia:"MAR",descanso:false,turnos:["10:00","11:10","12:20","17:00","18:10","19:15","20:20"].map((h,i)=>({hora:h,ocupado:i<4}))},
 {dia:"MIE",descanso:false,turnos:["11:00","12:10","16:00","17:00","18:10","19:20","20:30"].map(h=>({hora:h,ocupado:h=="16:00"||h=="18:10"}))},
 {dia:"JUE",descanso:true,turnos:[]},
 {dia:"VIE",descanso:false,turnos:["10:00","11:05","12:10","18:00","19:05","20:10","21:15"].map(h=>({hora:h,ocupado:h=="21:15"}))},
 {dia:"SAB",descanso:false,turnos:["9:00","10:05","11:10"].map(h=>({hora:h,ocupado:false}))}]});

// Guardado doble: localStorage + IndexedDB (si uno se borra, el otro lo recupera)
const mem={};
const load=k=>{try{const v=JSON.parse(localStorage.getItem(k));if(v)return v}catch(e){}return mem[k]||null};
let dbp=null;
function db(){if(!dbp)dbp=new Promise((ok,ko)=>{try{const r=indexedDB.open("turnos",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}catch(e){ko(e)}});return dbp}
async function idbSet(k,v){try{const d=await db();d.transaction("kv","readwrite").objectStore("kv").put(v,k)}catch(e){}}
async function idbGet(k){try{const d=await db();return await new Promise(ok=>{const r=d.transaction("kv").objectStore("kv").get(k);r.onsuccess=()=>ok(r.result||null);r.onerror=()=>ok(null)})}catch(e){return null}}
const store=(k,v)=>{const o=JSON.parse(JSON.stringify(v));o.guardado=Date.now();mem[k]=o;try{localStorage.setItem(k,JSON.stringify(o))}catch(e){}idbSet(k,o)};

let S;
let touched=false;
const hist=[];

function valid(o){
 if(!o||!Array.isArray(o.dias))return null;
 const r=blank();r.semana=o.semana??null;r.guardado=o.guardado||0;
 for(const d of o.dias){const t=r.dias.find(x=>x.dia===String(d.dia).toUpperCase());if(!t)continue;
  if(d.activo!==undefined)t.activo=!!d.activo;t.descanso=!!d.descanso;t.turnos=(d.turnos||[]).map(x=>typeof x=="string"?{hora:x,ocupado:false}:{hora:String(x.hora),ocupado:!!x.ocupado}).filter(x=>norm(x.hora));
  t.turnos.forEach(x=>x.hora=norm(x.hora));sortT(t)}
 return r;
}
function norm(s){const m=String(s).trim().match(/^(\d{1,2})[:.h]?(\d{2})?$/);if(!m)return null;const h=+m[1],mi=+(m[2]||0);if(h>23||mi>59)return null;return h+":"+String(mi).padStart(2,"0")}
const mins=h=>{const[a,b]=h.split(":");return a*60+ +b};
function sortT(d){d.turnos.sort((a,b)=>mins(a.hora)-mins(b.hora))}

S=(()=>{try{return valid(load(KEY))||valid(load(BKEY))||blank()}catch(e){return blank()}})();
function change(fn){touched=true;hist.push(JSON.stringify(S));if(hist.length>50)hist.shift();fn();store(KEY,S);render()}

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=id=>document.getElementById(id);

function render(){
 $("dtog").innerHTML=S.dias.map((d,i)=>`<button data-a="act" data-i="${i}" aria-pressed="${d.activo}">${d.dia}</button>`).join("");
 $("days").innerHTML=S.dias.map((d,i)=>!d.activo?"":`<div class="day${d.descanso?" off":""}">
  <div class="dn">${d.dia}</div><div>
  ${d.descanso?`<div class="rest">Descanso</div>`:`<div class="chips">${d.turnos.length?d.turnos.map((t,j)=>`<span class="chip${t.ocupado?" on":""}"><button class="t" data-a="tog" data-i="${i}" data-j="${j}" aria-pressed="${t.ocupado}">${esc(t.hora)}</button><button class="x" data-a="del" data-i="${i}" data-j="${j}" aria-label="Quitar ${esc(t.hora)}">×</button></span>`).join(""):`<span class="lbl">Sin horarios</span>`}</div>`}
  <div class="row"><span class="add row" style="flex:1 1 220px"><input id="in${i}" inputmode="text" placeholder="10:00 11:05" aria-label="Agregar horarios ${d.dia}"><button data-a="add" data-i="${i}">Agregar</button></span>
  <button data-a="rest" data-i="${i}">${d.descanso?"Quitar descanso":"Descanso"}</button></div></div></div>`).join("");
 $("json").value=JSON.stringify(S,null,2);
 draw();
}

$("dtog").addEventListener("click",e=>{const b=e.target.closest("button[data-a]");if(!b)return;const d=S.dias[+b.dataset.i];change(()=>d.activo=!d.activo)});
$("days").addEventListener("click",e=>{
 const b=e.target.closest("button[data-a]");if(!b)return;const i=+b.dataset.i,j=+b.dataset.j,d=S.dias[i];
 if(b.dataset.a=="tog")change(()=>d.turnos[j].ocupado=!d.turnos[j].ocupado);
 if(b.dataset.a=="del")change(()=>d.turnos.splice(j,1));
 if(b.dataset.a=="rest")change(()=>d.descanso=!d.descanso);
 if(b.dataset.a=="add")add(i);
});
$("days").addEventListener("keydown",e=>{if(e.key=="Enter"&&e.target.id?.startsWith("in")){e.preventDefault();add(+e.target.id.slice(2))}});
function add(i){
 const v=$("in"+i).value,hs=v.split(/[\s,;]+/).map(norm).filter(Boolean);
 if(!hs.length){say("Escribe horas como 10:00 o 1715");return}
 change(()=>{const d=S.dias[i];for(const h of hs)if(!d.turnos.some(t=>t.hora==h))d.turnos.push({hora:h,ocupado:false});sortT(d)});
 setTimeout(()=>$("in"+i)?.focus(),0);
}
$("bUndo").onclick=()=>{if(!hist.length)return say("Nada que deshacer");S=JSON.parse(hist.pop());store(KEY,S);render()};
$("bFree").onclick=()=>change(()=>S.dias.forEach(d=>d.turnos.forEach(t=>t.ocupado=false)));
$("bSave").onclick=()=>{const b=JSON.parse(JSON.stringify(S));b.dias.forEach(d=>d.turnos.forEach(t=>t.ocupado=false));store(BKEY,b);say("Semana base guardada")};
$("bLoad").onclick=()=>{const b=valid(load(BKEY));if(!b)return say("Aún no guardas una semana base");change(()=>S=b)};
$("bCopyJ").onclick=async()=>{try{await navigator.clipboard.writeText($("json").value);say("JSON copiado")}catch(e){$("json").select();say("Selecciona y copia el texto")}};
$("bApplyJ").onclick=()=>{let o;try{o=valid(JSON.parse($("json").value))}catch(e){}if(!o)return say("El JSON no es válido");change(()=>S=o);say("JSON aplicado")};
function say(t){$("msg").textContent=t}

/* ---------- Renderer: pure function (data -> canvas). Same logic can run in a server/bot. ---------- */
const img=new Image();img.src=BASE;
const FONT='"Libre Baskerville", Georgia, "Times New Roman", serif';
function renderSheet(data,base){
 const c=document.createElement("canvas");c.width=900;c.height=1600;const x=c.getContext("2d");
 x.drawImage(base,0,0,900,1600);x.fillStyle=x.strokeStyle="#3b3b3b";x.textBaseline="middle";x.textAlign="left";
 const act=data.dias.filter(d=>d.activo!==false),n=act.length,avail=AREA.bottom-AREA.top;
 const rowH=n?Math.min(182,avail/n):0,r=Math.min(72,(rowH-12)/2),bh=Math.min(137,rowH-14),bw=AREA.bw,bx=AREA.bx;
 const start=AREA.top+(avail-n*rowH)/2;
 act.forEach((d,k)=>{
  const cy=start+k*rowH+rowH/2,cx=bx+bw/2;
  // círculo con el día y recuadro
  x.lineWidth=2.2;x.strokeStyle="#4a4a4a";
  x.beginPath();x.arc(AREA.cx,cy,r,0,Math.PI*2);x.stroke();
  x.beginPath();rr(x,bx,cy-bh/2,bw,bh,Math.min(30,bh/4));x.stroke();
  x.font=`400 ${Math.round(r*0.5)}px ${FONT}`;x.textAlign="center";x.fillText(d.dia,AREA.cx,cy+r*.05);x.textAlign="left";
  x.strokeStyle="#3b3b3b";
  if(d.descanso){x.font=`400 ${Math.min(38,Math.round(bh*.28))}px ${FONT}`;x.textAlign="center";x.fillText("Descanso",cx,cy+4);x.textAlign="left";return}
  if(!d.turnos.length)return;
  // fit text: shrink until lines fit the box
  let size=34,lines;
  for(;size>=20;size-=2){x.font=`400 ${size}px ${FONT}`;lines=wrap(x,d.turnos,bw-36);if(lines.length*size*1.12<=bh-24)break}
  const lh=size*1.12,top=cy-(lines.length-1)*lh/2+size*.1;
  lines.forEach((ln,k)=>{
   const w=ln.reduce((s,p)=>s+p.w,0);let px=cx-w/2;const py=top+k*lh;
   for(const p of ln){x.fillText(p.s,px,py);
    if(p.t){x.lineWidth=Math.max(1.5,size/20);x.beginPath();const tw=x.measureText(p.t).width;x.moveTo(px-2,py+size*.04);x.lineTo(px+tw+2,py-size*.02);x.stroke()}
    px+=p.w}
  });
 });
 return c;
}
function rr(x,X,Y,W,H,R){x.moveTo(X+R,Y);x.arcTo(X+W,Y,X+W,Y+H,R);x.arcTo(X+W,Y+H,X,Y+H,R);x.arcTo(X,Y+H,X,Y,R);x.arcTo(X,Y,X+W,Y,R);x.closePath()}
function wrap(x,ts,max){
 const parts=ts.map((t,i)=>{const s=t.hora+(i<ts.length-1?", ":"");return{s,t:t.ocupado?t.hora:null,w:x.measureText(s).width}});
 const lines=[[]];let w=0;
 for(const p of parts){if(w+p.w>max&&lines.at(-1).length){lines.push([]);w=0}lines.at(-1).push(p);w+=p.w}
 return lines;
}
let lastBlob=null;
function draw(){
 if(!img.complete)return;
 const c=renderSheet(S,img);
 c.toBlob(b=>{lastBlob=b;const u=URL.createObjectURL(b),o=$("out"),old=o.src;o.src=u;if(old.startsWith("blob:"))URL.revokeObjectURL(old)},"image/png");
}
img.onload=draw;
(document.fonts?Promise.all([document.fonts.load(`400 38px "Libre Baskerville"`),document.fonts.load(`600 18px "Cormorant Garamond"`)]):Promise.resolve()).then(draw,draw);

const fname=()=>"turnos-"+new Date().toLocaleDateString("es-MX").replace(/\//g,"-")+".png";
$("bShare").onclick=async()=>{
 if(!lastBlob)return say("Espera un momento, se está generando la imagen");
 try{
  if(Capacitor.isNativePlatform()){
   const b64=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",")[1]);r.onerror=ko;r.readAsDataURL(lastBlob)});
   const f=await Filesystem.writeFile({path:"turnos.png",data:b64,directory:Directory.Cache});
   await Share.share({title:"Turnos disponibles",files:[f.uri],dialogTitle:"Compartir turnos"});
  }else if(navigator.canShare?.({files:[new File([lastBlob],fname(),{type:"image/png"})]})){
   await navigator.share({files:[new File([lastBlob],fname(),{type:"image/png"})]});
  }else{const a=document.createElement("a");a.href=URL.createObjectURL(lastBlob);a.download=fname();a.click()}
 }catch(e){if(!/cancel/i.test(String(e?.message||e)))say("No se pudo compartir: "+(e?.message||e))}
};
$("fView").onclick=()=>$("pv").scrollIntoView({behavior:"smooth"});
$("fShare").onclick=()=>$("bShare").click();
// Recuperar de IndexedDB si localStorage se borró o está más viejo
(async()=>{
 navigator.storage?.persist?.().catch(()=>{});
 const [w,b]=await Promise.all([idbGet(KEY),idbGet(BKEY)]);
 if(b){const l=load(BKEY);if(!l||(b.guardado||0)>(l.guardado||0)){mem[BKEY]=b;try{localStorage.setItem(BKEY,JSON.stringify(b))}catch(e){}}}
 const cur=valid(w)||(!load(KEY)&&valid(b));
 if(cur&&!touched&&(cur.guardado||0)>(S.guardado||0)){S=cur;store(KEY,S);render()}
 else if(!w&&load(KEY))idbSet(KEY,load(KEY));
})();
addEventListener("pagehide",()=>{if(touched)store(KEY,S)});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&touched)store(KEY,S)});
render();
if(/iPhone|iPad|iPod/.test(navigator.userAgent)&&!navigator.standalone&&!Capacitor.isNativePlatform())$("ios").hidden=false;
if(!Capacitor.isNativePlatform()&&"serviceWorker" in navigator&&location.protocol=="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
}
