// A network-only worker enables installation without caching stale live scores,
// registrations, private responses or previous tournament data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
