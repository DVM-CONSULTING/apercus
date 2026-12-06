/* Le partage Web Share Target doit être intercepté avant la navigation Workbox. */
const LIMITE_CONTACTS = 2 * 1024 * 1024;
self.addEventListener('fetch', (event) => {
  const cible = new URL('clients/importer/partage', self.registration.scope);
  if (event.request.method !== 'POST' || event.request.url !== cible.href) return;
  event.respondWith((async () => {
    const destination = new URL('clients/importer', self.registration.scope);
    try {
      const fichiers = (await event.request.formData()).getAll('contacts').filter((f) => f instanceof File);
      if (!fichiers.length || fichiers.reduce((s, f) => s + f.size, 0) > LIMITE_CONTACTS) throw new Error();
      const token = crypto.randomUUID();
      const entree = new URL('clients/importer/partage/' + token, self.registration.scope);
      const cache = await caches.open('clt-contacts-partages');
      await cache.put(entree, new Response(JSON.stringify(await Promise.all(fichiers.map((f) => f.text()))), {
        headers: { 'Content-Type': 'application/json', 'X-Depot': new Date().toISOString() },
      }));
      for (const requete of await cache.keys()) {
        const contenu = await cache.match(requete);
        if (Date.parse(contenu?.headers.get('X-Depot') ?? '') < Date.now() - 86400000) await cache.delete(requete);
      }
      destination.searchParams.set('partage', token);
    } catch {
      destination.searchParams.set('partage', 'erreur');
    }
    return Response.redirect(destination, 303);
  })());
});
