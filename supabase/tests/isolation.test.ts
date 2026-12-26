import { beforeAll, describe, expect, it } from "vitest";
import {
  executionRow,
  preferencesRow,
  protocolRow,
  saveSampleData,
  TABLES,
} from "./support/rows.ts";
import { adminClient, anonymousClient, createTestUser, type TestUser } from "./support/users.ts";

let ana: TestUser;
let luis: TestUser;
let anasData: Awaited<ReturnType<typeof saveSampleData>>;

beforeAll(async () => {
  ana = await createTestUser("ana");
  luis = await createTestUser("luis");
  anasData = await saveSampleData(ana.client);
});

async function readAll(user: TestUser) {
  const rows: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const { data, error } = await user.client.from(table).select();
    expect(error).toBeNull();
    rows[table] = data!;
  }
  return rows;
}

describe("isolation between users", () => {
  // Runs first: Luis has not saved anything yet.
  it("lists nothing from another user", async () => {
    expect(await readAll(luis)).toEqual({ protocols: [], executions: [], preferences: [] });
  });

  it("finds nothing when asking for another user's protocol", async () => {
    const { data, error } = await luis.client
      .from("protocols")
      .select()
      .eq("id", anasData.protocol.id);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("cannot change another user's rows", async () => {
    const before = await readAll(ana);
    const changes = {
      protocols: { title: "Changed" },
      executions: { done_step_ids: [anasData.protocol.content.steps[0].id] },
      preferences: { gloves_mode: false },
    };

    for (const table of TABLES) {
      const { data, error } = await luis.client
        .from(table)
        .update(changes[table])
        .eq("user_id", ana.id)
        .select();
      expect(error).toBeNull();
      expect(data).toEqual([]);
    }

    expect(await readAll(ana)).toEqual(before);
  });

  it("cannot delete another user's rows", async () => {
    const before = await readAll(ana);

    for (const table of TABLES) {
      const { error } = await luis.client.from(table).delete().eq("user_id", ana.id);
      expect(error?.code).toBe("42501");
    }

    expect(await readAll(ana)).toEqual(before);
  });

  it("reads nothing without a session", async () => {
    const visitor = anonymousClient();

    for (const table of TABLES) {
      const { data, error } = await visitor.from(table).select();
      expect(error?.code).toBe("42501");
      expect(data).toBeNull();
    }
  });

  it("saves nothing without a session", async () => {
    const visitor = anonymousClient();
    const protocol = protocolRow();
    const rows: Record<(typeof TABLES)[number], Record<string, unknown>> = {
      protocols: protocol,
      executions: executionRow(protocol),
      preferences: preferencesRow(),
    };

    for (const table of TABLES) {
      const { error } = await visitor.from(table).insert(rows[table]);
      expect(error?.code).toBe("42501");
    }

    const found = await adminClient().from("protocols").select("id").eq("id", protocol.id);
    expect(found.error).toBeNull();
    expect(found.data).toEqual([]);
  });

  it("lets two users keep the same protocol id", async () => {
    const protocol = protocolRow();

    for (const user of [ana, luis]) {
      expect((await user.client.from("protocols").insert(protocol)).error).toBeNull();
    }

    for (const user of [ana, luis]) {
      const { data } = await user.client.from("protocols").select("user_id").eq("id", protocol.id);
      expect(data).toEqual([{ user_id: user.id }]);
    }
  });

  it("changing one copy leaves the other untouched", async () => {
    const protocol = protocolRow({ status: "ready" });
    for (const user of [ana, luis]) {
      expect((await user.client.from("protocols").insert(protocol)).error).toBeNull();
    }

    const changed = await luis.client
      .from("protocols")
      .update({ status: "in_progress" })
      .eq("id", protocol.id)
      .select("status");

    expect(changed.data).toEqual([{ status: "in_progress" }]);
    const anas = await ana.client.from("protocols").select("status").eq("id", protocol.id);
    expect(anas.data).toEqual([{ status: "ready" }]);
  });
});
