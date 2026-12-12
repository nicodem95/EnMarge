import { timingSafeEqual } from "node:crypto";
import { and, asc, eq, gt, isNull, lt, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/db";
import { assignments, assignmentSteps, demoSessions, pushDeliveries, pushSubscriptions, sessions } from "@/lib/db/schema";
import { rolloverOverdueStepsAll } from "@/lib/db/demo-state";
import { deadlineReminders, morningReminder, reminderDateTime, reminderDays, reminderHours, type Reminder } from "@/lib/notifications";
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
  let rolledOver = 0;
  try {
    rolledOver = await rolloverOverdueStepsAll(now);
  } catch {
    console.error("Automatic step rollover failed.");
    return NextResponse.json({ error: "Impossible de reporter les étapes en retard." }, { status: 503 });
  }
  if (!reminderHours(now)) return NextResponse.json({ sent: 0, failed: 0, expired: 0, rolledOver });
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
          return NextResponse.json({ sent, failed, expired, rolledOver, error: "Envoi incomplet : limite de durée." }, { status: 503 });
        }
        const renders = await db.select({ id: assignments.id, deadline: assignments.deadline, submittedAt: assignments.submittedAt })
          .from(assignments).innerJoin(demoSessions, eq(demoSessions.id, assignments.demoSessionId))
          .where(and(eq(demoSessions.userId, subscription.userId), isNull(assignments.submittedAt),
            sql`substring(${assignments.deadline}, 1, 10) in (${today}, ${tomorrow})`));
        const deliveryNow = new Date();
        const time = reminderDateTime(deliveryNow).slice(11);
        const work = time >= "09:00" && time < "09:30" ? await db.select({
          date: assignmentSteps.date, done: assignmentSteps.done, durationMinutes: assignmentSteps.durationMinutes,
        }).from(assignmentSteps).innerJoin(demoSessions, eq(demoSessions.id, assignmentSteps.demoSessionId))
          .where(and(eq(demoSessions.userId, subscription.userId), eq(assignmentSteps.date, today), eq(assignmentSteps.done, false))) : [];
        const reminders: Reminder[] = [];
        const morning = morningReminder(renders, work, deliveryNow);
        if (morning) reminders.push(morning);
        for (const render of renders) {
          try {
            reminders.push(...deadlineReminders(render, deliveryNow));
          } catch {
            console.error("An assignment deadline is invalid for Europe/Paris reminders.");
            failed++;
          }
        }
        for (const reminder of reminders) {
          if (!reminderHours(new Date()) || reminder.expiresAt.getTime() <= Date.now()) continue;
          const delivery = and(
            eq(pushDeliveries.subscriptionId, subscription.id), eq(pushDeliveries.day, today),
            eq(pushDeliveries.eventKey, reminder.key),
          );
          let claimed = await db.insert(pushDeliveries).values({
            subscriptionId: subscription.id, day: today, eventKey: reminder.key, status: "sending",
          }).onConflictDoNothing().returning({ day: pushDeliveries.day });
          if (!claimed.length) {
            claimed = await db.update(pushDeliveries).set({ status: "sending", updatedAt: new Date() })
              .where(and(delivery, eq(pushDeliveries.status, "retryable"),
                lte(pushDeliveries.updatedAt, new Date(Date.now() - 15 * 60_000))))
              .returning({ day: pushDeliveries.day });
          }
          if (!claimed.length) continue;
          try {
            if (!reminderHours(new Date()) || reminder.expiresAt.getTime() <= Date.now()) {
              await db.update(pushDeliveries).set({ status: "skipped", updatedAt: new Date() }).where(delivery);
              continue;
            }
            await sendPush(subscription, { ...reminder.payload, ttl: Math.max(1, Math.floor((reminder.expiresAt.getTime() - Date.now()) / 1000)) });
            await db.update(pushDeliveries).set({ status: "sent", updatedAt: new Date() }).where(delivery);
            sent++;
          } catch (error) {
            const status = pushStatus(error);
            if (status === 404 || status === 410) {
              await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id));
              expired++;
              break;
            } else {
              // A timeout has an unknown outcome, so it is not retried automatically.
              await db.update(pushDeliveries).set({
                status: status && status >= 500 && status < 600 ? "retryable" : status ? "failed" : "uncertain",
                updatedAt: new Date(),
              }).where(delivery);
              console.error(`Notification delivery failed (status ${status ?? "unknown"}).`);
              failed++;
            }
          }
        }
      }
      cursor = batch[batch.length - 1].id;
    } while (cursor);
    return NextResponse.json({ sent, failed, expired, rolledOver }, { status: failed || uncertain.length ? 503 : 200, headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("The scheduled reminder database request failed.");
    return NextResponse.json({ error: "Impossible de terminer les rappels." }, { status: 503 });
  }
}
