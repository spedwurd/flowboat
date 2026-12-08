// Supabase client for the SERVER (server components, server actions, route handlers).
// It reads the signed-in user's session from cookies, so every query runs as that user and
// row-level security only lets it see that family's data.
import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server components can't set cookies. That's fine: src/proxy.ts refreshes the session.
          }
        },
      },
    },
  );
}
