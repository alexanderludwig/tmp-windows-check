// Counts only, no addresses. An endpoint counts as "alive" when it answered at least once on this machine, with either version.
import fs from 'node:fs'; const [part,rounds]=process.argv.slice(2); const R=[],alive=new Set();
for(let r=1;r<=+rounds;r++)for(const w of ['old','new']){let t='';try{t=fs.readFileSync(`${w}${r}.err`,'utf8')}catch{continue}
 const ok=new Set([...t.matchAll(/Resolved http:\/\/(\S+?)\/metadata/g)].map(m=>m[1])),bad=new Map([...t.matchAll(/Failed to resolve http:\/\/(\S+?)\/metadata: (.*)/g)].map(m=>[m[1],m[2].trim()]));
 ok.forEach(e=>alive.add(e)); const asked=[...t.matchAll(/Resolving metadata for (\d+)\//g)].reduce((s,m)=>s+ +m[1],0),slices=[...t.matchAll(/subnet \d+\/\d+ returned (\d+)/g)].map(m=>+m[1]);
 R.push({r,w,found:+(/Found (\d+)/.exec(t)?.[1]??-1),asked,ok,bad,slices:slices.length,empty:slices.filter(x=>!x).length,drop:(t.match(/Dropping /g)??[]).length})}
const T={old:{ok:0,miss:0,why:{}},new:{ok:0,miss:0,why:{}}};
for(const x of R){const miss=[...x.bad].filter(([e])=>alive.has(e)&&!x.ok.has(e)),why={};miss.forEach(([,m])=>{why[m]=(why[m]??0)+1;T[x.w].why[m]=(T[x.w].why[m]??0)+1});T[x.w].ok+=x.ok.size;T[x.w].miss+=miss.length;
 console.log(`ROUND ${part}.${x.r} ${x.w} found=${x.found} asked=${x.asked} answered=${x.ok.size} alive_but_missed=${miss.length} ${JSON.stringify(why)} slices=${x.slices} empty=${x.empty} dropped=${x.drop}`)}
for(const w of ['old','new'])console.log(`TOTAL ${part} ${w} ${JSON.stringify(T[w])}`);
