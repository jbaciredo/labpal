import { describe, expect, test } from "vitest";
import type { z } from "zod";
import {
  ExecutionSchema,
  PreferencesSchema,
  ProtocolSchema,
  type Execution,
  type Protocol,
} from "./schemas";

const id = () => crypto.randomUUID();
const time = "2026-12-21T10:00:00.000Z";

// A small valid protocol: two steps from the PDF, one material, one PPE and one warning.
// Each test breaks exactly one thing.
function validProtocol(): Protocol {
  const firstStepId = id();
  return {
    id: id(),
    title: "Genomic DNA extraction",
    area: "Molecular biology",
    status: "pending_review",
    file_name: "protocol.pdf",
    pages: 2,
    extraction_version: 1,
    created_at: time,
    approved_at: null,
    updated_at: time,
    content: {
      steps: [
        {
          id: firstStepId,
          order: 1,
          title: "Add lysis buffer",
          short_title: "Lysis buffer",
          instruction: "Add 200 µL of lysis buffer and vortex for 15 s.",
          quantities: [{ value: 200, unit: "µL", label: "Lysis buffer" }],
          source: { page: 2, excerpt: "Add 200 µl Buffer AL." },
          proposed: false,
          reviewed: false,
        },
        {
          id: id(),
          order: 2,
          title: "Incubate at 70 °C",
          short_title: "Incubate",
          quantities: [{ value: 10, unit: "min", label: "Incubate" }],
          duration_s: 600,
          timer_label: "Incubate at 70 °C",
          source: { page: 2, excerpt: "Incubate at 70°C for 10 min." },
          proposed: false,
          reviewed: false,
        },
      ],
      materials: [
        {
          id: id(),
          group: "reagent",
          name: "Buffer AL",
          detail: "200 µL per sample",
          source: { page: 2, excerpt: "200 µl Buffer AL" },
          proposed: false,
        },
      ],
      ppe: [{ id: id(), type: "gloves", proposed: true }],
      safety_warnings: [
        {
          id: id(),
          step_id: firstStepId,
          substance: "Buffer AL",
          text: "Contains guanidine salts. Do not mix with bleach.",
          proposed: true,
        },
      ],
    },
  };
}

// A valid execution: two steps done, one running timer and one paused timer.
function validExecution(): Execution {
  const stepA = id();
  const stepB = id();
  return {
    protocol_id: id(),
    prepared_material_ids: [id(), id()],
    done_step_ids: [stepA],
    current_step_id: stepB,
    started_at: time,
    updated_at: time,
    timers: [
      {
        step_id: stepA,
        total_s: 600,
        ends_at: "2026-12-21T10:10:00.000Z",
        remaining_s: 600,
        status: "running",
        identity: 0,
      },
      {
        step_id: stepB,
        total_s: 60,
        ends_at: null,
        remaining_s: 30,
        status: "paused",
        identity: 1,
      },
    ],
  };
}

// Paths of the problems found, written like "content.steps.0.order".
function issuePaths(data: unknown, schema: z.ZodType = ProtocolSchema): string[] {
  const result = schema.safeParse(data);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("ProtocolSchema", () => {
  test("accepts a valid protocol", () => {
    expect(ProtocolSchema.safeParse(validProtocol()).success).toBe(true);
  });

  test("rejects an unknown protocol status and points to the status field", () => {
    const protocol = { ...validProtocol(), status: "archived" };
    expect(issuePaths(protocol)).toEqual(["status"]);
  });

  test("rejects repeated step orders", () => {
    const protocol = validProtocol();
    protocol.content.steps[1].order = 1;
    expect(issuePaths(protocol)).toContain("content.steps.1.order");
  });

  test("rejects step order 0", () => {
    const protocol = validProtocol();
    protocol.content.steps[0].order = 0;
    expect(issuePaths(protocol)).toContain("content.steps.0.order");
  });

  test("rejects a quantity written as text", () => {
    const protocol = validProtocol();
    const step = protocol.content.steps[0] as unknown as { quantities: unknown[] };
    step.quantities = [{ value: "200 µL", unit: "µL", label: "Lysis buffer" }];
    expect(issuePaths(protocol)).toContain("content.steps.0.quantities.0.value");
  });

  test("rejects an unknown material group", () => {
    const protocol = validProtocol();
    const material = protocol.content.materials[0] as unknown as { group: string };
    material.group = "consumable";
    expect(issuePaths(protocol)).toContain("content.materials.0.group");
  });

  test("rejects a safety warning linked to a missing step", () => {
    const protocol = validProtocol();
    protocol.content.safety_warnings[0].step_id = id();
    expect(issuePaths(protocol)).toContain("content.safety_warnings.0.step_id");
  });

  test("rejects repeated ids inside a protocol", () => {
    const protocol = validProtocol();
    protocol.content.materials[0].id = protocol.content.steps[0].id;
    expect(issuePaths(protocol)).toContain("content.materials.0.id");
  });

  test("rejects a step from the PDF without source and points to the source field", () => {
    const protocol = validProtocol();
    delete protocol.content.steps[0].source;
    expect(issuePaths(protocol)).toEqual(["content.steps.0.source"]);
  });

  test("rejects a proposed step with a PDF source", () => {
    const protocol = validProtocol();
    protocol.content.steps[0].proposed = true;
    expect(issuePaths(protocol)).toEqual(["content.steps.0.source"]);
  });

  test("accepts a step without instruction, duration or calculation", () => {
    const protocol = validProtocol();
    const step = protocol.content.steps[1];
    delete step.instruction;
    delete step.duration_s;
    delete step.timer_label;
    delete step.calculation;
    expect(ProtocolSchema.safeParse(protocol).success).toBe(true);
  });

  test("accepts a proposed step without source", () => {
    const protocol = validProtocol();
    const step = protocol.content.steps[1];
    step.proposed = true;
    delete step.source;
    expect(ProtocolSchema.safeParse(protocol).success).toBe(true);
  });

  test("keeps decimal quantities exact", () => {
    const protocol = validProtocol();
    protocol.content.steps[0].quantities[0].value = 2.5;
    const result = ProtocolSchema.parse(protocol);
    expect(result.content.steps[0].quantities[0].value).toBe(2.5);
  });
});

describe("ExecutionSchema", () => {
  test("accepts a valid execution", () => {
    expect(ExecutionSchema.safeParse(validExecution()).success).toBe(true);
  });

  test("rejects two timers for the same step", () => {
    const execution = validExecution();
    execution.timers[1].step_id = execution.timers[0].step_id;
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["timers.1.step_id"]);
  });

  test("rejects timer identity 3", () => {
    const execution = validExecution();
    const timer = execution.timers[0] as unknown as { identity: number };
    timer.identity = 3;
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["timers.0.identity"]);
  });

  test("rejects an unknown timer status", () => {
    const execution = validExecution();
    const timer = execution.timers[0] as unknown as { status: string };
    timer.status = "stopped";
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["timers.0.status"]);
  });

  test("rejects a running timer without end time", () => {
    const execution = validExecution();
    execution.timers[0].ends_at = null;
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["timers.0.ends_at"]);
  });

  test("rejects a step marked done twice", () => {
    const execution = validExecution();
    execution.done_step_ids.push(execution.done_step_ids[0]);
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["done_step_ids.1"]);
  });

  test("rejects a material marked prepared twice", () => {
    const execution = validExecution();
    execution.prepared_material_ids.push(execution.prepared_material_ids[0]);
    expect(issuePaths(execution, ExecutionSchema)).toEqual(["prepared_material_ids.2"]);
  });
});

describe("PreferencesSchema", () => {
  test("accepts gloves mode on or off", () => {
    for (const gloves_mode of [true, false]) {
      const preferences = { key: "global", gloves_mode, updated_at: time };
      expect(PreferencesSchema.safeParse(preferences).success).toBe(true);
    }
  });

  test("rejects preferences without gloves mode", () => {
    const preferences = { key: "global", updated_at: time };
    expect(issuePaths(preferences, PreferencesSchema)).toEqual(["gloves_mode"]);
  });
});
