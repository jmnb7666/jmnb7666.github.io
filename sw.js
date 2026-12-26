/* 玖米电竞 · 桌面版（PWA）离线壳 v2
   策略：页面/data 走「网络优先 + 2.6 秒超时回退缓存」，静态资源缓存优先
   —— 网络快时永远最新，网络慢时先出缓存，不再白屏干等 */
const CACHE = 'jiumi-shell-v2';
const SHELL = ['./', './index.html', './admin.html', './tenant.html', './manifest.webmanifest', './app-icon.svg'];
const NET_TIMEOUT = 2600;

/* 忽略 ?v= 之类的查询串，方便命中上一版缓存 */
function keyOf(url) { return new Request(url.origin + url.pathname); }

function timeout(ms) { return new Promise((res) => setTimeout(() => res(null), ms)); }

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== location.origin) return;      // 第三方（图床、ntfy、支付）不拦

  const isDoc = req.mode === 'navigate';
  const isData = /\/data\.json$/.test(url.pathname);

  /* 页面 与 data.json：网络优先，超时用缓存 */
  if (isDoc || isData) {
    const k = keyOf(url);
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(k);
      const netP = fetch(req).then((r) => {
        if (r && r.ok) { const copy = r.clone(); cache.put(k, copy).catch(() => {}); }
        return r;
      }).catch(() => null);

      if (!cached) {
        const r = await netP;
        if (r) return r;
        if (isDoc) {
          return new Response(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
            '<body style="margin:0;font:15px/1.8 -apple-system,BlinkMacSystemFont,PingFang SC,sans-serif;background:#fff7f2;color:#2b2320;padding:48px 24px;text-align:center">' +
            '<div style="font-size:44px">📶</div>' +
            '<h3 style="margin:14px 0 8px">网络有点慢，没取到最新页面</h3>' +
            '<p style="color:#8a7f79">换个网络或稍等几秒，点下面按钮重试。</p>' +
            '<p><a href="" style="display:inline-block;margin-top:8px;padding:11px 26px;border-radius:999px;background:#E23A2A;color:#fff;text-decoration:none;font-weight:700">重新加载</a></p>',
            { headers: { 'content-type': 'text/html; charset=utf-8' } }
          );
        }
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }

      const win = await Promise.race([netP, timeout(NET_TIMEOUT)]);
      return win || cached;   // 网络没在 2.6 秒内回来 → 直接给缓存，后台继续更新
    })());
    return;
  }

  /* 静态资源：缓存优先 */
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return r;
    }).catch(() => hit))
  );
});
