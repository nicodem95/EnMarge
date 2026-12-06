import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Pool } from "pg";

test("démarre la connexion Google avec le rappel Auth.js", async ({ page, baseURL }) => {
  test.skip(!process.env.AUTH_TEST_DATABASE_URL, "Nécessite la configuration d'authentification de test.");
  if (!baseURL) throw new Error("Missing base URL.");
  const appUrl = new URL(baseURL);
  appUrl.hostname = "localhost";

  await page.route("https://accounts.google.com/**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("redirect_uri")).toBe(`${appUrl.origin}/api/auth/callback/google`);
    await route.fulfill({ status: 200, contentType: "text/plain", body: "Google OAuth test" });
  });
  await page.goto(appUrl.href);
  await page.getByRole("button", { name: "Se connecter avec Google" }).click();
  await expect(page.getByText("Google OAuth test")).toBeVisible();
});

test("démarre les comptes vides, conserve la session invitée et efface les données après confirmation", async ({ page, context, baseURL, browser }) => {
  test.setTimeout(90_000);
  const databaseUrl = process.env.AUTH_TEST_DATABASE_URL;
  test.skip(!databaseUrl, "Nécessite une base de test isolée dans AUTH_TEST_DATABASE_URL.");
  if (!databaseUrl || !baseURL) throw new Error("Missing test database or base URL.");
  await page.setViewportSize({ width: 390, height: 844 });

  const pool = new Pool({ connectionString: databaseUrl });
  const userA = randomUUID();
  const userB = randomUUID();
  const tokenA = randomUUID();
  const tokenA2 = randomUUID();
  const tokenB = randomUUID();
  const sessionIds: string[] = [];

  try {
    await pool.query(
      "insert into users (id, name, email) values ($1, $2, $3), ($4, $5, $6)",
      [userA, "Compte A", `${userA}@example.test`, userB, "Compte B", `${userB}@example.test`],
    );
    await pool.query(
      "insert into sessions (session_token, user_id, expires) values ($1, $2, now() + interval '1 day'), ($3, $4, now() + interval '1 day'), ($5, $2, now() + interval '1 day')",
      [tokenA, userA, tokenB, userB, tokenA2],
    );

    const guestResponse = await context.request.get(`${baseURL}/api/demo-state`);
    expect(guestResponse.ok()).toBeTruthy();
    const guest = await guestResponse.json();
    sessionIds.push(guest.sessionId);
    const guestState = { assignments: [], subjects: [{ name: "Matière invitée", color: "#123456", archived: false }] };
    const saved = await context.request.put(`${baseURL}/api/demo-state`, {
      headers: { Origin: baseURL },
      data: guestState,
    });
    expect(saved.status()).toBe(204);
    await page.goto("/");
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByRole("button", { name: "Mes matières", exact: true }).click();
    await expect(page.getByText("Matière invitée", { exact: true })).toBeVisible();

    await context.addCookies([{ name: "authjs.session-token", value: tokenA, url: baseURL }]);
    const accountResponse = await context.request.get(`${baseURL}/api/demo-state`);
    expect(accountResponse.ok()).toBeTruthy();
    const account = await accountResponse.json();
    sessionIds.push(account.sessionId);
    expect(account.sessionId).not.toBe(guest.sessionId);
    expect(account.claimedGuestSession).toBe(false);
    expect(account.userId).toBe(userA);
    expect(account.state).toBeNull();

    await page.goto("/");
    await expect(page.getByText("Connectée à Compte A")).toBeVisible({ timeout: 15_000 });
    const welcome = page.getByRole("dialog", { name: "Ajoute ta première matière" });
    await expect(welcome).toBeVisible();
    await welcome.getByRole("button", { name: "Plus tard", exact: true }).last().click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Ajouter un rendu" })).toBeVisible();
    await expect(welcome).toHaveCount(0);
    await expect.poll(async () => (await (await context.request.get(`${baseURL}/api/demo-state`)).json()).state)
      .toEqual({ assignments: [], subjects: [] });
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByRole("button", { name: "Mes matières", exact: true }).click();
    await expect(page.getByText("Matière invitée", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByLabel("Nom de la matière").fill("Matière du compte");
    await page.getByRole("button", { name: "Créer la matière" }).click();
    await expect(page.getByText("Matière du compte", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ajouter un rendu" }).click();
    await page.getByLabel("Titre du rendu").fill("Rendu du compte");
    await page.getByLabel("Matière").selectOption("Matière du compte");
    await page.getByLabel("Date et heure limites").fill("2027-01-20T18:00");
    await page.getByRole("button", { name: "Créer le rendu" }).click();
    const detail = page.getByRole("dialog");
    await detail.getByLabel("Nouvelle étape").fill("Étape du compte");
    await detail.getByRole("button", { name: "Ajouter l’étape" }).click();
    await detail.getByRole("button", { name: "Fermer" }).click();
    await expect.poll(async () => (await (await context.request.get(`${baseURL}/api/demo-state`)).json()).state.assignments[0]?.steps.length)
      .toBe(1);
    await page.reload();
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByRole("button", { name: "Mes matières", exact: true }).click();
    await expect(page.getByText("Matière du compte", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Se déconnecter de Compte A" }).click();
    await expect(page.getByText("Démonstration sans compte")).toBeVisible({ timeout: 15_000 });
    const signedOut = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(signedOut.userId).toBeNull();
    expect(signedOut.sessionId).toBe(guest.sessionId);
    expect(signedOut.state).toEqual(guestState);

    await context.addCookies([{ name: "authjs.session-token", value: tokenB, url: baseURL }]);
    const other = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    sessionIds.push(other.sessionId);
    expect(other.userId).toBe(userB);
    expect(other.sessionId).not.toBe(account.sessionId);
    expect(other.state).toBeNull();
    await page.goto("/");
    await expect(welcome).toBeVisible();
    await welcome.getByLabel("Nom de la matière").fill("Cinéma du compte B");
    await welcome.getByRole("radio", { name: "Bleu", exact: true }).check();
    await welcome.getByRole("button", { name: "Créer la matière" }).click();
    await expect(welcome).toHaveCount(0);
    await expect.poll(async () => (await (await context.request.get(`${baseURL}/api/demo-state`)).json()).state?.subjects[0]?.name)
      .toBe("Cinéma du compte B");
    await page.reload();
    await expect(page.getByRole("button", { name: "Ajouter un rendu" })).toBeVisible();
    await expect(welcome).toHaveCount(0);

    await context.addCookies([{ name: "authjs.session-token", value: tokenA2, url: baseURL }]);
    const restored = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(restored.state.subjects.map((subject: { name: string }) => subject.name)).toEqual(["Matière du compte"]);
    expect(restored.state.assignments[0].steps[0].title).toBe("Étape du compte");

    await page.goto("/");
    const recoveryContext = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
    try {
      await recoveryContext.addCookies(await context.cookies());
      await recoveryContext.addInitScript(() => localStorage.setItem("en-marge-demo-v2", "invalid"));
      const recoveryPage = await recoveryContext.newPage();
      let recoveryWrites = 0;
      await recoveryPage.route("**/api/demo-state", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({ status: 503 });
        } else {
          recoveryWrites += 1;
          await route.continue();
        }
      });
      await recoveryPage.goto(baseURL);
      await expect(recoveryPage.getByRole("button", { name: "Recharger", exact: true })).toBeVisible();
      await expect(recoveryPage.getByRole("button", { name: "Réinitialiser la démonstration", exact: true })).toHaveCount(0);
      await expect(recoveryPage.getByRole("button", { name: "Effacer mes données", exact: true })).toHaveCount(0);
      expect(recoveryWrites).toBe(0);
    } finally {
      await recoveryContext.close();
    }
    await page.getByText("Connectée à Compte A").click();
    await expect(page.locator(".demo-notice").getByRole("button", { name: "Effacer mes données" })).toHaveCount(0);
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByText("Gestion des données", { exact: true }).click();
    await page.getByRole("button", { name: "Effacer mes données", exact: true }).click();
    const confirmation = page.getByRole("dialog", { name: "Effacer mes données ?" });
    const erase = confirmation.getByRole("button", { name: "Effacer définitivement mes données", exact: true });
    await expect(confirmation).toContainText(`${userA}@example.test`);
    await expect(confirmation).toContainText("1 matière · 1 rendu · 1 étape");
    await expect(erase).toBeDisabled();
    for (const control of [erase, confirmation.getByRole("button", { name: "Annuler", exact: true }), confirmation.getByLabel("Pour confirmer, saisis EFFACER")]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      if (!box) throw new Error("Missing deletion control bounds.");
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    expect(await confirmation.getByLabel("Pour confirmer, saisis EFFACER").evaluate((input) => parseFloat(getComputedStyle(input).fontSize))).toBeGreaterThanOrEqual(16);
    await confirmation.getByLabel("Pour confirmer, saisis EFFACER").fill("EFFACE");
    await expect(erase).toBeDisabled();
    await confirmation.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(confirmation).toHaveCount(0);
    await page.getByRole("button", { name: "Mes matières", exact: true }).click();
    await expect(page.getByText("Matière du compte", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Effacer mes données", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByText("Gestion des données", { exact: true }).click();
    await page.getByRole("button", { name: "Effacer mes données", exact: true }).click();
    await confirmation.getByLabel("Pour confirmer, saisis EFFACER").fill("EFFACER");
    await context.setOffline(true);
    await erase.click();
    await expect(confirmation.getByRole("alert")).toContainText("L’effacement n’a pas pu être confirmé");
    await confirmation.getByRole("button", { name: "Annuler", exact: true }).click();
    await context.setOffline(false);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
    const preserved = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(preserved.state.assignments).toHaveLength(1);
    expect(preserved.state.subjects[0].name).toBe("Matière du compte");
    await page.getByRole("button", { name: "Profil", exact: true }).click();
    await page.getByText("Gestion des données", { exact: true }).click();
    await page.getByRole("button", { name: "Effacer mes données", exact: true }).click();
    await confirmation.getByLabel("Pour confirmer, saisis EFFACER").fill("EFFACER");
    const deletion = page.waitForResponse((response) =>
      response.url().endsWith("/api/demo-state") && response.request().method() === "PUT"
      && response.request().postDataJSON()?.assignments?.length === 0,
    );
    await erase.click();
    expect((await deletion).status()).toBe(204);
    await expect(confirmation).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Ma semaine." })).toBeVisible({ timeout: 15_000 });
    const cleared = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(cleared.state).toEqual({ assignments: [], subjects: [] });
    await context.addCookies([{ name: "authjs.session-token", value: tokenB, url: baseURL }]);
    const untouchedAccount = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(untouchedAccount.state.subjects[0].name).toBe("Cinéma du compte B");
    await context.clearCookies({ name: "authjs.session-token" });
    const untouchedGuest = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(untouchedGuest.state).toEqual(guestState);
  } finally {
    await pool.query("delete from demo_sessions where id = any($1::uuid[])", [sessionIds]);
    await pool.query("delete from users where id = any($1::text[])", [[userA, userB]]);
    await pool.end();
  }
});
