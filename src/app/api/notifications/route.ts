import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db";
import { pushSubscriptions } from "@/lib/db/schema";
import { pushSubscriptionSchema } from "@/lib/notifications";
import { pushConfiguration, validPushKeys } from "@/lib/push";
import { isSameOrigin } from "@/lib/request-origin";

function json(value: object, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

async function currentSession() {
  const session = await auth();
  if (!session?.user.id) return null;
  const store = await cookies();
  const token = store.get("__Secure-authjs.session-token")?.value ?? store.get("authjs.session-token")?.value;
  if (!token) return null;
  return { userId: session.user.id, token };
}

export async function GET(request: Request) {
  try {
    const owner = await currentSession();
    if (!owner) return json({ error: "Connecte-toi pour activer les rappels." }, 401);
    const endpoint = new URL(request.url).searchParams.get("endpoint");
    const configuration = pushConfiguration();
    const subscription = endpoint ? await getDatabase().select({ id: pushSubscriptions.id }).from(pushSubscriptions)
      .where(and(eq(pushSubscriptions.userId, owner.userId), eq(pushSubscriptions.sessionToken, owner.token), eq(pushSubscriptions.endpoint, endpoint))).limit(1) : [];
    return json({ configured: Boolean(configuration && process.env.CRON_SECRET), publicKey: configuration?.publicKey ?? null, enabled: subscription.length > 0 });
  } catch {
    console.error("Notification settings could not be loaded.");
    return json({ error: "Impossible de charger les réglages des notifications." }, 503);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Origine de requête invalide." }, 403);
  try {
    const owner = await currentSession();
    if (!owner) return json({ error: "Connecte-toi pour activer les rappels." }, 401);
    if (!pushConfiguration() || !process.env.CRON_SECRET) return json({ error: "Les notifications ne sont pas encore configurées sur le serveur." }, 503);
    let input: unknown;
    try { input = await request.json(); } catch { return json({ error: "JSON invalide." }, 400); }
    const parsed = pushSubscriptionSchema.safeParse(input);
    if (!parsed.success || !validPushKeys(parsed.data.keys)) return json({ error: "L’abonnement aux notifications est invalide." }, 400);
    const { endpoint, keys } = parsed.data;
    const rows = await getDatabase().insert(pushSubscriptions).values({
      userId: owner.userId, sessionToken: owner.token, endpoint, ...keys,
    }).onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { sessionToken: owner.token, ...keys, updatedAt: new Date() },
      setWhere: eq(pushSubscriptions.userId, owner.userId),
    }).returning({ id: pushSubscriptions.id });
    if (!rows.length) return json({ error: "Cet appareil est associé à un autre compte. Désactive son abonnement avant de réessayer." }, 409);
    return json({ enabled: true });
  } catch {
    console.error("Notification subscription could not be saved.");
    return json({ error: "Impossible d’enregistrer les rappels. Réessaie." }, 503);
  }
}

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "Origine de requête invalide." }, 403);
  try {
    const owner = await currentSession();
    if (!owner) return json({ error: "La session a expiré." }, 401);
    let input: unknown;
    try { input = await request.json(); } catch { return json({ error: "JSON invalide." }, 400); }
    const parsed = pushSubscriptionSchema.pick({ endpoint: true }).safeParse(input);
    if (!parsed.success) return json({ error: "Abonnement invalide." }, 400);
    await getDatabase().delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, owner.userId), eq(pushSubscriptions.endpoint, parsed.data.endpoint)));
    return json({ enabled: false });
  } catch {
    console.error("Notification subscription could not be removed.");
    return json({ error: "Impossible de désactiver les rappels. Réessaie." }, 503);
  }
}
