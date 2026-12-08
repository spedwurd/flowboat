// "Admin" Supabase client using the SECRET service-role key. It BYPASSES row-level security,
// so it is only used for two things that truly need it:
//   1. deleting a family's account and files ("Delete all my data")
//   2. the demo seed script (scripts/seed-demo.ts creates its own copy)
// "server-only" makes the build fail if this file is ever imported into browser code.
import "server-only";

import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
