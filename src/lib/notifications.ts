import { z } from "zod";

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

export function reminderDays(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (name: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === name)!.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  return { today, tomorrow: tomorrow.toISOString().slice(0, 10) };
}

type ReminderAssignment = { id: string; deadline: string; submittedAt?: string | null };

export function dailyRenders<T extends ReminderAssignment>(items: T[], now: Date): T[] {
  const days = reminderDays(now);
  return items.filter((item) => !item.submittedAt && [days.today, days.tomorrow].includes(item.deadline.slice(0, 10)))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
}

export function digestPayload(items: ReminderAssignment[], now: Date) {
  const due = dailyRenders(items, now);
  if (!due.length) return null;
  return {
    body: `${due.length} rendu${due.length > 1 ? "s" : ""} à déposer aujourd’hui ou demain. Consulte les dates et heures dans ton agenda.`,
    tag: `en-marge-${reminderDays(now).today}`,
    url: `/?rendu=${encodeURIComponent(due[0].id)}`,
  };
}
