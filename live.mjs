import fs from 'node:fs';
const L=async w=>(await import((await import('node:url')).pathToFileURL(`${process.env.GITHUB_WORKSPACE}/${w}/packages/node/dist/discovery/http-metadata-resolver.js`).href)).HttpMetadataResolver;
const R={old:await L('old'),new:await L('new')};
const seen=new Map();const walk=x=>{if(Array.isArray(x))x.forEach(walk);else if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){const m=k==='publicAddress'&&/^(.*):(\d+)$/.exec(v);if(m)seen.set(v,{host:m[1],port:+m[2]});else walk(v)}};
for(const f of process.argv.slice(2)){const t=fs.readFileSync(f,'utf8');try{walk(JSON.parse(t.slice(t.search(/[\[{]/))))}catch(e){console.log(f,'unreadable',e.message)}}
const peers=[...seen.values()]; const strip=m=>{if(!m)return null;const {resolvedAtMs,serverDateMs,timestamp,signature,providers,...r}=m;return JSON.stringify({...r,n:(providers??[]).map(p=>[p.provider,p.services])})};
const o={},ms={}; for(const w of ['old','new','old2','new2']){const x=new R[w.slice(0,3)]({timeoutMs:4000,failureCooldownMs:0});const t=Date.now();o[w]=await Promise.all(peers.map(p=>x.resolve(p).then(strip)));ms[w]=Date.now()-t}
const c=w=>o[w].filter(Boolean).length; let same=0,only={old:0,new:0},other=0; peers.forEach((_,i)=>{const a=o.old[i]??o.old2[i],b=o.new[i]??o.new2[i]; if(a&&b)(o.old[i]===o.new[i]||o.old2[i]===o.new2[i]||a===b)?same++:other++; else if(a)only.old++; else if(b)only.new++});
console.log(`${process.version}: ${peers.length} known seller addresses. Answered: old ${c('old')}/${c('old2')}, new ${c('new')}/${c('new2')}. Same listing ${same}, different ${other}, only old ${only.old}, only new ${only.new}. Time ${JSON.stringify(ms)}`); process.exit(0);
