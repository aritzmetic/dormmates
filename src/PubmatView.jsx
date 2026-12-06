import {useEffect,useState} from 'react';
import {motion} from 'framer-motion';
import {makePubmat,makePubmatPdf,savePubmat} from './pubmat';

// Full-screen preview of the group bill pubmat (host only): save / share it as a picture (JPG) or a PDF.
export default function PubmatView({list,pay,onClose,say}){
 const [jpg,setJpg]=useState(null),[pdf,setPdf]=useState(null),[url,setUrl]=useState(''),[err,setErr]=useState(''),[perr,setPerr]=useState('');
 useEffect(()=>{let u,dead=false;setJpg(null);setPdf(null);setUrl('');setErr('');setPerr('');
  (async()=>{try{const b=await makePubmat(list,pay||{});if(dead)return;u=URL.createObjectURL(b);setJpg(b);setUrl(u);
    try{const p=await makePubmatPdf(b,list[0]);if(!dead)setPdf(p)}catch(e){if(!dead)setPerr(e.message)}}   // the PDF is made ahead so the share sheet opens instantly on tap
   catch(e){if(!dead)setErr(e.message)}})();
  return()=>{dead=true;if(u)URL.revokeObjectURL(u)}},[list,JSON.stringify(pay||{})]);
 const go=async(kind,mode)=>{try{const s=await savePubmat(kind==='pdf'?pdf:jpg,list[0],kind,mode);if(s==='download')say(`Saved the ${kind==='pdf'?'PDF':'picture'} to your downloads`,3500)}catch(e){say('Could not save: '+e.message,5000)}};
 return <motion.div className="rv" initial={{opacity:0,y:40}} animate={{opacity:1,y:0}} exit={{opacity:0,y:40}} transition={{type:'spring',damping:30,stiffness:320}}>
  <div className="rvbar"><button className="sm" onClick={onClose}>✕ Close</button><span className="mut">Billing summary</span><span/></div>
  <div className="rvbody">
   {err?<div className="warn">Could not make the pubmat: {err}</div>
    :url?<img className="pmimg" src={url} alt="Billing summary"/>
    :<p className="mut" style={{textAlign:'center',marginTop:40}}>Making the pubmat…</p>}
   {url&&<div style={{maxWidth:520,margin:'16px auto 0'}}>
    <div className="row" style={{gap:8}}>
     <button className="pri" style={{flex:1}} onClick={()=>go('jpg','share')}>📲 Share picture</button>
     <button className="pri" style={{flex:1}} disabled={!pdf} onClick={()=>go('pdf','share')}>{pdf?'📲 Share PDF':perr?'PDF failed':'PDF…'}</button></div>
    <div className="row" style={{gap:8,marginTop:8}}>
     <button style={{flex:1}} onClick={()=>go('jpg','download')}>⬇ Save picture</button>
     <button style={{flex:1}} disabled={!pdf} onClick={()=>go('pdf','download')}>⬇ Save PDF</button></div>
    {perr&&<div className="warn" style={{marginTop:10}}>PDF could not be made: {perr}. Close the app completely and open it again, then try once more.</div>}
    {!(pay?.qr||pay?.num)&&<p className="mut" style={{textAlign:'center',marginTop:12,fontSize:12}}>💳 Add your GCash / bank number and QR in <b>Settings → Payment details</b> and they will appear on this picture.</p>}
    <p className="mut" style={{textAlign:'center',marginTop:12,fontSize:12}}>“Share” opens your phone’s share sheet: pick your group chat, or “Save Image” / “Save to Files”. “Save” downloads the file straight to your phone. You can also press and hold the picture.</p>
   </div>}
  </div>
 </motion.div>}
