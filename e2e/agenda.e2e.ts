import { expect, test, type Page } from "@playwright/test";

async function seedWeek(page: Page, longTitle = false) {
  await page.clock.setFixedTime(new Date(2026, 11, 7, 9));
  const session = await page.request.get("/api/demo-state");
  expect(session.ok()).toBeTruthy();
  const save = await page.request.put("/api/demo-state", {
    headers: { Origin: new URL(session.url()).origin },
    data: {
      subjects: [],
      assignments: [{
        id: "weekly-assignment",
        title: longTitle ? "Un très long titre de rendu à propos de littérature et de cinéma qui doit rester lisible sur un petit écran" : "Dossier de littérature",
        subject: "",
        instructions: "",
        documentUrl: "",
        submissionUrl: "",
        deadline: "2026-12-10T18:00",
        finished: false,
        submittedAt: null,
        steps: [
          { id: "a", title: "Lire le texte", date: "2026-12-07", done: false, durationMinutes: 60 },
          { id: "b", title: "Revoir la séquence", date: "2026-12-07", done: false, durationMinutes: 40 },
          { id: "c", title: "Préparer le plan", date: "2026-12-08", done: false, durationMinutes: 20 },
          { id: "d", title: "Relire sans estimation", date: "2026-12-09", done: false },
        ],
      }],
    },
  });
  expect(save.status()).toBe(204);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
}

test("affiche la semaine, propose un déplacement et conserve les nouvelles charges", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedWeek(page);
  const days = page.locator(".day-button");
  await expect(days).toHaveCount(7);
  await expect(days.nth(0)).toContainText("1 h 40");
  await expect(days.nth(1)).toContainText("20 min");
  await expect(days.nth(2)).toContainText("1 étape sans durée");
  await expect(days.nth(3)).toHaveAccessibleName(/rendu à déposer/);
  await expect(page.getByText("Prochain rendu", { exact: false })).toBeVisible();
  const checkbox = page.getByRole("button", { name: "Terminer : Lire le texte" });
  const nav = await page.locator(".bottom-nav").boundingBox();
  const dayBoxes = await days.all().then((items) => Promise.all(items.map((item) => item.boundingBox())));
  const deadline = await page.locator(".next-deadline").boundingBox();
  const checkBox = await checkbox.boundingBox();
  expect(nav && deadline && checkBox && dayBoxes.every(Boolean)).toBeTruthy();
  if (!nav || !deadline || !checkBox || dayBoxes.some((box) => !box)) throw new Error("Missing viewport elements.");
  for (const box of dayBoxes) {
    if (!box) throw new Error("Missing day.");
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThan(nav.y);
  }
  expect(deadline.y + deadline.height).toBeLessThan(nav.y);
  expect(checkBox.y + checkBox.height).toBeLessThan(nav.y);

  const suggestion = page.getByRole("complementary", { name: "Suggestion pour alléger la journée" });
  await expect(suggestion).toContainText("Revoir la séquence");
  await expect(suggestion).toContainText("1 h 40 → 1 h");
  await expect(suggestion).toContainText("20 min → 1 h");
  await suggestion.getByRole("button", { name: "Confirmer le déplacement" }).click();
  await expect(days.nth(0)).toContainText("1 h");
  await expect(days.nth(1)).toContainText("1 h");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await expect(days.nth(1)).toContainText("1 h");
  await days.nth(1).click();
  await expect(page.getByRole("button", { name: "Terminer : Revoir la séquence" })).toBeVisible();
  await page.getByRole("button", { name: "Terminer : Revoir la séquence" }).click();
  await expect(days.nth(1)).toContainText("20 min");
  await page.reload();
  await days.nth(1).click();
  await expect(days.nth(1)).toContainText("20 min");
});

test("modifie une durée, déplace une étape sans estimation et garde les titres longs accessibles", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await seedWeek(page, true);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 375);
  await page.getByRole("button", { name: "Terminer : Lire le texte" }).click();
  await expect(page.locator(".day-button").first()).toContainText("40 min");
  await page.getByRole("button", { name: /Lire le texte.*long titre/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Modifier l’étape Lire le texte" }).click();
  await dialog.getByLabel("Durée estimée").first().selectOption("custom");
  await dialog.getByLabel("Autre durée (min)").fill("75");
  await dialog.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(dialog.getByText("1 h 15", { exact: true })).toBeVisible();
  await dialog.getByLabel("Nouvelle étape").fill("Nouvelle étape estimée");
  await dialog.getByLabel("Durée estimée").selectOption("30");
  await dialog.getByRole("button", { name: "Ajouter l’étape" }).click();
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.reload();
  const restored = await (await page.request.get("/api/demo-state")).json();
  expect(restored.state.assignments[0].steps[0].durationMinutes).toBe(75);
  expect(restored.state.assignments[0].steps.find((step: { title: string }) => step.title === "Nouvelle étape estimée").durationMinutes).toBe(30);
  await page.getByRole("button", { name: /mercredi 9 décembre/ }).click();
  await page.getByRole("button", { name: "Reporter : Relire sans estimation" }).click();
  await page.getByLabel("Nouvelle date").fill("2026-12-10");
  await page.getByRole("button", { name: /jeudi 10 décembre/ }).click();
  await expect(page.getByRole("button", { name: /Relire sans estimation/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Semaine suivante" }).click();
  await expect(page.getByText("Rien de planifié pour ce jour.")).toBeVisible();
});
