import net from 'node:net'; import http from 'node:http'; import zlib from 'node:zlib';
const L=async w=>(await import((await import('node:url')).pathToFileURL(`${process.env.GITHUB_WORKSPACE}/${w}/packages/node/dist/discovery/http-metadata-resolver.js`).href)).HttpMetadataResolver;
const base=await L('old'), head=await L('new');
let crash=[]; process.on('uncaughtException',e=>crash.push('uncaught '+e.message)); process.on('unhandledRejection',e=>crash.push('unhandled '+(e?.message??e)));
const D='Thu, 31 Dec 2026 12:00:00 GMT', J=JSON.stringify({peerId:'ab'.repeat(20),timestamp:1,displayName:'Zoë ☕',providers:[]});
const H=(st,h,b)=>`HTTP/1.1 ${st}\r\n${h.map(x=>x+'\r\n').join('')}\r\n${b}`; const len='Content-Length: '+Buffer.byteLength(J);
const raw=f=>s=>{s.on('error',()=>{}); s.on('data',()=>f(s))}; const send=(...x)=>raw(s=>{s.write(H(...x));});
const C={
 normal:send('200 OK',[len,'Date: '+D],J), 'normal, close':raw(s=>s.end(H('200 OK',['Connection: close'],J))),
 chunked:raw(s=>{s.write(H('200 OK',['Transfer-Encoding: chunked'],''));const b=Buffer.from(J);for(let i=0;i<b.length;i+=7){const p=b.subarray(i,i+7);s.write(p.length.toString(16)+'\r\n');s.write(p);s.write('\r\n')}s.write('0\r\n\r\n')}),
 'http 1.0':raw(s=>s.end('HTTP/1.0 200 OK\r\n\r\n'+J)), 'slow but in time':raw(s=>setTimeout(()=>s.write(H('200 OK',[len],J)),300)),
 'silent':raw(()=>{}), 'headers then silent':raw(s=>s.write(H('200 OK',[len],''))), 'half a body then silent':raw(s=>s.write(H('200 OK',[len],J.slice(0,20)))),
 'closes at once':s=>{s.on('error',()=>{});s.destroy()}, 'reset before answer':raw(s=>s.resetAndDestroy()), 'reset mid body':raw(s=>{s.write(H('200 OK',[len],J.slice(0,20)));setTimeout(()=>s.resetAndDestroy(),30)}),
 'ends mid body':raw(s=>s.end(H('200 OK',[len],J.slice(0,20)))), 'reset after full body':raw(s=>{s.write(H('200 OK',[len],J));setTimeout(()=>s.resetAndDestroy(),5)}),
 'endless body':raw(s=>{s.write(H('200 OK',[],''));const t=setInterval(()=>s.destroyed?clearInterval(t):s.write('a'.repeat(65536)),1)}), '404 endless body':raw(s=>{s.write(H('404 X',[],''));const t=setInterval(()=>s.destroyed?clearInterval(t):s.write('a'.repeat(65536)),1)}),
 '404 then reset':raw(s=>{s.write(H('404 X',['Content-Length: 99'],'a'));setTimeout(()=>s.resetAndDestroy(),5)}),
 redirect:send('302 Found',['Location: http://127.0.0.1:1/','Content-Length: 0'],''), '429':send('429 Slow',['Content-Length: 2'],'{}'), '500':send('500 X',['Content-Length: 2'],'{}'), '204':send('204 No',[],''),
 '101 switch':raw(s=>s.write(H('101 Switching Protocols',['Upgrade: x','Connection: Upgrade'],'zz'))), '103 then 200':raw(s=>s.write(H('103 Early Hints',['Link: x'],'')+H('200 OK',[len],J))), 'status 999':send('999 X',[len],J),
 'not http':raw(s=>s.end('SSH-2.0-OpenSSH_9\r\n')), 'binary noise':raw(s=>s.end(Buffer.from(Array.from({length:4096},(_,i)=>i*31&255)))), 'headers too big':send('200 OK',['X: '+'a'.repeat(40000),len],J), 'bad chunk size':raw(s=>s.write(H('200 OK',['Transfer-Encoding: chunked'],'ZZ\r\nabc'))),
 'length and chunked':send('200 OK',[len,'Transfer-Encoding: chunked'],J), 'many cookies, odd header':raw(s=>s.write(Buffer.from(H('200 OK',['Set-Cookie: a=1','Set-Cookie: b=2','X-Odd: caf\xe9',len],''),'latin1'))||s.write(J)), 'two dates':send('200 OK',['Date: '+D,'Date: '+D,len],J), 'extra bytes after':send('200 OK',[len],J+'HTTP/1.1 200 OK\r\n\r\n'),
 'not json':send('200 OK',['Content-Length: 4'],'oops'), 'json array':send('200 OK',['Content-Length: 2'],'[]'), 'empty':send('200 OK',['Content-Length: 0'],''), 'utf8 mark first':raw(s=>s.end(H('200 OK',[],'\ufeff'+J))),
 'compressed anyway':raw(s=>{const z=zlib.gzipSync(J);s.write(H('200 OK',['Content-Encoding: gzip','Content-Length: '+z.length],''));s.write(z)}),
 'just under the limit':raw(s=>{const b=JSON.stringify({peerId:'a',pad:'x'.repeat(262144-24)});s.write(H('200 OK',['Content-Length: '+b.length],b))}), 'just over the limit':raw(s=>{const b=JSON.stringify({peerId:'a',pad:'x'.repeat(262144)});s.write(H('200 OK',['Content-Length: '+b.length],b))}),
};
const show=m=>{if(!m)return 'no answer';const {resolvedAtMs,...r}=m;return JSON.stringify(r)};
const FLIP=process.argv[2]==='flip';let diff=0,n=0;const tally={},left=[];
await Promise.all(Object.entries(C).map(async([name,f])=>{ const open=new Set(); const sv=net.createServer(s=>{open.add(s);s.on('close',()=>open.delete(s));f(s)}); await new Promise(r=>sv.listen(0,'127.0.0.1',r)); const peer={host:'127.0.0.1',port:sv.address().port};
 const out=[]; for(const R of FLIP?[head,base]:[base,head]){const x=new R({allowPrivateAddresses:true,failureCooldownMs:0});const t=Date.now();const cd=new R({allowPrivateAddresses:true});const m=await x.resolve(peer);await cd.resolve(peer);out.push({r:show(m),fail:cd.failedEndpoints.size,ms:Date.now()-t}); if(R===head){await new Promise(r=>setTimeout(r,150));}}
 if(FLIP)out.reverse(); n++; tally[`${out[1].r==='no answer'?'refused':'answered'}, ${out[1].fail?'marked as failed':'not marked'}`]=(tally[`${out[1].r==='no answer'?'refused':'answered'}, ${out[1].fail?'marked as failed':'not marked'}`]??0)+1; if(open.size&&!/silent|endless/.test(name))left.push(name+':'+open.size); if(out[0].r!==out[1].r||out[0].fail!==out[1].fail){diff++;console.log(`DIFFERENT ${name}: old ${out[0].r.slice(0,70)} fail=${out[0].fail} | new ${out[1].r.slice(0,70)} fail=${out[1].fail}`)}
 for(const s of open)s.destroy(); sv.close(); }));
// a burst: 1500 lookups over 300 addresses, no lost slot, no kept socket
const many=[]; let live=0; for(let i=0;i<300;i++){const s=http.createServer((q,r)=>{r.setHeader('content-length',Buffer.byteLength(J));r.end(J)});s.on('connection',c=>{live++;c.on('close',()=>live--)});await new Promise(r=>s.listen(0,'127.0.0.1',r));many.push(s)}
for(const [w,R] of [['new',head],['old',base]]){const x=new R({allowPrivateAddresses:true,timeoutMs:5000});const t=performance.now();let good=0;for(let k=0;k<5;k++)good+=(await Promise.all(many.map(s=>x.resolve({host:'127.0.0.1',port:s.address().port})))).filter(Boolean).length;const ms=performance.now()-t;await new Promise(r=>setTimeout(r,100));console.log(`burst ${w}: ${good}/1500 answered in ${ms.toFixed(0)} ms, connections still open ${live}, slots busy ${x.activeCount}`)}
console.log(JSON.stringify(tally));console.log(`${process.version}: ${n} cases, ${diff} different, crashes: ${crash.length} ${[...new Set(crash)].join('; ')}`); process.exit(crash.length?1:0);
