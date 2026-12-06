import {useEffect,useState} from 'react';
import {motion,AnimatePresence} from 'framer-motion';
import {onAuthStateChanged,signInWithPopup,signOut,deleteUser,reauthenticateWithPopup} from 'firebase/auth';
import {doc,setDoc,addDoc,updateDoc,deleteDoc,deleteField,collection,query,where,orderBy,limit,onSnapshot,getDocs,arrayUnion,arrayRemove,writeBatch} from 'firebase/firestore';
import {auth,db,gp} from './firebase';
import {enablePush} from './push';
import {ping,hostact} from './notify';
import ReceiptView from './ReceiptView';
import PubmatView from './PubmatView';
import Fixes from './Fixes';
import Settings from './Settings';
import Tour,{TOUR_V} from './Tour';
import Updates,{UPDATES,LATEST} from './Updates';
import {getTheme,setTheme} from './theme';
import {buzz,Num,Av,Cycle,List,Item,Sheet} from './ui';
import {fmt,tm,dur,clock,peso,d2s,s2d,dayAt,cyc,iv,hrs,daily,sessions,shares,norm,away,fd,dayWord,notify,shrink,withFix,xr,daysLeft,cycLabel,defDue,sameSet,withOff} from './lib';
import Cam from './Cam';
import Gallery from './Gallery';
import Buys from './Buys';

// shown to the host right after a space is created: they must choose when the billing cycle starts
function CycleSetup({sp,say}){const[day,setDay]=useState(14),[busy,setBusy]=useState(false);
 const save=async()=>{setBusy(true);try{await updateDoc(doc(db,'spaces',sp.id),{cycleDay:+day,cycleSet:true});say('Cycle saved ✓')}catch(e){say('Failed: '+e.message,5000);setBusy(false)}};
 return <div className="scrim" style={{zIndex:55,alignItems:'center',padding:16}}><motion.div className="card" style={{width:'100%',maxWidth:420,margin:0}} initial={{scale:.9,opacity:0}} animate={{scale:1,opacity:1}}>
  <div style={{fontSize:34}}>🗓️</div><h3 style={{fontSize:22,margin:'4px 0 6px'}}>When does your billing cycle start?</h3>
  <p className="mut" style={{marginBottom:12}}>Hours, fixes and bills for <b>{sp.name}</b> are counted from this day of the month until the day before the next one. Most dorms use the day the bill period begins. You can change it later in Settings → Space.</p>
  <label>Cycle starts on day</label><select value={day} onChange={e=>setDay(e.target.value)}>{[...Array(28)].map((_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select>
  <p className="mut" style={{margin:'0 0 14px'}}>Current cycle: <b style={{color:'var(--ink)'}}>{cycLabel(cyc(0,+day))}</b></p>
  <button className="pri w" disabled={busy} onClick={save}>{busy?'Saving…':'Save cycle'}</button></motion.div></div>}

function SpaceForm({u,open,say}){const [n,setN]=useState(''),[c,setC]=useState(''),me={n:u.displayName||'Me',p:u.photoURL||''};
 const create=async()=>{if(!n.trim())return;const r=await addDoc(collection(db,'spaces'),{name:n.trim(),code:Math.random().toString(36).slice(2,8).toUpperCase(),ownerId:u.uid,members:[u.uid],names:{[u.uid]:me},cycleDay:14,cycleSet:false});setN('');open(r.id)};
 const join=async()=>{const q=await getDocs(query(collection(db,'spaces'),where('code','==',c.trim().toUpperCase()),limit(1)));if(q.empty)return say('No space with that code.');
  await updateDoc(q.docs[0].ref,{members:arrayUnion(u.uid),['names.'+u.uid]:me});setC('');open(q.docs[0].id)};
 return <><div className="card"><h3>Start a new space</h3><input placeholder="e.g. Room 304" value={n} onChange={e=>setN(e.target.value)}/><button className="pri w" onClick={create}>Create space</button></div>
  <div className="card"><h3>Join with a code</h3><input placeholder="6-letter code" value={c} onChange={e=>setC(e.target.value)}/><button className="w" onClick={join}>Join space</button></div></>}

export default function App(){
 const [u,setU]=useState(null),[ready,setReady]=useState(false),[loaded,setLoaded]=useState(false),[spaces,setSpaces]=useState([]),[sid,setSid]=useState(localStorage.getItem('sid'));
 const [P,setP]=useState([]),[X,setX]=useState([]),[B,setB]=useState([]),[AO,setAO]=useState([]);
 const [tab,setTab]=useState('home'),[off,setOff]=useState(0),[menu,setMenu]=useState(null),[zoom,setZoom]=useState(null),[sel,setSel]=useState(null),[toast,setToast]=useState(''),[burst,setBurst]=useState(0),[,tick]=useState(0),[hf,setHf]=useState('all'),[nt,setNt]=useState(''),[N,setN]=useState([]),[A,setA]=useState([]),[R,setR]=useState([]),[PF,setPF]=useState(null),[rv,setRv]=useState(null),[pm,setPm]=useState(null),[PFL,setPFL]=useState(false),[cam,setCam]=useState(null),[upd,setUpd]=useState(null),[PRS,setPRS]=useState({}),[CM,setCM]=useState([]),[cm,setCm]=useState(null),[ctext,setCtext]=useState(''),[vn,setVn]=useState({}),[vb,setVb]=useState(null),[vfT,setVfT]=useState(null),[bsel,setBsel]=useState(null),[selCm,setSelCm]=useState(false),[pnote,setPnote]=useState(''),[ne,setNe]=useState(null),[hideN,setHideN_]=useState(localStorage.getItem('hideNotes')==='1'),[tour,setTour]=useState(false),[BD,setBD]=useState([]),[thm,setThm_]=useState(getTheme());
 const setThm=m=>{setTheme(m);setThm_(m)};
 const PX=withOff(withFix(P,X),AO); // punches + approved time-in-only / time-out-only fixes + approved "no 8 PM auto time-in" days (as virtual away confirmations)
 const say=(m,ms=2200)=>{setToast(m);setTimeout(()=>setToast(''),ms)};
 useEffect(()=>{const t=setInterval(()=>tick(n=>n+1),1000);return()=>clearInterval(t)},[]);
 useEffect(()=>onAuthStateChanged(auth,user=>{setU(user);setReady(true)}),[]);
 useEffect(()=>{if(u&&window.Notification?.permission==='granted')enablePush(u.uid).catch(()=>{})},[u?.uid]);
 useEffect(()=>{if(!u)return;setPFL(false);return onSnapshot(doc(db,'prefs',u.uid),d=>{setPF(d.exists()?d.data():null);setPFL(true)},()=>setPFL(true))},[u?.uid]);
 useEffect(()=>{setLoaded(false);if(!u){setSpaces([]);return}
  return onSnapshot(query(collection(db,'spaces'),where('members','array-contains',u.uid)),d=>{setSpaces(d.docs.map(x=>({id:x.id,...x.data()})));setLoaded(true)})},[u?.uid]);
 const sp=spaces.find(s=>s.id===sid)||spaces[0];
 useEffect(()=>{setP([]);setX([]);setB([]);setAO([]);setN([]);setA([]);setR([]);setBD([]);setPRS({});setCM([]);if(!sp?.id)return;localStorage.setItem('sid',sp.id);const s=doc(db,'spaces',sp.id),m=d=>d.docs.map(x=>({id:x.id,...x.data()}));
  const un=[onSnapshot(query(collection(s,'punches'),orderBy('ts','desc'),limit(1500)),d=>setP(m(d))),onSnapshot(query(collection(s,'exceptions'),orderBy('createdAt','desc')),d=>setX(m(d))),onSnapshot(collection(s,'bills'),d=>setB(m(d))),onSnapshot(query(collection(s,'notes'),orderBy('createdAt','desc'),limit(300)),d=>setN(m(d))),onSnapshot(query(collection(s,'announcements'),orderBy('createdAt','desc'),limit(10)),d=>setA(m(d))),onSnapshot(sp.ownerId===u.uid?collection(s,'receipts'):query(collection(s,'receipts'),where('uid','==',u.uid)),d=>setR(m(d)),()=>{}),
   onSnapshot(collection(s,'autoOff'),d=>setAO(m(d)),()=>{}),
   onSnapshot(collection(s,'presence'),d=>setPRS(Object.fromEntries(d.docs.map(x=>[x.id,x.data()]))),()=>{}),
   onSnapshot(query(collection(s,'comments'),orderBy('ts','desc'),limit(400)),d=>setCM(m(d)),()=>{}),
   sp.ownerId===u.uid?onSnapshot(collection(s,'billDrafts'),d=>setBD(m(d)),()=>{}):()=>{}];
  return()=>un.forEach(x=>x())},[sp?.id,sp?.ownerId]);
 const open=id=>{setSid(id);setTab('home');setOff(0);setMenu(null)};

 useEffect(()=>{if(!u)return;const a=away(u.uid,PX);if(a?.open&&!localStorage.getItem('nf'+a.D)){localStorage.setItem('nf'+a.D,1);const t='Confirm you are still away before 8:00 PM or you will be timed in.';say('⏰ '+t,6000);notify('⏰ Confirm you are away',t)}});
 // guide: shown ONCE to everyone (new and existing) until they confirm; also remembered on this device
 useEffect(()=>{if(u&&PFL&&!(PF?.tourV>=TOUR_V)&&localStorage.getItem('tourV')!==String(TOUR_V))setTour(true)},[u?.uid,PFL,PF?.tourV]);
 // "What's new": shown on open to everyone who has not seen the latest update, and only after the How-To guide is finished
 useEffect(()=>{if(!u||!PFL||tour)return;const done=(PF?.tourV>=TOUR_V)||localStorage.getItem('tourV')===String(TOUR_V);if(!done)return;
  const seen=Math.max(+PF?.updV||0,+localStorage.getItem('updV')||0);if(seen<LATEST)setUpd({list:UPDATES.filter(x=>x.v>seen),review:false})},[u?.uid,PFL,PF?.updV,PF?.tourV,tour]);
 const ackUpd=()=>{localStorage.setItem('updV',LATEST);setUpd(null);if(u)setDoc(doc(db,'prefs',u.uid),{uid:u.uid,updV:LATEST,updAt:Date.now()},{merge:true}).catch(()=>{})};
 const doneTour=async()=>{localStorage.setItem('tourV',TOUR_V);localStorage.setItem('updV',LATEST);setTour(false);setTab('home');setOff(0);try{await setDoc(doc(db,'prefs',u.uid),{uid:u.uid,tourV:TOUR_V,tourAt:Date.now(),updV:LATEST},{merge:true})}catch{}};
 // reminder fallback: while the app is open, fire the reminder locally too (the server push covers a closed app)
 useEffect(()=>{if(!u||!PF||window.Notification?.permission!=='granted')return;const n=new Date(),mins=n.getHours()*60+n.getMinutes(),day=d2s(Date.now()),inside=norm(u.uid,PX).at(-1)?.type==='in';
  if(Array.isArray(PF.days)&&!PF.days.includes(n.getDay()))return;
  [['in',PF.inOn,PF.inAt,true,'🟢 Time to time in',"You're not timed in yet. Open DormMate to punch in."],['out',PF.outOn,PF.outAt,true,'🔴 Time to time out',"You're still timed in. Open DormMate to punch out."]].forEach(([k,on_,at,need,t,b])=>{
   const[h,m]=String(at||'').split(':').map(Number),d=mins-(h*60+m);if(!on_||!Number.isFinite(d)||d<0||d>=10||localStorage.getItem('rl-'+k)===day)return;
   localStorage.setItem('rl-'+k,day);if(need)notify(t,b)})});
 // opened from a "time in / time out?" notification
 useEffect(()=>{if(!u||!sp)return;const q=new URLSearchParams(location.search);if(q.get('punch')){history.replaceState(null,'',location.pathname);setTab('home');setMenu('punch')}else if(q.get('verify')){history.replaceState(null,'',location.pathname);setTab('dorm')}},[u?.uid,sp?.id]);
 // punch notes: the host can turn them off for the whole space; each person can also hide them on their own phone
 const notesOn=sp?.cfg?.notes!==false,showN=notesOn&&!hideN,setHideN=v=>{localStorage.setItem('hideNotes',v?'1':'0');setHideN_(v)};
 useEffect(()=>{if(!menu)setPnote('')},[menu]);
 const [kb,setKb]=useState(false),[locBusy,setLocBusy]=useState(false),[gal,setGal]=useState(false),[bz,setBz]=useState(false);
 useEffect(()=>{const isT=e=>e.target?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select');let t;
  const on=e=>{if(isT(e)){clearTimeout(t);setKb(true)}},off_=e=>{if(isT(e)){clearTimeout(t);t=setTimeout(()=>setKb(false),120)}};
  addEventListener('focusin',on);addEventListener('focusout',off_);return()=>{removeEventListener('focusin',on);removeEventListener('focusout',off_);clearTimeout(t)}},[]);
 const orbs=<><div className="orb o1"/><div className="orb o2"/></>;
 if(!ready||(u&&!loaded))return <div className="login"><motion.div animate={{rotate:360}} transition={{repeat:Infinity,duration:1.4,ease:'linear'}} className="logo" style={{margin:'auto'}}><i/></motion.div></div>;
 if(!u)return <main>{orbs}<div className="login">
  <motion.div className="logo" initial={{scale:.4,rotate:-30,opacity:0}} animate={{scale:1,rotate:0,opacity:1}} transition={{type:'spring',stiffness:200}}><i/>DormMate</motion.div>
  <motion.h1 initial={{y:30,opacity:0}} animate={{y:0,opacity:1}} transition={{delay:.2}}>Who's home?<br/>Who owes?</motion.h1>
  <p className="mut">Punch in and out, fix missed days, and split the bills by who was actually there.</p>
  <motion.button whileTap={{scale:.95}} className="pri w" onClick={()=>signInWithPopup(auth,gp).catch(e=>say(e.message))}>Continue with Google</motion.button></div>{toast&&<div className="toast">{toast}</div>}</main>;
 const updEl=upd&&!tour&&<Updates list={upd.list} review={upd.review} owner={sp?.ownerId===u?.uid} onClose={upd.review?()=>setUpd(null):ackUpd}/>;
 const tourEl=tour&&<Tour owner={sp?.ownerId===u.uid} setTab={t=>{setTab(t);setOff(0)}} onDone={doneTour} onLater={()=>{setTour(false);setTab('home')}}/>;
 if(!sp)return <main>{orbs}<header><div className="logo"><i/>DormMate</div><button className="sm" onClick={()=>signOut(auth)}>Sign out</button></header><SpaceForm u={u} open={open} say={say}/>{tourEl}{updEl}{toast&&<div className="toast">{toast}</div>}</main>;

 const me={n:u.displayName||'Me',p:u.photoURL||''},owner=sp.ownerId===u.uid,cd=sp.cycleDay||14,r=cyc(off,cd);
 const members=sp.members.map(id=>({id,...(sp.names?.[id]||{n:'Member'})})),nm=id=>members.find(m=>m.id===id)?.n;
 const last=id=>norm(id,PX).at(-1),mine=last(u.uid),on=mine?.type==='in',pend=(owner?new Set(X.filter(x=>x.status==='pending').map(x=>x.batch||x.id)).size:0)+new Set(X.filter(x=>x.status==='suggested'&&x.uid===u.uid).map(x=>x.batch||x.id)).size;
 const stay=(id,a,b)=>({h:hrs(id,PX,X,[a,b]),d:daily(iv(id,PX,X,[a,b]),[a,b]).filter(x=>x>=1).length}),   // Shared buys: hours and days at home in a period
  pendOff=owner?AO.filter(x=>x.status==='pending').length:0,
  H=id=>hrs(id,PX,X,r),col=n=>collection(db,'spaces',sp.id,n),th=s=><img className="thumb" src={s} onClick={()=>setZoom(s)}/>;
 const proof=p=>p?.fix?<span className="tag t-approved">fix</span>:p?.wifi?<span className="tag t-approved">{p.by?'by host':'📶 Wi-Fi'}</span>:p?.auto?<span className="tag t-pending">auto</span>:p?.photo?th(p.photo):p?.loc?<a className="btn sm" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${p.loc.lat},${p.loc.lng}`}>📍 Map</a>:null;

 async function save(pr,type){type=type||(on?'out':'in');const pref=await addDoc(col('punches'),{uid:u.uid,type,ts:Date.now(),...pr,...(notesOn&&pnote.trim()?{note:pnote.trim().slice(0,140)}:{})});setMenu(null);buzz();ping({sid:sp.id,kind:'punch',id:pref.id});   // time in, time out AND "still away" confirmations notify the dorm
  if(type==='away')return say('Confirmed ✓ Next check is tomorrow 7:30–8:00 PM');setBurst(b=>b+1);
  if(type==='in')return say('Timed in ✓');const m=`Auto time-in ${dayWord(fd(Date.now()))} at 8:00 PM. Confirm from 7:30 PM to stay out.`;say('Timed out ✓\n'+m,6000);notify('Timed out ✓',m)}
 // notices, announcements and comments are only visible in the billing cycle they were posted in
 const inCyc=t=>t>=r[0]&&t<r[1],AV=A.filter(a=>inCyc(a.createdAt)),NV=N.filter(n=>inCyc(n.createdAt)),CMv=CM.filter(c=>inCyc(c.ts));
 const togSel=k=>setBsel(bsel.includes(k)?bsel.filter(x=>x!==k):[...bsel,k]);
 const bulkDel=async items=>{if(!items.length)return;if(!confirm(`Delete ${items.length} item${items.length>1?'s':''} permanently for everyone? This cannot be undone.`))return;
  try{for(let i=0;i<items.length;i+=400){const bt=writeBatch(db);items.slice(i,i+400).forEach(([c,id])=>bt.delete(doc(db,'spaces',sp.id,c,id)));await bt.commit()}buzz();setBsel(null);setSelCm(false);say(`${items.length} deleted ✓`)}catch(e){say('Delete failed: '+e.message,5000)}};
 const cnt=id=>CMv.filter(c=>c.pid===id).length,openCmt=p=>{setCm({id:p.id,uid:p.uid,type:p.type,ts:p.ts,note:p.note});setCtext('');setMenu('cmt')};
 const sendCmt=async()=>{const t=ctext.trim();if(!t||!cm)return;try{const r=await addDoc(col('comments'),{pid:cm.id,puid:cm.uid,ptype:cm.type,uid:u.uid,text:t.slice(0,200),ts:Date.now()});setCtext('');buzz();ping({sid:sp.id,kind:'comment',id:r.id})}catch(e){say('Failed: '+e.message+' (publish the latest firestore.rules)',6000)}};
 const hostAct=async(target,action,when,text)=>{setVb(target);try{const j=await hostact({sid:sp.id,action,target,when,text});say(action==='timeout'?(j.already?'Already timed out':`${nm(target)} was timed out ✓ and notified`):action==='remind'?(j.devices>0?'Reminder sent ✓':'Sent, but they have no registered phone'):'Done ✓',5000);setVn(v=>({...v,[target]:''}));setMenu(null)}catch(e){say(e.message,5000)}finally{setVb(null)}};
 const remindAll=async list=>{setVb('all');try{await Promise.all(list.map(v=>hostact({sid:sp.id,action:'remind',target:v.uid,text:'Forgot to time out? Please time out if you are no longer in the dorm.'})));say(`Reminder sent to ${list.length} member${list.length>1?'s':''} ✓`,4500)}catch(e){say(e.message,5000)}finally{setVb(null)}};
 const saveNote=async clear=>{try{await updateDoc(doc(db,'spaces',sp.id,'punches',ne.id),{note:clear===true||!ne.text.trim()?deleteField():ne.text.trim().slice(0,140),noteAt:Date.now()});setMenu(null);setNe(null);say(clear===true?'Note removed':'Note saved ✓')}catch(e){say('Failed: '+e.message+' (publish the latest firestore.rules)',6000)}};
 const photo=async(fl,t)=>fl&&save({photo:await shrink(fl,true)},t);   // phone-camera-app fallback: assume front camera, so mirror it too
 // SEND MY LOCATION: tries GPS first, then a looser/faster fix, and says exactly what went wrong (blocked / no signal / timeout)
 const loc=t=>{if(!navigator.geolocation)return say('This browser cannot share location. Use a picture instead.',5000);if(locBusy)return;setLocBusy(true);
  const fin=()=>setLocBusy(false),
   good=p=>{fin();save({loc:{lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)}},t)},
   bad=e=>{fin();say(e?.code===1?'Location is blocked for DormMate. Allow location in your phone settings (or the site settings in your browser), or use a picture.':e?.code===3?'Could not get your location in time. Go near a window, make sure GPS is on, and try again.':'Your phone could not find your location. Turn on GPS and try again, or use a picture.',7000)};
  navigator.geolocation.getCurrentPosition(good,e=>e?.code===1?bad(e):navigator.geolocation.getCurrentPosition(good,bad,{enableHighAccuracy:false,timeout:15000,maximumAge:120000}),{enableHighAccuracy:true,timeout:12000,maximumAge:0})};
 async function leave(s){const rest=s.members.filter(m=>m!==u.uid),ref=doc(db,'spaces',s.id);if(!rest.length)return wipe(s.id);
  const up={members:arrayRemove(u.uid),['names.'+u.uid]:deleteField()};if(s.ownerId===u.uid)up.ownerId=rest[0];return updateDoc(ref,up)}
 const switchAcc=async()=>{await signOut(auth);signInWithPopup(auth,gp).catch(e=>say(e.message))};
 async function delAcc(){if(!confirm('Delete your account? You will leave all spaces. Your past hours stay in the group records.'))return;
  try{await Promise.all(spaces.map(leave));try{await deleteUser(auth.currentUser)}catch{await reauthenticateWithPopup(auth.currentUser,gp);await deleteUser(auth.currentUser)}}catch(e){say(e.message)}}

 async function delSpace(){if(!confirm(`Delete "${sp.name}" for everyone? All punches, fixes, bills and notes will be removed.`))return;
  if(prompt(`Final check. Type the space name exactly to delete it forever:\n${sp.name}`)!==sp.name)return say('Name did not match. Nothing was deleted.');
  try{await wipe(sp.id);setMenu(null);setSid(null);say('Space and all its data deleted')}catch(e){say('Delete failed: '+e.message+' Publish the latest firestore.rules.',6000)}}
 const askNotif=async()=>{
  if(!window.Notification||!('serviceWorker' in navigator))return say('Not supported here. On iPhone, add the app to your Home Screen first, then open it from the icon.',6000);
  if(await Notification.requestPermission()!=='granted')return say('Reminders blocked. Allow notifications in your phone settings.',5000);
  try{await enablePush(u.uid);await notify('DormMate reminders are on 🔔','You will get a reminder at 7:30 PM, even when the app is closed.');say('Reminders on ✓',4000)}
  catch(e){say('Could not turn on push: '+e.message,6000)}};
 async function wipe(id){await updateDoc(doc(db,'spaces',id),{wipe:true});   // once set it cannot be undone; only now may pictures/locations be removed
  for(const c of ['punches','exceptions','bills','billDrafts','buys','buyDrafts','buyAlerts','autoOff','comments','presence','notes','announcements','receipts']){const q=await getDocs(collection(db,'spaces',id,c));for(let i=0;i<q.docs.length;i+=40)await Promise.all(q.docs.slice(i,i+40).map(d=>deleteDoc(d.ref)))}await deleteDoc(doc(db,'spaces',id))}
 const post=async()=>{if(!nt.trim())return;const nr=await addDoc(col('notes'),{uid:u.uid,text:nt.trim(),createdAt:Date.now()});setNt('');ping({sid:sp.id,kind:'note',id:nr.id})};
 const delItem=async(c,id)=>{if(!confirm('Delete this permanently for everyone?'))return;try{await deleteDoc(doc(db,'spaces',sp.id,c,id));buzz();say('Deleted')}catch(e){say('Delete failed: '+e.message,5000)}};
 const dlR=async list=>{try{const{downloadReceipts}=await import('./receipt');await downloadReceipts(list.map(x=>({...x,paid:!!B.find(z=>z.id===x.cyc)?.paid?.[x.uid]})))}catch(e){say('Could not make the PDF: '+e.message,5000)}};
 const pubmat=list=>setPm(list.map(x=>({...x,paid:!!B.find(z=>z.id===x.cyc)?.paid?.[x.uid],p:members.find(m=>m.id===x.uid)?.p||''})));   // p = the same profile photo the app shows (Av)
 const aw=!on&&away(u.uid,PX),awayCard=aw&&<Item data-tour="away"><h3>Auto time-in {dayWord(aw.D)} at 8:00 PM</h3><p className="mut" style={{marginBottom:12}}>Still not in the dorm? Confirm between 7:30 and 8:00 PM with a picture or your location. If you don't, you're timed in automatically.</p>
  <button className={`w ${aw.open?'pri':''}`} disabled={!aw.open} onClick={()=>setMenu('away')}>{aw.open?"📍 I'm still away":'Opens at 7:30 PM'}</button></Item>;
 const Home=()=>{const ms=members.map(m=>({...m,h:H(m.id)})).sort((a,b)=>b.h-a.h),mx=Math.max(1,...ms.map(m=>m.h)),h=H(u.uid),home=members.filter(m=>last(m.id)?.type==='in').length;
  return <List>
  <Item className="card hero" data-tour="hours"><Cycle off={off} set={setOff} d={cd}/><div className="chip"><span className="dot on" style={{margin:0}}/>{home} of {members.length} home</div>
   <div className="big"><Num v={Math.floor(h)} d={0}/><small>h {Math.round(h%1*60)}m</small></div><p className="mut">your total this cycle</p>
   {off===0&&<div className="stage" data-tour="punch"><div className={`ring ${on?'in':''}`}/>
    <motion.button whileTap={{scale:.92}} className={`punch ${on?'in':''}`} onClick={()=>{buzz();setMenu('punch')}}>{on?'Time out':'Time in'}<small>{on?clock(Date.now()-mine.ts):'tap to start'}</small></motion.button>
    {burst>0&&<div className="burst" key={burst}>{[...Array(14)].map((_,i)=><span key={i} style={{'--x':Math.cos(i*.45)*130+'px','--y':Math.sin(i*.45)*130+'px','--c':['#ffc24b','#8c91ff','#5be3a8','#ff6b8b'][i%4]}}/>)}</div>}</div>}</Item>
  {off===0&&awayCard}
  <Item data-tour="board"><h3>Cycle leaderboard</h3>{ms.map((m,i)=><div key={m.id} style={{marginTop:12}}><div className="row sp"><span>{i?'':'👑 '}{m.n}</span><b>{dur(m.h)}</b></div><div className="bar"><motion.b initial={{width:0}} animate={{width:m.h/mx*100+'%'}} transition={{duration:.9,delay:.1*i}}/></div></div>)}</Item></List>};

 const grace=+sp.cfg?.wifiGrace||5,VF=owner?Object.values(PRS).filter(p=>p.pending&&p.outAt&&members.some(m=>m.id===p.uid)&&last(p.uid)?.type==='in'&&last(p.uid).ts<=p.outAt&&(p.escalatedAt||Date.now()-p.outAt>=grace*6e4)):[];
 const PRE=[['Still in the dorm?','Are you still in the dorm? Please time out if you left.'],['Open the app','Please open DormMate when you can.'],['Forgot to time out?','Forgot to time out? Please do it now.']];
 const Dorm=()=><List><h2 style={{margin:'6px 0 12px'}}>Who's home</h2>
  {VF.length>0&&<Item className="card draft" data-tour="verify"><h3>📴 {VF.length} {VF.length>1?'members':'member'} left the Wi-Fi and {VF.length>1?'are':'is'} still timed in</h3>
   <p className="mut" style={{marginBottom:10}}>Tap a name to choose what to do: time them out, send a reminder, or confirm they are still home.</p>
   {VF.map(v=>{const mb=members.find(x=>x.id===v.uid);return <button key={v.uid} className="vf-row" onClick={()=>{setVfT(v.uid);setMenu('vf')}}>{mb&&<Av m={mb}/>}<span style={{flex:1}}><b>{nm(v.uid)}</b><span className="mut" style={{display:'block'}}>Left at {tm(v.outAt)} · {Math.round((Date.now()-v.outAt)/6e4)} min ago</span></span><span>›</span></button>})}
   <button className="pri w" disabled={!!vb} onClick={()=>remindAll(VF)}>🔔 Remind {VF.length>1?`all ${VF.length}`:'them'} to time out</button></Item>}
  {members.map(m=>{const l=last(m.id),pr=PRS[m.id],i=l?.type==='in',al=!i&&l?PX.filter(p=>p.uid===m.id&&p.type==='away'&&p.ts>l.ts&&(!p.off||p.ts<Date.now()+864e5)).sort((a,b)=>b.ts-a.ts)[0]:null;
  return <Item key={m.id} className="card row" data-tour={m.id===members[0].id?'dorm':undefined}><Av m={m}/><div style={{flex:1}}><b>{m.n}</b>{m.id===sp.ownerId&&<span className="mut"> · host</span>}
   <div className="mut"><span className={`dot ${i?'on':''}`}/>{l?`${i?'In for '+dur((Date.now()-l.ts)/36e5):'Out'} · ${fmt(l.ts)}`:'No punches yet'}{l?.auto&&i?' · auto time-in (did not confirm)':''}{i&&pr?.pending?<span className="tag t-pending" style={{marginLeft:6}}>📴 left Wi-Fi {tm(pr.outAt)}</span>:i&&pr?.state==='in'?<span className="tag t-approved" style={{marginLeft:6}}>📶 on Wi-Fi</span>:null}</div>
   {al&&<div className="awayline">📍 {al.off?'Auto time-in is off tonight (approved by the host)':'Confirmed still away · '+fmt(al.ts)}</div>}{showN&&l?.note&&<div className="pnote">💬 {l.note}</div>}{showN&&al?.note&&<div className="pnote">💬 {al.note}</div>}{showN&&l?.id&&!l.fix&&<button className="sm" style={{marginTop:6}} onClick={()=>openCmt(l)}>💬 {cnt(l.id)||'Comment'}</button>}</div>{al&&proof(al)}{proof(l)}
   {owner&&m.id!==u.uid&&<button className="sm" onClick={()=>confirm(`Remove ${m.n} from this space?`)&&updateDoc(doc(db,'spaces',sp.id),{members:arrayRemove(m.id),['names.'+m.id]:deleteField()})}>✕</button>}</Item>})}
  <Item><div className="row sp"><div><h3 style={{margin:0}}>🖼 Gallery</h3><span className="mut">Every picture and location, kept for good</span></div><button className="sm pri" onClick={()=>setGal(true)}>Open</button></div></Item>
  {owner&&<Item><p className="mut">⚙️ Cycle day, invite code, members and the host tools (send a message to everyone) are now in the <b style={{color:'var(--ink)'}}>Settings</b> tab.</p></Item>}
  <Item><div className="mut" style={{marginBottom:6}}>Notices and comments only show in the billing cycle they were posted in.</div><Cycle off={off} set={setOff} d={cd}/></Item>
  {AV.length>0&&<Item><h3>Announcements</h3>{AV.map(a=><div key={a.id} className="nrow">{bsel&&<input type="checkbox" checked={bsel.includes('announcements/'+a.id)} onChange={()=>togSel('announcements/'+a.id)}/>}<div className="nbody"><span className="mut">{fmt(a.createdAt)}</span><p>📣 {a.text}</p></div>{owner&&!bsel&&<button className="sm" aria-label="Delete" onClick={()=>delItem('announcements',a.id)}>✕</button>}</div>)}</Item>}
  <Item data-tour="notes"><div className="row sp"><h3 style={{margin:0}}>Notice board</h3>{owner&&AV.length+NV.length+CMv.length>0&&<button className="sm" onClick={()=>{setBsel(bsel?null:[]);setSelCm(false)}}>{bsel?'Done':'☑ Select'}</button>}</div>
   {owner&&bsel&&(()=>{const all=[...AV.map(a=>'announcements/'+a.id),...NV.map(n=>'notes/'+n.id)],nSel=bsel.length+(selCm?CMv.length:0);return <div className="bulkbar">
    <div className="bulkbtns"><button className="sm" onClick={()=>{setBsel(all);setSelCm(CMv.length>0)}}>Select all</button><button className="sm" onClick={()=>{setBsel([]);setSelCm(false)}}>Clear</button><button className="sm no" disabled={!nSel} onClick={()=>bulkDel([...bsel.map(k=>k.split('/')),...(selCm?CMv.map(c=>['comments',c.id]):[])])}>🗑 Delete {nSel||''}</button></div>
    {CMv.length>0&&<label className="chk" style={{marginTop:10}}><input type="checkbox" checked={selCm} onChange={e=>setSelCm(e.target.checked)}/>Also all {CMv.length} comment{CMv.length>1?'s':''} in this cycle</label>}</div>})()}
   <div className="row"><input style={{margin:0}} placeholder={off===0?'Post a note for everyone…':'Switch to the current cycle to post'} disabled={off!==0} value={nt} onChange={e=>setNt(e.target.value)}/><button className="pri sm" disabled={off!==0} onClick={post}>Post</button></div>
   {NV.map(n=><div key={n.id} className="nrow">{bsel&&<input type="checkbox" checked={bsel.includes('notes/'+n.id)} onChange={()=>togSel('notes/'+n.id)}/>}<div className="nbody"><b>{nm(n.uid)}</b> <span className="mut">{fmt(n.createdAt)}</span><p>{n.text}</p></div>{(owner||n.uid===u.uid)&&!bsel&&<button className="sm" aria-label="Delete" onClick={()=>delItem('notes',n.id)}>✕</button>}</div>)}{!NV.length&&<p className="mut" style={{marginTop:10}}>No notes in this cycle.</p>}</Item></List>;

 const History=()=>{const w0=hf==='all'?members:members.filter(m=>m.id===hf),who=w0.length?w0:members,dds=who.map(m=>daily(iv(m.id,PX,X,r),r)),avg=hf==='all',dd=dds[0].map((_,i)=>dds.reduce((t,d)=>t+d[i],0)/(avg?dds.length:1)),mx=Math.max(1,...dd),S=who.flatMap(m=>sessions(m.id,PX,X,r)).sort((x,y)=>y.a-x.a);
  return <List><Cycle off={off} set={setOff} d={cd}/>
  <button className="w" style={{marginBottom:12}} onClick={()=>setGal(true)}>🖼 Open gallery (all pictures & locations)</button>
  <div className="fchips" data-tour="hist">{[{id:'all',n:'Everyone'},...members].map(m=><button key={m.id} className={`fchip ${hf===m.id?'on':''}`} onClick={()=>setHf(m.id)}>{m.n.split(' ')[0]}</button>)}</div>
  <Item data-tour="chart"><div className="row sp"><h3 style={{margin:0}}>{avg?'Average hours per day':'Hours per day'}</h3><span className="mut">{sel!=null&&dd[sel]!=null?`${dayAt(r[0],sel).toLocaleDateString([],{month:'short',day:'numeric'})}: ${dur(dd[sel])}`:'tap a bar'}</span></div>
   <div className="chart">{dd.map((v,i)=><div key={i} className="col" onClick={()=>setSel(i)}><motion.div className={`b ${sel===i?'sel':''}`} initial={{height:0}} animate={{height:Math.max(3,v/mx*100)+'%'}} transition={{delay:i*.015}}/><span>{i%5===0?dayAt(r[0],i).getDate():''}</span></div>)}</div>
   <p className="mut" style={{marginTop:8}}>{avg?`Average per member (${dds.length})`:nm(hf)+"'s total"}: <b style={{color:'var(--ink)'}}>{dur(dd.reduce((a,c)=>a+c,0))}</b></p></Item>
  <h3 data-tour="sess" style={{margin:'16px 0 10px'}}>Time logged</h3>
  {S.map((s,i)=><Item key={i}><div className="row sp"><div><b>{nm(s.uid)}</b><div className="mut">{new Date(s.a).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})} · {tm(s.a)} → {s.live?'now':tm(s.b)}{s.fix||s.ip?.fix||s.op?.fix?' · approved fix':''}</div>
   {(s.before||s.after)&&<div className="mut">{s.before?'↩ started last cycle':'continues next cycle ↪'}</div>}</div><b style={{color:'var(--lamp)'}}>{dur((s.cb-s.ca)/36e5)}</b></div>{(s.ip||s.op)&&<div className="row" style={{marginTop:10}}>{proof(s.ip)}{proof(s.op)}</div>}
   {showN&&[['ip','in'],['op','out']].map(([k,t])=>{const p=s[k];if(!p||!p.id||p.fix)return null;const mine=p.uid===u.uid,n=cnt(p.id);
    return <div key={k} className="pnote row sp"><span>{t==='in'?'🟢':'🔴'} {p.note?`“${p.note}”`:<span className="mut">{t==='in'?'Time in':'Time out'}</span>}</span><span className="row" style={{gap:6}}><button className="sm" onClick={()=>openCmt(p)}>💬 {n||''}</button>{mine&&<button className="sm" onClick={()=>{setNe({id:p.id,type:t,ts:p.ts,text:p.note||'',had:!!p.note});setMenu('note')}}>{p.note?'✏️':'＋ Note'}</button>}</span></div>})}</Item>)}
  {!S.length&&<Item><span className="mut">No time logged this cycle.</span></Item>}</List>};

 const Bills=()=>{const key=String(r[0]),pub=B.find(x=>x.id===key)||{},dr=owner?BD.find(x=>x.id===key):null,b=dr?{...pub,...dr}:pub,isDraft=!!dr,ps=b.ps??r[0],pe=b.pe??r[1]-864e5,rg=[ps,pe+864e5],days=Math.max(1,Math.round((rg[1]-rg[0])/864e5)),rangeH=days*24;
  const dc=sp.cfg||{},cfg=b.final?(b.finalCfg||{pct:b.pct??25,fixed:b.fixed||[]}):{pct:b.pct??dc.basePct??25,fixed:b.fixed??dc.fixedIds??[]},fx=cfg.fixed.filter(id=>members.some(m=>m.id===id)),nf=fx.length;
  const useDays=!!b.useDays,raw=members.map(m=>hrs(m.id,PX,X,rg)),T0=raw.reduce((t,x)=>t+x,0),fh=h=>useDays?`${+(h/24).toFixed(2)} day${Math.abs(h/24-1)<1e-9?'':'s'}`:dur(h),hm=members.map((m,i)=>({...m,h:b.final?.[m.id]??(useDays?(+b.mdays?.[m.id]||0)*24:raw[i])})),T=hm.reduce((t,m)=>t+m.h,0),ids=hm.map(m=>m.id),hh=hm.map(m=>m.h);
  const E=shares(b.elec||0,ids,hh,fx,cfg.pct),W=shares(b.water||0,ids,hh,fx,cfg.pct),tot=(b.elec||0)+(b.water||0),bref=doc(db,'spaces',sp.id,'bills',key),dref=doc(db,'spaces',sp.id,'billDrafts',key);
  const dfDue=defDue(pe,dc.dueDay),dueTs=b.due??dfDue,left=daysLeft(dueTs),overdue=left<0;
  const pool=E.rest+W.rest,rate=T>0?pool/T:0,RC=R.filter(x=>x.cyc===key),myRc=RC.find(x=>x.uid===u.uid);
  const npend=X.filter(x=>x.status==='pending'&&(([a,z])=>a<rg[1]&&z>=rg[0])(xr(x))).length,live=!b.final&&members.some(m=>last(m.id)?.type==='in');
  const submit=async ev=>{ev.preventDefault();const g=new FormData(ev.target),pv=g.get('p'),nd=g.get('d')?s2d(g.get('d')):null;
   // only values that DIFFER from the Settings defaults are stored as custom, so changing a default in Settings reaches every bill that did not override it
   const dpc=dc.basePct??25,npc=pv===''||pv==null?dpc:Math.min(100,Math.max(0,+pv||0)),nfx=g.getAll('f'),dueCustom=!!nd&&d2s(nd)!==d2s(dfDue),cfgCustom=npc!==dpc||!sameSet(nfx,dc.fixedIds||[]);
   const nps=s2d(g.get('s')),npe=s2d(g.get('x')),nDays=Math.max(1,Math.round((npe+864e5-nps)/864e5)),ud=g.has('ud'),md=Object.fromEntries(members.map(m=>[m.id,Math.min(nDays,Math.max(0,+g.get('md_'+m.id)||0))]));
   const nb={elec:+g.get('e')||0,water:+g.get('w')||0,ps:nps,pe:npe,pct:cfgCustom?npc:null,fixed:cfgCustom?nfx:null,cfgCustom,due:dueCustom?nd:null,dueCustom,useDays:ud,mdays:md};
   try{await setDoc(dref,{...nb,savedAt:Date.now()});say('Draft saved. Check it, then send it to your dormmates.',4000);buzz()}catch(e){say('Failed: '+e.message+' (publish the latest firestore.rules)',6000)}};
  const sendBills=async()=>{if(!dr)return;if(!(dr.elec||dr.water))return say('Enter an amount first.');if(!confirm('Send these bills to all dormmates? They will see their share right away.'))return;
   try{const nul=v=>v==null?deleteField():v;   // the deadline is always saved on the sent bill so due-date reminders work
    await setDoc(bref,{elec:dr.elec||0,water:dr.water||0,ps:dr.ps,pe:dr.pe,pct:nul(dr.pct),fixed:nul(dr.fixed),cfgCustom:!!dr.cfgCustom,due:dr.due??defDue(dr.pe,dc.dueDay),dueCustom:!!dr.dueCustom,useDays:!!dr.useDays,mdays:dr.useDays?(dr.mdays||{}):deleteField(),sentAt:Date.now()},{merge:true});await deleteDoc(dref);ping({sid:sp.id,kind:'bills',id:key});buzz();say('Bills sent to your dormmates 📨',4000)}catch(e){say('Failed: '+e.message,6000)}};
  const discard=()=>confirm('Discard this draft? The last sent bills (if any) stay as they were.')&&deleteDoc(dref).then(()=>say('Draft discarded'));
  const csv=()=>{const rows=[['Name',useDays?'Days':'Hours','Share %','Fixed group','Base','Usage','Electric','Water','Total','Paid'],...hm.map((m,i)=>{const a=E.amounts[i],w=W.amounts[i];return[m.n,(useDays?m.h/24:m.h).toFixed(2),(T?m.h/T*100:100/hm.length).toFixed(1),fx.includes(m.id)?'yes':'no',(a.base+w.base).toFixed(2),(a.use+w.use).toFixed(2),a.total.toFixed(2),w.total.toFixed(2),(a.total+w.total).toFixed(2),b.paid?.[m.id]?'yes':'no']})],a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([rows.map(x=>x.map(c=>`"${c}"`).join(',')).join('\n')],{type:'text/csv'}));a.download=`dormmates-bills-${d2s(ps)}.csv`;a.click()};
  const finalize=async()=>{if(isDraft)return say('Send or discard the draft first.');if(b.final){if(!confirm('Reopen this cycle? Receipts already created for it will be deleted.'))return;await Promise.all(RC.map(x=>deleteDoc(doc(db,'spaces',sp.id,'receipts',x.id))));
    return setDoc(bref,{final:deleteField(),finalCfg:deleteField(),finalAt:deleteField(),receiptsAt:deleteField()},{merge:true})}
   await setDoc(bref,{final:Object.fromEntries(hm.map(m=>[m.id,m.h])),finalCfg:{pct:cfg.pct,fixed:fx},finalAt:Date.now()},{merge:true});ping({sid:sp.id,kind:'final',id:key});say('Finalized 🔒 Now you can send receipts')};
  const makeReceipts=async()=>{try{say('Creating receipts…');const bt=writeBatch(db),now=Date.now();
   hm.forEach((m,i)=>{const a=E.amounts[i],w=W.amounts[i];bt.set(doc(db,'spaces',sp.id,'receipts',`${key}_${m.id}`),{uid:m.id,name:m.n,cyc:key,space:sp.name,host:nm(sp.ownerId),ps,pe,days,hours:+m.h.toFixed(4),totalHours:+T.toFixed(4),useDays,elec:b.elec||0,water:b.water||0,pct:cfg.pct,nFixed:nf,inFixed:fx.includes(m.id),
     eBase:a.base,eUse:a.use,wBase:w.base,wUse:w.use,poolEBase:E.base,poolEUse:E.rest,poolWBase:W.base,poolWUse:W.rest,total:+(a.total+w.total).toFixed(2),daily:useDays?[]:daily(iv(m.id,PX,X,rg),rg).map(v=>+v.toFixed(2)),due:dueTs,issuedAt:now})});
   bt.update(bref,{receiptsAt:now});await bt.commit();ping({sid:sp.id,kind:'receipts',id:key});buzz();say('Receipts sent to every member 🧾',4000)}catch(e){say('Failed: '+e.message,6000)}};
  const dl=dlR,view=(list,i=0)=>setRv({list,i});
  const nudge=()=>{ping({sid:sp.id,kind:'remindunpaid',id:key});say('Reminder sent to unpaid members 🔔')};
  return <List><Cycle off={off} set={setOff} d={cd}/>
   <Item className="card hero" data-tour="bills"><span className="mut">Pay by {dayAt(dueTs,0).toLocaleDateString([],{month:'long',day:'numeric'})}{owner&&!b.dueCustom?' · default from Settings':''}</span><div className="big">{overdue?<>Overdue<small> {-left} day{left===-1?'':'s'}</small></>:left===0?'Due today':<><Num v={left} d={0}/><small> day{left===1?'':'s'} left</small></>}</div>
    <p className="mut">{days} days · {d2s(ps)} to {d2s(pe)}{tot?` · ${peso(tot/days)} per day`:''}{b.final?' · 🔒 finalized':''}</p></Item>
   {owner&&!b.final&&T0===0&&!useDays&&<div className="warn">No hours were recorded for this period, so the bill would be split equally. To split it by how many days each person was in the dorm, tick “Calculate by days” in the form below and enter their days.</div>}
   {npend>0&&!b.final&&<div className="warn">{npend} fix request{npend>1?'s':''} still pending in this period. Totals will change once approved.</div>}
   {live&&tot>0&&<div className="warn">Someone is still timed in, so their hours keep counting until they time out. Finalize after everyone is out.</div>}
   {owner&&isDraft&&<Item className="card draft"><h3>📝 Draft · not sent yet</h3><p className="mut" style={{marginBottom:12}}>Only you can see this. Check the hours and amounts below. When they look right, send the bills to your dormmates.{pub.sentAt?' The last version you sent stays visible to them until you send this one.':''}</p>
    <button className="pri w" style={{marginBottom:8}} onClick={sendBills}>📨 Send to dormmates</button><button className="w" onClick={discard}>Discard draft</button></Item>}
   {owner&&!isDraft&&tot>0&&<p className="mut" style={{margin:'0 4px 12px'}}>✅ Sent to dormmates{b.sentAt?' · '+fmt(b.sentAt):''}</p>}
   {tot>0&&<Item data-tour="how"><h3>How shares are computed</h3>
    <div className="row sp"><span className="mut">Period</span><b>{days} days · {rangeH}h</b></div>
    <div className="row sp" style={{marginTop:6}}><span className="mut">{useDays?'Days in the dorm (everyone, added up)':'Hours in the dorm (everyone)'}</span><b>{fh(T)}</b></div>
    {nf?<><div className="row sp" style={{marginTop:10}}><span className="mut">① Base pool · {cfg.pct}%</span><b>{peso(E.base+W.base)}</b></div>
     <p className="mut" style={{margin:'2px 0 0'}}>Split equally among {nf} fixed member{nf>1?'s':''} → {peso((E.base+W.base)/nf)} each</p>
     <div className="row sp" style={{marginTop:10}}><span className="mut">② Usage pool · {100-cfg.pct}%</span><b>{peso(pool)}</b></div>
     <p className="mut" style={{margin:'2px 0 0'}}>Split by hours among everyone → {T?peso(useDays?rate*24:rate)+(useDays?' per day':' per hour'):'equal split (nothing logged yet)'}</p></>
    :<><div className="row sp" style={{marginTop:6}}><span className="mut">{useDays?'Rate per dorm day':'Rate per dorm hour'}</span><b>{T?peso(useDays?rate*24:rate):'–'}</b></div>
     <p className="mut" style={{marginTop:10}}>No fixed members selected, so 100% of the bill is split by actual hours. Each person pays the rate × their {useDays?'days':'hours'}.</p></>}</Item>}
   {owner&&(b.final?<Item><span className="mut">🔒 This cycle is finalized. Reopen it to change amounts, dates or the fixed group.</span></Item>
    :<Item data-tour="billform"><h3>Calculate this period's bills</h3><form key={key+tot+ps+pe+(b.due||'')+(b.pct??'')+fx.join()+useDays+(dr?.savedAt||'')} onSubmit={submit}><label>Electric bill (₱)</label><input name="e" type="number" step="any" inputMode="decimal" defaultValue={b.elec||''}/><label>Water bill (₱)</label><input name="w" type="number" step="any" inputMode="decimal" defaultValue={b.water||''}/>
    <label>Period starts</label><input name="s" type="date" defaultValue={d2s(ps)} required/><label>Period ends</label><input name="x" type="date" defaultValue={d2s(pe)} required/>
    <label>Payment deadline</label><input name="d" type="date" defaultValue={d2s(dueTs)}/><p className="mut" style={{margin:'-6px 0 10px'}}>{b.dueCustom?'Custom deadline for this bill.':`Default from Settings (the ${dc.dueDay||5}th). Leave it to follow the default, or pick another date for this bill only.`}</p>
    <label>Base contribution (% of each bill, split equally)</label><input name="p" type="number" min="0" max="100" step="any" inputMode="decimal" defaultValue={cfg.pct}/>
    <label>Who pays the base contribution?</label>{members.map(m=><label key={m.id} className="chk"><input type="checkbox" name="f" value={m.id} defaultChecked={fx.includes(m.id)}/>{m.n}</label>)}
    <p className="mut" style={{margin:'4px 0 12px'}}>Leave everyone unchecked to split the whole bill by actual hours.</p>
    <div className="note" style={{margin:'6px 0 12px'}}><label className="chk" style={{padding:0}}><input type="checkbox" name="ud" defaultChecked={b.useDays??T0===0}/>Calculate by days in the dorm instead of hours</label>
     <p className="mut" style={{margin:'4px 0 8px'}}>Use this for a period that already passed with no punches. Enter how many of the {days} days each person was in the dorm.</p>
     {members.map(m=><div key={m.id} className="row sp" style={{marginBottom:6}}><span>{m.n}</span><input name={'md_'+m.id} type="number" min="0" max={days} step="any" inputMode="decimal" placeholder="days" defaultValue={b.mdays?.[m.id]??''} style={{width:90,margin:0}}/></div>)}</div><p className="mut" style={{margin:'0 0 10px'}}>This only saves a private draft. Nothing is sent to your dormmates until you tap “Send to dormmates”.</p><button className="pri w">Save draft & calculate</button></form></Item>)}
   {tot?<>{hm.map((m,i)=>{const s=T?m.h/T:1/hm.length,pd=b.paid?.[m.id],a=E.amounts[i],w=W.amounts[i],baseS=a.base+w.base,useS=a.use+w.use;
    return <Item key={m.id} data-tour={i===0?'shares':undefined}><div className="row"><Av m={m}/><div style={{flex:1}}><b>{m.n}</b>{fx.includes(m.id)&&<span className="tag t-pending" style={{marginLeft:6}}>fixed</span>}{!pd&&overdue&&<span className="tag t-denied" style={{marginLeft:6}}>overdue</span>}<div className="mut">{fh(m.h)} of {fh(T)} · {(s*100).toFixed(1)}%</div></div><div className="big" style={{fontSize:24}}>{peso(a.total+w.total)}</div></div>
    <div className="mut" style={{marginTop:8}}>{nf?`Base ${peso(baseS)} + Usage ${peso(useS)}`:`By hours: ${peso(useS)}`}</div>
    <div className="row sp mut" style={{marginTop:6}}><span>⚡ {peso(a.total)}</span><span>💧 {peso(w.total)}</span>{owner&&!isDraft?<button className={`sm ${pd?'ok':''}`} onClick={()=>updateDoc(bref,{['paid.'+m.id]:!pd}).then(()=>{if(!pd)ping({sid:sp.id,kind:'paid',id:key,target:m.id})})}>{pd?'Paid ✓':'Mark paid'}</button>:pd&&<span className="tag t-approved">Paid</span>}</div></Item>})}
    <Item data-tour="final"><div className="row sp"><span className="mut">Total billed</span><b>{peso(tot)}</b></div><p className="mut" style={{marginTop:6}}>Cents are allocated so the shares add up exactly to the bill.</p>
     <div className="row" style={{marginTop:12}}><button className="sm" style={{flex:1}} onClick={csv}>⬇ Export CSV</button>{owner&&!isDraft&&<button className={`sm ${b.final?'':'pri'}`} style={{flex:1}} onClick={finalize}>{b.final?'Reopen':'🔒 Finalize'}</button>}</div>
     {owner&&!isDraft&&members.some(m=>m.id!==u.uid&&!b.paid?.[m.id])&&<button className="sm w" style={{marginTop:8}} onClick={nudge}>🔔 Remind unpaid members</button>}</Item>
    {b.final&&<Item data-tour="receipts"><h3>🧾 Receipts</h3>
     {owner?<><p className="mut" style={{marginBottom:10}}>{b.receiptsAt?`Sent ${fmt(b.receiptsAt)}. Regenerate if you reopened and changed anything.`:'Create a PDF receipt for each member showing exactly how their share was computed. Members see only their own.'}</p>
      <button className="pri w" onClick={makeReceipts}>{b.receiptsAt?'🔄 Regenerate & resend':'🧾 Generate & send receipts'}</button>
      {RC.length>0&&<>{hm.filter(m=>RC.some(x=>x.uid===m.id)).map(m=><div key={m.id} className="row sp" style={{marginTop:10}}><span>{m.n}</span><div className="row" style={{gap:8}}><button className="sm" onClick={()=>view(hm.map(z=>RC.find(x=>x.uid===z.id)).filter(Boolean),hm.filter(z=>RC.some(x=>x.uid===z.id)).findIndex(z=>z.id===m.id))}>👁 View</button><button className="sm" onClick={()=>dl([RC.find(x=>x.uid===m.id)])}>⬇ PDF</button></div></div>)}
       <button className="sm w" style={{marginTop:12}} onClick={()=>dl(hm.map(m=>RC.find(x=>x.uid===m.id)).filter(Boolean))}>⬇ All receipts (one PDF)</button>
       <button className="pri w" style={{marginTop:8}} onClick={()=>pubmat(hm.map(m=>RC.find(x=>x.uid===m.id)).filter(Boolean))}>🖼 Group pubmat (for the GC)</button></>}</>
     :myRc?<><p className="mut" style={{marginBottom:10}}>Your receipt shows every step of how your share was computed.</p><button className="pri w" style={{marginBottom:8}} onClick={()=>view([myRc])}>👁 View my receipt</button><button className="w" onClick={()=>dl([myRc])}>⬇ Download PDF</button></>
      :<p className="mut">Your receipt will appear here once the host sends it.</p>}</Item>}</>
   :<Item><span className="mut">The host hasn't sent this period's bills yet. You'll get a notification when they do.</span></Item>}</List>};

 const V={home:Home,dorm:Dorm,history:History,bills:Bills},T=[['home','🏠','Home'],['dorm','👥','Dorm'],['history','🕘','History'],['fixes','📝','Fixes'],['bills','💡','Bills'],['settings','⚙️','Settings']],
  fxp={u,sp,owner,members,nm,P:PX,X,B,r,off,setOff,cd,say,col,ping,zoom:setZoom,showN,presets:PF?.fixPresets||[],savePresets:arr=>setDoc(doc(db,'prefs',u.uid),{uid:u.uid,fixPresets:arr},{merge:true})},
  stp={u,sp,spaces,owner,members,nm,PF,P:PX,X,r,cd,say,setOff,askNotif,switchAcc,delAcc,leave,delSpace,thm,setThm,hideN,setHideN,showUpdates:()=>setUpd({list:UPDATES,review:true}),replayTour:()=>{setTour(true)},openSpaces:()=>setMenu('spaces'),openBuys:()=>setBz(true),AO};
 return <><main>{orbs}
  <header><button className="hbtn" onClick={()=>setMenu('spaces')}><div className="logo"><i/>{sp.name} ▾</div><span className="mut">{spaces.length>1?`${spaces.length} spaces · `:''}tap to switch</span></button><button className="hbtn" onClick={()=>{setTab('settings');setOff(0)}}><Av m={me}/></button></header>
  <AnimatePresence mode="wait"><motion.div key={tab} initial={{opacity:0,x:24}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-24}} transition={{duration:.18}}>{tab==='fixes'?<Fixes {...fxp}/>:tab==='settings'?<Settings {...stp}/>:V[tab]()}</motion.div></AnimatePresence>

  <AnimatePresence>{menu&&<Sheet key={menu} close={()=>setMenu(null)}>
   {(menu==='punch'||menu==='away')&&<><h2>{menu==='away'?"Confirm you're still away":`Time ${on?'out':'in'}`}</h2><p className="mut" style={{margin:'6px 0 12px'}}>Add proof so your dormmates know it's real.</p>{notesOn&&<><label>Note (optional)</label><input maxLength={140} value={pnote} onChange={e=>setPnote(e.target.value)} placeholder={menu==='away'?'e.g. Staying with a friend tonight':on?'e.g. Going to class, back by 6':'e.g. Back from work'}/></>}
    <input id="cam" type="file" accept="image/*" capture="user" hidden onChange={e=>photo(e.target.files[0],menu==='away'?'away':undefined)}/>
    <button className="pri w" style={{marginBottom:8}} onClick={()=>setCam(menu==='away'?'away':'punch')}>📸 Take a picture</button><button className="w" disabled={locBusy} onClick={()=>loc(menu==='away'?'away':undefined)}>{locBusy?'📍 Getting your location…':'📍 Send my location'}</button></>}
   {menu==='note'&&ne&&<><h2>Note for {ne.type==='in'?'time in':'time out'}</h2><p className="mut" style={{margin:'6px 0 12px'}}>{fmt(ne.ts)}</p><input autoFocus maxLength={140} value={ne.text} onChange={e=>setNe({...ne,text:e.target.value})} placeholder="Add a short note"/><button className="pri w" style={{marginBottom:8}} onClick={saveNote}>Save note</button>{ne.had&&<button className="w" onClick={()=>saveNote(true)}>Remove note</button>}</>}
   {menu==='vf'&&vfT&&(()=>{const v=PRS[vfT];if(!v?.pending)return <><h2>All good ✓</h2><p className="mut" style={{margin:'6px 0 14px'}}>{nm(vfT)} is no longer waiting for a check.</p><button className="w" onClick={()=>setMenu(null)}>Close</button></>;
    const f=nm(vfT).split(' ')[0];return <><h2>📴 {nm(vfT)}</h2><p className="mut" style={{margin:'4px 0 14px'}}>Left the dorm Wi-Fi at <b style={{color:'var(--ink)'}}>{tm(v.outAt)}</b> ({Math.round((Date.now()-v.outAt)/6e4)} min ago) and is still timed in. They were reminded, but not timed out.</p>
    <button className="pri w" style={{marginBottom:8}} disabled={!!vb} onClick={()=>hostAct(vfT,'timeout','wifi')}>⏱ Time out at {tm(v.outAt)} (when they left)</button>
    <button className="w" style={{marginBottom:8}} disabled={!!vb} onClick={()=>hostAct(vfT,'timeout','now')}>Time out now</button>
    <button className="w" style={{marginBottom:14}} disabled={!!vb} onClick={()=>hostAct(vfT,'dismiss')}>✓ {f} is still home</button>
    <label>Remind {f} to time out</label>
    <div className="fchips" style={{paddingBottom:0}}>{PRE.map(([l,t])=><button key={l} className="fchip" onClick={()=>setVn({...vn,[vfT]:t})}>{l}</button>)}</div>
    <input value={vn[vfT]||''} maxLength={140} placeholder="Or write your own note…" onChange={e=>setVn({...vn,[vfT]:e.target.value})}/>
    <button className="w" disabled={!!vb} onClick={()=>hostAct(vfT,'remind',null,vn[vfT])}>🔔 Send reminder</button></>})()}
   {menu==='cmt'&&cm&&(()=>{const L=CMv.filter(c=>c.pid===cm.id).sort((a,b)=>a.ts-b.ts);return <><h2>💬 {nm(cm.uid)}'s time {cm.type}</h2><p className="mut" style={{margin:'4px 0 10px'}}>{fmt(cm.ts)}{cm.note?` · “${cm.note}”`:''}</p>
    <div style={{maxHeight:'40vh',overflow:'auto',marginBottom:10}}>{L.map(c=><div key={c.id} className="pnote"><div className="row sp"><b>{nm(c.uid)}</b><span className="mut">{fmt(c.ts)}</span></div><div>{c.text}</div>{(c.uid===u.uid||owner)&&<button className="sm" style={{marginTop:6}} onClick={()=>deleteDoc(doc(db,'spaces',sp.id,'comments',c.id))}>Delete</button>}</div>)}{!L.length&&<p className="mut">{off===0?'No comments yet. Be the first.':'No comments in this cycle.'}</p>}</div>
    {off!==0?<p className="mut">Comments can only be added in the current cycle.</p>:<><input value={ctext} maxLength={200} onChange={e=>setCtext(e.target.value)} onKeyDown={e=>e.key==='Enter'&&sendCmt()} placeholder="Write a comment…"/><button className="pri w" disabled={!ctext.trim()} onClick={sendCmt}>Send</button></>}</>})()}
   {menu==='spaces'&&<><h2 style={{marginBottom:12}}>Your spaces</h2>{spaces.map(s=><button key={s.id} className={`sp-row ${s.id===sp.id?'cur':''}`} onClick={()=>open(s.id)}><div style={{flex:1}}><b>{s.name}</b><div className="mut">{s.members.length} members{s.ownerId===u.uid?' · you are host':''}</div></div>{s.id===sp.id&&'✓'}</button>)}
    <div className="card row sp" style={{marginTop:12}}><div><div className="mut">Invite code</div><b style={{fontSize:22,letterSpacing:2}}>{sp.code}</b></div><button className="sm" onClick={()=>navigator.clipboard?.writeText(sp.code).then(()=>say('Code copied'))}>Copy</button></div>
    <SpaceForm u={u} open={open} say={say}/></>}
  </Sheet>}</AnimatePresence>
  <AnimatePresence>{rv&&<ReceiptView key="rv" list={rv.list} i={rv.i} setI={i=>setRv({...rv,i})} paid={x=>!!B.find(z=>z.id===x.cyc)?.paid?.[x.uid]} onClose={()=>setRv(null)} onDownload={dlR}/>}{pm&&<PubmatView key="pm" list={pm} pay={sp.pay} say={say} onClose={()=>setPm(null)}/>}</AnimatePresence>
  {gal&&<Gallery sp={sp} members={members} nm={nm} zoom={setZoom} onClose={()=>setGal(false)}/>}
  {bz&&<Buys u={u} sp={sp} owner={owner} members={members} nm={nm} say={say} stay={stay} r={r} onClose={()=>setBz(false)}/>}
  {tourEl}
  {updEl}
  {cam&&<Cam onShot={d=>{const t=cam==='away'?'away':undefined;setCam(null);save({photo:d},t)}} onClose={()=>setCam(null)} onFallback={()=>{setCam(null);document.getElementById('cam')?.click()}} onLoc={()=>{const t=cam==='away'?'away':undefined;setCam(null);loc(t)}}/>}
  {owner&&sp.cycleSet===false&&!tour&&<CycleSetup sp={sp} say={say}/>}
  <AnimatePresence>{zoom&&<motion.div className="lb" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={()=>setZoom(null)}><motion.img src={zoom} initial={{scale:.7}} animate={{scale:1}} exit={{scale:.7}}/></motion.div>}</AnimatePresence>
  <AnimatePresence>{toast&&<motion.div className="toast" initial={{y:-40,opacity:0}} animate={{y:0,opacity:1}} exit={{y:-40,opacity:0}}>{toast}</motion.div>}</AnimatePresence></main>
  <motion.nav layoutRoot data-tour="nav" className={kb?'kb':''}>{T.map(([k,i,n])=><button key={k} className={tab===k?'on':''} onClick={()=>{window.scrollTo(0,0);setTab(k);setOff(0);buzz()}}>{tab===k&&<motion.div layoutId="pill" className="pill" transition={{type:'spring',stiffness:420,damping:34}}/>}<span>{i}</span>{n}{k==='fixes'&&pend>0&&<em>{pend}</em>}{k==='settings'&&pendOff>0&&<em>{pendOff}</em>}</button>)}</motion.nav></>}
