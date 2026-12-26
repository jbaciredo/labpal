import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { executionRow, preferencesRow, protocolRow, withUtcDates } from "./support/rows.ts";
import { createTestUser, type TestUser } from "./support/users.ts";

let ana: TestUser;
let luis: TestUser;

beforeAll(async () => {
  ana = await createTestUser("ana");
  luis = await createTestUser("luis");
});

async function savedProtocol() {
  const protocol = protocolRow();
  expect((await ana.client.from("protocols").insert(protocol)).error).toBeNull();
  return protocol;
}

// The same call the app will use to upload: insert, or replace what has the same key.
async function upsert(table: string, key: string, row: object) {
  const { error } = await ana.client.from(table).upsert(row, { onConflict: key });
  expect(error).toBeNull();
}

async function readProtocols(id: string) {
  const { data, error } = await ana.client.from("protocols").select().eq("id", id);
  expect(error).toBeNull();
  return data!.map((row) => withUtcDates(row));
}

describe("keys and rules", () => {
  it("keeps only the last execution of a protocol", async () => {
    const protocol = await savedProtocol();
    const stepId = protocol.content.steps[0].id;

    await upsert("executions", "user_id,protocol_id", executionRow(protocol));
    await upsert(
      "executions",
      "user_id,protocol_id",
      executionRow(protocol, { done_step_ids: [stepId] }),
    );

    const { data } = await ana.client
      .from("executions")
      .select("done_step_ids")
      .eq("protocol_id", protocol.id);
    expect(data).toEqual([{ done_step_ids: [stepId] }]);
  });

  it("rejects an execution for a missing protocol", async () => {
    const missing = protocolRow({ id: randomUUID() });

    const { error } = await ana.client.from("executions").insert(executionRow(missing));

    expect(error?.code).toBe("23503");
  });

  it("rejects an execution for another user's protocol", async () => {
    const protocol = await savedProtocol();

    const { error } = await luis.client.from("executions").insert(executionRow(protocol));

    expect(error?.code).toBe("23503");
  });

  it("keeps a single preferences row per user", async () => {
    await upsert("preferences", "user_id", preferencesRow({ gloves_mode: true }));
    await upsert("preferences", "user_id", preferencesRow({ gloves_mode: false }));

    const { data } = await ana.client.from("preferences").select("gloves_mode");
    expect(data).toEqual([{ gloves_mode: false }]);
  });

  it("saving a protocol again replaces it", async () => {
    const protocol = await savedProtocol();

    await upsert("protocols", "user_id,id", { ...protocol, status: "in_progress" });

    const saved = await readProtocols(protocol.id);
    expect(saved).toHaveLength(1);
    expect(saved[0].status).toBe("in_progress");
  });

  it("keeps the update time sent by the app, even if older", async () => {
    const protocol = await savedProtocol();
    const earlier = new Date(Date.parse(protocol.updated_at) - 3_600_000).toISOString();

    await upsert("protocols", "user_id,id", { ...protocol, updated_at: earlier });

    const [saved] = await readProtocols(protocol.id);
    expect(saved.updated_at).toBe(earlier);
  });

  it("rejects an unknown status", async () => {
    const protocol = protocolRow();

    const { error } = await ana.client.from("protocols").insert({ ...protocol, status: "done" });

    expect(error?.code).toBe("23514");
    expect(await readProtocols(protocol.id)).toEqual([]);
  });

  it("rejects a protocol without title", async () => {
    const protocol = protocolRow();

    const { error } = await ana.client.from("protocols").insert({ ...protocol, title: undefined });

    expect(error?.code).toBe("23502");
    expect(await readProtocols(protocol.id)).toEqual([]);
  });
});
