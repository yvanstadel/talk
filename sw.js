/* sw.js — 알림 받기 전용 (화면 저장·오프라인 기능 없음)
   GitHub Actions(.github/scripts/notify.py)가 보낸 알림을 띄우고, 누르면 앱을 엶 */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
    var d = {};
    try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
    e.waitUntil(self.registration.showNotification(d.title || '새 메시지', {
        body: d.body || '',
        icon: 'icon.png',
        badge: 'icon.png',
        tag: d.tag || 'chat',
        renotify: true,
        data: { url: './' + (d.tag === 'letter' ? '#letters' : '') }
    }));
});

self.addEventListener('notificationclick', function (e) {
    e.notification.close();
    var url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
        for (var i = 0; i < cs.length; i++) {
            if (cs[i].url.indexOf(self.registration.scope) === 0 && 'focus' in cs[i]) return cs[i].focus();
        }
        return self.clients.openWindow(url);
    }));
});
