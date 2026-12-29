const CACHE_NAME="highway-racing-shell-v23";
const APP_FILES=["./","./index.html","./manifest.json","./src/main.js?v=22","./src/garage.js","./src/environment.js","./src/vehicle-physics.js","./src/game-settings.js","./src/traffic-ai.js","./src/road-surface.js","./src/styles.css?v=10","./assets/icon.svg"];
const THREE_URL="https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);
    // Cache Three.js when available, but never let a CDN outage block installation.
    try{const response=await fetch(THREE_URL);if(response.ok)await cache.put(THREE_URL,response);}catch(_){}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("highway-racing-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put("./index.html",copy));}
      return response;
    }).catch(()=>caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok&&(url.origin===self.location.origin||url.href===THREE_URL)){
      const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));
    }
    return response;
  }).catch(()=>caches.match("./index.html"))));
});
