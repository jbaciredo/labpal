import { beforeAll, describe, expect, it } from "vitest";
import { protocolRow, saveSampleData, TABLES } from "./support/rows.ts";
import { createTestUser, type TestUser } from "./support/users.ts";

let ana: TestUser;
let luis: TestUser;

beforeAll(async () => {
  ana = await createTestUser("ana");
  luis = await createTestUser("luis");
});

describe("ownership", () => {
  it("assigns new rows to the signed-in user", async () => {
    await saveSampleData(ana.client);

    for (const table of TABLES) {
      const { data, error } = await ana.client.from(table).select("user_id");
      expect(error).toBeNull();
      expect(data).toEqual([{ user_id: ana.id }]);
    }
  });

  it("rejects a protocol saved for another user", async () => {
    const protocol = protocolRow();

    const { error } = await ana.client.from("protocols").insert({ ...protocol, user_id: luis.id });

    expect(error?.code).toBe("42501");
    const found = await luis.client.from("protocols").select("id");
    expect(found.error).toBeNull();
    expect(found.data).toEqual([]);
  });

  it("rejects giving a protocol to another user", async () => {
    const protocol = protocolRow();
    expect((await ana.client.from("protocols").insert(protocol)).error).toBeNull();

    const { error } = await ana.client
      .from("protocols")
      .update({ user_id: luis.id })
      .eq("id", protocol.id);

    expect(error?.code).toBe("42501");
    const found = await ana.client.from("protocols").select("user_id").eq("id", protocol.id);
    expect(found.data).toEqual([{ user_id: ana.id }]);
  });
});
