import {useEffect,useState} from 'react';
import {motion} from 'framer-motion';
import {makePubmat,savePubmat} from './pubmat';

// Full-screen preview of the bill pubmat, with a "Save to Photos" button (share sheet on phones, download on desktop).
export default function PubmatView({r,onClose,say}){
 const [blob,setBlob]=useState(null),[url,setUrl]=useState(''),[err,setErr]=useState('');
 useEffect(()=>{let u,dead=false;setBlob(null);setUrl('');setErr('');
  makePubmat(r).then(b=>{if(dead)return;u=URL.createObjectURL(b);setBlob(b);setUrl(u)}).catch(e=>{if(!dead)setErr(e.message)});
  return()=>{dead=true;if(u)URL.revokeObjectURL(u)}},[r]);
 const save=async()=>{try{const s=await savePubmat(blob,r);if(s==='download')say('Saved to your downloads 🖼',3500)}catch(e){say('Could not save: '+e.message,5000)}};
 return <motion.div className="rv" initial={{opacity:0,y:40}} animate={{opacity:1,y:0}} exit={{opacity:0,y:40}} transition={{type:'spring',damping:30,stiffness:320}}>
  <div className="rvbar">
   <button className="sm" onClick={onClose}>✕ Close</button>
   <span className="mut">Bill pubmat</span>
   <button className="pri sm" disabled={!blob} onClick={save}>📲 Save to Photos</button>
  </div>
  <div className="rvbody">
   {err?<div className="warn">Could not make the pubmat: {err}</div>
    :url?<img className="pmimg" src={url} alt={`Bill pubmat for ${r.name}`}/>
    :<p className="mut" style={{textAlign:'center',marginTop:40}}>Making your pubmat…</p>}
   <p className="mut" style={{textAlign:'center',marginTop:14,fontSize:12}}>Tap “Save to Photos”, then choose “Save Image”. You can also press and hold the picture.</p>
  </div>
 </motion.div>}
