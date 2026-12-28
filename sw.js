const CACHE = 'adaa-v3';
const ASSETS = ['/', '/index.html', '/app.html','/css/styles.css','/manifest.json','/icon-192.png','/icon.png'];
const isPublicAsset = url => url.origin===self.location.origin && !url.search && (
  ASSETS.includes(url.pathname) || /^\/js\/[A-Za-z0-9_-]+\.js$/.test(url.pathname) ||
  ['/privacy.html','/terms.html'].includes(url.pathname)
);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('adaa-') && k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  if(event.request.method!=='GET') return;
  const url=new URL(event.request.url);
  // Never persist auth callback URLs, query parameters, or API responses.
  if(!isPublicAsset(url)) return;
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok && !response.redirected && response.type==='basic') {
      const clone=response.clone();
      event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,clone)).catch(()=>{}));
    }
    return response;
  }).catch(async ()=>{
    const cached=await caches.match(event.request);
    return cached || Response.error();
  }));
});
