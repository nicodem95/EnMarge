import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { isSameOrigin } from "@/lib/request-origin";
import { demoStateSchema, reportStepSchema } from "@/lib/demo";
import { getDemoSession, getOrCreateDemoSession, getOrCreateUserDemoSession, loadDemoState, saveDemoState, reportStepDate, rolloverOverdueSteps, demoSessionMaxAge } from "@/lib/db/demo-state";

const cookieName = "en-marge-demo-session";

function databaseUnavailable() {
  console.error("The demo-state database request failed.");
  return NextResponse.json(
    { error: "La base de données est temporairement indisponible." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

function authUnavailable() {
  console.error("The authentication session could not be verified.");
  return NextResponse.json(
    { error: "Impossible de vérifier la session de connexion." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

async function mutationSession(request: Request) {
  let userId: string | null;
  try {
    userId = (await auth())?.user.id ?? null;
  } catch {
    return authUnavailable();
  }
  const token = (await cookies()).get(cookieName)?.value;
  const session = userId
    ? await getOrCreateUserDemoSession(userId)
    : token ? await getDemoSession(token) : null;
  if (!session) return NextResponse.json(
    { error: "La session de démonstration a expiré. Recharge la page." },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
  const expectedSession = request.headers.get("X-En-Marge-Session");
  if (expectedSession && expectedSession !== session.id) {
    return NextResponse.json(
      { error: "La session a changé. Recharge le planning avant de réessayer." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }
  return { session, userId };
}

export async function GET() {
  let userId: string | null;
  try {
    const authSession = await auth();
    userId = authSession?.user.id ?? null;
  } catch {
    return authUnavailable();
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(cookieName)?.value;
    let session: { id: string; initialized: boolean; claimedGuestSession: boolean };
    let sessionToken: string | undefined;
    if (userId) {
      session = await getOrCreateUserDemoSession(userId);
    } else {
      const anonymousSession = await getOrCreateDemoSession(token);
      session = anonymousSession;
      sessionToken = anonymousSession.token;
    }
    if (session.initialized) await rolloverOverdueSteps(session.id, new Date());
    const state = session.initialized ? await loadDemoState(session.id) : null;
    const response = NextResponse.json(
      {
        state,
        isNew: !session.initialized,
        sessionId: session.id,
        userId,
        claimedGuestSession: session.claimedGuestSession ?? false,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
    if (sessionToken) {
      response.cookies.set(cookieName, sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: demoSessionMaxAge,
      });
    }
    return response;
  } catch {
    return databaseUnavailable();
  }
}

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: "Origine de requête invalide." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Le corps de la requête doit être un JSON valide." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = demoStateSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Les données envoyées sont invalides." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const owner = await mutationSession(request);
    if (owner instanceof NextResponse) return owner;
    const saved = await saveDemoState(owner.session.id, parsed.data, owner.userId);
    if (!saved) {
      return NextResponse.json(
        { error: "La session de démonstration a expiré. Recharge la page." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return databaseUnavailable();
  }
}

export async function PATCH(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Origine de requête invalide." }, { status: 403, headers });
  }
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Le corps de la requête doit être un JSON valide." }, { status: 400, headers });
  }
  const parsed = reportStepSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choisis une date d’étape valide." }, { status: 400, headers });
  }
  try {
    const owner = await mutationSession(request);
    if (owner instanceof NextResponse) return owner;
    const saved = await reportStepDate(owner.session.id, parsed.data, owner.userId);
    if (!saved) {
      return NextResponse.json(
        { error: "L’étape a changé ou n’existe plus. Recharge l’agenda avant de réessayer." },
        { status: 409, headers },
      );
    }
    return new NextResponse(null, { status: 204, headers });
  } catch {
    return databaseUnavailable();
  }
}
