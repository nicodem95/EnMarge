import { describe, expect, it } from "vitest";
import { dailyRenders, deadlineReminders, digestPayload, morningReminder, pushSubscriptionSchema, reminderDays, reminderInstant } from "./notifications";

describe("rappels des rendus", () => {
  it("utilise les jours de Paris même lors du changement de jour UTC et d’heure d’été", () => {
    expect(reminderDays(new Date("2026-12-31T23:30:00Z"))).toEqual({ today: "2027-01-01", tomorrow: "2027-01-02" });
    expect(reminderDays(new Date("2026-03-29T22:30:00Z"))).toEqual({ today: "2026-03-30", tomorrow: "2026-03-31" });
  });

  it("rappelle les dépôts du jour et du lendemain, même si le travail est terminé", () => {
    const items = [
      { id: "tomorrow", deadline: "2026-12-06T18:00", finished: true },
      { id: "today", deadline: "2026-12-05T09:00" },
      { id: "deposited", deadline: "2026-12-05T18:00", submittedAt: "2026-12-04T10:00Z" },
      { id: "later", deadline: "2026-12-07T18:00" },
      { id: "past", deadline: "2026-12-04T18:00" },
    ];
    expect(dailyRenders(items, new Date("2026-12-05T08:00Z")).map((item) => item.id)).toEqual(["today", "tomorrow"]);
    const payload = digestPayload(items, new Date("2026-12-05T08:00Z"));
    expect(payload).toEqual({
      body: "1 rendu à déposer aujourd’hui ou demain. 1 échéance du jour dépassée. Consulte les dates et heures dans ton agenda.",
      tag: "en-marge-2026-12-05", url: "/?rendu=today",
    });
    expect(digestPayload([], new Date())).toBeNull();
  });

  it("refuse les endpoints locaux, les faux domaines et les clés incomplètes", () => {
    const keys = { p256dh: "B".repeat(87), auth: "A".repeat(22) };
    expect(pushSubscriptionSchema.safeParse({ endpoint: "https://web.push.apple.com/example", keys }).success).toBe(true);
    for (const endpoint of ["http://127.0.0.1/push", "https://localhost/push", "https://web.push.apple.com.attacker.test/push", "https://user:pass@web.push.apple.com/push"]) {
      expect(pushSubscriptionSchema.safeParse({ endpoint, keys }).success).toBe(false);
    }
    expect(pushSubscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/push", keys: { ...keys, auth: "short" } }).success).toBe(false);
  });

  it("inclut la charge réelle et les étapes sans durée dans le programme du matin", () => {
    const now = new Date("2026-12-07T08:05:00Z");
    const steps = [
      { date: "2026-12-07", done: false, durationMinutes: 75 },
      { date: "2026-12-07", done: false, durationMinutes: null },
      { date: "2026-12-07", done: true, durationMinutes: 45 },
      { date: "2026-12-08", done: false, durationMinutes: 30 },
    ];
    expect(morningReminder([], steps, now)?.payload).toMatchObject({
      body: "Ton programme : 2 étapes à faire · 1 h 15 + 1 étape sans durée. Consulte les dates et heures dans ton agenda.",
      url: "/",
    });
    expect(morningReminder([], [steps[1]], now)?.payload.body).toContain("1 étape sans durée");
    expect(morningReminder([], [{ ...steps[1], done: true }], now)).toBeNull();
    expect(morningReminder([], steps, new Date("2026-12-07T08:30:00Z"))).toBeNull();
  });

  it("rappelle la veille et près du dépôt, sans envoyer un rappel périmé ou déposé", () => {
    const assignment = { id: "a", deadline: "2026-12-08T20:00" };
    expect(deadlineReminders(assignment, new Date("2026-12-07T17:05:00Z")).map((event) => event.key))
      .toEqual(["eve:a:2026-12-08T20:00"]);
    const now = new Date("2026-12-08T17:05:00Z");
    expect(deadlineReminders(assignment, now).map((event) => event.key)).toEqual(["near:a:2026-12-08T20:00"]);
    expect(deadlineReminders({ ...assignment, deadline: "2026-12-08T22:00" }, now)).toEqual([]);
    expect(deadlineReminders({ ...assignment, submittedAt: "2026-12-08T16:00Z" }, now)).toEqual([]);
    expect(deadlineReminders(assignment, new Date("2026-12-08T17:30:00Z"))).toEqual([]);
    expect(deadlineReminders(assignment, new Date("2026-12-08T19:01:00Z"))).toEqual([]);
  });

  it("avance les rappels nocturnes et limite leur expiration à 22 h", () => {
    const now = new Date("2026-12-07T20:35:00Z");
    for (const deadline of ["2026-12-08T08:00", "2026-12-08T00:30", "2026-12-07T23:59"]) {
      const events = deadlineReminders({ id: "a", deadline }, now);
      expect(events).toHaveLength(1);
      expect(events[0].key.startsWith("near:")).toBe(true);
      expect(events[0].expiresAt.toISOString()).toBe("2026-12-07T21:00:00.000Z");
      expect(deadlineReminders({ id: "a", deadline }, new Date("2026-12-07T21:05:00Z"))).toEqual([]);
    }
    expect(deadlineReminders({ id: "a", deadline: "2026-12-08T09:00" }, new Date("2026-12-08T06:05:00Z"))).toEqual([]);
  });

  it("respecte les heures de Paris et les deux changements d’heure", () => {
    for (const [deadline, now] of [
      ["2026-03-29T11:00", "2026-03-29T07:05:00Z"],
      ["2026-10-25T11:00", "2026-10-25T08:05:00Z"],
    ]) expect(deadlineReminders({ id: "a", deadline }, new Date(now))[0].key).toBe(`near:a:${deadline}`);
    expect(reminderInstant("2026-10-25T02:30").toISOString()).toBe("2026-10-25T00:30:00.000Z");
    expect(() => reminderInstant("2026-03-29T02:30")).toThrow("does not exist");
    expect(() => reminderInstant("2026-02-30T18:00")).toThrow("Invalid reminder date");
  });
});
