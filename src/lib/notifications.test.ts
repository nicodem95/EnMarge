import { describe, expect, it } from "vitest";
import { dailyRenders, digestPayload, pushSubscriptionSchema, reminderDays } from "./notifications";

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
      body: "2 rendus à déposer aujourd’hui ou demain. Consulte les dates et heures dans ton agenda.",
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
});
