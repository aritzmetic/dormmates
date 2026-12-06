// PUBMAT: one shareable "Billing Summary" picture (JPG) + PDF for the whole dorm.
// Drawn on a <canvas> from the receipt docs the host already saved (spaces/{id}/receipts/{cyc}_{uid}) plus the host's payment details
// (spaces/{id}.pay = {method,name,num,qr}). Nothing is uploaded: the QR is stored as TEXT and redrawn crisply, so it always scans.
import {daysLeft} from './lib';

const W=1080,PAD=72,CW=W-PAD*2;
const C={ink:'#1c143c',mut:'#7a7199',line:'#e4e7f4',soft:'#eef0fb',acc:'#5b61e6',accSoft:'#e8e9ff',white:'#ffffff',
 okBg:'#dcf7ea',okFg:'#0d6b4a',warnBg:'#fff1cf',warnFg:'#8a5200',badBg:'#ffe2e9',badFg:'#b4233f',lamp:'#ffc24b',qr:'#14102e'};
const FALL='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const F=(w,s,fam='B')=>`${w} ${s}px ${fam==='B'?'"Bricolage Grotesque"':'"DM Sans"'}, ${fam==='B'?'"DM Sans",':''}${FALL}`;

const php=n=>'₱'+(+n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const dt=t=>new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
const ds=t=>new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric'});
const dur=h=>{const m=Math.round((+h||0)*60);return `${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`};
const slug=s=>String(s).replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase();

// rounded rectangle path that works in every browser
function rr(g,x,y,w,h,r){r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}

// ---------------- QR: read from a screenshot, redraw clean ----------------
// Reads the QR out of a picture (e.g. a GCash / Maya / bank screenshot) and returns its text.
export async function readQr(file){
 const jsQR=(await import('jsqr')).default;
 const url=URL.createObjectURL(file);
 try{
  const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('Could not open that picture.'));i.src=url});
  for(const max of [1600,1000,700,1200,2200,500]){
   const s=Math.min(1,max/Math.max(im.width,im.height)),w=Math.round(im.width*s),h=Math.round(im.height*s),c=document.createElement('canvas');c.width=w;c.height=h;
   const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(im,0,0,w,h);
   const d=x.getImageData(0,0,w,h),r=jsQR(d.data,w,h,{inversionAttempts:'attemptBoth'});
   if(r?.data)return r.data}
  throw new Error("Couldn't find a QR code in that picture. Use a clear, straight-on screenshot of the QR.");
 }finally{URL.revokeObjectURL(url)}}

function drawQr(g,qrcode,text,x,y,size){
 const q=qrcode(0,text.length>100?'L':'M');q.addData(text);q.make();
 const n=q.getModuleCount(),cell=Math.max(2,Math.floor(size/n)),w=cell*n,ox=x+Math.floor((size-w)/2),oy=y+Math.floor((size-w)/2);
 g.fillStyle=C.qr;for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))g.fillRect(ox+k*cell,oy+r*cell,cell,cell)}

// small PNG of the QR, used for the preview in Settings
export async function qrDataUrl(text,px=240){
 const qrcode=(await import('qrcode-generator')).default,cv=document.createElement('canvas');cv.width=cv.height=px;
 const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,px,px);drawQr(g,qrcode,text,px*.06,px*.06,px*.88);return cv.toDataURL('image/png')}

// ---------------- profile pictures: same source and same look as the app ----------------
// The app shows m.p (the Google photo) in a rounded square, or the first letter of the name when there is no photo.
const loadImg=u=>new Promise(res=>{if(!u)return res(null);const im=new Image(),t=setTimeout(()=>res(null),7000);
 im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';im.onload=()=>{clearTimeout(t);res(im)};im.onerror=()=>{clearTimeout(t);res(null)};
 im.src=String(u).replace(/=s\d+(-c)?$/,'=s160-c')});

export async function makePubmat(list,pay={}){
 try{await Promise.all([document.fonts.load(F(800,100)),document.fonts.load(F(700,30,'D')),document.fonts.load(F(500,30,'D'))])}catch{}
 const r0=list[0],n=list.length,hasQr=!!pay.qr,hasNum=!!pay.num,hasPay=hasQr||hasNum;
 const [imgs,qrcode]=await Promise.all([Promise.all(list.map(x=>loadImg(x.p))),hasQr?import('qrcode-generator').then(m=>m.default):null]);

 const U=!!r0.useDays,fh=h=>U?`${+(h/24).toFixed(2)} day${Math.abs(h/24-1)<1e-9?'':'s'}`:dur(h);
 const nPaid=list.filter(x=>x.paid).length,allPaid=nPaid===n,left=r0.due?daysLeft(r0.due):null;
 const elec=+r0.elec||0,water=+r0.water||0,grand=list.reduce((t,x)=>t+(+x.total||0),0);

 // ----- layout (the picture grows with the number of members) -----
 const rowH=n<=5?84:n<=7?70:58,memH=150+n*rowH;
 const label=hasPay?(pay.method?`PAY VIA ${pay.method.toUpperCase()}`:'PAYMENT DETAILS'):'PAY TO';
 const nameTxt=pay.name||(hasPay?'':r0.host);
 const help=hasQr?(hasNum?'Scan the QR code or send your payment to the number above.':'Scan the QR code to pay.'):hasNum?'Send your payment to the number above.':'Please pay the host directly.';
 const SUM_Y=350,MEM_Y=SUM_Y+190+26,PAY_Y=MEM_Y+memH+26;
 const txtH=58+(nameTxt?56:0)+(hasNum?72:0)+46+(help.length>46?32:0)+24+52,payH=hasQr?400:txtH+8,H=PAY_Y+payH+26+104;

 const cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const g=cv.getContext('2d');

 const T=(s,x,y,{w=700,size=30,fam='D',color=C.ink,align='left',max,ls=0}={})=>{
  s=String(s);const set=()=>{g.font=F(w,size,fam);if('letterSpacing' in g)g.letterSpacing=ls+'px'};
  if(max){while(size>12){set();if(g.measureText(s).width<=max)break;size-=2}}
  set();g.fillStyle=color;g.textAlign=align;g.textBaseline='alphabetic';g.fillText(s,x,y);if('letterSpacing' in g)g.letterSpacing='0px';return size};
 const tw=(s,w,size,fam='D')=>{g.font=F(w,size,fam);return g.measureText(s).width};
 const box=(x,y,w,h,fill,rad=0)=>{rr(g,x,y,w,h,rad);g.fillStyle=fill;g.fill()};
 const card=(x,y,w,h,rad=40)=>{g.save();g.shadowColor='rgba(40,50,130,.10)';g.shadowBlur=44;g.shadowOffsetY=16;box(x,y,w,h,C.white,rad);g.restore();rr(g,x,y,w,h,rad);g.strokeStyle=C.line;g.lineWidth=2;g.stroke()};
 const pill=(txt,x,y,bg,fg,{h=44,size=21,align='left',padX=22}={})=>{const w=tw(txt,800,size)+padX*2,px=align==='right'?x-w:x;box(px,y,w,h,bg,h/2);T(txt,px+w/2,y+h/2+size*.36,{w:800,size,color:fg,align:'center'});return w};
 const hr=(x,y,w,col=C.line)=>{g.fillStyle=col;g.fillRect(x,y,w,2)};

 // ---------- background ----------
 const bgG=g.createLinearGradient(0,0,W,H);bgG.addColorStop(0,'#f8f9ff');bgG.addColorStop(1,'#eceffb');g.fillStyle=bgG;g.fillRect(0,0,W,H);
 const rg=g.createRadialGradient(W-60,40,0,W-60,40,620);rg.addColorStop(0,'rgba(91,97,230,.18)');rg.addColorStop(1,'rgba(91,97,230,0)');g.fillStyle=rg;g.fillRect(0,0,W,H);

 // ---------- header ----------
 box(PAD,52,56,56,C.lamp,17);box(PAD,90,19,20,C.lamp);box(PAD+15,68,9,9,C.ink,4.5);box(PAD+31,68,9,9,C.ink,4.5);
 T('DormMate',PAD+74,92,{w:800,size:34,fam:'B'});
 T(`Issued ${dt(r0.issuedAt||Date.now())}`,W-PAD,90,{size:22,color:C.mut,align:'right',w:500});

 // ---------- title ----------
 T(String(r0.space||'').toUpperCase(),PAD,184,{w:700,size:22,color:C.acc,ls:4,max:CW});
 T('Billing Summary',PAD,272,{w:800,size:104,fam:'B',max:CW});
 T(`Billing period  ${ds(r0.ps)} – ${dt(r0.pe)}   ·   ${n} member${n===1?'':'s'}`,PAD,322,{size:27,color:C.mut,w:500,max:CW});

 // ---------- summary card: total + deadline ----------
 card(PAD,SUM_Y,CW,190);
 const dvx=PAD+590;g.fillStyle=C.line;g.fillRect(dvx,SUM_Y+34,2,122);
 T('TOTAL AMOUNT',PAD+44,SUM_Y+56,{size:19,color:C.mut,ls:2.5});
 T(php(grand),PAD+44,SUM_Y+132,{w:800,size:80,fam:'B',max:dvx-PAD-80});
 let lx=PAD+44;[['Electricity',php(elec),C.lamp],['Water',php(water),C.acc]].forEach(([l,v,c])=>{
  g.beginPath();g.arc(lx+7,SUM_Y+163,7,0,7);g.fillStyle=c;g.fill();const t=`${l}  ${v}`;T(t,lx+22,SUM_Y+170,{size:21,color:C.mut,w:500});lx+=22+tw(t,500,21)+34});
 T('PAY BY',dvx+44,SUM_Y+56,{size:19,color:C.mut,ls:2.5});
 T(r0.due?dt(r0.due):'—',dvx+44,SUM_Y+114,{w:800,size:42,fam:'B',max:W-PAD-dvx-70});
 const st=allPaid?{t:'All paid',bg:C.okBg,fg:C.okFg}:left==null?null
  :left<0?{t:`Overdue · ${-left} day${left===-1?'':'s'}`,bg:C.badBg,fg:C.badFg}
  :left===0?{t:'Due today',bg:C.badBg,fg:C.badFg}
  :{t:`${left} day${left===1?'':'s'} left`,bg:C.warnBg,fg:C.warnFg};
 if(st)pill(st.t,dvx+44,SUM_Y+134,st.bg,st.fg,{h:40,size:20});

 // ---------- members table ----------
 card(PAD,MEM_Y,CW,memH);
 const L=PAD+44,R=W-PAD-44,cH=PAD+44+0,colHrs=540,colShr=624,colSt=662;
 T('MEMBER',L,MEM_Y+58,{size:17,color:C.mut,ls:2.5,w:700});
 T(U?'DAYS':'HOURS',colHrs,MEM_Y+58,{size:17,color:C.mut,ls:2.5,align:'right'});
 T('SHARE',colShr,MEM_Y+58,{size:17,color:C.mut,ls:2.5,align:'right'});
 T('STATUS',colSt,MEM_Y+58,{size:17,color:C.mut,ls:2.5});
 T('AMOUNT',R,MEM_Y+58,{size:17,color:C.mut,ls:2.5,align:'right'});
 hr(L,MEM_Y+76,R-L);
 const AVS=Math.min(54,rowH*.66);
 list.forEach((x,k)=>{
  const y=MEM_Y+78+k*rowH,mid=y+rowH/2,ay=mid-AVS/2;
  if(k)hr(L,y,R-L,'#eef0f8');
  // avatar: same rounded square (14/42) as the app; photo, or the first letter of the name
  g.save();rr(g,L,ay,AVS,AVS,AVS*.333);g.clip();
  const im=imgs[k];
  if(im){const s=Math.max(AVS/im.width,AVS/im.height),dw=im.width*s,dh=im.height*s;g.drawImage(im,L+(AVS-dw)/2,ay+(AVS-dh)/2,dw,dh)}
  else{g.fillStyle=C.soft;g.fillRect(L,ay,AVS,AVS);T(String(x.name||'?').trim().charAt(0),L+AVS/2,mid+AVS*.15,{w:800,size:Math.round(AVS*.42),color:C.ink,align:'center'})}
  g.restore();
  const pc=x.totalHours?x.hours/x.totalHours*100:null,nx=L+AVS+18;
  T(x.name,nx,mid+9,{w:700,size:Math.min(29,rowH*.36),max:colHrs-nx-100});
  T(fh(x.hours),colHrs,mid+8,{size:Math.min(24,rowH*.3),color:C.mut,w:500,align:'right'});
  T(pc==null?'—':pc.toFixed(0)+'%',colShr,mid+8,{size:Math.min(24,rowH*.3),color:C.mut,w:500,align:'right'});
  const ps=x.paid?{t:'Paid',bg:C.okBg,fg:C.okFg}:left!=null&&left<0?{t:'Overdue',bg:C.badBg,fg:C.badFg}:{t:'Pending',bg:C.warnBg,fg:C.warnFg};
  pill(ps.t,colSt,mid-17,ps.bg,ps.fg,{h:34,size:17,padX:16});
  T(php(x.total),R,mid+10,{w:800,size:Math.min(31,rowH*.38),fam:'B',align:'right',max:180})});
 // total row
 const ty=MEM_Y+78+n*rowH;hr(L,ty,R-L,C.ink);
 T('Total',L,ty+46,{w:800,size:27,fam:'B'});
 T(fh(r0.totalHours),colHrs,ty+45,{size:22,color:C.mut,w:700,align:'right'});T('100%',colShr,ty+45,{size:22,color:C.mut,w:700,align:'right'});
 T(`${nPaid} of ${n} paid`,colSt,ty+45,{size:19,color:allPaid?C.okFg:C.warnFg,w:700,max:110});
 T(php(grand),R,ty+48,{w:800,size:31,fam:'B',color:C.acc,align:'right',max:180});

 // ---------- payment ----------
 card(PAD,PAY_Y,CW,payH);
 let tx=PAD+44,col=CW-88;
 if(hasQr){const ts=360,qx=PAD+22,qy=PAY_Y+20;box(qx,qy,ts,ts,C.white,28);rr(g,qx,qy,ts,ts,28);g.strokeStyle=C.line;g.lineWidth=2;g.stroke();drawQr(g,qrcode,pay.qr,qx+20,qy+20,ts-40);tx=qx+ts+44;col=W-PAD-40-tx}
 let yy=PAY_Y+(hasQr?20:22)+58;
 T(label,tx,yy-8,{size:19,color:C.acc,ls:3,max:col});
 if(nameTxt){yy+=56;T(nameTxt,tx,yy-14,{w:800,size:36,fam:'B',max:col})}
 if(hasNum){yy+=72;T(pay.num,tx,yy-12,{w:800,size:58,fam:'B',max:col,ls:1})}
 // wrapped helper text
 yy+=46;{const words=help.split(' ');let ln='',cnt=0;const out=[];words.forEach(w=>{const t=ln?ln+' '+w:w;if(tw(t,500,22)>col&&ln){out.push(ln);ln=w}else ln=t});out.push(ln);out.slice(0,2).forEach((s,i)=>T(s,tx,yy-14+i*32,{size:22,color:C.mut,w:500}));yy+=(Math.min(out.length,2)-1)*32}
 yy+=32+24-32;
 pill(allPaid?'All paid. Thank you!':r0.due?`Please pay by ${dt(r0.due)}`:'Please pay on time',tx,hasQr?PAY_Y+payH-20-52-8:yy-6,allPaid?C.okBg:C.warnBg,allPaid?C.okFg:C.warnFg,{h:52,size:23});

 // ---------- footer ----------
 hr(PAD,H-84,CW);
 T(r0.due?`Please settle your share on or before ${dt(r0.due)}. Thank you!`:'Please settle your share on time. Thank you!',PAD,H-42,{size:21,color:C.mut,w:500,max:700});
 T('DormMate',W-PAD,H-42,{w:800,size:22,fam:'B',align:'right'});

 return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('Could not make the image.')),'image/jpeg',.93));
}

// PDF copy of the picture (one page, same look). jsPDF is loaded only when needed.
export async function makePubmatPdf(jpg,r){
 const url=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>no(new Error('Could not read the image.'));f.readAsDataURL(jpg)});
 const dim=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok([i.naturalWidth,i.naturalHeight]);i.onerror=()=>no(new Error('Could not read the image.'));i.src=url});
 const pw=180,ph=+(pw*dim[1]/dim[0]).toFixed(2),{jsPDF}=await import('jspdf'),doc=new jsPDF({unit:'mm',format:[pw,ph],orientation:'portrait'});
 doc.addImage(url,'JPEG',0,0,pw,ph,undefined,'FAST');
 doc.setProperties({title:`DormMate billing summary - ${r.space}`,author:'DormMate'});
 return doc.output('blob');
}

// kind: 'jpg' | 'pdf'.  mode: 'share' = phone share sheet (pick the GC, or "Save Image" / "Save to Files"), 'download' = saves a file straight to the device.
export async function savePubmat(blob,r,kind='jpg',mode='share'){
 const ext=kind==='pdf'?'pdf':'jpg',name=`billing-summary-${slug(r.space)}-${new Date(r.ps).toISOString().slice(0,10)}.${ext}`,file=new File([blob],name,{type:kind==='pdf'?'application/pdf':'image/jpeg'});
 if(mode==='share'&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:`DormMate bills - ${r.space}`});return 'shared'}catch(e){if(e?.name==='AbortError')return 'cancel'}}
 const a=document.createElement('a'),u=URL.createObjectURL(file);a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),8000);
 return 'download';
}
