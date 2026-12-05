import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

it("affiche un push et ouvre le rendu dans l’app existante sans recharger une saisie", async () => {
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const showNotification = vi.fn().mockResolvedValue(undefined);
  const client = { url: "https://example.test/", focus: vi.fn().mockResolvedValue(undefined), postMessage: vi.fn() };
  const openWindow = vi.fn();
  runInNewContext(readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8"), {
    URL, Response, console: { error: vi.fn() },
    self: {
      addEventListener: (name: string, handler: (event: Record<string, unknown>) => void) => handlers.set(name, handler),
      location: { origin: "https://example.test" },
      registration: { showNotification },
      clients: { matchAll: async () => [client], openWindow },
    },
  });
  let work = Promise.resolve();
  const waitUntil = (promise: Promise<void>) => { work = promise; };
  handlers.get("push")?.({ waitUntil, data: { json: () => ({ body: "2 rendus à déposer.", tag: "daily", url: "/?rendu=mine" }) } });
  await work;
  expect(showNotification).toHaveBeenCalledWith("En Marge", expect.objectContaining({
    body: "2 rendus à déposer.", icon: "/icon-192.png", tag: "daily", data: { url: "/?rendu=mine" },
  }));
  handlers.get("notificationclick")?.({ waitUntil, notification: { close: vi.fn(), data: { url: "/?rendu=mine" } } });
  await work;
  expect(client.focus).toHaveBeenCalledTimes(1);
  expect(client.postMessage).toHaveBeenCalledWith({ type: "OPEN_REMINDER", assignmentId: "mine" });
  expect(openWindow).not.toHaveBeenCalled();
  handlers.get("notificationclick")?.({ waitUntil, notification: { close: vi.fn(), data: { url: "https://attacker.test/" } } });
  await work;
  expect(client.focus).toHaveBeenCalledTimes(1);
  expect(openWindow).not.toHaveBeenCalled();
});
