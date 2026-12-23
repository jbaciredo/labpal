// Data definitions shared by the app and the server-side extraction.
// Only depends on zod, so it must not import anything from the browser.
import { z } from "zod";

// Shared pieces

const Id = z.uuid();

// ISO 8601 in UTC, e.g. "2026-12-21T10:30:00.000Z".
const Timestamp = z.iso.datetime();

// Where an item comes from in the PDF, used to jump to the page and highlight the text.
const Source = z.object({
  page: z.int().min(1),
  excerpt: z.string().min(1),
});

// Value and unit are stored apart so the calculator can be prefilled.
const Quantity = z.object({
  value: z.number(),
  unit: z.string().min(1),
  label: z.string().min(1),
});

// An item is either taken from the PDF (it has a source) or proposed by LabPal (it has none).
// A proposed item must never look as if it came from the PDF, and vice versa.
function sourceMatchesProposed(item: { proposed: boolean; source?: unknown }): boolean {
  return item.proposed === (item.source === undefined);
}

const sourceRule = {
  error: "Items from the PDF need a source; proposed items cannot have one",
  path: ["source"],
};

// Protocol parts

export const StepSchema = z
  .object({
    id: Id,
    order: z.int().min(1),
    title: z.string().min(1),
    short_title: z.string().min(1),
    instruction: z.string().min(1).optional(),
    quantities: z.array(Quantity),
    duration_s: z.int().min(1).optional(),
    timer_label: z.string().min(1).optional(),
    calculation: z
      .object({
        type: z.literal("dilution"),
        final_concentration: z.object({ value: z.number(), unit: z.string() }),
        final_volume: z.object({ value: z.number(), unit: z.string() }),
      })
      .optional(),
    explanation: z.string().min(1).optional(),
    diagram: z.string().min(1).optional(),
    source: Source.optional(),
    proposed: z.boolean(),
    reviewed: z.boolean(),
  })
  .refine(sourceMatchesProposed, sourceRule);

export const MaterialSchema = z
  .object({
    id: Id,
    group: z.enum(["reagent", "equipment"]),
    name: z.string().min(1),
    detail: z.string().min(1).optional(),
    source: Source.optional(),
    proposed: z.boolean(),
  })
  .refine(sourceMatchesProposed, sourceRule);

export const PpeSchema = z.object({
  id: Id,
  type: z.enum(["lab_coat", "gloves", "goggles"]),
  proposed: z.boolean(),
});

export const SafetyWarningSchema = z
  .object({
    id: Id,
    step_id: Id,
    substance: z.string().min(1),
    text: z.string().min(1),
    source: Source.optional(),
    proposed: z.boolean(),
  })
  .refine(sourceMatchesProposed, sourceRule);

// Rules that need the whole content: unique step orders, unique ids,
// and every safety warning linked to a step of the same protocol.
export const ProtocolContentSchema = z
  .object({
    steps: z.array(StepSchema),
    materials: z.array(MaterialSchema),
    ppe: z.array(PpeSchema),
    safety_warnings: z.array(SafetyWarningSchema),
  })
  .superRefine((content, ctx) => {
    const orders = new Set<number>();
    content.steps.forEach((step, index) => {
      if (orders.has(step.order)) {
        ctx.addIssue({
          code: "custom",
          message: `Step order ${step.order} is repeated`,
          path: ["steps", index, "order"],
        });
      }
      orders.add(step.order);
    });

    const ids = new Set<string>();
    const lists = ["steps", "materials", "ppe", "safety_warnings"] as const;
    for (const list of lists) {
      content[list].forEach((item, index) => {
        if (ids.has(item.id)) {
          ctx.addIssue({
            code: "custom",
            message: `Id ${item.id} is repeated`,
            path: [list, index, "id"],
          });
        }
        ids.add(item.id);
      });
    }

    const stepIds = new Set(content.steps.map((step) => step.id));
    content.safety_warnings.forEach((warning, index) => {
      if (!stepIds.has(warning.step_id)) {
        ctx.addIssue({
          code: "custom",
          message: "Safety warning is linked to a step that does not exist",
          path: ["safety_warnings", index, "step_id"],
        });
      }
    });
  });

// Protocol

export const ProtocolSchema = z.object({
  id: Id,
  title: z.string().min(1),
  area: z.string().min(1),
  status: z.enum(["pending_review", "ready", "in_progress"]),
  file_name: z.string().min(1),
  pages: z.int().min(1),
  extraction_version: z.int().min(1),
  created_at: Timestamp,
  approved_at: Timestamp.nullable(),
  updated_at: Timestamp,
  content: ProtocolContentSchema,
});

// Execution

// While a timer runs, its end time is the source of truth: the remaining time is
// worked out from it, so it stays exact after the screen locks.
export const TimerSchema = z
  .object({
    step_id: Id,
    total_s: z.int().min(1),
    ends_at: Timestamp.nullable(),
    remaining_s: z.int().min(0),
    status: z.enum(["running", "paused", "finished"]),
    identity: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  })
  .refine((timer) => timer.status !== "running" || timer.ends_at !== null, {
    error: "A running timer needs its end time",
    path: ["ends_at"],
  });

function addRepeatedIssues(
  values: string[],
  field: string,
  message: string,
  ctx: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  values.forEach((value, index) => {
    if (seen.has(value)) {
      ctx.addIssue({ code: "custom", message, path: [field, index] });
    }
    seen.add(value);
  });
}

// At most one timer per step, and no id repeated in the id lists.
export const ExecutionSchema = z
  .object({
    protocol_id: Id,
    prepared_material_ids: z.array(Id),
    done_step_ids: z.array(Id),
    current_step_id: Id.nullable(),
    started_at: Timestamp,
    updated_at: Timestamp,
    timers: z.array(TimerSchema),
  })
  .superRefine((execution, ctx) => {
    addRepeatedIssues(
      execution.prepared_material_ids,
      "prepared_material_ids",
      "Material is listed twice",
      ctx,
    );
    addRepeatedIssues(execution.done_step_ids, "done_step_ids", "Step is listed twice", ctx);

    const timedSteps = new Set<string>();
    execution.timers.forEach((timer, index) => {
      if (timedSteps.has(timer.step_id)) {
        ctx.addIssue({
          code: "custom",
          message: "A step can only have one timer",
          path: ["timers", index, "step_id"],
        });
      }
      timedSteps.add(timer.step_id);
    });
  });

// Preferences: a single local record.

export const PreferencesSchema = z.object({
  key: z.literal("global"),
  gloves_mode: z.boolean(),
  updated_at: Timestamp,
});

export type Step = z.infer<typeof StepSchema>;
export type Material = z.infer<typeof MaterialSchema>;
export type Ppe = z.infer<typeof PpeSchema>;
export type SafetyWarning = z.infer<typeof SafetyWarningSchema>;
export type ProtocolContent = z.infer<typeof ProtocolContentSchema>;
export type Protocol = z.infer<typeof ProtocolSchema>;
export type Timer = z.infer<typeof TimerSchema>;
export type Execution = z.infer<typeof ExecutionSchema>;
export type Preferences = z.infer<typeof PreferencesSchema>;
