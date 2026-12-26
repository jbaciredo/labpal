import { describe, expect, it } from "vitest";
import { saveSampleData, TABLES } from "./support/rows.ts";
import { adminClient, createTestUser } from "./support/users.ts";

describe("account deletion", () => {
  it("deletes all the data of a deleted account and nothing else", async () => {
    const ana = await createTestUser("ana");
    const luis = await createTestUser("luis");
    await saveSampleData(ana.client);
    await saveSampleData(luis.client);

    const admin = adminClient();
    const deleted = await admin.auth.admin.deleteUser(ana.id);
    expect(deleted.error).toBeNull();

    for (const table of TABLES) {
      const anas = await admin.from(table).select("user_id").eq("user_id", ana.id);
      const luiss = await admin.from(table).select("user_id").eq("user_id", luis.id);
      expect(anas.error).toBeNull();
      expect(anas.data).toEqual([]);
      expect(luiss.data).toEqual([{ user_id: luis.id }]);
    }
  });
});
