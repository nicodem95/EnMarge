import { randomBytes, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { getDatabase } from "./db";
import { assignments, demoSessions, pushDeliveries, pushSubscriptions, sessions, users } from "./db/schema";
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

  beforeEach(async () => {
    if (process.env.DATABASE_URL !== process.env.AUTH_TEST_DATABASE_URL) throw new Error("The integration tests require the isolated database.");
    vi.stubEnv("CRON_SECRET", "test-only-cron-secret");
    vi.mocked(sendPush).mockReset().mockResolvedValue(undefined);
    userId = randomUUID();
    token = randomUUID();
    await db().insert(users).values({ id: userId });
    await db().insert(sessions).values({ sessionToken: token, userId, expires: new Date(Date.now() + 86400_000) });
    const [owner] = await db().insert(demoSessions).values({
      userId, tokenHash: randomBytes(32).toString("hex"), expiresAt: new Date(Date.now() + 86400_000), initialized: true,
    }).returning({ id: demoSessions.id });
    await db().insert(assignments).values({
      id: randomUUID(), demoSessionId: owner.id, title: "Rendu synthétique privé",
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
});
