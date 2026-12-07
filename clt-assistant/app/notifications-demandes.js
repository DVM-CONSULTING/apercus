/* Chargé par le service worker. Seul l’identifiant d’une demande peut ouvrir une page. */
self.addEventListener('push', (evenement) => {
  let d;
  try { d = evenement.data?.json(); } catch { return; }
  if (!d || typeof d.id !== 'string' || !/^dem_[a-z0-9-]+$/i.test(d.id) || typeof d.corps !== 'string') return;
  evenement.waitUntil(self.registration.showNotification('Nouvelle demande', {
    body: d.corps.slice(0, 250), tag: d.id, data: { demande: d.id }, icon: new URL('apple-touch-icon.png', self.registration.scope).href,
  }));
});
self.addEventListener('notificationclick', (evenement) => {
  const id = evenement.notification.data?.demande;
  if (typeof id !== 'string' || !/^dem_[a-z0-9-]+$/i.test(id)) return;
  evenement.notification.close();
  const chemin = new URL('demandes/' + id, self.registration.scope).href;
  evenement.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existante = fenetres.find((c) => c.url.startsWith(self.registration.scope));
    if (existante) {
      const suite = await existante.navigate(chemin);
      if (suite) { await suite.focus(); return; }
    }
    await self.clients.openWindow(chemin);
  })());
});
