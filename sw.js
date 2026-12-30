// Increment for a new shell. Only these four public, anonymous GETs may enter Cache Storage.
const scope=self.registration.scope;
if(new URL(scope).pathname!=='/PLANER-DESIGN/')throw Error('wrong scope');
const prefix='planer-design-shell:'+scope+'v';
const version=3, name=prefix+version;
const files=['index.html','manifest.webmanifest','icon.png','dawn.webp'].map(path=>new URL(path,scope).href);

async function prepare(){
  const responses=await Promise.all(files.map(async(url,i)=>{
    const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    const type=r.headers.get('Content-Type')||'';
    if(r.status!==200||r.url!==url||![/^text\/html/i,/json|manifest/i,/^image\/png/i,/webp/i][i].test(type))throw Error('shell');
    if(i===0&&!(await r.clone().text()).includes('planerOffline'))throw Error('invalid shell');
    return r;
  }));
  const cache=await caches.open(name);
  // Publish HTML last. A failed refresh leaves the previous entry point usable.
  for(const i of [3,2,1,0])await cache.put(files[i],responses[i]);
}
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()){
    const suffix=key.slice(prefix.length);
    if(key.startsWith(prefix)&&/^\d+$/.test(suffix)&&Number(suffix)<version)await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{
  if(!e.ports[0]||!['check','refresh'].includes(e.data))return;
  e.waitUntil((async()=>{
    try{
      if(e.data==='refresh')await prepare();
      const cache=await caches.open(name);
      const entries=await Promise.all(files.map(url=>cache.match(url)));
      e.ports[0].postMessage(entries.every(Boolean));
    }catch{e.ports[0].postMessage(false)}
  })());
});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||r.headers.has('Authorization')||r.headers.has('Range'))return;
  const url=new URL(r.url);
  if(r.mode==='navigate')url.search='';
  const key=url.href===scope?files[0]:url.href;
  if(!files.includes(key))return;
  e.respondWith(caches.open(name).then(cache=>cache.match(key)).then(response=>response||fetch(r)));
});
