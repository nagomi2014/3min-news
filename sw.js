// 2026-12-18 アプリ終了：古いキャッシュを消して、このサービスワーカー自身も外れる
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.map((k) => caches.delete(k)));
  await self.registration.unregister();
  const wins = await self.clients.matchAll({ type: 'window' });
  wins.forEach((c) => c.navigate(c.url));
})()));
