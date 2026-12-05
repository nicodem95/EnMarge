import { timingSafeEqual } from "node:crypto";
import { and, asc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { assignments, demoSessions, pushDeliveries, pushSubscriptions, sessions } from "@/lib/db/schema";
import { digestPayload, reminderDays } from "@/lib/notifications";
import { pushConfiguration, pushStatus, sendPush } from "@/lib/push";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !pushConfiguration()) {
    console.error("Scheduled notifications are not configured.");
    return NextResponse.json({ error: "Configuration des rappels manquante." }, { status: 503 });
  }
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const now = new Date();
  const { today, tomorrow } = reminderDays(now);
  let sent = 0;
  let failed = 0;
  let expired = 0;
  let cursor: string | null = null;
  try {
    const db = getDatabase();
    await db.delete(pushDeliveries).where(lt(pushDeliveries.updatedAt, new Date(now.getTime() - 30 * 86400_000)));
    // A sending claim is never retried: the provider may already have accepted it.
    const uncertain = await db.update(pushDeliveries).set({ status: "uncertain", updatedAt: now })
      .where(and(eq(pushDeliveries.status, "sending"), lt(pushDeliveries.updatedAt, new Date(now.getTime() - 10 * 60_000))))
      .returning({ day: pushDeliveries.day });
    if (uncertain.length) console.error(`Unconfirmed notification deliveries: ${uncertain.length}.`);
    do {
      const batch = await db.select({
        id: pushSubscriptions.id, endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth, userId: pushSubscriptions.userId,
      }).from(pushSubscriptions).innerJoin(sessions, eq(sessions.sessionToken, pushSubscriptions.sessionToken))
        .where(and(gt(sessions.expires, now), cursor ? gt(pushSubscriptions.id, cursor) : undefined))
        .orderBy(asc(pushSubscriptions.id)).limit(25);
      if (!batch.length) break;
      for (const subscription of batch) {
        if (Date.now() - now.getTime() > 240_000) {
          console.error("Reminder batch exceeded its execution budget.");
          return NextResponse.json({ sent, failed, expired, error: "Envoi incomplet : limite de durée." }, { status: 503 });
        }
        const renders = await db.select({ id: assignments.id, deadline: assignments.deadline, submittedAt: assignments.submittedAt })
          .from(assignments).innerJoin(demoSessions, eq(demoSessions.id, assignments.demoSessionId))
          .where(and(eq(demoSessions.userId, subscription.userId), isNull(assignments.submittedAt),
            sql`substring(${assignments.deadline}, 1, 10) in (${today}, ${tomorrow})`));
        const payload = digestPayload(renders, now);
        if (!payload) continue;
        const claimed = await db.insert(pushDeliveries).values({ subscriptionId: subscription.id, day: today, status: "sending" })
          .onConflictDoNothing().returning({ day: pushDeliveries.day });
        if (!claimed.length) continue;
        try {
          await sendPush(subscription, payload);
          await db.update(pushDeliveries).set({ status: "sent", updatedAt: new Date() })
            .where(and(eq(pushDeliveries.subscriptionId, subscription.id), eq(pushDeliveries.day, today)));
          sent++;
        } catch (error) {
          const status = pushStatus(error);
          if (status === 404 || status === 410) {
            await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id));
            expired++;
          } else {
            // A timeout has an unknown outcome, so it is not retried automatically.
            await db.update(pushDeliveries).set({ status: status ? "failed" : "uncertain", updatedAt: new Date() })
              .where(and(eq(pushDeliveries.subscriptionId, subscription.id), eq(pushDeliveries.day, today)));
            console.error(`Notification delivery failed (status ${status ?? "unknown"}).`);
            failed++;
          }
        }
      }
      cursor = batch[batch.length - 1].id;
    } while (cursor);
    return NextResponse.json({ sent, failed, expired }, { status: failed || uncertain.length ? 503 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("The scheduled reminder database request failed.");
    return NextResponse.json({ error: "Impossible de terminer les rappels." }, { status: 503 });
  }
}
