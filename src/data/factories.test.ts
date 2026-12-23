import { afterEach, describe, expect, test, vi } from "vitest";
import { createProtocol, type NewProtocolInput } from "./factories";
import { ProtocolSchema } from "./schemas";

const now = () => new Date("2026-12-22T09:00:00.000Z");

// Two steps, one material, one PPE and one warning on step 2, as extraction would return them.
function newProtocolInput(): NewProtocolInput {
  return {
    title: "Genomic DNA extraction",
    area: "Molecular biology",
    file_name: "protocol.pdf",
    pages: 2,
    steps: [
      {
        order: 1,
        title: "Add lysis buffer",
        short_title: "Lysis buffer",
        quantities: [{ value: 200, unit: "µL", label: "Lysis buffer" }],
        source: { page: 2, excerpt: "Add 200 µl Buffer AL." },
        proposed: false,
      },
      {
        order: 2,
        title: "Add ethanol",
        short_title: "Ethanol",
        quantities: [{ value: 200, unit: "µL", label: "Ethanol" }],
        source: { page: 2, excerpt: "Add 200 µl ethanol (96–100%)." },
        proposed: false,
      },
    ],
    materials: [
      {
        group: "reagent",
        name: "Ethanol",
        source: { page: 2, excerpt: "200 µl ethanol (96–100%)" },
        proposed: false,
      },
    ],
    ppe: [{ type: "gloves", proposed: true }],
    safety_warnings: [{ step_order: 2, substance: "Ethanol", text: "Flammable.", proposed: true }],
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createProtocol", () => {
  test("creates unique ids for a new protocol and its steps without network", () => {
    vi.stubGlobal("fetch", () => {
      throw new Error("No network in this test");
    });

    const protocol = createProtocol(newProtocolInput(), now);
    const { steps, materials, ppe, safety_warnings } = protocol.content;
    const ids = [
      protocol.id,
      ...[...steps, ...materials, ...ppe, ...safety_warnings].map((i) => i.id),
    ];

    expect(ids).toHaveLength(6);
    expect(ids.every((id) => typeof id === "string" && id.length > 0)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("links each safety warning to the id of its step", () => {
    const protocol = createProtocol(newProtocolInput(), now);
    const [, secondStep] = protocol.content.steps;
    expect(protocol.content.safety_warnings[0].step_id).toBe(secondStep.id);
    expect(protocol.content.safety_warnings[0]).not.toHaveProperty("step_order");
  });

  test("starts as pending review, first extraction, not reviewed and created now", () => {
    const protocol = createProtocol(newProtocolInput(), now);
    expect(protocol).toMatchObject({
      status: "pending_review",
      extraction_version: 1,
      created_at: "2026-12-22T09:00:00.000Z",
      approved_at: null,
    });
    expect(protocol.content.steps.every((step) => step.reviewed === false)).toBe(true);
  });

  test("creates a protocol that is valid once it has an update time", () => {
    const protocol = createProtocol(newProtocolInput(), now);
    const result = ProtocolSchema.safeParse({ ...protocol, updated_at: protocol.created_at });
    expect(result.success).toBe(true);
  });

  test("fails when a safety warning points to a missing step", () => {
    const input = newProtocolInput();
    input.safety_warnings[0].step_order = 7;
    expect(() => createProtocol(input, now)).toThrow(/step 7/);
  });
});
