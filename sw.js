// 오프라인 캐시 : 도구 페이지와 아이콘을 저장해 두고, 인터넷이 되면 새 판으로 바꿉니다.
// 71abcbf33cd8 · ["./", "test-schedule/", "flight-wind/", "manifest.webmanifest", "icon-180.png", "icon-512.png"] 는 pages/build.py 가 채웁니다 (파일 내용이 바뀌면 버전이 바뀜).
const VERSION = '71abcbf33cd8';
const FILES = ["./", "test-schedule/", "flight-wind/", "manifest.webmanifest", "icon-180.png", "icon-512.png"];
const CACHE = 'test-tools-' + VERSION;
// GitHub Pages 는 글 파일(html · 아이콘 외)을 gzip 으로 보내며 'Vary: Accept-Encoding' 을 붙임.
// iPhone Safari 는 이 머리글 때문에 저장해 둔 파일을 못 찾는 일이 있어(2/6 에서 멈춤 · 비행기 모드에서 안 열림) 찾을 때는 Vary 를 보지 않음.
const ANY = { ignoreVary: true }, ANYQ = { ignoreVary: true, ignoreSearch: true };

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
    }).catch(() => caches.match(req, ANYQ).then(r => r || caches.match(new URL('./', self.registration.scope).href, ANY))));
  } else {
    e.respondWith(caches.match(req, ANY).then(r => r || fetch(req)));
  }
});
// 상태 묻기 : 빠진 파일을 알려 주고, 인터넷이 되면 빠진 것만 다시 받음 (iPhone 이 저장 파일을 지운 경우 등)
let filling = null;
const missingNow = c => Promise.all(FILES.map(f => c.match(new URL(f, self.registration.scope).href, ANY).then(r => r ? null : f))).then(m => m.filter(Boolean));
self.addEventListener('message', e => {
  if (e.data !== 'status') return;
  const say = m => e.source.postMessage({ type: 'status', version: VERSION, total: FILES.length, missing: m });
  caches.open(CACHE).then(c => missingNow(c).then(m => {
    say(m);
    if (m.length && !filling) filling = Promise.all(m.map(f => c.add(f).catch(() => {}))).then(() => { filling = null; });
  }));
});
