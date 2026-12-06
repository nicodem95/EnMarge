import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";

test("affiche le programme réel dans Profil, suit les statuts et ouvre le bon rendu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date(2026, 11, 7, 9));
  const session = await page.request.get("/api/demo-state");
  expect(session.ok()).toBeTruthy();
  expect((await page.request.put("/api/demo-state", {
    headers: { Origin: new URL(session.url()).origin },
    data: {
      subjects: [],
      assignments: [{
        id: "programme", title: "Rendu des révisions", subject: "", instructions: "", documentUrl: "", submissionUrl: "",
        deadline: "2026-12-20T18:00", finished: false, submittedAt: null,
        steps: [
          { id: "a", title: "Lire le texte", date: "2026-12-07", done: false, durationMinutes: 75 },
          { id: "b", title: "Vérifier les références", date: "2026-12-07", done: false },
          { id: "c", title: "Préparer le plan", date: "2026-12-07", done: true, durationMinutes: 45 },
        ],
      }],
    },
  })).status()).toBe(204);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ton programme aujourd’hui" })).toBeVisible();
  await expect(page.getByText("1 h 15 + 1 étape sans durée", { exact: true })).toBeVisible();
  await expect(page.locator(".pwa-profile")).toContainText("Aucun envoi entre 22 h et 8 h");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.getByRole("button", { name: /Vérifier les références.*Rendu des révisions/ }).click();
  const detail = page.getByRole("dialog", { name: "Rendu des révisions" });
  await detail.getByRole("checkbox", { name: "Vérifier les références", exact: true }).check();
  await detail.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.getByText("1 h 15", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Lire le texte.*Rendu des révisions/ }).click();
  await detail.getByRole("checkbox", { name: "Vérifier les références", exact: true }).uncheck();
  await detail.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.getByText("1 h 15 + 1 étape sans durée", { exact: true })).toBeVisible();
});

test("installe le carnet avec ses icônes et affiche une reprise hors connexion sans données privées", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ id: "/", start_url: "/", scope: "/", display: "standalone" });
  for (const size of [180, 192, 512]) {
    const response = await page.request.get(size === 180 ? "/apple-touch-icon.png" : `/icon-${size}.png`);
    expect(response.ok()).toBe(true);
    const png = await response.body();
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await expect(page.getByRole("heading", { name: "En Marge sur ton iPhone" })).toBeVisible();
  await expect(page.locator(".pwa-profile")).toContainText("Ajouter à l’écran d’accueil");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 375);
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true, configurable: true }));
  await page.reload();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await expect(page.getByRole("heading", { name: "En Marge sur ton iPhone" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("La connexion est interrompue.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "rouvre ton agenda" })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "rouvre ton agenda" }).click();
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
});

test("ouvre seulement un rendu de la session depuis une notification", async ({ page, context, baseURL }) => {
  if (!baseURL) throw new Error("Missing base URL.");
  await context.request.get("/api/demo-state");
  const response = await context.request.put("/api/demo-state", {
    headers: { Origin: baseURL },
    data: { subjects: [], assignments: [{
      id: "own-render", title: "Rendu synthétique", subject: "", deadline: "2027-01-20T18:00",
      instructions: "", documentUrl: "", submissionUrl: "", finished: false, submittedAt: null, steps: [],
    }] },
  });
  expect(response.status()).toBe(204);
  await page.goto("/?rendu=other-user-render");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/?rendu=own-render");
  await expect(page.getByRole("dialog", { name: "Rendu synthétique" })).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", {
    data: { type: "OPEN_REMINDER", assignmentId: "own-render" },
  })));
  await expect(page.getByRole("dialog", { name: "Rendu synthétique" })).toBeVisible();
});

test("isole les abonnements et ne demande l’autorisation qu’après un appui volontaire", async ({ page, context, baseURL }) => {
  const databaseUrl = process.env.AUTH_TEST_DATABASE_URL;
  test.skip(!databaseUrl, "Nécessite une base de test isolée.");
  if (!databaseUrl || !baseURL) throw new Error("Missing test environment.");
  const pool = new Pool({ connectionString: databaseUrl });
  const userA = randomUUID();
  const userB = randomUUID();
  const tokenA = randomUUID();
  const tokenB = randomUUID();
  const endpoint = `https://web.push.apple.com/test-${userA}`;
  const keys = { p256dh: createECDH("prime256v1").generateKeys().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  const subscription = { endpoint, keys };
  try {
    expect((await context.request.get("/api/notifications")).status()).toBe(401);
    await pool.query("insert into users (id) values ($1), ($2)", [userA, userB]);
    await pool.query("insert into sessions (session_token,user_id,expires) values ($1,$2,now()+interval '1 day'),($3,$4,now()+interval '1 day')", [tokenA, userA, tokenB, userB]);
    await context.addCookies([{ name: "authjs.session-token", value: tokenA, url: baseURL }]);
    expect((await context.request.post("/api/notifications", { headers: { Origin: baseURL }, data: subscription })).status()).toBe(200);
    expect((await context.request.post("/api/notifications", { headers: { Origin: "https://attacker.test" }, data: subscription })).status()).toBe(403);
    expect((await context.request.post("/api/notifications", { headers: { Origin: baseURL }, data: { ...subscription, endpoint: "https://127.0.0.1/push" } })).status()).toBe(400);
    expect((await context.request.post("/api/notifications", { headers: { Origin: baseURL }, data: { endpoint, keys: { ...keys, p256dh: "B".repeat(87) } } })).status()).toBe(400);
    await context.addCookies([{ name: "authjs.session-token", value: tokenB, url: baseURL }]);
    const settingsB = await (await context.request.get(`/api/notifications?endpoint=${encodeURIComponent(endpoint)}`)).json();
    expect(settingsB.enabled).toBe(false);
    expect((await context.request.post("/api/notifications", { headers: { Origin: baseURL }, data: subscription })).status()).toBe(409);
    await context.request.delete("/api/notifications", { headers: { Origin: baseURL }, data: { endpoint } });
    expect((await pool.query("select user_id from push_subscriptions where endpoint=$1", [endpoint])).rows).toEqual([{ user_id: userA }]);
    await context.addCookies([{ name: "authjs.session-token", value: tokenA, url: baseURL }]);
    await context.request.get("/api/demo-state");
    await context.request.put("/api/demo-state", { headers: { Origin: baseURL }, data: { subjects: [{ name: "Matière de test", color: "#9e285a", archived: false }], assignments: [] } });
    await context.request.delete("/api/notifications", { headers: { Origin: baseURL }, data: { endpoint } });
    await page.addInitScript(({ endpoint, keys }) => {
      let requests = 0;
      let current: { endpoint: string; expirationTime: null; toJSON: () => object; unsubscribe: () => Promise<boolean> } | null = null;
      class FakeNotification {
        static permission = "default";
        static async requestPermission() { requests++; FakeNotification.permission = "denied"; return "denied"; }
      }
      Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true });
      Object.defineProperty(window, "PushManager", { value: class {}, configurable: true });
      Object.defineProperty(window, "__permissionRequests", { get: () => requests });
      Object.defineProperty(navigator, "standalone", { value: true, configurable: true });
      Object.defineProperty(navigator.serviceWorker, "getRegistration", { value: async () => ({
        active: {}, pushManager: {
          getSubscription: async () => current,
          subscribe: async () => {
            current = {
              endpoint, expirationTime: null,
              toJSON: () => ({ endpoint, keys }),
              unsubscribe: async () => { current = null; return true; },
            };
            return current;
          },
        },
      }) });
    }, { endpoint, keys });
    await page.goto("/");
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    const activate = page.getByRole("button", { name: "Activer les rappels sur cet appareil" });
    await expect(activate).toBeVisible();
    expect(await page.evaluate(() => "__permissionRequests" in window ? window.__permissionRequests : -1)).toBe(0);
    await activate.click();
    await expect(page.getByText("Les notifications sont refusées.", { exact: false })).toBeVisible();
    await expect(activate).toHaveCount(0);
    expect(await page.evaluate(() => "__permissionRequests" in window ? window.__permissionRequests : -1)).toBe(1);
    await expect(page.getByRole("heading", { name: "À surveiller dans ton carnet" })).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(Notification, "permission", { value: "granted", writable: true });
      window.dispatchEvent(new Event("focus"));
    });
    await expect(activate).toBeVisible();
    await activate.click();
    const deactivate = page.getByRole("button", { name: "Désactiver les rappels", exact: true });
    await expect(deactivate).toBeVisible();
    expect((await pool.query("select user_id from push_subscriptions where endpoint=$1", [endpoint])).rows).toEqual([{ user_id: userA }]);
    await deactivate.click();
    await expect(activate).toBeVisible();
    expect((await pool.query("select user_id from push_subscriptions where endpoint=$1", [endpoint])).rows).toHaveLength(0);
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const retry = page.getByRole("button", { name: "Réessayer", exact: true });
    await expect(retry).toBeVisible();
    await expect(page.getByText("Les rappels push ne sont pas encore configurés sur le serveur.")).toHaveCount(0);
    await context.setOffline(false);
    await retry.click();
    await expect(activate).toBeVisible();
    expect(await page.evaluate(() => "__permissionRequests" in window ? window.__permissionRequests : -1)).toBe(1);
    await pool.query("delete from sessions where session_token=$1", [tokenA]);
    expect((await context.request.get("/api/notifications")).status()).toBe(401);
  } finally {
    await pool.query("delete from demo_sessions where user_id in ($1,$2)", [userA, userB]);
    await pool.query("delete from users where id in ($1,$2)", [userA, userB]);
    await pool.end();
  }
});
