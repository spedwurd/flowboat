// Proxy (called "middleware" before Next.js 16) runs before every page request. It does three jobs:
//   1. Refreshes the Supabase login session cookie so users stay signed in.
//   2. Sends signed-out visitors away from private pages (/family, /practice) to /login.
//   3. Enforces Patient mode: while it's on, the family pages are locked and everything leads to /practice.
//
// Note: this is a quick "front door" check for a good experience. The real data protection is
// row-level security in the database (see supabase/migrations).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PATIENT_MODE_COOKIE } from "@/lib/patient-mode";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims() verifies the session token. (Don't put code between createServerClient and this call.)
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const path = request.nextUrl.pathname;
  const isPrivate = path.startsWith("/family") || path.startsWith("/practice");
  const patientMode = request.cookies.get(PATIENT_MODE_COOKIE)?.value === "on";

  const redirectTo = (target: string) => {
    const redirect = NextResponse.redirect(new URL(target, request.url));
    // Keep any refreshed session cookies on the redirect response.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  };

  if (!signedIn && isPrivate) return redirectTo("/login");

  // Patient mode: the landing page, login and family pages all lead back to practice.
  if (signedIn && patientMode && (path === "/" || path.startsWith("/login") || path.startsWith("/family"))) {
    return redirectTo("/practice");
  }

  return response;
}

export const config = {
  // Run on every page except static files and images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
