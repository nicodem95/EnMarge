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

test("rattache les données invitées, isole les comptes et déconnecte", async ({ page, context, baseURL }) => {
  const databaseUrl = process.env.AUTH_TEST_DATABASE_URL;
  test.skip(!databaseUrl, "Nécessite une base de test isolée dans AUTH_TEST_DATABASE_URL.");
  if (!databaseUrl || !baseURL) throw new Error("Missing test database or base URL.");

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

    await context.addCookies([{ name: "authjs.session-token", value: tokenA, url: baseURL }]);
    const claimedResponse = await context.request.get(`${baseURL}/api/demo-state`);
    expect(claimedResponse.ok()).toBeTruthy();
    const claimed = await claimedResponse.json();
    expect(claimed.sessionId).toBe(guest.sessionId);
    expect(claimed.claimedGuestSession).toBe(true);
    expect(claimed.userId).toBe(userA);
    expect(claimed.state).toEqual(guestState);

    await page.goto("/");
    await expect(page.getByText("Connectée à Compte A")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Se déconnecter de Compte A" }).click();
    await expect(page.getByText("Démonstration sans compte")).toBeVisible({ timeout: 15_000 });
    const signedOut = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    sessionIds.push(signedOut.sessionId);
    expect(signedOut.userId).toBeNull();
    expect(signedOut.sessionId).not.toBe(guest.sessionId);

    await context.addCookies([{ name: "authjs.session-token", value: tokenB, url: baseURL }]);
    const other = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    sessionIds.push(other.sessionId);
    expect(other.userId).toBe(userB);
    expect(other.sessionId).not.toBe(guest.sessionId);
    expect(other.state).not.toEqual(guestState);

    await context.addCookies([{ name: "authjs.session-token", value: tokenA2, url: baseURL }]);
    const restored = await (await context.request.get(`${baseURL}/api/demo-state`)).json();
    expect(restored.state).toEqual(guestState);
  } finally {
    await pool.query("delete from demo_sessions where id = any($1::uuid[])", [sessionIds]);
    await pool.query("delete from users where id = any($1::text[])", [[userA, userB]]);
    await pool.end();
  }
});
