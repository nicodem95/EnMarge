import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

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

test("équilibre 2 h et 30 min, compte une étape sans durée et conserve le report connecté entre semaines", async ({ page, context, baseURL }) => {
  test.setTimeout(120_000);
  const databaseUrl = process.env.AUTH_TEST_DATABASE_URL;
  test.skip(!databaseUrl, "Nécessite une base de test isolée.");
  if (!databaseUrl || !baseURL) throw new Error("Missing isolated test environment.");
  if (databaseUrl !== process.env.DATABASE_URL) throw new Error("Browser and account fixtures must use the same isolated database.");
  const pool = new Pool({ connectionString: databaseUrl });
  const userId = randomUUID();
  const token = randomUUID();
  const title = "Devoir avec échéance fixe";
  const deadline = "2026-12-20T19:10";
  try {
    await pool.query("insert into users (id,name) values ($1,$2)", [userId, "Compte de test"]);
    await pool.query("insert into sessions (session_token,user_id,expires) values ($1,$2,now()+interval '1 day')", [token, userId]);
    await context.addCookies([{ name: "authjs.session-token", value: token, url: baseURL }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date(2026, 11, 7, 9));
    await page.goto("/");
    await page.getByRole("dialog", { name: "Ajoute ta première matière" }).getByRole("button", { name: "Plus tard", exact: true }).last().click();
    await page.getByRole("button", { name: "Ajouter un rendu" }).click();
    await page.getByLabel("Titre du rendu").fill(title);
    await page.getByLabel("Date et heure limites").fill(deadline);
    await page.getByRole("button", { name: "Créer le rendu" }).click();
    const detail = page.getByRole("dialog", { name: title });
    for (const step of [
      { title: "Lire le texte", minutes: 75, date: "2026-12-07" },
      { title: "Revoir la séquence", minutes: 45, date: "2026-12-07" },
      { title: "Préparer le plan", minutes: 30, date: "2026-12-08" },
    ]) {
      await detail.getByLabel("Nouvelle étape").fill(step.title);
      await detail.locator(".add-step").getByLabel("Durée estimée").selectOption(step.minutes === 75 ? "custom" : String(step.minutes));
      if (step.minutes === 75) await detail.getByLabel("Autre durée (min)").fill("75");
      await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
      await detail.locator(".detail-step").filter({ has: page.getByRole("checkbox", { name: step.title, exact: true }) }).getByLabel("Planifier ou reporter").fill(step.date);
      await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
    }
    await detail.getByRole("button", { name: "Fermer", exact: true }).click();
    await page.getByRole("button", { name: "Agenda", exact: true }).click();
    const days = page.locator(".day-button");
    const summary = page.locator(".day-summary");
    await expect(days.nth(0).locator(".day-load")).toHaveText("2 h");
    await expect(days.nth(1).locator(".day-load")).toHaveText("30 min");
    await expect(summary).toHaveText("2 h");
    const report = page.getByRole("button", { name: "Reporter : Revoir la séquence" });
    await expect(report).toHaveText("Reporter");
    const box = await report.boundingBox();
    if (!box) throw new Error("Report action missing.");
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await report.click();
    await page.getByLabel("Nouvelle date").fill("2026-12-08");
    await expect(days.nth(0).locator(".day-load")).toHaveText("1 h 15");
    await expect(days.nth(1).locator(".day-load")).toHaveText("1 h 15");
    await expect(summary).toHaveText("1 h 15");
    await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
    await page.locator(".next-deadline-button").click();
    await detail.getByRole("button", { name: "Modifier le rendu", exact: true }).click();
    await expect(detail.getByLabel("Date et heure limites")).toHaveValue(deadline);
    await detail.getByRole("button", { name: "Annuler", exact: true }).click();
    await detail.getByLabel("Nouvelle étape").fill("Vérifier les références");
    await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
    await detail.locator(".detail-step").filter({ has: page.getByRole("checkbox", { name: "Vérifier les références", exact: true }) }).getByLabel("Planifier ou reporter").fill("2026-12-09");
    await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
    await detail.getByRole("button", { name: "Fermer", exact: true }).click();
    await days.nth(2).click();
    await expect(days.nth(2).locator(".day-load")).toHaveText("1 étape sans durée");
    await expect(summary).toHaveText("1 étape sans durée");
    await page.getByRole("button", { name: "Terminer : Vérifier les références" }).click();
    await expect(summary).toHaveText("Libre");
    await expect(days.nth(2).locator(".day-load")).toHaveText("Libre");
    await expect(page.locator(".step-entry-done")).toContainText("Vérifier les références");
    await page.getByRole("button", { name: "Marquer à faire : Vérifier les références" }).click();
    await expect(summary).toHaveText("1 étape sans durée");
    await days.nth(1).click();
    await report.click();
    await page.getByLabel("Nouvelle date").fill("2026-12-14");
    await expect(days.nth(1).locator(".day-load")).toHaveText("30 min");
    await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await days.nth(0).click();
    await expect(days.nth(0).locator(".day-load")).toHaveText("45 min");
    await expect(summary).toHaveText("45 min");
    await expect(report).toBeVisible();
    await page.reload();
    await expect(page.getByText("Connectée à Compte de test", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await days.nth(0).click();
    await expect(summary).toHaveText("45 min");
    const state = (await (await context.request.get("/api/demo-state")).json()).state;
    expect(state.assignments[0].deadline).toBe(deadline);
    expect(state.assignments[0].steps.find((step: { title: string }) => step.title === "Revoir la séquence")).toMatchObject({
      date: "2026-12-14", durationMinutes: 45, done: false,
    });
    const movedStep = state.assignments[0].steps.find((step: { title: string }) => step.title === "Revoir la séquence");
    const change = { assignmentId: state.assignments[0].id, stepId: movedStep.id, previousDate: "2026-12-08", date: "2026-12-15" };
    const headers = { Origin: new URL(baseURL).origin };
    expect((await context.request.patch("/api/demo-state", { headers, data: change })).status()).toBe(409);
    expect((await context.request.patch("/api/demo-state", { headers, data: { ...change, date: "2026-02-30" } })).status()).toBe(400);
    expect((await context.request.put("/api/demo-state", {
      headers: { ...headers, "X-En-Marge-Session": randomUUID() }, data: state,
    })).status()).toBe(409);
    expect((await (await context.request.get("/api/demo-state")).json()).state).toEqual(state);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  } finally {
    await pool.query("delete from demo_sessions where user_id=$1", [userId]);
    await pool.query("delete from users where id=$1", [userId]);
    await pool.end();
  }
});

test("rétablit la charge et la date après un report hors connexion, puis permet de réessayer", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedWeek(page);
  const initial = (await (await context.request.get("/api/demo-state")).json()).state;
  await context.setOffline(true);
  await page.getByRole("button", { name: "Reporter : Revoir la séquence" }).click();
  await page.getByLabel("Nouvelle date").fill("2026-12-08");
  await expect(page.getByRole("alert").filter({ hasText: "Le report n’a pas pu être confirmé" })).toBeVisible();
  await expect(page.locator(".day-button").nth(0).locator(".day-load")).toHaveText("1 h 40");
  await expect(page.locator(".day-button").nth(1).locator(".day-load")).toHaveText("20 min");
  await expect(page.locator(".day-summary")).toHaveText("1 h 40");
  await expect(page.getByLabel("Nouvelle date")).toHaveValue("2026-12-07");
  await context.setOffline(false);
  expect((await (await context.request.get("/api/demo-state")).json()).state).toEqual(initial);
  await page.reload();
  await expect(page.locator(".day-summary")).toHaveText("1 h 40");
  await page.getByRole("button", { name: "Reporter : Revoir la séquence" }).click();
  await page.getByLabel("Nouvelle date").fill("2026-12-08");
  await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".day-summary")).toHaveText("1 h");
  await page.locator(".day-button").nth(1).click();
  await expect(page.locator(".day-summary")).toHaveText("1 h");
  const after = (await (await context.request.get("/api/demo-state")).json()).state.assignments[0];
  expect(after.deadline).toBe(initial.assignments[0].deadline);
  expect(after.steps.find((step: { id: string }) => step.id === "b")).toMatchObject({ date: "2026-12-08", durationMinutes: 40, done: false });
});

test("synchronise les modifications antérieures sans rejouer une ancienne sauvegarde après le report", async ({ page, context }) => {
  await seedWeek(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Terminer : Lire le texte" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enregistrement en base impossible" })).toBeVisible();
  await page.evaluate(() => {
    const snapshot = localStorage.getItem("en-marge-demo-v2");
    if (!snapshot) throw new Error("Missing pending local changes.");
    localStorage.setItem("en-marge-demo-pending-local", snapshot);
  });
  await page.getByRole("button", { name: "Reporter : Revoir la séquence" }).click();
  await page.getByLabel("Nouvelle date").fill("2026-12-08");
  await expect(page.getByRole("alert").filter({ hasText: "Le report n’a pas pu être confirmé" })).toBeVisible();
  await expect(page.locator(".day-summary")).toHaveText("40 min");
  await expect(page.getByRole("button", { name: "Marquer à faire : Lire le texte" })).toBeVisible();
  await context.setOffline(false);
  await page.getByLabel("Nouvelle date").fill("2026-12-08");
  await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".day-summary")).toHaveText("Libre");
  await page.locator(".day-button").nth(1).click();
  await expect(page.locator(".day-summary")).toHaveText("1 h");
  const state = (await (await context.request.get("/api/demo-state")).json()).state;
  expect(state.assignments[0].steps[0].done).toBe(true);
  expect(state.assignments[0].steps[1]).toMatchObject({ date: "2026-12-08", durationMinutes: 40, done: false });
});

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
  await expect(page.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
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
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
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

for (const width of [390, 1280]) {
  test(`distingue les jours libres et travaillés et rejoint le prochain jour à ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await seedWeek(page, true);
    const state = (await (await page.request.get("/api/demo-state")).json()).state;
    const assignment = state.assignments[0];
    assignment.deadline = "2026-12-10T19:10";
    assignment.steps.push(
      { id: "mixed", title: "Sans estimation mardi", date: "2026-12-08", done: false },
      { id: "sunday-a", title: "Relire dimanche", date: "2026-12-13", done: false },
      { id: "sunday-b", title: "Vérifier dimanche", date: "2026-12-13", done: false },
    );
    assignment.steps.find((step: { id: string }) => step.id === "d").done = true;
    state.assignments.push({
      ...assignment, id: "second-weekly-assignment", title: "Second rendu de la semaine",
      deadline: "2026-12-11T09:05", steps: [],
    });
    expect((await page.request.put("/api/demo-state", {
      headers: { Origin: new URL(page.url()).origin }, data: state,
    })).status()).toBe(204);
    await page.reload();
    const days = page.locator(".day-button");
    await expect(days).toHaveCount(7);
    await expect(days.nth(0).locator(".day-state")).toContainText("Aujourd’hui");
    await expect(days.nth(0).locator(".day-load")).toHaveText("1 h 40");
    await expect(days.nth(3)).toHaveAccessibleName(/rendu à déposer/);
    await expect(days.nth(4)).toHaveAccessibleName(/rendu à déposer/);
    await days.nth(1).click();
    await expect(days.nth(1)).toHaveAccessibleName(/20 min \+ 1 étape sans durée/);
    await expect(page.locator(".day-summary")).toHaveText("20 min + 1 étape sans durée");
    await days.nth(2).click();
    await expect(page.locator(".agenda-empty")).toContainText("Rien de planifié");
    await expect(page.locator(".step-entry-done")).toContainText("Relire sans estimation");
    await days.nth(5).click();
    await expect(days.nth(5)).toHaveAttribute("aria-pressed", "true");
    await expect(days.nth(5).locator(".day-state")).toContainText("Affiché");
    await expect(days.nth(5).locator(".day-load")).toHaveText("Libre");
    await expect(days.nth(6)).toHaveClass(/has-work/);
    await expect(days.nth(6)).toHaveAttribute("aria-pressed", "false");
    await expect(days.nth(6).locator(".day-load")).toHaveText("2 étapes sans durée");
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
    const bounds = await days.evaluateAll((elements) => elements.map((element) => {
      const { x, width, height } = element.getBoundingClientRect();
      return { x, width, height };
    }));
    for (const box of bounds) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const card = page.locator(".next-deadline-button");
    await expect(card.locator("small").last()).toHaveText("À déposer avant 19 h 10");
    await expect(card.locator("strong")).toHaveText(assignment.title);
    const readable = await card.locator(".next-deadline-copy").evaluate((element) => {
      const time = element.querySelector("small");
      if (!time) throw new Error("Missing deadline time.");
      return {
        width: element.clientWidth, scrollWidth: element.scrollWidth,
        fontSize: parseFloat(getComputedStyle(time).fontSize), color: getComputedStyle(time).color,
      };
    });
    expect(readable.scrollWidth).toBeLessThanOrEqual(readable.width);
    expect(readable.fontSize).toBeGreaterThanOrEqual(16);
    expect(readable.color).toBe("rgb(255, 255, 255)");
    await page.getByRole("button", { name: "Voir dimanche · 2 étapes" }).click();
    await expect(days.nth(6)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".day-summary")).toHaveText("2 étapes sans durée");
    await expect(page.getByRole("button", { name: "Terminer : Relire dimanche" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Voir .*étape/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Terminer : Relire dimanche" }).click();
    await expect(page.locator(".day-summary")).toHaveText("1 étape sans durée");
    await card.click();
    const detail = page.getByRole("dialog");
    await expect(detail.getByRole("heading", { name: assignment.title, exact: true })).toBeVisible();
    await detail.getByRole("button", { name: "Modifier le rendu", exact: true }).click();
    await expect(detail.getByLabel("Date et heure limites")).toHaveValue("2026-12-10T19:10");
    await detail.getByRole("button", { name: "Annuler", exact: true }).click();
    await detail.getByRole("button", { name: "Fermer", exact: true }).click();
    await page.getByRole("button", { name: "Semaine suivante" }).click();
    await expect(page.getByRole("button", { name: /^Voir .*étape/ })).toHaveCount(0);
  });
}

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
