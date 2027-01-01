/* 玖米电竞 · 桌面版（PWA）离线壳 v4
   策略：页面/data 走「网络优先 + 2.6 秒超时回退缓存」；
   503/502 这类上游错误响应一律当作「没取到」（之前把 503 当成正常响应直接给了用户，
   所以会看到一段 upstream connect error 的死页面、点不动）。取不到时用缓存，没缓存则自动重试 3 次。 */
const CACHE = 'jiumi-shell-v14';
const SHELL = ['./', './index.html', './admin.html', './tenant.html', './manifest.webmanifest', './app-icon.svg'];
const NET_TIMEOUT = 6000;

function keyOf(url) { return new Request(url.origin + url.pathname); }
function timeout(ms) { return new Promise((res) => setTimeout(() => res(null), ms)); }
function good(r) { return r && r.ok && r.status === 200; }

const RETRY_HTML = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<body style="margin:0;font:15px/1.9 -apple-system,BlinkMacSystemFont,PingFang SC,sans-serif;background:#fff7f2;color:#2b2320;padding:52px 24px;text-align:center">' +
  '<div style="font-size:44px">⏳</div>' +
  '<h3 style="margin:14px 0 6px;font-size:17px">正在重新连接…</h3>' +
  '<p style="color:#8a7f79;font-size:13px" id="s">网络抖了一下，马上再试</p>' +
  '<p><a href="" style="display:none;margin-top:10px;padding:11px 26px;border-radius:999px;background:#E23A2A;color:#fff;text-decoration:none;font-weight:700" id="rt">手动重试</a></p>' +
  '<script>(function(){var u,r=0;try{u=new URL(location.href);r=+(u.searchParams.get("r")||0);}catch(e){u=null;}' +
  'var el=document.getElementById("s");' +
  'if(u&&r<4){u.searchParams.set("r",String(r+1));if(el)el.textContent="第 "+(r+2)+" 次尝试…";setTimeout(function(){location.replace(u.toString());},900);}' +
  'else{var b=document.getElementById("rt");if(b)b.style.display="inline-block";if(el)el.textContent="连了几次没通，关掉 WiFi 用流量、或等十几秒再点重试";}' +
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

      const netP = fetch(req, { cache: isData ? 'no-store' : 'default' }).then((r) => {
        if (good(r)) { const copy = r.clone(); cache.put(k, copy).catch(() => {}); return r; }
        return null;
      }).catch(() => null);

      /* 网络优先，但只等 6 秒（data 4.5 秒）：超时且手里有缓存就先给缓存，
         避免弱网下"一直转圈/白屏"；有缓存才允许超时回退，没缓存就继续等真结果。 */
      const r2 = await Promise.race([netP, timeout(isDoc ? 6000 : 4500)]);
      if (r2) return r2;
      if (cached) return cached;
      const r3 = await Promise.race([netP, timeout(15000)]);
      if (r3) return r3;
      if (isDoc) return new Response(RETRY_HTML, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    })());
    return;
  }

  const isUpload = /\/img\/uploads\//.test(url.pathname);

  if (isUpload) {
    /* 后台上传的图可能被同名覆盖，走网络优先，失败再用缓存 */
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(keyOf(url));
      try {
        const r = await fetch(req, { cache: 'no-store' });
        if (good(r)) { cache.put(keyOf(url), r.clone()).catch(() => {}); return r; }
      } catch (err) {}
      return hit || fetch(req);
    })());
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (good(r)) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return r;
    }).catch(() => hit))
  );
});
