// UnitMemoZ：電波の無いお店でも開けるように（BuyMemoZ の sw.js と同じ考え方）。
// いつもネットを先に見る。つながらない・遅すぎるときだけ、前に開いたときの控えを使う（更新が遅れないように）。
// 中身を変えたら V を1つ上げる（古い控えは activate で消える）。
const V = 'umz-1';
const FILES = ['./index.html', './manifest.webmanifest', './icon.svg',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const WAIT = 4000;   // これより遅ければ控えを出す（控えが無ければネットを待つ）

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  const nav = r.mode === 'navigate';
  // ページは「/」でも「/index.html」でも同じ1つの控えにする（片方だけ古くならないように）
  const key = nav ? u.origin + u.pathname.replace(/\/$/, '/index.html') : u.origin + u.pathname + u.search;
  e.respondWith((async () => {
    const cached = () => caches.match(key, {ignoreSearch: nav}).then(h => h || (nav ? caches.match(new URL('./index.html', self.location).href) : undefined));
    const net = fetch(r).then(res => {
      if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(V).then(c => c.put(key, copy)).catch(() => {}); }
      return res;
    });
    net.catch(() => {});   // 控えを出したあとに失敗しても騒がない
    const slow = new Promise(ok => setTimeout(ok, WAIT, 'slow'));
    try{
      const first = await Promise.race([net, slow]);
      if (first !== 'slow') return first;
      const hit = await cached();
      return hit || await net;
    }catch(err){
      const hit = await cached();
      if (hit) return hit;
      throw err;
    }
  })());
});
