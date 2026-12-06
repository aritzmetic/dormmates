// PUBMAT: a shareable 1080x1350 (4:5) JPEG of one dormmate's bill.
// Drawn on a <canvas> from the SAME receipt doc the host already saves (spaces/{id}/receipts/{cyc}_{uid}),
// so nothing new is stored in Firestore and the firestore.rules do not change.
import {daysLeft} from './lib';

const W=1080,H=1350,PAD=72,CW=W-PAD*2;
// light mode palette
const C={bg:'#f6f3ff',ink:'#1c143c',mut:'#7a7199',lamp:'#ffc24b',lampSoft:'#fff0c9',peri:'#6b70f0',periSoft:'#e6e8ff',ok:'#5be3a8',okInk:'#06281b',bad:'#ff6b8b',badInk:'#4a0a1b',white:'#ffffff',track:'#ece8fb'};
const FALL='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const F=(w,s,fam='B')=>`${w} ${s}px ${fam==='B'?'"Bricolage Grotesque"':'"DM Sans"'}, ${fam==='B'?'"DM Sans",':''}${FALL}`;

const php=n=>'₱'+(+n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
const dt=t=>new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
const ds=t=>new Date(t).toLocaleDateString('en-PH',{month:'short',day:'numeric'});
const dur=h=>{const m=Math.round((+h||0)*60);return `${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`};
const slug=s=>String(s).replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase();

// rounded rectangle path that works in every browser (ctx.roundRect is too new for older iPhones)
function rr(g,x,y,w,h,r){r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
// 4-point sparkle
function spark(g,x,y,s,col){g.save();g.translate(x,y);g.beginPath();g.moveTo(0,-s);g.quadraticCurveTo(0,0,s,0);g.quadraticCurveTo(0,0,0,s);g.quadraticCurveTo(0,0,-s,0);g.quadraticCurveTo(0,0,0,-s);g.fillStyle=col;g.fill();g.restore()}

// ONE general pubmat for the whole dorm. `list` = every member's receipt (the host is the only one allowed to read them all).
export async function makePubmat(list){
 try{await Promise.all([document.fonts.load(F(800,100)),document.fonts.load(F(700,30,'D')),document.fonts.load(F(500,30,'D'))])}catch{}
 const r0=list[0],n=list.length;
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const g=cv.getContext('2d');
 const U=!!r0.useDays,fh=h=>U?`${+(h/24).toFixed(2)} day${Math.abs(h/24-1)<1e-9?'':'s'}`:dur(h);
 const nPaid=list.filter(x=>x.paid).length,allPaid=nPaid===n,left=r0.due?daysLeft(r0.due):null;
 const elec=+r0.elec||0,water=+r0.water||0,grand=list.reduce((t,x)=>t+(+x.total||0),0);

 const T=(s,x,y,{w=700,size=30,fam='D',color=C.ink,align='left',max,alpha=1}={})=>{
  s=String(s);if(max){while(size>12){g.font=F(w,size,fam);if(g.measureText(s).width<=max)break;size-=2}}
  g.font=F(w,size,fam);g.fillStyle=color;g.textAlign=align;g.textBaseline='alphabetic';g.globalAlpha=alpha;g.fillText(s,x,y);g.globalAlpha=1;return size};
 const box=(x,y,w,h,fill,rad=0,{shadow=false}={})=>{
  g.save();if(shadow){g.shadowColor='rgba(80,60,170,.16)';g.shadowBlur=60;g.shadowOffsetY=24}
  rr(g,x,y,w,h,rad);if(fill){g.fillStyle=fill;g.fill()}g.restore()};

 // ---------- soft pastel background ----------
 g.fillStyle=C.bg;g.fillRect(0,0,W,H);
 const blob=(x,y,rad,col,a)=>{const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(255,255,255,0)');g.globalAlpha=a;g.fillStyle=gr;g.fillRect(0,0,W,H);g.globalAlpha=1};
 blob(960,120,520,'#b9bcff',.85);blob(60,600,460,'#ffd98a',.5);blob(1040,1000,520,'#ffc6da',.5);blob(220,1320,520,'#bff0dc',.6);
 spark(g,900,170,30,C.lamp);spark(g,956,226,14,C.peri);spark(g,846,232,11,'#ff8fb1');

 // ---------- header ----------
 box(PAD,56,64,64,C.lamp,20);box(PAD,96,22,24,C.lamp);box(PAD+18,76,10,10,C.ink,5);box(PAD+36,76,10,10,C.ink,5);
 T('DormMate',PAD+84,102,{w:800,size:44,fam:'B'});
 T("Who's home? Who owes?",PAD+84,132,{size:21,color:C.mut,w:500});
 const per=`${ds(r0.ps)} – ${dt(r0.pe)}`;g.font=F(700,25);const pw=Math.min(g.measureText(per).width+60,440);
 box(W-PAD-pw,68,pw,56,C.white,28,{shadow:true});T(per,W-PAD-pw/2,105,{size:25,align:'center',max:pw-40});

 // ---------- headline: "Bayaran" + highlighted "na!" ----------
 const a=allPaid?'Salamat':'Bayaran',b=allPaid?'po!':'na!',hy=300;let hs=150;
 while(hs>60){g.font=F(800,hs,'B');if(g.measureText(a+' '+b).width<=CW)break;hs-=4}
 g.font=F(800,hs,'B');const aw=g.measureText(a+' ').width,bw=g.measureText(b).width;
 g.save();g.translate(PAD+aw+bw/2,hy-hs*.3);g.rotate(-.025);box(-bw/2-18,-hs*.52,bw+36,hs*.82,allPaid?C.ok:C.lamp,hs*.2);g.restore();
 T(a,PAD,hy,{w:800,size:hs,fam:'B'});T(b,PAD+aw,hy,{w:800,size:hs,fam:'B'});
 T(allPaid?`Everyone in ${r0.space} has paid. Thank you! 🎉`:`${r0.space} bills are in. Please pay on or before the deadline.`,PAD,hy+64,{size:30,color:C.mut,w:500,max:CW});

 // ---------- dorm total ----------
 const cy=396,ch=232;
 box(PAD,cy,CW,ch,C.white,56,{shadow:true});
 T('DORM TOTAL',PAD+52,cy+58,{size:22,color:C.mut});
 const tag=`${n} dormmate${n===1?'':'s'}`;g.font=F(800,21);const tgw=g.measureText(tag).width+44;
 box(W-PAD-52-tgw,cy+30,tgw,44,C.periSoft,22);T(tag,W-PAD-52-tgw/2,cy+60,{w:800,size:21,color:C.peri,align:'center'});
 T(php(grand),PAD+52,cy+152,{w:800,size:100,fam:'B',max:CW-104});
 const cw=(CW-104-20)/2,chip=(x,lab,val,bg)=>{box(x,cy+168,cw,46,bg,23);T(lab,x+22,cy+199,{size:19,color:C.mut,w:700});T(val,x+cw-22,cy+200,{w:800,size:24,fam:'B',align:'right',max:cw-170})};
 chip(PAD+52,'⚡ Electricity',php(elec),C.lampSoft);chip(PAD+52+cw+20,'💧 Water',php(water),C.periSoft);

 // ---------- who pays what ----------
 const my=cy+ch+30,bottomY=1110,mh=bottomY-30-my;
 box(PAD,my,CW,mh,C.white,56,{shadow:true});
 T('WHO PAYS WHAT',PAD+52,my+62,{size:22,color:C.mut});
 const ptxt=`${nPaid} of ${n} paid`;g.font=F(800,21);const ppw=g.measureText(ptxt).width+44;
 box(W-PAD-52-ppw,my+30,ppw,44,allPaid?'#d5f7e8':C.lampSoft,22);T(ptxt,W-PAD-52-ppw/2,my+60,{w:800,size:21,color:allPaid?'#0d6b4a':'#8a5200',align:'center'});
 const rows0=my+88,rh=Math.min(96,(mh-88-20)/n),AV=['#ffd98a','#b9bcff','#ffc6da','#bff0dc','#ffe0b8','#d9c8ff'];
 list.forEach((x,k)=>{
  const y=rows0+k*rh,mid=y+rh/2,rad=Math.min(30,rh*.36),amtR=W-PAD-52;
  if(k)box(PAD+52,y,CW-104,2,'#f0ecfb',1);
  g.beginPath();g.arc(PAD+52+rad,mid,rad,0,7);g.fillStyle=AV[k%AV.length];g.fill();
  T(String(x.name||'?').trim().charAt(0).toUpperCase(),PAD+52+rad,mid+rad*.36,{w:800,size:Math.round(rad*.95),fam:'B',align:'center'});
  const pc=x.totalHours?x.hours/x.totalHours*100:null,nx=PAD+52+rad*2+22;
  T(x.name,nx,mid-(rh>70?2:-8),{w:700,size:Math.min(32,rh*.36),max:rh>70?330:250});
  if(rh>70)T(`${fh(x.hours)}${pc==null?'':` · ${pc.toFixed(0)}%`}`,nx,mid+28,{size:21,color:C.mut,w:500,max:330});
  else T(`${fh(x.hours)}${pc==null?'':` · ${pc.toFixed(0)}%`}`,nx+270,mid+8,{size:20,color:C.mut,w:500,max:200});
  const as=T(php(x.total),amtR,mid+(rh>70?11:10),{w:800,size:Math.min(34,rh*.38),fam:'B',align:'right',max:240});g.font=F(800,as,'B');const aw2=g.measureText(php(x.total)).width;
  if(x.paid){const t='PAID ✓';g.font=F(800,18);const w2=g.measureText(t).width+28;box(amtR-aw2-18-w2,mid-17,w2,34,'#d5f7e8',17);T(t,amtR-aw2-18-w2/2,mid+6,{w:800,size:18,color:'#0d6b4a',align:'center'})}
 });

 // ---------- deadline + pay to ----------
 const ry=bottomY,rhh=170,lw=580,rw=CW-lw-24,rx=PAD+lw+24;
 box(PAD,ry,lw,rhh,C.ink,52,{shadow:true});
 T('PAY BY',PAD+44,ry+56,{size:22,color:C.lamp});
 if(r0.due){const d=new Date(r0.due);T(ds(r0.due),PAD+44,ry+118,{w:800,size:76,fam:'B',color:C.white,max:250});
  T(d.toLocaleDateString('en-PH',{weekday:'long'}),PAD+44,ry+150,{size:20,color:'#b9b2dc',w:500,max:250})}
 const st=allPaid?{t:'All paid ✓',bg:C.ok,fg:C.okInk}:left==null?null
  :left<0?{t:`Overdue · ${-left} day${left===-1?'':'s'}`,bg:C.bad,fg:C.badInk}
  :left===0?{t:'Due today',bg:C.bad,fg:C.badInk}
  :{t:`${left} day${left===1?'':'s'} left`,bg:C.lamp,fg:'#3b2600'};
 if(st){const sw=240,sx=PAD+lw-36-sw;box(sx,ry+54,sw,62,st.bg,31);T(st.t,sx+sw/2,ry+94,{w:800,size:28,fam:'B',color:st.fg,align:'center',max:sw-28})}
 box(rx,ry,rw,rhh,C.white,52,{shadow:true});
 T('PAY TO',rx+36,ry+56,{size:22,color:C.mut});
 T(r0.host,rx+36,ry+116,{w:800,size:46,fam:'B',max:rw-72});
 T('the host · Salamat! 🙏',rx+36,ry+152,{size:21,color:C.mut,w:500,max:rw-72});
 T('made with DormMate',W/2,H-30,{size:19,color:C.mut,align:'center',w:500});

 return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('Could not make the image.')),'image/jpeg',.92));
}

// PDF copy of the picture (one 4:5 page, same look). jsPDF is loaded only when needed.
export async function makePubmatPdf(jpg,r){
 const url=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=()=>no(new Error('Could not read the image.'));f.readAsDataURL(jpg)});
 const {jsPDF}=await import('jspdf'),doc=new jsPDF({unit:'mm',format:[180,225],orientation:'portrait'});
 doc.addImage(url,'JPEG',0,0,180,225,undefined,'FAST');
 doc.setProperties({title:`DormMate bills - ${r.space}`,author:'DormMate'});
 return doc.output('blob');
}

// kind: 'jpg' | 'pdf'.  mode: 'share' = phone share sheet (pick the GC, or "Save Image" / "Save to Files"), 'download' = saves a file straight to the device.
export async function savePubmat(blob,r,kind='jpg',mode='share'){
 const ext=kind==='pdf'?'pdf':'jpg',name=`pubmat-${slug(r.space)}-${new Date(r.ps).toISOString().slice(0,10)}.${ext}`,file=new File([blob],name,{type:kind==='pdf'?'application/pdf':'image/jpeg'});
 if(mode==='share'&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:`DormMate bills - ${r.space}`});return 'shared'}catch(e){if(e?.name==='AbortError')return 'cancel'}}
 const a=document.createElement('a'),u=URL.createObjectURL(file);a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),8000);
 return 'download';
}
