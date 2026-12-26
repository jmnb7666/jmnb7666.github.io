/* 玖米电竞 · 桌面版（PWA）离线壳 v3
   策略：页面/data 走「网络优先 + 2.6 秒超时回退缓存」，静态资源缓存优先；
   取不到时先给一个自动重试页（最多重试 3 次），不再让用户对白屏 */
const CACHE = 'jiumi-shell-v3';
const SHELL = ['./', './index.html', './admin.html', './tenant.html', './manifest.webmanifest', './app-icon.svg'];
const NET_TIMEOUT = 2600;

function keyOf(url) { return new Request(url.origin + url.pathname); }
function timeout(ms) { return new Promise((res) => setTimeout(() => res(null), ms)); }

const RETRY_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="margin:0;font:15px/1.9 -apple-system,BlinkMacSystemFont,PingFang SC,sans-serif;background:#fff7f2;color:#2b2320;padding:52px 24px;text-align:center">' +
  '<div style="font-size:44px">⏳</div>' +
  '<h3 style="margin:14px 0 6px;font-size:17px">正在重新连接…</h3>' +
  '<p style="color:#8a7f79;font-size:13px" id="s">网络抖了一下，马上再试一次</p>' +
  '<p><a href="" style="display:none;margin-top:10px;padding:11px 26px;border-radius:999px;background:#E23A2A;color:#fff;text-decoration:none;font-weight:700" id="rt">手动重试</a></p>' +
  '<script>(function(){var u,r=0;try{u=new URL(location.href);r=+(u.searchParams.get("r")||0);}catch(e){u=null;}' +
  'var el=document.getElementById("s");' +
  'if(u&&r<3){u.searchParams.set("r",String(r+1));if(el)el.textContent="第 "+(r+2)+" 次尝试…";setTimeout(function(){location.replace(u.toString());},1100);}' +
  'else{var b=document.getElementById("rt");if(b)b.style.display="inline-block";if(el)el.textContent="连了 4 次都没通，换个网（关掉 WiFi 用流量）再点重试";}' +
  '})();</script>';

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
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate';
  const isData = /\/data\.json$/.test(url.pathname);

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
        if (isDoc) return new Response(RETRY_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }

      const win = await Promise.race([netP, timeout(NET_TIMEOUT)]);
      return win || cached;
    })());
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return r;
    }).catch(() => hit))
  );
});
