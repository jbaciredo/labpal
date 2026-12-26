import { describe, expect, it } from "vitest";
import { createTestUser, isTestUser } from "./support/users.ts";

describe("test users", () => {
  it("only accepts marked users with a test address", () => {
    const email = "labpal-test-ana-00000000-0000-4000-8000-000000000000@example.com";
    const marked = { labpal_test: true };

    expect(isTestUser({ email, app_metadata: marked })).toBe(true);
    expect(isTestUser({ email, app_metadata: {} })).toBe(false);
    expect(isTestUser({ email: "someone@example.com", app_metadata: marked })).toBe(false);
    expect(isTestUser({ app_metadata: marked })).toBe(false);
  });

  it("creates a signed-in user", async () => {
    const ana = await createTestUser("ana");

    const { data, error } = await ana.client.auth.getUser();

    expect(error).toBeNull();
    expect(data.user?.id).toBe(ana.id);
  });
});
