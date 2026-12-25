import { createRequire } from 'module'; const { chromium } = createRequire(new URL('../.dev/', import.meta.url))('playwright-core'); import fs from 'fs'; import os from 'os';
const d=os.homedir()+'/Library/Caches/ms-playwright/chromium_headless_shell-1259/'; const sub=d+fs.readdirSync(d).find(x=>x.startsWith('chrome'));
export const PORT = process.env.PORT || 8777;
export const exe=sub+'/'+fs.readdirSync(sub).find(x=>/^(chrome-)?headless[-_]shell$/.test(x));
export async function open(seed='rich',vp={width:1000,height:720}){const b=await chromium.launch({executablePath:exe,args:['--use-angle=metal','--enable-webgl','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:vp,deviceScaleFactor:1});p.on('pageerror',e=>console.log('PAGE ERROR',e.stack));p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',m.text())});
await fetch(`http://127.0.0.1:${PORT}/api`,{method:'POST',body:JSON.stringify({a:'dev_reset',p:{seed}})});await p.goto(`http://127.0.0.1:${PORT}/`);await p.waitForSelector('.df-bar');return {b,p};}
export const api=(a,p)=>fetch(`http://127.0.0.1:${PORT}/api`,{method:'POST',body:JSON.stringify({a,p})}).then(r=>r.json());
