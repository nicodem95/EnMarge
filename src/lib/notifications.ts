import { z } from "zod";
import { dayLoad, formatLoad, type Step } from "./demo";

const reminderClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048).refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && (!url.port || url.port === "443")
      && (["web.push.apple.com", "fcm.googleapis.com", "updates.push.services.mozilla.com"].includes(url.hostname)
        || url.hostname.endsWith(".notify.windows.com"));
  }, "Service de notifications non reconnu."),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}={0,1}$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}={0,2}$/),
  }),
});

export const notificationSettingsSchema = z.object({
  configured: z.boolean(),
  publicKey: z.string().nullable(),
  enabled: z.boolean(),
});

export function reminderDateTime(now: Date) {
  const parts = reminderClock.formatToParts(now);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === name)!.value;
  return `${part("year").padStart(4, "0")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function shiftDay(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function reminderDays(now: Date) {
  const today = reminderDateTime(now).slice(0, 10);
  return { today, tomorrow: shiftDay(today, 1) };
}

export function reminderInstant(value: string): Date {
  const wall = new Date(`${value}Z`);
  if (!Number.isFinite(wall.getTime()) || wall.toISOString().slice(0, 16) !== value) {
    throw new Error("Invalid reminder date.");
  }
  // Try both offsets around DST; for a repeated hour, warn before its first occurrence.
  const candidates = [-12, 12].map((hours) => {
    const sample = new Date(wall.getTime() + hours * 3600_000);
    const offset = new Date(`${reminderDateTime(sample)}Z`).getTime() - sample.getTime();
    return new Date(wall.getTime() - offset);
  }).filter((date) => reminderDateTime(date) === value);
  if (!candidates.length) throw new Error("This deadline time does not exist in Europe/Paris.");
  return new Date(Math.min(...candidates.map((date) => date.getTime())));
}

export function reminderHours(now: Date) {
  const time = reminderDateTime(now).slice(11);
  return time >= "08:00" && time < "22:00";
}

type ReminderAssignment = { id: string; deadline: string; submittedAt?: string | null };
type PlannedStep = Pick<Step, "date" | "done" | "durationMinutes">;
export type ReminderPayload = { body: string; tag: string; url: string; ttl?: number; urgency?: "normal" | "high" };
export type Reminder = { key: string; payload: ReminderPayload; expiresAt: Date };

export function dailyRenders<T extends ReminderAssignment>(items: T[], now: Date): T[] {
  const days = reminderDays(now);
  return items.filter((item) => !item.submittedAt && [days.today, days.tomorrow].includes(item.deadline.slice(0, 10)))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

export function digestPayload(items: ReminderAssignment[], now: Date, steps: PlannedStep[] = []): ReminderPayload | null {
  const due = dailyRenders(items, now);
  const load = dayLoad([{ steps }], reminderDays(now).today);
  if (!due.length && !load.count) return null;
  const work = load.count ? `Ton programme : ${load.count} étape${load.count > 1 ? "s" : ""} à faire · ${formatLoad(load)}. ` : "";
  const localNow = reminderDateTime(now);
  const overdue = due.filter((item) => item.deadline <= localNow).length;
  const upcoming = due.length - overdue;
  const deposits = upcoming ? `${upcoming} rendu${upcoming > 1 ? "s" : ""} à déposer aujourd’hui ou demain. ` : "";
  const late = overdue ? `${overdue} échéance${overdue > 1 ? "s" : ""} du jour dépassée${overdue > 1 ? "s" : ""}. ` : "";
  return {
    body: `${work}${deposits}${late}Consulte les dates et heures dans ton agenda.`,
    tag: `en-marge-${reminderDays(now).today}`,
    url: load.count ? "/" : `/?rendu=${encodeURIComponent(due[0].id)}`,
  };
}

function dueNow(target: Date, now: Date) {
  const delay = now.getTime() - target.getTime();
  return reminderHours(now) && delay >= 0 && delay < 30 * 60_000;
}

export function morningReminder(items: ReminderAssignment[], steps: PlannedStep[], now: Date): Reminder | null {
  const today = reminderDays(now).today;
  if (!dueNow(reminderInstant(`${today}T09:00`), now)) return null;
  const payload = digestPayload(items, now, steps);
  return payload ? { key: "daily", payload, expiresAt: new Date(now.getTime() + 7200_000) } : null;
}

export function deadlineReminders(item: ReminderAssignment, now: Date): Reminder[] {
  if (item.submittedAt || !reminderHours(now)) return [];
  const deadline = reminderInstant(item.deadline);
  if (deadline <= now) return [];
  const eve = reminderInstant(`${shiftDay(item.deadline.slice(0, 10), -1)}T18:00`);
  let near = new Date(deadline.getTime() - 2 * 3600_000);
  const nearLocal = reminderDateTime(near);
  if (nearLocal.slice(11) < "08:00") {
    near = reminderInstant(`${shiftDay(nearLocal.slice(0, 10), -1)}T21:30`);
  } else if (nearLocal.slice(11) >= "21:30") {
    near = reminderInstant(`${nearLocal.slice(0, 10)}T21:30`);
  }
  const expiresAt = new Date(Math.min(
    deadline.getTime(), now.getTime() + 7200_000,
    reminderInstant(`${reminderDays(now).today}T22:00`).getTime(),
  ));
  return [
    { kind: "eve", target: eve, body: `Demain, un rendu à déposer avant ${item.deadline.slice(11).replace(":", "h")}. Retrouve sa fiche dans ton carnet.` },
    { kind: "near", target: near, body: `Échéance proche : le ${item.deadline.slice(8, 10)}/${item.deadline.slice(5, 7)} à ${item.deadline.slice(11).replace(":", "h")}. Ouvre ton carnet pour vérifier le dépôt.` },
  ].filter(({ target }) => dueNow(target, now)).map(({ kind, body }) => {
    const key = `${kind}:${item.id}:${item.deadline}`;
    return { key, expiresAt, payload: { body, tag: `en-marge-${key}`, url: `/?rendu=${encodeURIComponent(item.id)}`, urgency: kind === "near" ? "high" : "normal" } };
  });
}
