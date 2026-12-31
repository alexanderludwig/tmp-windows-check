// Only the lookup, with a buyer's limits, old and new in turns against sellers that answered before. Counts only, no addresses.
import fs from 'node:fs'; import {pathToFileURL} from 'node:url';
const L=async w=>(await import(pathToFileURL(`${process.env.GITHUB_WORKSPACE}/${w}/packages/node/dist/discovery/http-metadata-resolver.js`).href)).HttpMetadataResolver;
const R={old:await L('old'),new:await L('new')}, say=console.log.bind(console), why={old:{},new:{}}; let cur='old', slot;
const hear=(...a)=>{const m=/Failed to resolve \S+: (.*)/.exec(a.join(' '));if(m)why[cur][m[1]]=(why[cur][m[1]]??0)+1}; console.log=hear; console.warn=hear; console.error=hear;
const E=new Set(); for(const f of process.argv.slice(3)) for(const m of fs.readFileSync(f,'utf8').matchAll(/Resolved http:\/\/(\S+?)\/metadata/g))E.add(m[1]);
const P=[...E].map(e=>{const m=/^(.*):(\d+)$/.exec(e);return{host:m[1].replace(/^\[|\]$/g,''),port:+m[2]}}), T={old:[0,0,0],new:[0,0,0]}, N=+process.argv[2], per={old:new Map(),new:new Map()};
for(let k=0;k<N;k++)for(cur of k%2?['old','new']:['new','old']){const t0=Date.now(),x=new R[cur]({timeoutMs:1500,maxConcurrent:24,failureCooldownMs:0});const order=P.map(p=>[Math.random(),p]).sort((a,b)=>a[0]-b[0]);
 await Promise.all(order.map(async([,p])=>{const r=await x.resolve(p);T[cur][r?0:1]++;if(!r){const e=p.host+p.port;per[cur].set(e,(per[cur].get(e)??0)+1)}}));T[cur][2]+=Date.now()-t0;await new Promise(r=>setTimeout(r,Math.max(300,4000-(Date.now()-t0))))}
for(const w of ['old','new'])say(`MANY ${process.version} part=${process.env.PART} ${w} sellers=${P.length} answered=${T[w][0]} missed=${T[w][1]} ms_per_round=${Math.round(T[w][2]/N)} ${JSON.stringify(why[w])} worst=${JSON.stringify([...per[w].values()].sort((a,b)=>b-a).slice(0,6))}`);
process.exit(0);
