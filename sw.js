// 오프라인 캐시 : 도구 페이지와 아이콘을 저장해 두고, 인터넷이 되면 새 판으로 바꿉니다.
// 5bf508cb246b · ["./", "upper-wind/", "rwy-decision/", "test-schedule/", "flight-wind/", "manifest.webmanifest", "icon-180.png", "icon-512.png"] 는 pages/build.py 가 채웁니다 (파일 내용이 바뀌면 버전이 바뀜).
const VERSION = '5bf508cb246b';
const FILES = ["./", "upper-wind/", "rwy-decision/", "test-schedule/", "flight-wind/", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
const CACHE = 'test-tools-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('test-tools-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// 같은 사이트의 파일만 처리. 화면(HTML)은 인터넷 먼저 → 실패하면 저장본, 나머지는 저장본 먼저.
// 예보 등 다른 사이트 요청은 건드리지 않음.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  const page = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (page) {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match(new URL('./', self.registration.scope).href))));
  } else {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
  }
});
self.addEventListener('message', e => {
  if (e.data !== 'status') return;
  caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.match(new URL(f, self.registration.scope).href).then(r => r ? null : f))))
    .then(m => e.source.postMessage({ type: 'status', version: VERSION, total: FILES.length, missing: m.filter(Boolean) }));
});
