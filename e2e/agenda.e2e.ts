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

test("compose le prochain rendu et les tâches sur mobile et ordinateur, puis ouvre la fiche", async ({ page }) => {
  await seedWeek(page);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const card = await page.locator(".next-deadline").boundingBox();
    const tasks = await page.locator(".day-section").boundingBox();
    const report = await page.getByRole("button", { name: "Reporter : Lire le texte" }).boundingBox();
    if (!card || !tasks || !report) throw new Error("Missing agenda layout elements.");
    expect(report.width).toBeGreaterThanOrEqual(44);
    expect(report.height).toBeGreaterThanOrEqual(44);
    if (width === 390) expect(tasks.y).toBeGreaterThanOrEqual(card.y + card.height);
    else {
      expect(tasks.x).toBeGreaterThanOrEqual(card.x + card.width);
      expect(Math.abs(tasks.y - card.y)).toBeLessThan(2);
    }
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
    await page.getByRole("button", { name: /mardi 8 décembre/ }).click();
    await expect(page.locator(".day-button.today")).toHaveCount(1);
    await expect(page.locator(".day-button.selected")).not.toHaveClass(/today/);
    await page.getByRole("button", { name: /lundi 7 décembre/ }).click();
  }
  await page.locator(".next-deadline-button").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".detail-deadline")).toContainText("18h00");
  await expect(dialog.getByRole("checkbox", { name: "Travail terminé", exact: true })).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "Dépôt effectué", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await expect(page.locator(".assignment-card .assignment-date")).toContainText("18h00");
  await page.getByRole("button", { name: /Dossier de littérature/ }).click();
  await expect(dialog.getByRole("heading", { name: "Dossier de littérature", exact: true })).toBeVisible();
});

test("réordonne les étapes à la souris, au clavier et avec les boutons sans modifier leurs données", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await seedWeek(page);
  await page.getByRole("button", { name: /Lire le texte.*Dossier de littérature/ }).click();
  const dialog = page.getByRole("dialog");
  const rows = dialog.locator(".detail-step");
  const original = (await (await page.request.get("/api/demo-state")).json()).state.assignments[0].steps;
  const source = await dialog.getByRole("button", { name: "Réordonner l’étape Lire le texte" }).boundingBox();
  const target = await dialog.getByRole("button", { name: "Réordonner l’étape Revoir la séquence" }).boundingBox();
  if (!source || !target) throw new Error("Missing drag handles.");
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect(rows.first().getByRole("checkbox")).toHaveAccessibleName("Revoir la séquence");
  await expect(rows.nth(1).getByRole("checkbox")).toHaveAccessibleName("Lire le texte");
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Lire le texte.*Dossier de littérature/ }).click();

  const handle = dialog.getByRole("button", { name: "Réordonner l’étape Revoir la séquence" });
  await handle.focus();
  await page.keyboard.press("Space");
  await expect(handle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Position 2 sur 4.", { exact: true })).toBeAttached();
  await page.keyboard.press("Space");
  await expect(rows.first().getByRole("checkbox")).toHaveAccessibleName("Lire le texte");
  await dialog.getByRole("button", { name: "Descendre l’étape Lire le texte" }).click();
  await expect(rows.first().getByRole("checkbox")).toHaveAccessibleName("Revoir la séquence");
  await expect(dialog.getByRole("button", { name: "Monter l’étape Revoir la séquence" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible();
  const restored = (await (await page.request.get("/api/demo-state")).json()).state.assignments[0].steps;
  expect(restored).toEqual([original[1], original[0], original[2], original[3]]);
});

test("réordonne une étape par appui long tactile et permet d’annuler au clavier", async ({ page, browserName }) => {
  test.setTimeout(60_000);
  test.skip(browserName === "webkit", "WebKit Playwright ne permet pas de construire les événements Touch ; à valider sur iPhone réel.");
  await page.setViewportSize({ width: 375, height: 812 });
  await seedWeek(page);
  await page.getByRole("button", { name: /Lire le texte.*Dossier de littérature/ }).click();
  const dialog = page.getByRole("dialog");
  const first = dialog.getByRole("button", { name: "Réordonner l’étape Lire le texte" });
  const next = dialog.getByRole("button", { name: "Réordonner l’étape Revoir la séquence" });
  const source = await first.boundingBox();
  const target = await next.boundingBox();
  if (!source || !target) throw new Error("Missing touch handles.");
  const start = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
  const end = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
  await first.evaluate((element, point) => {
    const touch = new Touch({ identifier: 1, target: element, clientX: point.x, clientY: point.y });
    element.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true, touches: [touch], changedTouches: [touch] }));
  }, start);
  await page.waitForTimeout(300);
  await first.evaluate((element, point) => {
    const touch = new Touch({ identifier: 1, target: element, clientX: point.x, clientY: point.y });
    element.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [touch], changedTouches: [touch] }));
  }, end);
  await first.evaluate((element, point) => {
    const touch = new Touch({ identifier: 1, target: element, clientX: point.x, clientY: point.y });
    element.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, touches: [], changedTouches: [touch] }));
  }, end);
  await expect(dialog.locator(".detail-step").first().getByRole("checkbox")).toHaveAccessibleName("Revoir la séquence");
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Lire le texte.*Dossier de littérature/ }).click();
  await next.focus();
  await page.keyboard.press("Space");
  await expect(next).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Position 2 sur 4.", { exact: true })).toBeAttached();
  await page.keyboard.press("Escape");
  await expect(dialog.locator(".detail-step").first().getByRole("checkbox")).toHaveAccessibleName("Revoir la séquence");
});
