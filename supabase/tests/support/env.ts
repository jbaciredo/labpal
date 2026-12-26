import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface SupabaseTestEnv {
  url: string;
  publishableKey: string;
  secretKey: string;
}

const ENV_FILE = fileURLToPath(new URL("../../../.env", import.meta.url));

export function readTestEnv(): SupabaseTestEnv {
  // Variables already set in the shell take precedence over the file.
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

  const {
    SUPABASE_URL = "",
    SUPABASE_PUBLISHABLE_KEY = "",
    SUPABASE_SECRET_KEY = "",
  } = process.env;

  const missing = Object.entries({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY })
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(", ")}. Add them to .env (see README).`);
  }

  return {
    url: SUPABASE_URL,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    secretKey: SUPABASE_SECRET_KEY,
  };
}
