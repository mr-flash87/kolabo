/* KOLABO – réception des notifications push (chargé par le service worker principal) */
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { title: 'KOLABO', body: event.data && event.data.text() } }
  const title = d.title || 'KOLABO'
  const options = {
    body: d.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || '/accueil' },
    vibrate: [80, 40, 80],
  }
  event.waitUntil((async () => {
    await self.registration.showNotification(title, options)
    if (self.navigator && 'setAppBadge' in self.navigator && d.badge) { try { await self.navigator.setAppBadge(d.badge) } catch {} }
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/accueil', self.location.origin).href
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const w of wins) {
      if (w.url.startsWith(self.location.origin)) { await w.focus(); if ('navigate' in w) await w.navigate(url); return }
    }
    await self.clients.openWindow(url)
  })())
})
