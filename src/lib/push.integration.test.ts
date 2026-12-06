import { randomBytes, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDatabase } from "./db";
import { assignments, assignmentSteps, demoSessions, pushDeliveries, pushSubscriptions, sessions, users } from "./db/schema";
import { reminderDays } from "./notifications";
import { GET } from "@/app/api/cron/reminders/route";
import { sendPush } from "./push";

vi.mock("@/lib/push", () => ({
  pushConfiguration: () => ({ publicKey: "test", privateKey: "test", subject: "https://example.test" }),
  sendPush: vi.fn(),
  pushStatus: (error: unknown) => typeof error === "object" && error && "statusCode" in error ? error.statusCode : null,
}));

describe.skipIf(!process.env.AUTH_TEST_DATABASE_URL)("envoi quotidien sur base isolée", () => {
  const db = getDatabase;
  let userId: string;
  let token: string;
  let subscriptionId: string;
  let ownerId: string;
  let assignmentId: string;

  beforeEach(async () => {
    if (process.env.DATABASE_URL !== process.env.AUTH_TEST_DATABASE_URL) throw new Error("The integration tests require the isolated database.");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T08:05:00Z"));
    vi.stubEnv("CRON_SECRET", "test-only-cron-secret");
    vi.mocked(sendPush).mockReset().mockResolvedValue(undefined);
    userId = randomUUID();
    token = randomUUID();
    await db().insert(users).values({ id: userId });
    await db().insert(sessions).values({ sessionToken: token, userId, expires: new Date(Date.now() + 7 * 86400_000) });
    const [owner] = await db().insert(demoSessions).values({
      userId, tokenHash: randomBytes(32).toString("hex"), expiresAt: new Date(Date.now() + 7 * 86400_000), initialized: true,
    }).returning({ id: demoSessions.id });
    ownerId = owner.id;
    assignmentId = randomUUID();
    await db().insert(assignments).values({
      id: assignmentId, demoSessionId: owner.id, title: "Rendu synthétique privé",
      deadline: `${reminderDays(new Date()).tomorrow}T18:00`,
    });
    const [subscription] = await db().insert(pushSubscriptions).values({
      userId, sessionToken: token, endpoint: `https://web.push.apple.com/test-${userId}`, p256dh: "test-key", auth: "test-auth",
    }).returning({ id: pushSubscriptions.id });
    subscriptionId = subscription.id;
  });

  afterEach(async () => {
    await db().delete(demoSessions).where(eq(demoSessions.userId, userId));
    await db().delete(users).where(eq(users.id, userId));
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  const invoke = () => GET(new Request("http://localhost/api/cron/reminders", { headers: { authorization: "Bearer test-only-cron-secret" } }));

  it("authentifie le cron et empêche les doubles envois, y compris concurrents", async () => {
    expect((await GET(new Request("http://localhost/api/cron/reminders"))).status).toBe(401);
    expect(sendPush).not.toHaveBeenCalled();
    const results = await Promise.all([invoke(), invoke()]);
    expect(results.every((response) => response.status === 200)).toBe(true);
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(vi.mocked(sendPush).mock.calls)).not.toContain("Rendu synthétique privé");
    expect((await invoke()).status).toBe(200);
    expect(sendPush).toHaveBeenCalledTimes(1);
  });

  it("supprime les abonnements expirés du fournisseur et les envois après déconnexion", async () => {
    vi.mocked(sendPush).mockRejectedValueOnce({ statusCode: 410 });
    expect((await invoke()).status).toBe(200);
    expect(await db().select().from(pushSubscriptions).where(eq(pushSubscriptions.id, subscriptionId))).toHaveLength(0);
    await db().insert(pushSubscriptions).values({
      userId, sessionToken: token, endpoint: `https://web.push.apple.com/new-${userId}`, p256dh: "test-key", auth: "test-auth",
    });
    await db().delete(sessions).where(eq(sessions.sessionToken, token));
    expect((await invoke()).status).toBe(200);
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(await db().select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId))).toHaveLength(0);
  });

  it("signale les erreurs et ne renvoie pas un envoi au résultat incertain", async () => {
    vi.mocked(sendPush).mockRejectedValueOnce(new Error("Simulated timeout"));
    expect((await invoke()).status).toBe(503);
    expect(await db().select({ status: pushDeliveries.status }).from(pushDeliveries)
      .where(eq(pushDeliveries.subscriptionId, subscriptionId))).toEqual([{ status: "uncertain" }]);
    expect((await invoke()).status).toBe(200);
    expect(sendPush).toHaveBeenCalledTimes(1);
  });

  it("envoie les trois événements sans que le résumé bloque les alertes du même jour", async () => {
    await invoke();
    vi.setSystemTime(new Date("2026-12-07T17:05:00Z"));
    await Promise.all([invoke(), invoke()]);
    vi.setSystemTime(new Date("2026-12-08T15:05:00Z"));
    await Promise.all([invoke(), invoke()]);
    expect(sendPush).toHaveBeenCalledTimes(3);
    const deliveries = await db().select({ key: pushDeliveries.eventKey, status: pushDeliveries.status })
      .from(pushDeliveries).where(eq(pushDeliveries.subscriptionId, subscriptionId));
    expect(deliveries).toEqual(expect.arrayContaining([
      { key: "daily", status: "sent" },
      { key: `eve:${assignmentId}:2026-12-08T18:00`, status: "sent" },
      { key: `near:${assignmentId}:2026-12-08T18:00`, status: "sent" },
    ]));
    expect(JSON.stringify(vi.mocked(sendPush).mock.calls)).not.toContain("Rendu synthétique privé");
  });

  it("rappelle une étape sans durée même sans dépôt proche et suit sa coche/décoche", async () => {
    await db().update(assignments).set({ deadline: "2026-12-20T18:00" }).where(eq(assignments.id, assignmentId));
    await db().insert(assignmentSteps).values({
      id: "unknown", demoSessionId: ownerId, assignmentId, title: "Étape synthétique privée",
      date: "2026-12-07", done: true, position: 0,
    });
    await invoke();
    expect(sendPush).not.toHaveBeenCalled();
    await db().update(assignmentSteps).set({ done: false }).where(eq(assignmentSteps.demoSessionId, ownerId));
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(sendPush).mock.calls[0][1];
    expect(payload.body).toContain("1 étape sans durée");
    expect(payload.body).not.toContain("Libre");
    expect(payload.url).toBe("/");
    expect(JSON.stringify(payload)).not.toContain("Étape synthétique privée");
  });

  it("actualise l’alerte quand l’échéance change et l’arrête après dépôt", async () => {
    vi.setSystemTime(new Date("2026-12-08T15:05:00Z"));
    await db().update(assignments).set({ deadline: "2026-12-08T20:00" }).where(eq(assignments.id, assignmentId));
    await invoke();
    expect(sendPush).not.toHaveBeenCalled();
    await db().update(assignments).set({ deadline: "2026-12-08T18:00", submittedAt: new Date().toISOString() })
      .where(eq(assignments.id, assignmentId));
    await invoke();
    expect(sendPush).not.toHaveBeenCalled();
    await db().update(assignments).set({ submittedAt: null, finished: true }).where(eq(assignments.id, assignmentId));
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendPush).mock.calls[0][1].urgency).toBe("high");
  });

  it("respecte le silence nocturne et expire l’alerte avancée avant 22 h", async () => {
    await db().update(assignments).set({ deadline: "2026-12-08T08:00" }).where(eq(assignments.id, assignmentId));
    vi.setSystemTime(new Date("2026-12-07T20:35:00Z"));
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendPush).mock.calls[0][1].ttl).toBe(25 * 60);
    vi.setSystemTime(new Date("2026-12-07T21:05:00Z"));
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
  });

  it("réessaie un refus serveur confirmé sans répéter les envois acceptés", async () => {
    vi.mocked(sendPush).mockRejectedValueOnce({ statusCode: 503 });
    expect((await invoke()).status).toBe(503);
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2026-12-07T08:20:00Z"));
    await Promise.all([invoke(), invoke()]);
    expect(sendPush).toHaveBeenCalledTimes(2);
    expect(await db().select({ status: pushDeliveries.status }).from(pushDeliveries)
      .where(eq(pushDeliveries.subscriptionId, subscriptionId))).toEqual([{ status: "sent" }]);
  });

  it("respecte un résumé déjà envoyé par l’ancienne version après la migration", async () => {
    await db().insert(pushDeliveries).values({ subscriptionId, day: "2026-12-07", status: "sent" });
    await invoke();
    expect(sendPush).not.toHaveBeenCalled();
    vi.setSystemTime(new Date("2026-12-07T17:05:00Z"));
    await invoke();
    expect(sendPush).toHaveBeenCalledTimes(1);
    expect(vi.mocked(sendPush).mock.calls[0][1].body).toContain("Demain");
  });
});
