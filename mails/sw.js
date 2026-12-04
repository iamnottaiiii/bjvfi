/* Bjvfi Mail service worker: Web Push display for new mail. There is deliberately no fetch
   handling: the app keeps loading exactly as before, this worker only shows notifications. */
self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = data.title || 'New mail';
  var options = {
    body: data.body || 'You have a new email',
    icon: '/mails/icon-192.png',
    badge: '/mails/icon-192.png',
    tag: data.tag || 'bjvfi-mail',
    data: { url: data.url || '/mails/', threadId: data.threadId || null }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || '/mails/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf('/mails') > -1 && 'focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
