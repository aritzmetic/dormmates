import React from 'react';import {createRoot} from 'react-dom/client';import App from './App.jsx';import './styles.css';import {applyTheme} from './theme';
applyTheme();matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>applyTheme());
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
// After a new deploy an open/installed app can still point at old file names ("Importing a module script failed"): reload once to fetch the new version.
addEventListener('vite:preloadError',e=>{e.preventDefault();try{const t=+sessionStorage.getItem('pl')||0;if(Date.now()-t>20000){sessionStorage.setItem('pl',Date.now());location.reload()}}catch{location.reload()}});
createRoot(document.getElementById('root')).render(<App/>);
