/* No private pages or API responses are cached. */
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let data;
    try {
      data = event.data?.json();
    } catch {
      console.error("Invalid En Marge push payload.");
    }
    await self.registration.showNotification("En Marge", {
      body: typeof data?.body === "string" ? data.body : "Ouvre En Marge pour consulter tes rappels.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: typeof data?.tag === "string" ? data.tag : "en-marge-reminder",
      data: { url: typeof data?.url === "string" ? data.url : "/" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL(event.notification.data?.url || "/", self.location.origin);
    if (target.origin !== self.location.origin || target.pathname !== "/") {
      console.error("Invalid En Marge notification destination.");
      return;
    }
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === target.origin);
    if (existing) {
      await existing.focus();
      existing.postMessage({ type: "OPEN_REMINDER", assignmentId: target.searchParams.get("rendu") });
    } else {
      await self.clients.openWindow(target.href);
    }
  })());
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    try {
      if (!event.oldSubscription) throw new Error("Missing previous subscription.");
      const settings = await fetch(`/api/notifications?endpoint=${encodeURIComponent(event.oldSubscription.endpoint)}`, { cache: "no-store" });
      if (!settings.ok || !(await settings.json()).enabled) throw new Error("The previous subscription is no longer active for this session.");
      const current = event.newSubscription ?? await self.registration.pushManager.subscribe(event.oldSubscription.options);
      const saved = await fetch("/api/notifications", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(current.toJSON()),
      });
      if (!saved.ok) throw new Error("Renewed subscription could not be saved.");
      if (event.oldSubscription.endpoint !== current.endpoint) {
        const removed = await fetch("/api/notifications", {
          method: "DELETE", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: event.oldSubscription.endpoint }),
        });
        if (!removed.ok) throw new Error("Previous subscription could not be removed.");
      }
    } catch {
      console.error("En Marge push renewal failed. Reopen notification settings to reactivate reminders.");
    }
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>En Marge hors connexion</title><body style="background:#FFF5F8;color:#301A2A;font:18px system-ui;padding:32px"><h1>en marge.</h1><p>La connexion est interrompue. Tes données privées ne sont pas mises en cache ici.</p><p>Retrouve ta connexion, puis <a href="/">rouvre ton agenda</a>.</p></body></html>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  )));
});
