/* Bjvfi Mail service worker: Web Push display for new mail. There is deliberately no fetch
   handling: the app keeps loading exactly as before, this worker only shows notifications.
   2026-12-11: per-thread tags with renotify (mails no longer replace each other),
   the app badge count rides in the payload, a tap opens the named thread, and a
   rotated subscription resubscribes itself and tells open copies to re-register. */
self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = data.title || 'New mail';
  var options = {
    body: data.body || 'You have a new email',
    icon: '/mails/icon-192.png',
    badge: '/mails/icon-192.png',
    tag: data.tag || 'bjvfi-mail',
    renotify: true,
    data: {
      url: data.url || '/mails/',
      threadId: (data.threadId == null ? null : data.threadId),
      account: data.account || null
    }
  };
  var jobs = [self.registration.showNotification(title, options)];
  if (typeof data.badgeCount === 'number' && self.navigator && self.navigator.setAppBadge) {
    jobs.push(self.navigator.setAppBadge(data.badgeCount).catch(function () {}));
  }
  event.waitUntil(Promise.all(jobs));
});
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var d = event.notification.data || {};
  var url = d.url || '/mails/';
  /* Payload urls arrive query-only ('?thread=..&account=..') so each app
     resolves them against its own scope; older absolute paths still work. */
  var target;
  try { target = new URL(url, self.registration.scope).href; }
  catch (e) { target = url; }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf('/mails') > -1 && 'focus' in c) {
          if (d.threadId != null) {
            try { c.postMessage({ type: 'open-thread', threadId: d.threadId, account: d.account || null }); } catch (e) {}
          }
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
self.addEventListener('pushsubscriptionchange', function (event) {
  /* The push service rotated or dropped the subscription. Resubscribe
     with the same key right away; open copies re-register the new
     endpoint under every account, and if none are open the next app
     open re-registers it (pushSync always re-POSTs now). */
  var key = event.oldSubscription && event.oldSubscription.options
    ? event.oldSubscription.options.applicationServerKey : null;
  if (!key) return;
  event.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .then(function () {
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      })
      .then(function (list) {
        list.forEach(function (c) {
          try { c.postMessage({ type: 'push-subscription-changed' }); } catch (e) {}
        });
      })
      .catch(function () {})
  );
});
