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

export async function makePubmat(r){
 // make sure the app fonts are ready before drawing (canvas does not wait for them)
 try{await Promise.all([document.fonts.load(F(800,100)),document.fonts.load(F(700,30,'D')),document.fonts.load(F(500,30,'D'))])}catch{}

 const cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const g=cv.getContext('2d');
 const U=!!r.useDays,fh=h=>U?`${+(h/24).toFixed(2)} day${Math.abs(h/24-1)<1e-9?'':'s'}`:dur(h);
 const paid=!!r.paid,left=r.due?daysLeft(r.due):null,first=String(r.name||'').trim().split(/\s+/)[0]||'there';

 // text helper: shrinks the font until the text fits `max`
 const T=(s,x,y,{w=700,size=30,fam='D',color=C.ink,align='left',max,alpha=1}={})=>{
  s=String(s);if(max){while(size>12){g.font=F(w,size,fam);if(g.measureText(s).width<=max)break;size-=2}}
  g.font=F(w,size,fam);g.fillStyle=color;g.textAlign=align;g.textBaseline='alphabetic';g.globalAlpha=alpha;g.fillText(s,x,y);g.globalAlpha=1;return size};
 const box=(x,y,w,h,fill,rad=0,{shadow=false,stroke,lw=2}={})=>{
  g.save();if(shadow){g.shadowColor='rgba(80,60,170,.16)';g.shadowBlur=60;g.shadowOffsetY=24}
  rr(g,x,y,w,h,rad);if(fill){g.fillStyle=fill;g.fill()}g.restore();
  if(stroke){rr(g,x,y,w,h,rad);g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}};

 // ---------- soft pastel background ----------
 g.fillStyle=C.bg;g.fillRect(0,0,W,H);
 const blob=(x,y,rad,col,a)=>{const gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(255,255,255,0)');g.globalAlpha=a;g.fillStyle=gr;g.fillRect(0,0,W,H);g.globalAlpha=1};
 blob(960,120,520,'#b9bcff',.85);blob(80,560,460,'#ffd98a',.55);blob(1040,1100,520,'#ffc6da',.5);blob(220,1320,520,'#bff0dc',.6);
 spark(g,880,250,34,C.lamp);spark(g,940,318,16,C.peri);spark(g,820,320,12,'#ff8fb1');

 // ---------- header ----------
 box(PAD,64,64,64,C.lamp,20);box(PAD,104,22,24,C.lamp);box(PAD+18,84,10,10,C.ink,5);box(PAD+36,84,10,10,C.ink,5);
 T('DormMate',PAD+84,110,{w:800,size:44,fam:'B'});
 T("Who's home? Who owes?",PAD+84,140,{size:21,color:C.mut,w:500});
 const per=`${ds(r.ps)} – ${dt(r.pe)}`;g.font=F(700,25);const pw=Math.min(g.measureText(per).width+60,440);
 box(W-PAD-pw,76,pw,56,C.white,28,{shadow:true});T(per,W-PAD-pw/2,113,{size:25,align:'center',max:pw-40});

 // ---------- hero ----------
 const tag=paid?'ALL SETTLED':'BILLS ARE IN';
 g.font=F(800,22);const tw0=g.measureText(tag).width+72;
 box(PAD,196,tw0,52,paid?'#d5f7e8':C.lampSoft,26);g.beginPath();g.arc(PAD+28,222,8,0,7);g.fillStyle=paid?'#12a672':'#e08a00';g.fill();
 T(tag,PAD+48,229,{w:800,size:22,color:paid?'#0d6b4a':'#8a5200'});

 // headline: "Bayaran" + highlighted "na!"
 const a=paid?'Salamat':'Bayaran',b=paid?'po!':'na!',hy=392;let hs=170;
 while(hs>60){g.font=F(800,hs,'B');if(g.measureText(a+' '+b).width<=CW)break;hs-=4}
 g.font=F(800,hs,'B');const aw=g.measureText(a+' ').width,bw=g.measureText(b).width;
 g.save();g.translate(PAD+aw+bw/2,hy-hs*.3);g.rotate(-.025);box(-bw/2-18,-hs*.52,bw+36,hs*.82,paid?C.ok:C.lamp,hs*.2);g.restore();
 T(a,PAD,hy,{w:800,size:hs,fam:'B'});T(b,PAD+aw,hy,{w:800,size:hs,fam:'B'});
 T(paid?`Thank you, ${first}! Your bill is paid. 🎉`:`Hi ${first}! Here's your share for ${r.space}.`,PAD,hy+76,{size:34,color:C.mut,w:500,max:CW});

 // ---------- total card ----------
 const cy=hy+112,ch=312;
 box(PAD,cy,CW,ch,C.white,56,{shadow:true});
 T('YOUR TOTAL',PAD+52,cy+70,{size:22,color:C.mut,w:700});
 box(W-PAD-52-200,cy+38,200,44,paid?'#d5f7e8':C.periSoft,22);T(paid?'PAID ✓':'TO PAY',W-PAD-52-100,cy+69,{w:800,size:21,color:paid?'#0d6b4a':C.peri,align:'center'});
 T(php(r.total),PAD+52,cy+192,{w:800,size:150,fam:'B',max:CW-104});
 // electricity / water chips
 const chip=(x,lab,val,bg)=>{const cw=(CW-104-20)/2;box(x,cy+236,cw,52,bg,26);T(lab,x+24,cy+270,{size:20,color:C.mut,w:700});T(val,x+cw-24,cy+271,{w:800,size:26,fam:'B',align:'right',max:cw-190})};
 chip(PAD+52,'⚡ Electricity',php(r.eBase+r.eUse),C.lampSoft);chip(PAD+52+(CW-104-20)/2+20,'💧 Water',php(r.wBase+r.wUse),C.periSoft);

 // ---------- bottom row: deadline (dark) + hours ----------
 const ry=cy+ch+32,rh=316,lw=500,rw=CW-lw-24,rx=PAD+lw+24;
 box(PAD,ry,lw,rh,C.ink,56,{shadow:true});
 T('PAY BY',PAD+44,ry+66,{size:22,color:C.lamp,w:700});
 if(r.due){const d=new Date(r.due);T(ds(r.due),PAD+44,ry+150,{w:800,size:96,fam:'B',color:C.white,max:lw-88});
  T(`${d.toLocaleDateString('en-PH',{weekday:'long'})} · ${d.getFullYear()}`,PAD+44,ry+190,{size:26,color:'#b9b2dc',w:500})}
 else T('—',PAD+44,ry+150,{w:800,size:96,fam:'B',color:C.white});
 const st=paid?{t:'Paid ✓',bg:C.ok,fg:C.okInk}:left==null?null
  :left<0?{t:`Overdue · ${-left} day${left===-1?'':'s'}`,bg:C.bad,fg:C.badInk}
  :left===0?{t:'Due today',bg:C.bad,fg:C.badInk}
  :{t:`${left} day${left===1?'':'s'} left`,bg:C.lamp,fg:'#3b2600'};
 if(st){const pw2=lw-88;box(PAD+44,ry+rh-92,pw2,60,st.bg,30);T(st.t,PAD+44+pw2/2,ry+rh-52,{w:800,size:30,fam:'B',color:st.fg,align:'center',max:pw2-30})}

 box(rx,ry,rw,rh,C.white,56,{shadow:true});
 T(U?'YOUR DAYS':'YOUR HOURS',rx+40,ry+66,{size:22,color:C.mut});
 T(fh(r.hours),rx+40,ry+142,{w:800,size:58,fam:'B',max:rw-80});
 const pc=r.totalHours?Math.max(0,Math.min(100,r.hours/r.totalHours*100)):null,bx=rx+40,bwid=rw-80;
 box(bx,ry+176,bwid,20,C.track,10);
 if(pc!=null&&pc>0){const gr=g.createLinearGradient(bx,0,bx+bwid,0);gr.addColorStop(0,C.peri);gr.addColorStop(1,'#ff8fb1');box(bx,ry+176,Math.max(20,bwid*pc/100),20,gr,10)}
 T(pc==null?'—':`${pc.toFixed(1)}% of the dorm`,bx,ry+236,{w:800,size:30,fam:'B',color:C.peri,max:bwid});
 T(`of ${fh(r.totalHours)} total`,bx,ry+272,{size:22,color:C.mut,w:500,max:bwid});

 // ---------- footer ----------
 const fy=ry+rh+32;
 box(PAD,fy,CW,80,C.white,40,{shadow:true});
 T(paid?'Thank you for paying on time! 🙏':`Pay ${r.host} on or before the deadline. Salamat! 🙏`,W/2,fy+51,{size:28,align:'center',max:CW-60});
 T('made with DormMate',W/2,H-38,{size:19,color:C.mut,align:'center',w:500});

 return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('Could not make the image.')),'image/jpeg',.92));
}

// phones: opens the share sheet (choose "Save Image" to put it in Photos / Gallery); desktop: normal download
export async function savePubmat(blob,r){
 const name=`pubmat-${slug(r.name)}-${new Date(r.ps).toISOString().slice(0,10)}.jpg`,file=new File([blob],name,{type:'image/jpeg'});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:`DormMate bill - ${r.name}`});return 'shared'}catch(e){if(e?.name==='AbortError')return 'cancel'}}
 const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
 return 'download';
}
