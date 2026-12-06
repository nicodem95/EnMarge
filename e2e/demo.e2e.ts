import { expect, test } from "@playwright/test";
import { defaultTheme, THEME_STORAGE_KEY } from "../src/lib/theme";

test("affiche une ouverture centrée et accessible sans retarder l’agenda ni masquer la récupération", async ({ browser, baseURL }) => {
  if (!baseURL) throw new Error("Missing base URL.");
  const context = await browser.newContext({ baseURL, serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  await context.addInitScript(({ key, theme }) => localStorage.setItem(key, JSON.stringify(theme)), {
    key: THEME_STORAGE_KEY, theme: { ...defaultTheme, appearance: "automatique" },
  });
  let release: () => void = () => { throw new Error("Opening request gate is not initialized."); };
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const state = { sessionId: "00000000-0000-4000-8000-000000000001", userId: null, isNew: false, claimedGuestSession: false, state: { assignments: [], subjects: [] } };
  try {
    await context.route("**/api/auth/session", (route) => route.fulfill({ json: null }));
    await context.route("**/api/demo-state", async (route) => {
      await gate;
      await route.fulfill({ json: state });
    });
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const loading = page.getByRole("main");
    await expect(loading.getByRole("status")).toHaveText("Ouverture de ton espace…");
    await expect(loading).not.toContainText("démonstration");
    await expect(page.locator(".loading-icon")).toHaveJSProperty("complete", true);
    expect(await page.locator(".loading-icon").evaluate((icon: HTMLImageElement) => icon.naturalWidth)).toBeGreaterThan(0);
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 1280, height: 900 }]) {
      await page.setViewportSize(viewport);
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width);
      await expect.poll(async () => {
        const box = await page.locator(".loading-content").boundingBox();
        if (!box) throw new Error("Missing opening screen bounds.");
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
      }).toEqual({ x: viewport.width / 2, y: viewport.height / 2 });
    }
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
    expect(await page.locator(".loading-dots span").first().evaluate((dot) => getComputedStyle(dot).animationName)).toBe("none");
    release();
    await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible();
    await expect(page.locator(".loading")).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => localStorage.setItem("en-marge-demo-v2", "invalid"));
    await context.unroute("**/api/demo-state");
    await context.route("**/api/demo-state", (route) => route.fulfill({ status: 503 }));
    await page.reload();
    await expect(loading.getByRole("alert")).toBeVisible();
    await expect(page.locator(".loading-dots")).toHaveCount(0);
    const retry = loading.getByRole("button", { name: "Recharger", exact: true });
    await expect(retry).toBeVisible();
    const retryBox = await retry.boundingBox();
    if (!retryBox) throw new Error("Missing recovery button bounds.");
    expect(retryBox.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole("button", { name: "Réinitialiser la démonstration", exact: true })).toHaveCount(0);
    await context.unroute("**/api/demo-state");
    await context.route("**/api/demo-state", (route) => route.fulfill({ json: state }));
    await retry.click();
    await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible();
  } finally {
    release();
    await context.close();
  }
});

test("consulte les mentions légales sans compte et les retrouve depuis Profil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mentions-legales");
  await expect(page.getByRole("heading", { name: "Mentions légales.", exact: true })).toBeVisible();
  await expect(page).toHaveTitle("Mentions légales — En Marge");
  await expect(page.getByRole("region", { name: "Éditeur du site" })).toContainText("Nicolas Millon");
  await expect(page.getByRole("region", { name: "Éditeur du site" })).toContainText("Projet personnel non professionnel");
  await expect(page.getByRole("link", { name: "millon.nicolas@gmail.com", exact: true }).first()).toHaveAttribute("href", "mailto:millon.nicolas@gmail.com");
  await expect(page.getByRole("region", { name: "Hébergement", exact: true })).toContainText("Vercel Inc.");
  await expect(page.getByRole("region", { name: "Hébergement des données", exact: true })).toContainText("Neon");
  await expect(page.getByRole("region", { name: "Hébergement des données", exact: true }).getByRole("link")).toHaveAttribute("href", "https://neon.com/privacy-policy");
  await expect(page.getByRole("region", { name: "Statistiques de fréquentation" })).toContainText("Aucun outil de statistiques");
  await expect(page.getByRole("main")).not.toContainText("ENOTRIA");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
  await page.getByRole("link", { name: "Retour à l’agenda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("link", { name: "Mentions légales", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mentions légales.", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mentions légales.", exact: true })).toBeVisible();
});

test("range la réinitialisation de la démonstration dans Profil et conserve sa confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await page.getByText("Démonstration sans compte", { exact: true }).click();
  await expect(page.locator(".demo-notice").getByRole("button", { name: "Réinitialiser la démonstration" })).toHaveCount(0);
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByLabel("Nom de la matière").fill("Matière invitée à conserver");
  await page.getByRole("button", { name: "Créer la matière", exact: true }).click();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByText("Gestion des données", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Réinitialiser la démonstration", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await expect(page.getByText("Matière invitée à conserver", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByText("Gestion des données", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Réinitialiser la démonstration", exact: true }).click();
  await expect.poll(async () => (await (await page.request.get("/api/demo-state")).json()).state.subjects
    .some((subject: { name: string }) => subject.name === "Matière invitée à conserver")).toBe(false);
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible();
});

test("choisit une couleur simplement, la sauvegarde et conserve les couleurs personnalisées", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const session = await page.request.get("/api/demo-state");
  expect(session.ok()).toBeTruthy();
  expect((await page.request.put("/api/demo-state", {
    headers: { Origin: new URL(session.url()).origin },
    data: {
      assignments: [],
      subjects: ["#8c3158", "#315b8a", "#3f765a", "#9c5c20", "#69438d"].map((color, index) => ({
        name: `Matière existante ${index + 1}`, color, archived: false,
      })),
    },
  })).status()).toBe(204);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByLabel("Nom de la matière").fill("Matière palette");
  await expect(page.getByRole("radio", { name: "Rose", exact: true })).toBeChecked();
  await expect(page.getByLabel("Couleur personnalisée")).toBeHidden();
  for (const tile of await page.locator(".subject-color-tile").all()) {
    const box = await tile.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  const turquoise = page.getByRole("radio", { name: "Turquoise", exact: true });
  await turquoise.check();
  await turquoise.focus();
  await turquoise.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Indigo", exact: true })).toBeChecked();
  await turquoise.check();
  await page.getByRole("button", { name: "Créer la matière", exact: true }).click();
  const savedColor = async () => (await (await page.request.get("/api/demo-state")).json()).state.subjects
    .find((subject: { name: string }) => subject.name === "Matière palette")?.color;
  await expect.poll(savedColor).toBe("#277f89");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  const card = page.locator(".subject-card").filter({ hasText: "Matière palette" });
  await card.getByRole("button", { name: "Modifier", exact: true }).click();
  await expect(turquoise).toBeChecked();
  await page.getByText("Autre couleur", { exact: true }).click();
  await page.getByLabel("Couleur personnalisée").fill("#123456");
  await page.getByRole("button", { name: "Enregistrer la matière", exact: true }).click();
  await expect.poll(savedColor).toBe("#123456");
  await card.getByRole("button", { name: "Modifier", exact: true }).click();
  await expect(page.getByLabel("Couleur personnalisée")).toBeVisible();
  await expect(page.getByLabel("Couleur personnalisée")).toHaveValue("#123456");
  await page.getByRole("button", { name: "Enregistrer la matière", exact: true }).click();
  await expect.poll(savedColor).toBe("#123456");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("crée une matière depuis un rendu sans perdre la saisie", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator(".bottom-nav").getByRole("button", { name: "Profil", exact: true })).toBeVisible();
  await expect(page.locator(".bottom-nav").getByRole("button", { name: "Matières", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Titre du rendu").fill("Dossier avec une nouvelle matière");
  await dialog.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await dialog.getByRole("button", { name: "Créer une matière", exact: true }).click();
  await dialog.getByLabel("Nom de la matière").fill("Histoire du cinéma");
  await dialog.getByRole("radio", { name: "Bleu", exact: true }).check();
  await dialog.getByRole("button", { name: "Créer la matière", exact: true }).click();
  await expect(dialog.getByLabel("Matière", { exact: false }).first()).toHaveValue("Histoire du cinéma");
  await expect(dialog.getByLabel("Titre du rendu")).toHaveValue("Dossier avec une nouvelle matière");
  await dialog.getByRole("button", { name: "Créer le rendu" }).click();
  await expect(dialog.getByText("Histoire du cinéma", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await expect(page.getByText("Histoire du cinéma", { exact: true })).toBeVisible();
});

test("crée et planifie un rendu sans cours, puis distingue fin et dépôt", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Ajouter un rendu" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Dossier personnel");
  await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await page.getByLabel("Consignes").fill("Vérifier les sources.");
  await page.getByLabel("Lien vers le sujet").fill("https://example.com/sujet");
  await page.getByRole("button", { name: "Créer le rendu" }).click();

  const detail = page.getByRole("dialog");
  await expect(detail.getByText("Pas d’étapes pour le moment.")).toBeVisible();
  await expect(detail.getByRole("link", { name: "Ouvrir le sujet" })).toHaveAttribute("href", "https://example.com/sujet");
  await expect(detail.getByRole("button", { name: "Ajouter l’étape" })).toHaveText("Ajouter l’étape");
  await detail.getByLabel("Nouvelle étape").fill("Relire le dossier");
  await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
  await expect(detail.getByLabel("Nouvelle étape")).toHaveValue("");
  await detail.getByLabel("Planifier ou reporter").fill("2027-01-15");
  await expect(detail.getByRole("status").filter({ hasText: "Enregistrement du report" })).toHaveCount(0);
  await detail.getByLabel("Nouvelle étape").fill("Vérifier les références");
  await detail.getByLabel("Nouvelle étape").press("Enter");
  await expect(detail.getByRole("checkbox", { name: "Vérifier les références", exact: true })).toBeVisible();
  await detail.getByLabel("Travail terminé").check();
  await expect(detail.getByLabel("Dépôt effectué")).not.toBeChecked();
  await detail.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("button", { name: /Dossier personnel/ })).toContainText("Terminé · à déposer");

  await page.reload();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await page.getByRole("button", { name: /Dossier personnel/ }).click();
  await expect(detail.getByLabel("Travail terminé")).toBeChecked();
  await expect(detail.getByLabel("Dépôt effectué")).not.toBeChecked();
  await expect(detail.getByLabel("Planifier ou reporter").first()).toHaveValue("2027-01-15");
  await expect(detail.getByRole("checkbox", { name: "Vérifier les références", exact: true })).toBeVisible();
  await detail.getByLabel("Dépôt effectué").check();
  await detail.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("button", { name: /Dossier personnel/ })).toContainText("Rendu");
});

test("crée une matière avec sa couleur, la sélectionne dans un rendu et peut l’archiver", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByLabel("Nom de la matière").fill("Philosophie");
  await page.getByText("Autre couleur", { exact: true }).click();
  await page.getByLabel("Couleur personnalisée").fill("#a35b28");
  await page.getByRole("button", { name: "Créer la matière" }).click();
  await expect(page.getByText("Philosophie", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Dissertation de philosophie");
  await page.getByLabel("Matière").selectOption("Philosophie");
  await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("Philosophie", { exact: true })).toBeVisible();
  await detail.getByRole("button", { name: "Fermer" }).click();

  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await page.locator(".subject-card").filter({ hasText: "Philosophie" }).getByRole("button", { name: "Archiver" }).click();
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await expect(page.getByLabel("Matière").locator("option", { hasText: "Philosophie" })).toHaveCount(0);

  await page.reload();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await expect(page.getByText("Archivée", { exact: true })).toBeVisible();
});

test("rétablit en base une modification locale après une sauvegarde hors ligne", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Ajouter un rendu" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("alert").filter({ hasText: "Connexion à la base impossible" })).toHaveCount(0);
  await context.setOffline(true);

  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByLabel("Nom de la matière").fill("Synchronisation différée");
  await page.getByRole("button", { name: "Créer la matière" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enregistrement en base impossible" })).toBeVisible();

  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await expect(page.getByText("Synchronisation différée", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Mes matières", exact: true }).click();
  await expect(page.getByText("Synchronisation différée", { exact: true })).toBeVisible();
});

test("coche une étape dans la semaine et permet de la reporter", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 5, 12));
  await page.goto("/");
  const step = page.getByRole("button", { name: "Terminer : Relire le sujet et dégager la problématique" });
  await step.click();
  await expect(page.getByRole("button", { name: "Marquer à faire : Relire le sujet et dégager la problématique" })).toBeVisible();
  await page.getByRole("button", { name: /Relire le sujet et dégager la problématique.*Littérature moderne · Dissertation : le roman et le réel/ }).click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByRole("checkbox", { name: "Relire le sujet et dégager la problématique" })).toBeChecked();
  await detail.getByLabel("Planifier ou reporter").first().fill("2027-01-15");
  await detail.getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("button", { name: "Marquer à faire : Relire le sujet et dégager la problématique" })).not.toBeVisible();
});

test("reporte une étape depuis l’agenda sur petit écran", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.clock.setFixedTime(new Date(2026, 11, 5, 12));
  await page.goto("/");
  const report = page.getByRole("button", { name: "Reporter : Relire le sujet et dégager la problématique" });
  await report.click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(report).toBeVisible();
  await report.click();
  await page.getByLabel("Nouvelle date").fill("2026-12-06");
  await expect(report).not.toBeVisible();
  await page.getByRole("button", { name: /dimanche 6 décembre, 2 étapes à faire/ }).click();
  await expect(report).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /dimanche 6 décembre, 2 étapes à faire/ }).click();
  await expect(report).toBeVisible();
});

test("modifie un rendu et ses étapes, puis confirme ou annule leur suppression", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Dossier initial");
  await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  const detail = page.getByRole("dialog");
  await detail.getByLabel("Nouvelle étape").fill("Première étape");
  await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
  await detail.getByRole("button", { name: "Modifier le rendu" }).click();
  await detail.getByLabel("Titre du rendu").fill("Dossier modifié");
  await detail.getByLabel("Consignes").fill("Consignes modifiées");
  await detail.getByLabel("Lien de dépôt").fill("https://example.com/depot");
  await detail.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect(detail.getByText("Consignes modifiées")).toBeVisible();
  await expect(detail.getByRole("link", { name: "Ouvrir la plateforme de dépôt" })).toHaveAttribute("href", "https://example.com/depot");
  await detail.getByRole("button", { name: "Modifier l’étape Première étape" }).click();
  await detail.getByLabel("Intitulé de l’étape").fill("Étape modifiée");
  await detail.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await page.getByRole("button", { name: /Dossier modifié/ }).click();
  await expect(detail.getByText("Consignes modifiées")).toBeVisible();
  await expect(detail.getByRole("checkbox", { name: "Étape modifiée" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await detail.getByRole("button", { name: "Supprimer l’étape Étape modifiée" }).click();
  await expect(detail.getByRole("checkbox", { name: "Étape modifiée" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await detail.getByRole("button", { name: "Supprimer l’étape Étape modifiée" }).click();
  await expect(detail.getByText("Pas d’étapes pour le moment.")).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await detail.getByRole("button", { name: "Supprimer le rendu" }).click();
  await expect(detail).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await detail.getByRole("button", { name: "Supprimer le rendu" }).click();
  await expect(detail).not.toBeVisible();
  await expect(page.getByRole("button", { name: /Dossier modifié/ })).not.toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await expect(page.getByRole("button", { name: /Dossier modifié/ })).not.toBeVisible();
  await expect(page.getByRole("button", { name: /Dissertation : le roman et le réel/ })).toBeVisible();
});

test("prévisualise une proposition sans écraser les dates et l’applique seulement après confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date(2026, 11, 5, 12));
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Rendu à organiser");
  await page.getByLabel("Date et heure limites").fill("2026-12-10T18:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  const detail = page.getByRole("dialog");
  for (const title of ["Déjà prévu", "Recherche", "Relecture"]) {
    await detail.getByLabel("Nouvelle étape").fill(title);
    await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
  }
  await detail.getByLabel("Planifier ou reporter").first().fill("2026-12-07");
  const distribute = detail.getByRole("button", { name: "Proposer une répartition" });
  await distribute.scrollIntoViewIfNeeded();
  await expect(distribute).toBeInViewport({ ratio: 1 });
  const buttonBox = await distribute.boundingBox();
  const stepsBox = await detail.locator(".detail-steps").boundingBox();
  if (!buttonBox || !stepsBox) throw new Error("Missing distribution button or steps bounds.");
  expect(buttonBox.height).toBeGreaterThanOrEqual(44);
  expect(buttonBox.x).toBeGreaterThanOrEqual(0);
  expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(390);
  expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(stepsBox.y);
  await expect(detail).toHaveJSProperty("scrollWidth", await detail.evaluate((sheet) => sheet.clientWidth));
  await distribute.click();
  await expect(detail.getByText("Vérifie ces dates", { exact: false })).toBeVisible();
  await expect(detail.getByLabel("Planifier ou reporter").nth(1)).toHaveValue("");
  await detail.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(detail.getByLabel("Planifier ou reporter").nth(1)).toHaveValue("");
  await detail.getByRole("button", { name: "Proposer une répartition" }).click();
  await detail.getByRole("button", { name: "Appliquer ces dates" }).click();
  await expect(detail.getByLabel("Planifier ou reporter").nth(0)).toHaveValue("2026-12-07");
  await expect(detail.getByLabel("Planifier ou reporter").nth(1)).toHaveValue("2026-12-05");
  await expect(detail.getByLabel("Planifier ou reporter").nth(2)).toHaveValue("2026-12-09");
  await page.reload();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await page.getByRole("button", { name: /Rendu à organiser/ }).click();
  await expect(detail.getByLabel("Planifier ou reporter").nth(1)).toHaveValue("2026-12-05");
  await expect(detail.getByLabel("Planifier ou reporter").nth(2)).toHaveValue("2026-12-09");
});

test("signale les échéances et ne propose pas de dates après leur dépassement", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 5, 12));
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Échéance passée");
  await page.getByLabel("Date et heure limites").fill("2026-12-05T11:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("Échéance dépassée · dépôt à vérifier")).toBeVisible();
  await detail.getByLabel("Nouvelle étape").fill("Relecture");
  await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
  await detail.getByRole("button", { name: "Proposer une répartition" }).click();
  await expect(detail.getByRole("alert")).toContainText("l’échéance est déjà passée");
  await detail.getByLabel("Dépôt effectué").check();
  await expect(detail.getByText("Échéance dépassée · dépôt à vérifier")).not.toBeVisible();
  await expect(detail.getByRole("button", { name: "Proposer une répartition" })).not.toBeVisible();
});

test("conserve le formulaire de modification si l’enregistrement échoue", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await page.getByRole("button", { name: /Dissertation : le roman et le réel/ }).click();
  const detail = page.getByRole("dialog");
  await detail.getByRole("button", { name: "Modifier le rendu" }).click();
  await detail.getByLabel("Titre du rendu").fill("Modification à conserver");
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("Stockage indisponible"); }; });
  await detail.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await expect(detail.getByRole("alert")).toContainText("Enregistrement impossible");
  await expect(detail.getByLabel("Titre du rendu")).toHaveValue("Modification à conserver");
  await page.reload();
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await expect(page.getByRole("button", { name: /Dissertation : le roman et le réel/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Modification à conserver/ })).not.toBeVisible();
});

test("signale un échec d’enregistrement sans fermer le formulaire", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("Stockage indisponible"); };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Ne doit pas être perdu");
  await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Enregistrement impossible");
  await expect(page.getByLabel("Titre du rendu")).toHaveValue("Ne doit pas être perdu");
});

test("personnalise l’ambiance et le mode, puis conserve le choix sans effacer les rendus", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter un rendu" }).click();
  await page.getByLabel("Titre du rendu").fill("Mon rendu conservé");
  await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
  await page.getByRole("button", { name: "Créer le rendu" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Fermer" }).click();

  await expect(page.getByRole("banner").getByRole("button", { name: "Personnaliser" })).toHaveCount(0);
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Bleu électrique", { exact: true }).click();
  await dialog.getByRole("radio", { name: "Sombre" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "bleu");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "bleu");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await page.getByRole("button", { name: "Rendus", exact: true }).click();
  await expect(page.getByRole("button", { name: /Mon rendu conservé/ })).toBeVisible();
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  await expect(dialog.getByRole("radio", { name: /Bleu électrique/ })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "Sombre" })).toBeChecked();
});

test("signale l’échec d’enregistrement du thème sans changer le choix actif", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error("Stockage indisponible"); };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Lavande", { exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Impossible d’enregistrer ce thème");
  await expect(dialog.getByRole("radio", { name: /Cerise/ })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-palette", "cerise");
});

for (const width of [390, 1280]) {
  test(`prévisualise et conserve des couleurs libres sans perdre le thème précédent à ${width} px`, async ({ browser, baseURL }) => {
    if (!baseURL) throw new Error("Missing base URL.");
    const viewport = { width, height: width === 390 ? 664 : 900 };
    const context = await browser.newContext({
      baseURL, viewport, screen: { width, height: width === 390 ? 844 : 900 },
      isMobile: width === 390, hasTouch: width === 390, deviceScaleFactor: 1,
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        if (!sessionStorage.getItem("theme-test-loaded")) {
          localStorage.setItem("en-marge-demo-theme-v1", JSON.stringify({ palette: "lavande", appearance: "sombre" }));
          sessionStorage.setItem("theme-test-loaded", "1");
        }
      });
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-palette", "lavande");
      await page.getByRole("button", { name: "Profil", exact: true }).click();
      const appearanceButton = page.getByRole("button", { name: "Apparence", exact: true });
      await expect(appearanceButton).toBeVisible();
      if (width === 390) {
        const appearanceBox = await appearanceButton.boundingBox();
        if (!appearanceBox) throw new Error("Missing profile appearance button.");
        expect(appearanceBox.x).toBeGreaterThanOrEqual(0);
        expect(appearanceBox.y).toBeGreaterThanOrEqual(0);
        expect(appearanceBox.x + appearanceBox.width).toBeLessThanOrEqual(viewport.width);
        expect(appearanceBox.y + appearanceBox.height).toBeLessThanOrEqual(viewport.height);
        expect(appearanceBox.height).toBeGreaterThanOrEqual(44);
      }
      await appearanceButton.click();
      const dialog = page.getByRole("dialog");
      const preview = dialog.getByRole("region", { name: "Aperçu de ton agenda" });
      await expect(preview.locator(".preview-title")).toHaveText("Ma semaine.");
      await expect(preview.locator(".preview-next-copy strong")).toHaveText("Analyse filmique");
      await expect(dialog.locator(".preview-miniature")).toHaveCount(5);
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", width);
      await dialog.getByRole("radio", { name: /^Cerise/ }).check();
      await dialog.getByRole("radio", { name: "Clair", exact: true }).check();
      const light = await preview.locator(".preview-window").evaluate((element) => getComputedStyle(element).backgroundColor);
      await dialog.getByRole("radio", { name: /^Cerise/ }).focus();
      await page.keyboard.press("ArrowRight");
      await expect(dialog.getByRole("radio", { name: /^Lavande/ })).toBeChecked();
      await expect(dialog.getByRole("radio", { name: /^Lavande/ })).toBeFocused();
      await expect(dialog.locator(".palette-choice input:checked + .palette-card .palette-selected")).toBeVisible();
      await expect(preview.locator(".preview-window")).not.toHaveCSS("background-color", light);
      await dialog.getByRole("radio", { name: "Sombre", exact: true }).check();
      await expect(preview.locator(".preview-window")).toHaveAttribute("data-appearance", "sombre");
      const matches = await preview.locator(".preview-window").evaluate((element) => getComputedStyle(element).backgroundColor === getComputedStyle(document.body).backgroundColor);
      expect(matches).toBe(true);
      const galleryBox = await dialog.locator(".studio-gallery").boundingBox();
      const previewBox = await preview.boundingBox();
      const modeBox = await dialog.locator(".studio-mode").boundingBox();
      if (!galleryBox || !previewBox || !modeBox) throw new Error("Missing appearance layout bounds.");
      if (width === 390) {
        // WebKit rounds intersections at fractional CSS pixels.
        await expect(preview).toBeInViewport({ ratio: 0.999 });
        expect(galleryBox.y + galleryBox.height).toBeLessThanOrEqual(previewBox.y);
        expect(previewBox.y + previewBox.height).toBeLessThanOrEqual(modeBox.y);
      } else {
        expect(galleryBox.x + galleryBox.width).toBeLessThanOrEqual(previewBox.x);
      }
      const done = dialog.getByRole("button", { name: "Terminé" });
      await expect(done).toBeInViewport({ ratio: 1 });
      const doneBox = await done.boundingBox();
      if (!doneBox) throw new Error("Missing appearance completion button.");
      expect(doneBox.height).toBeGreaterThanOrEqual(44);
      await dialog.locator(".studio-layout").evaluate((element) => { element.scrollTop = element.scrollHeight; });
      await expect(dialog.locator(".appearance-help")).toBeInViewport({ ratio: 1 });
      await expect(done).toBeInViewport({ ratio: 1 });
      const helpBox = await dialog.locator(".appearance-help").boundingBox();
      const footerBox = await dialog.locator(".studio-footer").boundingBox();
      if (!helpBox || !footerBox) throw new Error("Missing final appearance settings or footer.");
      expect(helpBox.y + helpBox.height).toBeLessThanOrEqual(footerBox.y);
      const previous = await preview.locator(".preview-window").evaluate((element) => getComputedStyle(element).backgroundColor);
      await expect(dialog.getByLabel("Couleur principale")).toHaveCount(0);
      await dialog.getByText("Mes couleurs", { exact: true }).click();
      await dialog.getByLabel("Couleur principale").fill("#ffcc00");
      await dialog.getByLabel("Teinte du fond").fill("#0088ff");
      await expect(page.locator("html")).toHaveAttribute("data-palette", "personnalise");
      await preview.scrollIntoViewIfNeeded();
      await expect(preview).toBeInViewport({ ratio: 0.999 });
      await expect(preview.locator(".preview-window")).not.toHaveCSS("background-color", previous);
      await expect(done).toBeInViewport({ ratio: 1 });
      await expect(dialog.getByText("Palette personnalisée active")).toBeVisible();
      await done.click();
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-palette", "personnalise");
      await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
      await page.getByRole("button", { name: "Profil", exact: true }).click();
      await page.getByRole("button", { name: "Apparence", exact: true }).click();
      await expect(dialog.getByLabel("Couleur principale")).toHaveValue("#ffcc00");
      await expect(dialog.getByLabel("Teinte du fond")).toHaveValue("#0088ff");
      await dialog.getByText("Cerise", { exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-palette", "cerise");
      await expect(dialog.getByLabel("Couleur principale")).toHaveCount(0);
      await dialog.getByText("Mes couleurs", { exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-palette", "personnalise");
      await expect(dialog.getByLabel("Couleur principale")).toHaveValue("#ffcc00");
    } finally {
      await context.close();
    }
  });
}

test("les réglages restent accessibles sur un petit écran", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Sauge", { exact: true }).click();
  await dialog.getByText("Mes couleurs", { exact: true }).click();
  await dialog.getByLabel("Couleur principale").fill("#557799");
  await dialog.getByRole("radio", { name: "Sombre" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await expect(dialog).not.toBeVisible();
});

test("le mode automatique suit l’appareil, conserve les couleurs et respecte le choix manuel", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Mes couleurs", { exact: true }).click();
  await dialog.getByLabel("Couleur principale").fill("#557799");
  await dialog.getByLabel("Teinte du fond").fill("#ccaa66");
  await dialog.getByRole("radio", { name: "Automatique" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "clair");
  const lightBackground = await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await expect(page.locator("body")).not.toHaveCSS("background-color", lightBackground);
  await dialog.getByRole("button", { name: "Terminé" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  await expect(dialog.getByRole("radio", { name: "Automatique" })).toBeChecked();
  await expect(dialog.getByLabel("Couleur principale")).toHaveValue("#557799");
  await expect(dialog.getByLabel("Teinte du fond")).toHaveValue("#ccaa66");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "clair");
  await dialog.getByRole("radio", { name: "Sombre", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "sombre");
});

test("garde un contraste lisible pour chaque ambiance en clair et sombre", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Apparence", exact: true }).click();
  const dialog = page.getByRole("dialog");
  for (const appearance of ["Clair", "Sombre"]) {
    await dialog.getByRole("radio", { name: appearance }).check();
    for (const palette of ["Cerise", "Lavande", "Bleu électrique", "Sauge"]) {
      await dialog.getByText(palette, { exact: true }).click();
      const ratios = await page.evaluate(() => {
        const colors = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) throw new Error(`Missing ${selector}`);
          const style = getComputedStyle(element);
          let background = style.backgroundColor;
          let parent = element.parentElement;
          while (background === "rgba(0, 0, 0, 0)" && parent) {
            background = getComputedStyle(parent).backgroundColor;
            parent = parent.parentElement;
          }
          return [style.color, background];
        };
        const luminance = (color: string) => {
          const rgb = color.match(/\d+/g)?.slice(0, 3).map(Number);
          if (!rgb || rgb.length !== 3) throw new Error(`Invalid color: ${color}`);
          const [red, green, blue] = rgb.map((value) => {
            const channel = value / 255;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        };
        const contrast = (foreground: string, background: string) => {
          const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
          return (values[0] + 0.05) / (values[1] + 0.05);
        };
        return ["body", ".sheet", ".profile-actions .secondary-button", ".subjects-section .muted", ".demo-notice", ".studio-preview .preview-window", ".studio-preview .preview-day-selected", ".studio-preview .preview-next-copy strong", ".studio-preview .preview-next-copy small", ".studio-preview .preview-task strong", ".studio-preview .preview-task small", ".studio-preview .preview-duration"]
          .map((selector) => {
            const [foreground, background] = colors(selector);
            return { selector, ratio: contrast(foreground, background) };
          });
      });
      for (const { selector, ratio } of ratios) {
        expect(ratio, `${appearance} ${palette} ${selector}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});
