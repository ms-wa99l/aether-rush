// node test.js CHROME URL WxH mobile(0/1) label : opens the public link in real Chrome, plays through it, then opens it offline
const {spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const [,,exe,url,size,mob,label]=process.argv,[W,H]=size.split('x').map(Number),M=mob==='1',port=9300+Math.floor(Math.random()*300);
const w=ms=>new Promise(r=>setTimeout(r,ms)),errs=[],bad=[];fs.mkdirSync('out',{recursive:true});
const net=require('net'),socks=new Set(),PP=port+1000; // every connection goes through this small proxy, so closing it cuts the internet for real
const proxy=require('http').createServer((q,r)=>{r.statusCode=502;r.end()}).on('connect',(q,c,h)=>{const [H2,P2]=q.url.split(':'),u=net.connect(P2,H2,()=>{c.write('HTTP/1.1 200 OK\r\n\r\n');u.write(h);u.pipe(c);c.pipe(u)});for(const x of [u,c]){socks.add(x);x.on('error',()=>{u.destroy();c.destroy()})}}).listen(PP,'127.0.0.1');
const cut=()=>{proxy.close();for(const x of socks)x.destroy()};
const e=spawn(exe,['--proxy-server=http://127.0.0.1:'+PP,'--headless=new','--no-first-run','--no-sandbox','--mute-audio','--lang=ar','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--remote-debugging-port='+port,'--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'c-')),`--window-size=${W},${H}`,'about:blank'],{stdio:'ignore'});
(async()=>{let t;for(let i=0;i<100&&!t;i++){await w(300);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
console.log(label,'browser',(await(await fetch(`http://127.0.0.1:${port}/json/version`)).json()).Browser);
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p={};
ws.onmessage=m=>{const j=JSON.parse(m.data);if(j.id)p[j.id]?.(j);else if(j.method==='Runtime.exceptionThrown')errs.push(j.params.exceptionDetails.exception?.description||j.params.exceptionDetails.text);else if(j.method==='Runtime.consoleAPICalled'&&j.params.type==='error')errs.push(j.params.args.map(a=>a.value||a.description).join(' '));else if(j.method==='Network.responseReceived'&&j.params.response.status>=400)bad.push(j.params.response.status+' '+j.params.response.url)};
const c=(method,params={})=>new Promise(r=>{p[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await c('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});return r.result?.result?.value};
const shot=async n=>{const r=await c('Page.captureScreenshot',{format:'jpeg',quality:70});fs.writeFileSync(`out/${label}_${n}.jpg`,Buffer.from(r.result.data,'base64'))};
const tap=async(x,y)=>{x*=W;y*=H;if(M){await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await w(250);await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}else{await c('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});await c('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});await w(250);await c('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})}};
for(const d of ['Page','Runtime','Network'])await c(d+'.enable');
if(M){await c('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:true});await c('Emulation.setTouchEmulationEnabled',{enabled:true})}
const started=async()=>{const t0=Date.now();for(;;){const s=await ev(`window.aetherRush?1:(document.getElementById('bar')?.style.display==='none'?2:0)`);if(s===1)return((Date.now()-t0)/1000).toFixed(1)+' s';if(s===2||Date.now()-t0>120000)return 'FAILED '+await ev(`document.getElementById('note')?.textContent`);await w(400)}};
await c('Page.navigate',{url});console.log(label,'start',await started());await w(15000);await shot('1_open');
console.log(label,'gpu',await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`));
let n=2;for(const s of (process.env.TAPS||'').split(';').filter(Boolean)){const [x,y,ms]=s.split(',').map(Number);await tap(x,y);await w(ms||2500);await shot(n+++'_tap')}
console.log(label,'fps',await ev(`new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>4000?r((n/4).toFixed(1)):requestAnimationFrame(f)};f()})`));
console.log(label,'stored files',await ev(`(async()=>{await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(r,8000))]);const k=await caches.keys();return k[0]?(await(await caches.open(k[0])).keys()).length:0})()`));
console.log(label,'install problems',JSON.stringify((await c('Page.getInstallabilityErrors')).result?.installabilityErrors));
cut();await w(500);await ev('window.__old=1');await c('Page.reload');await w(1500);console.log(label,'page really reloaded',await ev('!window.__old'),'network blocked',await ev(`fetch('https://ms-wa99l.github.io/aether-rush/none?'+Date.now()).then(()=>false,()=>true)`));console.log(label,'offline start',await started());await w(12000);await shot('9_offline');
console.log(label,'http errors',JSON.stringify(bad.slice(0,5)));console.log(label,'errors',errs.length,[...new Set(errs)].slice(0,5).join(' | ').slice(0,900));
await c('Browser.close');process.exit(0)})().catch(x=>{console.log(label,'tool failed',x.message);e.kill();process.exit(1)});
