import { newId } from "./ids";
import type { Material, Ppe, Protocol, SafetyWarning, Step } from "./schemas";

// A protocol as it arrives from extraction: no ids yet, and each safety warning
// says which step it belongs to by the step order.
export interface NewProtocolInput {
  title: string;
  area: string;
  file_name: string;
  pages: number;
  steps: Omit<Step, "id" | "reviewed">[];
  materials: Omit<Material, "id">[];
  ppe: Omit<Ppe, "id">[];
  safety_warnings: (Omit<SafetyWarning, "id" | "step_id"> & { step_order: number })[];
}

// Gives a new id to the protocol and to each of its parts. The update time is set when saving.
export function createProtocol(
  input: NewProtocolInput,
  now: () => Date = () => new Date(),
): Omit<Protocol, "updated_at"> {
  const steps = input.steps.map((step) => ({ ...step, id: newId(), reviewed: false }));

  const stepIdByOrder = new Map(steps.map((step) => [step.order, step.id]));
  const safetyWarnings = input.safety_warnings.map(({ step_order, ...warning }) => {
    const stepId = stepIdByOrder.get(step_order);
    if (stepId === undefined) {
      throw new Error(`Safety warning points to step ${step_order}, which does not exist`);
    }
    return { ...warning, id: newId(), step_id: stepId };
  });

  return {
    id: newId(),
    title: input.title,
    area: input.area,
    status: "pending_review",
    file_name: input.file_name,
    pages: input.pages,
    extraction_version: 1,
    created_at: now().toISOString(),
    approved_at: null,
    content: {
      steps,
      materials: input.materials.map((material) => ({ ...material, id: newId() })),
      ppe: input.ppe.map((item) => ({ ...item, id: newId() })),
      safety_warnings: safetyWarnings,
    },
  };
}
