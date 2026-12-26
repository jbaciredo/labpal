import { beforeAll, describe, expect, it } from "vitest";
import { ProtocolSchema } from "../../src/data/schemas.ts";
import { executionRow, preferencesRow, protocolRow, withUtcDates } from "./support/rows.ts";
import { createTestUser, type TestUser } from "./support/users.ts";

let ana: TestUser;

beforeAll(async () => {
  ana = await createTestUser("ana");
});

async function save(table: string, row: object) {
  const { error } = await ana.client.from(table).insert(row);
  expect(error).toBeNull();
}

async function read(table: string, column: string, value: string) {
  const { data, error } = await ana.client.from(table).select().eq(column, value).single();
  expect(error).toBeNull();
  return withUtcDates(data);
}

describe("saving and reading back", () => {
  it("returns the reference protocol exactly as it was saved", async () => {
    const protocol = protocolRow();
    await save("protocols", protocol);

    const saved = await read("protocols", "id", protocol.id);

    expect(saved).toEqual({ ...protocol, user_id: ana.id });
    const { content } = ProtocolSchema.parse(saved);
    expect(content.steps).toHaveLength(12);
    expect(content.materials).toHaveLength(14);
    expect(content.ppe).toHaveLength(3);
    expect(content.safety_warnings).toHaveLength(2);
  });

  it("returns an execution with a running timer", async () => {
    const protocol = protocolRow();
    await save("protocols", protocol);
    const { steps, materials } = protocol.content;
    const execution = executionRow(protocol, {
      done_step_ids: [steps[0].id, steps[1].id],
      prepared_material_ids: [materials[0].id, materials[1].id, materials[2].id],
      current_step_id: steps[2].id,
      timers: [
        {
          step_id: steps[2].id,
          total_s: 600,
          ends_at: "2026-12-22T10:10:00.000Z",
          remaining_s: 600,
          status: "running",
          identity: 0,
        },
      ],
    });
    await save("executions", execution);

    const saved = await read("executions", "protocol_id", protocol.id);

    expect(saved).toEqual({ ...execution, user_id: ana.id });
  });

  it("returns gloves mode and its update time", async () => {
    const preferences = preferencesRow({ updated_at: "2026-12-22T11:22:33.456Z" });
    await save("preferences", preferences);

    const saved = await read("preferences", "user_id", ana.id);

    expect(saved).toEqual({ ...preferences, user_id: ana.id });
  });

  it("keeps empty values and decimal quantities", async () => {
    const reference = protocolRow();
    const [first, ...others] = reference.content.steps;
    const protocol = protocolRow({
      status: "pending_review",
      approved_at: null,
      content: {
        ...reference.content,
        steps: [
          { ...first, quantities: [{ value: 2.5, unit: "µL", label: "Muestra a −20 °C" }] },
          ...others,
        ],
      },
    });
    const execution = executionRow(protocol);
    await save("protocols", protocol);
    await save("executions", execution);

    expect(await read("protocols", "id", protocol.id)).toEqual({ ...protocol, user_id: ana.id });
    expect(await read("executions", "protocol_id", protocol.id)).toEqual({
      ...execution,
      user_id: ana.id,
    });
  });
});
