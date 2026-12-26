import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { readTestEnv } from "./env.ts";

export interface TestUser {
  id: string;
  client: SupabaseClient;
}

// A user is only treated as disposable when it carries both marks. Users cannot
// edit their own app_metadata.
const TEST_EMAIL = /^labpal-test-[a-z]+-[0-9a-f-]{36}@example\.com$/;
const USERS_PER_PAGE = 1000;

function newClient(key: string): SupabaseClient {
  return createClient(readTestEnv().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function anonymousClient(): SupabaseClient {
  return newClient(readTestEnv().publishableKey);
}

// Uses the secret key, which skips every access rule: only to create, check and delete.
export function adminClient(): SupabaseClient {
  return newClient(readTestEnv().secretKey);
}

export async function createTestUser(name: string): Promise<TestUser> {
  const email = `labpal-test-${name}-${randomUUID()}@example.com`;
  const password = randomUUID();

  const created = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { labpal_test: true },
  });
  if (created.error) throw created.error;

  const client = anonymousClient();
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;

  return { id: created.data.user.id, client };
}

export function isTestUser(user: Pick<User, "email" | "app_metadata">): boolean {
  return user.app_metadata.labpal_test === true && TEST_EMAIL.test(user.email ?? "");
}

export async function deleteTestUsers(): Promise<number> {
  const { admin } = adminClient().auth;

  // Collect first: deleting while paging would shift the pages.
  const ids: string[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: USERS_PER_PAGE });
    if (error) throw error;
    ids.push(...data.users.filter(isTestUser).map((user) => user.id));
    if (data.users.length < USERS_PER_PAGE) break;
  }

  for (const id of ids) {
    const { error } = await admin.deleteUser(id);
    if (error) throw error;
  }
  return ids.length;
}
