import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { demoStateSchema } from "@/lib/demo";
import { getDemoSession, getOrCreateDemoSession, getOrCreateUserDemoSession, loadDemoState, saveDemoState, demoSessionMaxAge } from "@/lib/db/demo-state";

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
      session = await getOrCreateUserDemoSession(userId, token);
    } else {
      const anonymousSession = await getOrCreateDemoSession(token);
      session = anonymousSession;
      sessionToken = anonymousSession.token;
    }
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
  const origin = request.headers.get("origin");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost?.split(",")[0]?.trim() || request.headers.get("host");
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProtocol || new URL(request.url).protocol.slice(0, -1);
  let sameOrigin = false;
  if (origin && host) {
    try {
      sameOrigin = new URL(origin).origin === `${protocol}://${host}`;
    } catch {
      sameOrigin = false;
    }
  }
  if (!sameOrigin) {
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
    if (!userId && !token) {
      return NextResponse.json(
        { error: "La session de démonstration a expiré. Recharge la page." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const session = userId
      ? await getOrCreateUserDemoSession(userId, token)
      : token ? await getDemoSession(token) : null;
    if (!session) {
      return NextResponse.json(
        { error: "La session de démonstration a expiré. Recharge la page." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const saved = await saveDemoState(session.id, parsed.data, userId);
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
