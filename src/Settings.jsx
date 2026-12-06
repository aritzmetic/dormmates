import {useEffect,useRef,useState} from 'react';
import {signOut} from 'firebase/auth';
import {doc,collection,setDoc,updateDoc,addDoc,arrayRemove,deleteField,onSnapshot,getDocs,writeBatch} from 'firebase/firestore';
import {enablePush} from './push';
import {auth,db} from './firebase';
import {ping,pingWait} from './notify';
import {List,Item,Av,buzz} from './ui';
import AutoOff from './AutoOff';
import {readQr,qrDataUrl} from './pubmat';
import {cyc,cycLabel,fmt,sessions,notify,FIX,defDue,cycEndOf,sameSet} from './lib';

const DFLT={inOn:false,inAt:'08:00',outOn:false,outAt:'17:00',days:[0,1,2,3,4,5,6],longOn:false,longH:10};
const t12=v=>{const[h,m]=String(v||'0:0').split(':').map(Number);return `${h%12||12}:${String(m).padStart(2,'0')} ${h<12?'AM':'PM'}`};
const DN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const csv=(name,rows)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(x=>x.map(c=>`"${String(c??'').replace(/"/g,'""')}"`).join(',')).join('\n')],{type:'text/csv'}));a.download=name;a.click()};
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const Row=({children,...p})=><div className="row sp" style={{marginBottom:10}} {...p}>{children}</div>;

// one collapsible section
function Acc({id,open,set,icon,title,sub,children}){const on=open===id;
 return <div className="card acc"><button className="acch" onClick={()=>{buzz();set(on?'':id)}}><span className="acci">{icon}</span><span style={{flex:1,textAlign:'left'}}><b>{title}</b><span className="mut" style={{display:'block'}}>{sub}</span></span><span className="mut">{on?'▴':'▾'}</span></button>
  {on&&<div className="accb">{children}</div>}</div>}

// Everything configurable lives here, grouped by who it is for:
//  Account, Alerts (me) · Space, Fix rules, Bill defaults, Host tools (space) · Data
// Space-level sections are visible to everyone but only the host can change them.
export default function Settings({u,sp,spaces,owner,members,nm,PF,P,X,r,cd,say,setOff,askNotif,switchAcc,delAcc,leave,delSpace,openSpaces,thm,setThm,hideN,setHideN,showUpdates,replayTour,openBuys,AO}){
 const cfg=sp.cfg||{},sref=doc(db,'spaces',sp.id),[open,setOpen]=useState('space'),[rp,setRp]=useState({...DFLT,...(PF||{})}),[an,setAn]=useState(''),[hb,setHb]=useState(undefined),[busy,setBusy]=useState(false);
 // payment details shown on the billing-summary picture: {method,name,num,qr}. The QR is kept as TEXT (read from the screenshot) and redrawn crisp, so it always scans.
 const pay0=sp.pay||{},[py,setPy]=useState({method:pay0.method||'',name:pay0.name||'',num:pay0.num||'',qr:pay0.qr||''}),[qrImg,setQrImg]=useState('');
 useEffect(()=>{const p=sp.pay||{};setPy({method:p.method||'',name:p.name||'',num:p.num||'',qr:p.qr||''})},[JSON.stringify(sp.pay||{})]);
 useEffect(()=>{let dead=false;if(!py.qr){setQrImg('');return}qrDataUrl(py.qr,260).then(u=>!dead&&setQrImg(u)).catch(()=>!dead&&setQrImg(''));return()=>{dead=true}},[py.qr]);
 const pickQr=async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);try{const t=await readQr(f);setPy(v=>({...v,qr:t}));say('QR code read ✓ Tap “Save payment details” to keep it.',4500)}catch(err){say(err.message,6500)}finally{setBusy(false)}};
 const savePay=async ev=>{ev.preventDefault();const p={method:py.method.trim().slice(0,20),name:py.name.trim().slice(0,40),num:py.num.trim().slice(0,30),qr:py.qr||''};
  try{await updateDoc(sref,{pay:(p.method||p.name||p.num||p.qr)?p:deleteField()});buzz();say('Payment details saved ✓')}catch(err){say('Could not save: '+err.message,6000)}};
 useEffect(()=>onSnapshot(doc(db,'meta','tick'),d=>setHb(d.exists()?d.data().at:null),()=>setHb(undefined)),[]);
 const dirty=useRef(null),[saved,setSaved]=useState(false);
 useEffect(()=>{if(!dirty.current)setRp({...DFLT,...(PF||{})})},[JSON.stringify(PF)]);
 // reminders are saved to your account the moment you change them, so they keep working after you close the app
 const rpDoc=n=>({uid:u.uid,inOn:!!n.inOn,inAt:n.inAt,outOn:!!n.outOn,outAt:n.outAt,days:n.days,longOn:!!n.longOn,longH:+n.longH||10,tz:new Date().getTimezoneOffset(),updatedAt:Date.now()});
 const chg=patch=>{const n={...rp,...patch};setRp(n);setSaved(false);clearTimeout(dirty.current);
  dirty.current=setTimeout(async()=>{try{await setDoc(doc(db,'prefs',u.uid),rpDoc(n),{merge:true});setSaved(true)}catch(e){say('Could not save reminders: '+e.message,5000)}finally{dirty.current=null}},500)};
 const perm=window.Notification?.permission,nRem=(rp.inOn?1:0)+(rp.outOn?1:0),pct=cfg.basePct??25,due=cfg.dueDay||5,back=cfg.fixBackDays?`${cfg.fixBackDays} days back`:'no limit on how far back';
 const hostOnly=!owner&&<p className="mut" style={{marginBottom:10}}>🔒 Only the host ({nm(sp.ownerId)}) can change these.</p>;
 const upd=async(patch,msg)=>{try{await updateDoc(sref,patch);buzz();say(msg||'Saved ✓')}catch(e){say('Failed: '+e.message,5000)}};

 // ---- me ----
 const savePf=async()=>{
  if(busy)return;const on=rp.inOn||rp.outOn||rp.longOn;
  if(on&&!rp.days.length)return say('Pick at least one day to repeat on.',4000);
  setBusy(true);
  try{
   clearTimeout(dirty.current);dirty.current=null;await setDoc(doc(db,'prefs',u.uid),rpDoc(rp),{merge:true});setSaved(true);buzz();
   if(!on)return say('Reminders turned off ✓');
   // make sure THIS phone can actually receive them: ask permission + register the push token now
   if(window.Notification?.permission!=='granted')await askNotif();
   if(window.Notification?.permission!=='granted')return say('Saved, but notifications are blocked on this phone, so you will not be notified. Allow them in your phone settings.',7000);
   let reg=true;try{await enablePush(u.uid)}catch(e){reg=false;say('Saved, but this phone could not register for push: '+e.message,7000)}
   const days=rp.days.length===7?'every day':rp.days.map(d=>DN[d]).join(', '),parts=[rp.inOn&&`time in ${t12(rp.inAt)}`,rp.outOn&&`time out ${t12(rp.outAt)}`,rp.longOn&&`alert after ${rp.longH||10}h timed in`].filter(Boolean);
   const text=`You'll be reminded: ${parts.join(' · ')} (${days}).`;let dev=0;
   if(reg){try{dev=(await pingWait({sid:sp.id,kind:'remset',id:'r'+Date.now(),text})).devices||0}catch{}}
   if(!dev)await notify('⏰ Reminders set ✓',text);   // fallback if the server could not reach this phone
   say('Reminders set ✓ Check your notifications',5000);
  }catch(e){say('Failed: '+e.message,6000)}finally{setBusy(false)}};
 const test=async()=>{if(!(await notify('DormMate test 🔔','If you can read this, notifications work on this device.')))say('Notifications are off or blocked. Tap "Enable notifications" first.',5000)};
 const testServer=async()=>{setBusy(true);try{await enablePush(u.uid);const j=await pingWait({sid:sp.id,kind:'test',id:'t'+Date.now()});
   say(j.devices>0?`Server push sent to ${j.devices} device${j.devices>1?'s':''} ✓ You should see it in a few seconds.`:'The server has no registered device for you. Tap Enable notifications, then try again.',7000)}
  catch(e){say('Server test failed: '+e.message,7000)}finally{setBusy(false)}};
 const ago=hb?Math.round((Date.now()-hb)/6e4):null,stale=hb===null||(ago!=null&&ago>15);

 // ---- space ----
 const saveSpace=ev=>{ev.preventDefault();const g=new FormData(ev.target),n=String(g.get('n')).trim();if(!n)return say('The space needs a name.');
  upd({name:n,cycleDay:+g.get('c')},'Space saved ✓').then(()=>setOff(0))};
 const newCode=()=>confirm('Make a new invite code? The old code will stop working.')&&upd({code:Math.random().toString(36).slice(2,8).toUpperCase()},'New invite code ✓');
 const share=()=>navigator.share?navigator.share({title:'Join my DormMate space',text:`Join "${sp.name}" on DormMate with code ${sp.code}`}).catch(()=>{}):navigator.clipboard?.writeText(sp.code).then(()=>say('Code copied'));
 const makeHost=m=>confirm(`Make ${m.n} the host? You will lose host controls.`)&&upd({ownerId:m.id},`${m.n} is now the host`);
 const kick=m=>confirm(`Remove ${m.n} from this space?`)&&upd({members:arrayRemove(m.id),['names.'+m.id]:deleteField()},`${m.n} removed`);

 // ---- fix rules ----
 const saveFix=ev=>{ev.preventDefault();const g=new FormData(ev.target);
  upd({'cfg.hostAuto':g.has('ha'),'cfg.needReason':g.has('nr'),'cfg.fixBackDays':+g.get('fb')||0,'cfg.fixMaxDays':Math.min(62,Math.max(1,+g.get('fm')||31))})};

 // ---- bill defaults ----
 const saveBills=async ev=>{ev.preventDefault();const g=new FormData(ev.target),p=g.get('p'),np=p===''?25:Math.min(100,Math.max(0,+p||0)),nfix=g.getAll('f'),nday=+g.get('d')||5,
   oldDay=cfg.dueDay||5,dayChg=nday!==oldDay,cfgChg=np!==(cfg.basePct??25)||!sameSet(nfix,cfg.fixedIds||[]);
  try{await updateDoc(sref,{'cfg.basePct':np,'cfg.fixedIds':nfix,'cfg.dueDay':nday});buzz()}catch(e){return say('Failed: '+e.message,5000)}
  if(!dayChg&&!cfgChg)return say('Saved ✓');
  // push the new defaults into the bills that did not override them: recent / upcoming periods only, never a finalized one
  try{
   const min=cyc(-3,cd)[0],t=Date.now(),bt=writeBatch(db),parts=[];let n=0,hit=null,newDue=null;
   const [bs,ds]=await Promise.all([getDocs(collection(db,'spaces',sp.id,'bills')),getDocs(collection(db,'spaces',sp.id,'billDrafts'))]);
   const patch=(d,draft)=>{const x=d.data();if(x.final||+d.id<min)return;const ch={};
    if(dayChg&&!x.dueCustom)ch.due=defDue(x.pe??cycEndOf(d.id),nday);
    if(cfgChg&&!x.cfgCustom){if(x.pct!=null)ch.pct=deleteField();if(x.fixed!=null)ch.fixed=deleteField()}
    if(!Object.keys(ch).length)return;
    if(draft)return bt.update(d.ref,ch);
    bt.update(d.ref,{...ch,updAt:t});n++;
    if(x.elec||x.water){if(!hit||+d.id>+hit.id){hit=d;newDue=ch.due??x.due}}};
   bs.docs.forEach(d=>patch(d,false));ds.docs.forEach(d=>patch(d,true));
   if(!n&&!ds.size)return say('Saved ✓ Applies to every new bill period');
   await bt.commit();
   if(dayChg)parts.push(`deadline is now ${new Date(newDue||defDue(Date.now(),nday)).toLocaleDateString('en-PH',{month:'long',day:'numeric'})}`);
   if(cfgChg)parts.push(`base contribution ${np}%${nfix.length?', '+nfix.length+' fixed member'+(nfix.length>1?'s':''):', no fixed group'}`);
   if(hit)ping({sid:sp.id,kind:'billupd',id:hit.id,text:`The host updated your bills: ${parts.join(' · ')}. Open Bills to see your share.`});
   say(hit?'Saved ✓ Existing bills updated and your dormmates were notified':'Saved ✓ Existing bills updated',5000)
  }catch(e){say('Saved, but could not update existing bills: '+e.message,7000)}};

 // ---- auto-detect: dorm Wi-Fi ----
 const wifi=cfg.wifi||[],grace=+cfg.wifiGrace||5,wifiAuto=PF?.wifiAuto!==false;
 const saveAuto=ev=>{ev.preventDefault();const g=new FormData(ev.target),w=String(g.get('w')||'').split(/[\n,]/).map(x=>x.trim()).filter(Boolean).slice(0,8);
  upd({'cfg.wifi':w,'cfg.wifiGrace':+g.get('g')||5},'Saved ✓ Dorm Wi-Fi settings updated')};
 const setWifiAuto=v=>setDoc(doc(db,'prefs',u.uid),{uid:u.uid,wifiAuto:v},{merge:true}).then(()=>say(v?'You will be timed in automatically on the dorm Wi-Fi':'You will only be asked to time in',4000)).catch(e=>say('Failed: '+e.message,4000));
 const mkKey=async()=>{const k=[...crypto.getRandomValues(new Uint8Array(18))].map(b=>b.toString(16).padStart(2,'0')).join('');
  try{await setDoc(doc(db,'prefs',u.uid),{uid:u.uid,autoKey:k},{merge:true});say(PF?.autoKey?'New links created. Update your phone automations.':'Your personal links are ready ✓',5000)}catch(e){say('Failed: '+e.message,5000)}};
 const aurl=ev=>`${location.origin}/api/presence?uid=${encodeURIComponent(u.uid)}&sid=${encodeURIComponent(sp.id)}&key=${encodeURIComponent(PF?.autoKey||'')}&event=${ev}`;
 const [chk,setChk]=useState(null),lp=PF?.lastPresence,LASTN={wifi_in:'Connected to the Wi-Fi',wifi_out:'Disconnected from the Wi-Fi',test:'Test'},RESN={'timed-in':'you were timed in automatically','already-timed-in':'nothing changed: you were already timed in','already-timed-out':'nothing changed: you were already timed out',reminded:'you were reminded to time out',asked:'you were asked to time in',error:'the server had an error'};
 const checkAuto=async()=>{setBusy(true);try{setChk(await (await fetch(aurl('status'))).json())}catch(e){setChk({error:'Could not reach the server: '+e.message})}finally{setBusy(false)}};
 const copy=t=>navigator.clipboard?.writeText(t).then(()=>say('Link copied ✓'),()=>say('Could not copy',3000));
 const testAuto=async()=>{setBusy(true);try{const j=await (await fetch(aurl('test'))).json();say(j.ok?(j.devices>0?'Test sent ✓ You should get a notification now.':'Reached the server, but no phone is registered. Tap Enable notifications first.'):'Failed: '+(j.error||'unknown'),6000)}catch(e){say('Could not reach the server: '+e.message,5000)}finally{setBusy(false)}};

 // ---- host tools ----
 const sendAn=async()=>{if(!an.trim())return;try{const ar=await addDoc(collection(db,'spaces',sp.id,'announcements'),{uid:u.uid,text:an.trim(),createdAt:Date.now()});setAn('');ping({sid:sp.id,kind:'announcement',id:ar.id});buzz();say('Sent to all members 📣')}catch(e){say('Failed: '+e.message,5000)}};

 // ---- data ----
 const who=owner?members:members.filter(m=>m.id===u.uid);
 const expHours=()=>{const rows=[['Name','Date','Time in','Time out','Hours (this cycle)','Type']];
  who.forEach(m=>sessions(m.id,P,X,r).slice().reverse().forEach(s=>rows.push([m.n,new Date(s.ca).toLocaleDateString(),fmt(s.a),s.live?'still in':fmt(s.b),((s.cb-s.ca)/36e5).toFixed(2),s.fix?'approved fix':s.ip?.auto?'auto time-in':s.live?'live':'punch'])));
  csv(`dormmates-hours-${new Date(r[0]).toISOString().slice(0,10)}.csv`,rows)};
 const expReq=()=>{const rows=[['Requester','Type','Day','From','To','Status','Reason','Sent']];
  X.filter(x=>x.cyc===String(r[0])&&(owner||x.uid===u.uid)).forEach(x=>rows.push([nm(x.uid),FIX[x.mode||x.kind||'add'],new Date(x.day??x.inTs??x.ts).toLocaleDateString(),fmt(x.ts??x.inTs),x.ts?'':fmt(x.outTs),x.status,x.reason,fmt(x.createdAt)]));
  csv(`dormmates-requests-${new Date(r[0]).toISOString().slice(0,10)}.csv`,rows)};

 return <List><h2 style={{margin:'6px 0 12px'}}>Settings</h2>

  <Item className="card row"><Av m={{n:u.displayName||'Me',p:u.photoURL||''}}/><div style={{flex:1,minWidth:0}}><b>{u.displayName||'Me'}</b><div className="mut" style={{overflow:'hidden',textOverflow:'ellipsis'}}>{u.email}</div><div className="mut">{owner?'Host':'Member'} of {sp.name}</div></div></Item>

  <Item className="acc-wrap" data-tour="set-space">
   <Acc id="space" open={open} set={setOpen} icon="🏠" title="Space" sub={`${sp.name} · ${members.length} member${members.length>1?'s':''} · cycle starts day ${cd}`}>
    {hostOnly}
    <fieldset disabled={!owner}><form key={sp.name+cd} onSubmit={saveSpace}>
     <label>Space name</label><input name="n" defaultValue={sp.name} maxLength={40}/>
     <label>Billing cycle starts on day</label><select name="c" defaultValue={cd}>{[...Array(28)].map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select>
     <p className="mut" style={{marginBottom:10}}>Current cycle: <b style={{color:'var(--ink)'}}>{cycLabel(cyc(0,cd))}</b>. Hours, fixes and bills follow this range. Bills already saved under older dates stay in their old cycle.</p>
     {owner&&<button className="pri w">Save space</button>}</form></fieldset>

    <h4>Punch notes</h4>
    {owner?<label className="chk"><input type="checkbox" checked={cfg.notes!==false} onChange={e=>upd({'cfg.notes':e.target.checked},e.target.checked?'Punch notes are on':'Punch notes are off')}/>Let members add a short note when they time in or out</label>:<p className="mut">{cfg.notes!==false?'Your host allows a short note on each time in / out.':'Your host has turned punch notes off.'}</p>}
    <p className="mut" style={{marginBottom:10}}>Turning this off hides every note and removes the note box. Existing notes are kept and come back if it is turned on again.</p>

    <h4>Invite code</h4>
    <Row><b style={{fontSize:22,letterSpacing:2}}>{sp.code}</b><span className="row" style={{gap:8}}><button className="sm" onClick={()=>navigator.clipboard?.writeText(sp.code).then(()=>say('Code copied'))}>Copy</button><button className="sm" onClick={share}>Share</button>{owner&&<button className="sm" onClick={newCode}>New</button>}</span></Row>

    <h4>Members</h4>
    {members.map(m=><Row key={m.id}><span className="row" style={{minWidth:0}}><Av m={m}/><span><b>{m.n}</b>{m.id===sp.ownerId&&<span className="mut"> · host</span>}{m.id===u.uid&&<span className="mut"> · you</span>}</span></span>
     {owner&&m.id!==u.uid&&<span className="row" style={{gap:8}}><button className="sm" onClick={()=>makeHost(m)}>Make host</button><button className="sm no" onClick={()=>kick(m)}>✕</button></span>}</Row>)}

    <h4>Spaces</h4>
    <button className="w" style={{marginBottom:8}} onClick={openSpaces}>🔀 Switch, create or join a space{spaces.length>1?` (${spaces.length})`:''}</button>
    <button className="w" style={{marginBottom:8}} onClick={async()=>{if(confirm(`Leave ${sp.name}?`))await leave(sp)}}>Leave “{sp.name}”</button>
    {owner&&<button className="w" style={{color:'var(--bad)'}} onClick={delSpace}>🗑 Delete this space for everyone</button>}
   </Acc></Item>

  <Item className="acc-wrap" data-tour="set-fixes">
   <Acc id="fixes" open={open} set={setOpen} icon="📝" title="Fix request rules" sub={`${cfg.hostAuto!==false?'Host fixes auto-approved · ':''}${back} · max ${cfg.fixMaxDays||31} days per request`}>
    <p className="mut" style={{marginBottom:10}}>🔒 Always on: a fix can cover any day before today. Today opens at 12:00 AM tomorrow, so a fix can never change someone's current day.</p>
    {hostOnly}
    <fieldset disabled={!owner}><form key={JSON.stringify(cfg)} onSubmit={saveFix}>
     <label className="chk"><input type="checkbox" name="ha" defaultChecked={cfg.hostAuto!==false}/>Host's own fixes are approved instantly</label>
     <label className="chk"><input type="checkbox" name="nr" defaultChecked={cfg.needReason!==false}/>Require a reason on every request</label>
     <label>How far back can members request a fix?</label><select name="fb" defaultValue={cfg.fixBackDays||0}><option value={0}>No limit</option>{[3,7,14,31].map(n=><option key={n} value={n}>{n} days</option>)}</select>
     <label>Most days in one request (batch)</label><input name="fm" type="number" min="1" max="62" inputMode="numeric" defaultValue={cfg.fixMaxDays||31}/>
     <p className="mut" style={{marginBottom:10}}>A request over several days is split into one request per day, so each day can be approved, denied or changed on its own. The deadline for a specific cycle is set in the Fixes tab.</p>
     {owner&&<button className="pri w">Save fix rules</button>}</form></fieldset>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="set-bills">
   <Acc id="bills" open={open} set={setOpen} icon="💡" title="Bill defaults" sub={`Base ${pct}% · ${cfg.fixedIds?.length?cfg.fixedIds.length+' fixed member'+(cfg.fixedIds.length>1?'s':''):'no fixed group'} · due on the ${ord(due)}`}>
    {hostOnly}
    <fieldset disabled={!owner}><form key={JSON.stringify([cfg.basePct,cfg.fixedIds,cfg.dueDay])+members.length} onSubmit={saveBills}>
     <label>Base contribution (% of each bill, split equally)</label><input name="p" type="number" min="0" max="100" step="any" inputMode="decimal" defaultValue={pct}/>
     <label>Who pays the base contribution?</label>{members.map(m=><label key={m.id} className="chk"><input type="checkbox" name="f" value={m.id} defaultChecked={(cfg.fixedIds||[]).includes(m.id)}/>{m.n}</label>)}
     <label>Payment due on day of the month after the cycle</label><select name="d" defaultValue={due}>{[...Array(28)].map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select>
     <p className="mut" style={{margin:'4px 0 10px'}}>Changing these also updates bills that are not finalized yet (unless you set a custom value on that bill), and your dormmates are notified. Finalized bills never change.</p>
     {owner&&<button className="pri w">Save bill defaults</button>}</form></fieldset>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="set-pay">
   <Acc id="pay" open={open} set={setOpen} icon="💳" title="Payment details" sub={`${pay0.num||'No number yet'} · ${pay0.qr?'QR added':'no QR'} · shown on the billing summary`}>
    {hostOnly}
    <fieldset disabled={!owner}><form onSubmit={savePay}>
     <label>Payment method (e.g. GCash, Maya, BPI)</label><input value={py.method} maxLength={20} placeholder="GCash" onChange={e=>setPy({...py,method:e.target.value})}/>
     <label>Account name</label><input value={py.name} maxLength={40} placeholder="Juan Dela Cruz" onChange={e=>setPy({...py,name:e.target.value})}/>
     <label>Number</label><input value={py.num} maxLength={30} inputMode="tel" placeholder="0917 123 4567" onChange={e=>setPy({...py,num:e.target.value})}/>
     <label>QR code</label>
     <p className="mut" style={{marginBottom:8}}>Upload a screenshot of your QR (even the whole GCash / bank screen is fine). The app reads it and redraws a clean, scannable QR on the picture.</p>
     {qrImg&&<div style={{background:'#fff',borderRadius:16,padding:10,width:'fit-content',margin:'0 0 10px'}}><img src={qrImg} alt="QR preview" style={{display:'block',width:180,height:180}}/></div>}
     <div className="row" style={{gap:8,marginBottom:10}}>
      <label className="btn sm" style={{margin:0,cursor:'pointer'}}>{busy?'Reading…':py.qr?'Replace QR':'📷 Upload QR screenshot'}<input type="file" accept="image/*" hidden disabled={busy||!owner} onChange={pickQr}/></label>
      {py.qr&&owner&&<button type="button" className="sm no" onClick={()=>setPy({...py,qr:''})}>Remove QR</button>}</div>
     <p className="mut" style={{margin:'4px 0 10px'}}>These details are visible to everyone in the space and are printed on the billing summary you share.</p>
     {owner&&<button className="pri w">Save payment details</button>}</form></fieldset>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="alerts">
   <Acc id="alerts" open={open} set={setOpen} icon="🔔" title="Notifications & reminders" sub={`${perm==='granted'?'On for this phone':'Off for this phone'} · ${nRem+(rp.longOn?1:0)} reminder${nRem+(rp.longOn?1:0)===1?'':'s'}`}>
    {perm!=='granted'?<div className="warn">Notifications are off on this phone. <button className="sm" style={{marginLeft:6}} onClick={askNotif}>Enable notifications</button></div>
     :<><Row><span>✅ Notifications are on</span><button className="sm" onClick={test}>Send a test</button></Row><button className="w" style={{marginBottom:10}} disabled={busy} onClick={testServer}>📡 Test a push from the server</button></>}
    {hb!==undefined&&(stale?<div className="warn">⚠️ The reminder timer is not running{hb?` (last ran ${ago} min ago)`:''}. Reminders will only reach you while the app is open until the host sets up the 5-minute timer (see README → Reminders).</div>:<p className="mut" style={{marginBottom:10}}>✅ Reminder timer last ran {ago<1?'just now':ago+' min ago'}.</p>)}
    <p className="mut" style={{marginBottom:6}}>Get a push at the times you choose. A time-in reminder is skipped if you're already in, and a time-out reminder is skipped if you're already out.</p>
    <label className="chk"><input type="checkbox" checked={!!rp.inOn} onChange={e=>chg({inOn:e.target.checked})}/>Remind me to time in</label>{rp.inOn&&<input type="time" value={rp.inAt} onChange={e=>chg({inAt:e.target.value})}/>}
    <label className="chk"><input type="checkbox" checked={!!rp.outOn} onChange={e=>chg({outOn:e.target.checked})}/>Remind me to time out</label>{rp.outOn&&<input type="time" value={rp.outAt} onChange={e=>chg({outAt:e.target.value})}/>}
    <label className="chk"><input type="checkbox" checked={!!rp.longOn} onChange={e=>chg({longOn:e.target.checked})}/>Alert me if I stay timed in too long</label>{rp.longOn&&<><label>After how many hours?</label><select value={rp.longH} onChange={e=>chg({longH:+e.target.value})}>{[4,6,8,10,12,16,24].map(h=><option key={h} value={h}>{h} hours</option>)}</select></>}
    <label>Repeat on</label><div className="fchips">{['Su','Mo','Tu','We','Th','Fr','Sa'].map((d,i)=><button key={i} className={`fchip ${rp.days.includes(i)?'on':''}`} onClick={()=>chg({days:rp.days.includes(i)?rp.days.filter(x=>x!==i):[...rp.days,i].sort()})}>{d}</button>)}</div>
    <p className="mut" style={{margin:'4px 0 10px'}}>{saved?'✓ Saved to your account. Reminders keep working after you close the app.':'Changes save automatically to your account.'}</p>
    {PF?.lastSent&&<p className="mut" style={{marginBottom:10}}>{PF.lastSent.devices>0?'📨 Last reminder sent by the server: ':'⚠️ The server tried to send a reminder but could not reach this phone ('}{new Date(PF.lastSent.at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}{PF.lastSent.devices>0?'':'). Tap Enable notifications, then Test a push from the server.'}</p>}
    <button className="pri w" disabled={busy} onClick={savePf}>{busy?'Saving…':'Send me a confirmation'}</button>
    <p className="mut" style={{marginTop:10}}>The “confirm you are away” alert at 7:30 PM is automatic and cannot be turned off.</p>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="auto">
   <Acc id="auto" open={open} set={setOpen} icon="📶" title="Dorm Wi-Fi (auto time-in)" sub={wifi.length?`${wifi.join(', ')} · ${wifiAuto?'auto time-in on':'auto time-in off'}`:'Wi-Fi name not set yet'}>
    <h4>How it works</h4>
    <p className="mut" style={{marginBottom:10}}>When your phone connects to the dorm Wi-Fi you are <b>timed in automatically</b> and told about it. When it disconnects you get a reminder to time out. You are <b>never</b> timed out automatically. The disconnect time is recorded, and if you are still timed in after {grace} minutes the host is asked to check, and can time you out at that recorded time or send you a reminder.</p>
    <h4>Dorm Wi-Fi {owner?'':'(set by the host)'}</h4>
    <fieldset disabled={!owner}><form onSubmit={saveAuto}>
     <label>Dorm Wi-Fi name(s), separated by commas</label><input name="w" placeholder="e.g. DormWifi, DormWifi-5G" defaultValue={wifi.join(', ')} key={'w'+wifi.join()}/>
     <label>If someone disconnects and is still timed in after…</label><select name="g" defaultValue={grace} key={'g'+grace}>{[3,5,10,15].map(m=><option key={m} value={m}>{m} minutes: ask me (the host) to verify</option>)}</select>
     {owner&&<button className="pri w">Save</button>}</form></fieldset>

    <h4>Your own setting</h4>
    <label className="chk"><input type="checkbox" checked={wifiAuto} onChange={e=>setWifiAuto(e.target.checked)}/>Time me in automatically when I connect to the dorm Wi-Fi</label>
    <p className="mut" style={{marginBottom:10}}>Off = you only get a notification asking if you want to time in.</p>

    <h4>Set up your phone (once)</h4>
    <p className="mut" style={{marginBottom:10}}>A website cannot see your Wi-Fi in the background, but your phone can. Create your personal links, then make your phone call them when it connects to or leaves the dorm Wi-Fi. It works with the app closed.</p>
    {PF?.autoKey?<>
     {[['wifi_in','📶 Connected to the dorm Wi-Fi'],['wifi_out','📴 Disconnected from the dorm Wi-Fi']].map(([e,l])=><Row key={e}><span>{l}</span><button className="sm" onClick={()=>copy(aurl(e))}>Copy link</button></Row>)}
     <p className="mut" style={{margin:'6px 0 10px'}}>📡 Last signal from your phone: {lp?<b style={{color:'var(--ink)'}}>{LASTN[lp.event]||lp.event} · {fmt(lp.at||lp.failedAt)} → {RESN[lp.result]||lp.result||'received'}</b>:'none yet. Your phone has not called DormMate, so check the automation below.'}</p>
     <div className="row" style={{gap:8,margin:'4px 0 8px'}}><button className="w" style={{flex:1}} disabled={busy} onClick={testAuto}>🔔 Send a test alert</button><button className="w" style={{flex:1}} disabled={busy} onClick={checkAuto}>🔎 Check my connection</button></div>
     {chk&&<div className="blk" style={{marginBottom:10}}>{chk.error?<p>⚠️ {chk.error==='unauthorized'?'The server does not accept your link (the key is wrong). Tap “Create new links” below.':chk.error}</p>:<>
      <div className="row sp"><span className="mut">Space</span><b>{chk.space}{chk.host?' (you are the host)':''}</b></div>
      <div className="row sp"><span className="mut">Server sees you as</span><b>{chk.timedIn?'🟢 timed in':'🔴 timed out'}</b></div>
      <div className="row sp"><span className="mut">Auto time-in</span><b>{chk.wifiAuto?'on':'off (you only get asked)'}</b></div>
      <div className="row sp"><span className="mut">Dorm Wi-Fi names</span><b style={{textAlign:'right'}}>{chk.wifi?.length?chk.wifi.join(', '):'not set (any network works)'}</b></div>
      {chk.timedIn&&<p className="mut" style={{marginTop:8}}>You are already timed in{chk.lastPunch?.auto?' (the 8:00 PM automatic time-in counts)':''}, so connecting to the Wi-Fi will not time you in again. Time out first, then reconnect to test it.</p>}</>}</div>}
     <button className="sm w" style={{marginBottom:12}} onClick={()=>confirm('Create new links? Your old links stop working and you must update your phone automations.')&&mkKey()}>Create new links (if one leaked)</button>
     <details style={{marginBottom:8}}><summary><b>iPhone setup (Shortcuts app)</b></summary><p className="mut" style={{marginTop:8}}>1. Open Shortcuts → Automation → + → <b>Wi-Fi</b> → choose the dorm network{wifi.length?` (${wifi.join(' or ')})`:''} and tick <b>Connects</b>.<br/>2. Add the action <b>Get Contents of URL</b> and paste the “Connected” link.<br/>3. Choose <b>Run Immediately</b> (not “Ask Before Running”) and save.<br/>4. Make a second automation with <b>Disconnects</b> and the “Disconnected” link.</p></details>
     <details><summary><b>Android setup (MacroDroid, free)</b></summary><p className="mut" style={{marginTop:8}}>1. Install MacroDroid → Add Macro.<br/>2. Trigger: <b>Wi-Fi Connected</b> and pick the dorm network{wifi.length?` (${wifi.join(' or ')})`:''}. Action: <b>HTTP Request</b> → GET → paste the “Connected” link.<br/>3. Make a second macro with <b>Wi-Fi Disconnected</b> and the “Disconnected” link.<br/>4. Set MacroDroid's battery to “Unrestricted” so it can run in the background.</p></details></>
     :<button className="pri w" onClick={mkKey}>Create my personal links</button>}
   </Acc></Item>

  <Item className="acc-wrap">
   <Acc id="autooff" open={open} set={setOpen} icon="🌙" title="8 PM auto time-in" sub={`${AO.filter(x=>x.status==='pending').length&&owner?AO.filter(x=>x.status==='pending').length+' request(s) waiting · ':''}Ask the host to turn it off for days you'll be away`}>
    <AutoOff u={u} sp={sp} owner={owner} members={members} nm={nm} AO={AO} say={say}/>
   </Acc></Item>

  <Item className="acc-wrap">
   <Acc id="buys" open={open} set={setOpen} icon="🛒" title={<>Shared buys <span className="beta">BETA</span></>} sub="Rice, water and other things the dorm buys together">
    <p className="mut" style={{marginBottom:10}}>{owner?'Ask someone to buy rice, water or anything else, set the amount, and split the cost fairly: by how long each person stayed, by days at home, equally, by turn, or with custom amounts. You prepare it privately first. Your dormmates only see it, and get a notification with the result, after you send it.':'Your host can ask someone to buy rice, water or other things for the dorm and split the cost fairly. You get a notification when a request is sent, and you can see your share here.'}</p>
    <button className="pri w" onClick={openBuys}>Open Shared buys</button>
    <p className="mut" style={{marginTop:10}}>🧪 Beta: still being tested, so it may change. It does not touch your electric and water bills.</p>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="look">
   <Acc id="look" open={open} set={setOpen} icon="🌗" title="Appearance" sub={`Theme: ${thm==='light'?'Light':thm==='system'?'Follow my phone':'Dark'}`}>
    <div className="seg">{[['light','☀️ Light'],['dark','🌙 Dark'],['system','📱 System']].map(([k,l])=><button key={k} className={thm===k?'on':''} onClick={()=>{setThm(k);buzz()}}>{l}</button>)}</div>
    <p className="mut">Saved on this phone. “System” switches automatically with your phone's setting.</p>
    {cfg.notes!==false&&<label className="chk" style={{marginTop:8}}><input type="checkbox" checked={!hideN} onChange={e=>setHideN(!e.target.checked)}/>Show punch notes (on this phone)</label>}
   </Acc></Item>

  <Item className="acc-wrap" data-tour="set-help">
   <Acc id="help" open={open} set={setOpen} icon="❓" title="Help" sub="How-To guide and what's new">
    <p className="mut" style={{marginBottom:10}}>Take the page-by-page tour of the app again whenever you like.</p>
    <button className="pri w" style={{marginBottom:8}} onClick={replayTour}>▶ Play the How-To guide</button>
    <button className="w" onClick={showUpdates}>✨ What's new</button>
   </Acc></Item>

  {owner&&<Item className="acc-wrap" data-tour="set-host">
   <Acc id="host" open={open} set={setOpen} icon="📣" title="Host tools" sub="Send a message to everyone">
    <p className="mut" style={{marginBottom:8}}>Your message is sent as a push notification to every member and shown in the Dorm tab.</p>
    <input placeholder="e.g. Water will be off at 3 PM" maxLength={140} value={an} onChange={e=>setAn(e.target.value)}/><button className="pri w" disabled={!an.trim()} onClick={sendAn}>Send notification</button>
   </Acc></Item>}

  <Item className="acc-wrap" data-tour="set-data">
   <Acc id="data" open={open} set={setOpen} icon="📦" title="Export data" sub={`Current cycle · ${cycLabel(r)}`}>
    <p className="mut" style={{marginBottom:10}}>Download spreadsheets (CSV) for the current cycle. {owner?'As host you get everyone.':'You get your own.'}</p>
    <button className="w" style={{marginBottom:8}} onClick={expHours}>⬇ Hours & sessions</button><button className="w" onClick={expReq}>⬇ Fix requests</button>
   </Acc></Item>

  <Item className="acc-wrap" data-tour="set-account">
   <Acc id="account" open={open} set={setOpen} icon="👤" title="Account" sub={u.email||'Signed in with Google'}>
    <button className="w" style={{marginBottom:8}} onClick={switchAcc}>🔄 Switch account</button><button className="w" style={{marginBottom:8}} onClick={()=>signOut(auth)}>Sign out</button>
    <button className="no w" onClick={delAcc}>Delete my account</button>
   </Acc></Item>
 </List>}
