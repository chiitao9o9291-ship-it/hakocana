/* ==========================================================================
   木箱スライド脱出パズル - Service Worker（完全オフライン・複数ゲーム共存対応）
   ========================================================================== */

/* キャッシュ名プレフィックスと現在のキャッシュバージョン
   ※ 同一ドメイン配下の他ゲームと衝突しない固有プレフィックスを使用 */
const CACHE_PREFIX = 'slide-escape-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;

/* オフライン起動に必要な静的アセット一覧（すべて相対パス指定） */
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icon.svg'
];

/* --------------------------------------------------------------------------
   インストール時：必要な全ファイルを事前キャッシュし、即座に待機解除
   -------------------------------------------------------------------------- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* --------------------------------------------------------------------------
   有効化時：このゲームの古いキャッシュのみを削除し、他ゲームのキャッシュは保持
   -------------------------------------------------------------------------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

/* --------------------------------------------------------------------------
   通信時：キャッシュ優先で応答し、機内モード・圏外でも確実に動作させる
   -------------------------------------------------------------------------- */
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // GET 以外の通信や別オリジンへのリクエストは対象外
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request)
        .then((networkResponse) => {
          // 正常な同一オリジン応答のみキャッシュへ保存
          if (
            networkResponse &&
            networkResponse.status === 200 &&
            networkResponse.type === 'basic'
          ) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return networkResponse;
        })
        .catch(() => {
          // 画面遷移リクエストがオフラインで失敗した場合は index.html を返す
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
