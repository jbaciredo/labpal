import { describe, expect, test } from "vitest";
import { ProtocolSchema } from "../data";
import referenceProtocolData from "./reference-protocol.json";
import { loadReferenceProtocol } from "./reference-protocol";

const protocol = loadReferenceProtocol();
const { steps, materials, ppe, safety_warnings } = protocol.content;
const step = (order: number) => steps.find((s) => s.order === order)!;

// Expected values, written out by hand from the reference document.
const expectedSteps = [
  {
    order: 1,
    title: "Digerir el tejido con proteinasa K a 56 °C",
    short_title: "Lisis con proteinasa K",
    instruction:
      "Corta el tejido (máximo 25 mg) en trozos pequeños y ponlo en un tubo de 1,5 mL. Añade 180 µL de Buffer ATL y 20 µL de proteinasa K, mezcla con el vórtex e incuba a 56 °C hasta que se lise por completo (1–3 h). Agita de vez en cuando durante la incubación.",
    quantities: [
      [25, "mg", "Tejido (máximo)"],
      [180, "µL", "Buffer ATL"],
      [20, "µL", "Proteinasa K"],
      [56, "°C", "Bloque calefactor"],
    ],
    duration_s: 3600,
    timer_label: "Lisis a 56 °C",
    source: { page: 2, excerpt: "Add 180 µl Buffer ATL and 20 µl Proteinase K" },
  },
  {
    order: 2,
    title: "Añadir 200 µL de Buffer AL y agitar 15 s",
    short_title: "Buffer AL",
    instruction: "Añade 200 µL de Buffer AL y mezcla bien con el vórtex durante 15 s.",
    quantities: [
      [200, "µL", "Buffer AL"],
      [15, "s", "Agitar"],
    ],
    source: { page: 2, excerpt: "Add 200 µl Buffer AL." },
  },
  {
    order: 3,
    title: "Incubar a 70 °C durante 10 min",
    short_title: "Incubar a 70 °C",
    instruction:
      "Incuba a 70 °C durante 10 min. Después, centrifuga brevemente el tubo para bajar las gotas de la tapa.",
    quantities: [
      [70, "°C", "Bloque calefactor"],
      [10, "min", "Incubar"],
    ],
    duration_s: 600,
    timer_label: "Incubar a 70 °C",
    source: { page: 2, excerpt: "Incubate at 70°C for 10 min." },
  },
  {
    order: 4,
    title: "Añadir 200 µL de etanol (96–100 %) y agitar 15 s",
    short_title: "Añadir etanol",
    instruction:
      "Añade 200 µL de etanol (96–100 %) y agita con el vórtex durante 15 s. Centrifuga brevemente para bajar las gotas de la tapa.",
    quantities: [
      [200, "µL", "Etanol 96–100 %"],
      [15, "s", "Agitar"],
    ],
    source: { page: 2, excerpt: "Add 200 µl ethanol (96–100%)." },
  },
  {
    order: 5,
    title: "Transferir a la columna y centrifugar a 6000 × g",
    short_title: "Cargar la columna",
    instruction:
      "Pipetea la mezcla en la columna QIAamp Mini, colocada en un tubo colector de 2 mL. Centrifuga a 6000 × g (8000 rpm) durante 1 min. Desecha el líquido filtrado y el tubo colector.",
    quantities: [[1, "min", "Centrifugar"]],
    duration_s: 60,
    timer_label: "Centrifugar columna",
    source: { page: 2, excerpt: "Pipet the mixture onto the QIAamp Mini spin column" },
  },
  {
    order: 6,
    title: "Lavado 1: 500 µL de Buffer AW1 y centrifugar",
    short_title: "Lavado 1",
    instruction:
      "Pon la columna en un tubo colector nuevo de 2 mL y añade 500 µL de Buffer AW1. Centrifuga a 6000 × g (8000 rpm) durante 1 min. Desecha el líquido filtrado y el tubo colector.",
    quantities: [
      [500, "µL", "Buffer AW1"],
      [1, "min", "Centrifugar"],
    ],
    duration_s: 60,
    timer_label: "Lavado 1",
    source: { page: 2, excerpt: "add 500 µl Buffer AW1" },
  },
  {
    order: 7,
    title: "Lavado 2: 500 µL de Buffer AW2 y centrifugar",
    short_title: "Lavado 2",
    instruction:
      "Pon la columna en un tubo colector nuevo de 2 mL y añade 500 µL de Buffer AW2. Centrifuga a máxima velocidad (20 000 × g) durante 3 min. Desecha el líquido filtrado y el tubo colector.",
    quantities: [
      [500, "µL", "Buffer AW2"],
      [3, "min", "Centrifugar"],
    ],
    duration_s: 180,
    timer_label: "Lavado 2",
    source: { page: 2, excerpt: "add 500 µl Buffer AW2" },
  },
  {
    order: 8,
    title: "Centrifugar la columna en seco (recomendado)",
    short_title: "Secar la columna",
    instruction:
      "Recomendado: pon la columna en un tubo colector nuevo de 2 mL y centrifuga a máxima velocidad durante 1 min. Así no quedan restos de Buffer AW2.",
    quantities: [[1, "min", "Centrifugar"]],
    duration_s: 60,
    timer_label: "Secar columna",
    source: { page: 2, excerpt: "centrifuge at full speed for 1 min" },
  },
  {
    order: 9,
    title: "Eluir con 200 µL de Buffer AE",
    short_title: "Eluir",
    instruction:
      "Pon la columna en un tubo nuevo de 1,5 mL, añade 200 µL de Buffer AE o agua destilada e incuba 1 min a temperatura ambiente. Centrifuga a 6000 × g (8000 rpm) durante 1 min para eluir el ADN.",
    quantities: [
      [200, "µL", "Buffer AE"],
      [1, "min", "Incubar"],
    ],
    duration_s: 60,
    timer_label: "Eluir",
    source: { page: 2, excerpt: "add 200 µl Buffer AE or distilled water" },
  },
  {
    order: 10,
    title: "Repetir la elución (opcional)",
    short_title: "Segunda elución",
    instruction:
      "Opcional: repite la elución con otros 200 µL de Buffer AE o agua destilada para obtener más ADN.",
    quantities: [[200, "µL", "Buffer AE"]],
    source: { page: 2, excerpt: "Repeat step 10 for increased DNA yield" },
  },
  {
    order: 11,
    title: "Medir la concentración y normalizar a 20 ng/µL",
    short_title: "Medir y normalizar",
    instruction:
      "Mide la concentración de ADN en el espectrofotómetro. Diluye una parte con tampón de elución hasta 20 ng/µL en un volumen final de 50 µL.",
    quantities: [
      [20, "ng/µL", "Concentración final"],
      [50, "µL", "Volumen final"],
    ],
  },
  {
    order: 12,
    title: "Guardar el ADN a −20 °C",
    short_title: "Guardar a −20 °C",
    instruction: "Guardar el ADN a −20 °C",
    quantities: [[-20, "°C", "Congelador"]],
  },
];

const expectedMaterials = [
  ["reagent", "Buffer ATL", "180 µL por muestra", 2, "180 µl Buffer ATL"],
  ["reagent", "Proteinasa K", "20 µL por muestra", 2, "20 µl Proteinase K"],
  ["reagent", "Buffer AL", "200 µL por muestra", 2, "200 µl Buffer AL"],
  ["reagent", "Etanol 96–100 %", "200 µL por muestra", 2, "200 µl ethanol (96–100%)"],
  ["reagent", "Buffer AW1", "500 µL por muestra", 2, "500 µl Buffer AW1"],
  ["reagent", "Buffer AW2", "500 µL por muestra", 2, "500 µl Buffer AW2"],
  [
    "reagent",
    "Buffer AE",
    "200 µL por elución, o agua destilada",
    2,
    "200 µl Buffer AE or distilled water",
  ],
  ["equipment", "Micropipetas", undefined, 2, "Pipet the mixture"],
  ["equipment", "Tubos de 1,5 mL", "2 por muestra", 2, "1.5 ml microcentrifuge tube"],
  ["equipment", "Columnas QIAamp Mini", "1 por muestra", 2, "QIAamp Mini spin column"],
  ["equipment", "Tubos colectores de 2 mL", "4 por muestra", 2, "2 ml collection tube"],
  [
    "equipment",
    "Bloque calefactor",
    "A 56 °C y a 70 °C",
    1,
    "Heat two water baths or heating blocks",
  ],
  ["equipment", "Microcentrífuga", "Hasta 20 000 × g", 2, "20,000 x g"],
  ["equipment", "Vórtex", undefined, 2, "mix by vortexing"],
];

describe("reference protocol", () => {
  test("reference protocol is valid", () => {
    expect(ProtocolSchema.safeParse(referenceProtocolData).success).toBe(true);
  });

  test("has the title, area, file and pages of the reference", () => {
    expect(protocol.title).toBe("Extracción de ADN genómico de tejido (QIAamp DNA Mini)");
    expect(protocol.area).toBe("Biología molecular");
    expect(protocol.file_name).toBe("protocolo_kit_QIAamp_DNA_Mini.pdf");
    expect(protocol.pages).toBe(2);
  });

  test("has 12 steps, 14 materials, 3 PPE, 2 warnings, 7 timed steps and 1 calculation", () => {
    expect(steps).toHaveLength(12);
    expect(materials.filter((m) => m.group === "reagent")).toHaveLength(7);
    expect(materials.filter((m) => m.group === "equipment")).toHaveLength(7);
    expect(ppe.map((p) => p.type)).toEqual(["lab_coat", "gloves", "goggles"]);
    expect(safety_warnings).toHaveLength(2);
    expect(steps.filter((s) => s.duration_s !== undefined)).toHaveLength(7);
    expect(steps.filter((s) => s.calculation !== undefined)).toHaveLength(1);
  });

  test("marks as proposed only steps 11 and 12, the PPE and the warnings", () => {
    expect(steps.filter((s) => s.proposed).map((s) => s.order)).toEqual([11, 12]);
    expect(materials.some((m) => m.proposed)).toBe(false);
    expect(ppe.every((p) => p.proposed)).toBe(true);
    expect(safety_warnings.every((w) => w.proposed)).toBe(true);
  });

  test("matches title and duration of every step", () => {
    for (const expected of expectedSteps) {
      expect(step(expected.order).title).toBe(expected.title);
      expect(step(expected.order).duration_s).toBe(expected.duration_s);
    }
  });

  test("step 11 is a dilution to 20 ng/µL in 50 µL", () => {
    expect(step(11).calculation).toEqual({
      type: "dilution",
      final_concentration: { value: 20, unit: "ng/µL" },
      final_volume: { value: 50, unit: "µL" },
    });
  });

  test("warnings are on steps 2 and 4 with their texts, proposed and without source", () => {
    const onStep = (order: number) => safety_warnings.find((w) => w.step_id === step(order).id);
    expect(onStep(2)).toMatchObject({
      substance: "Buffer AL",
      text: "Contiene sales de guanidina, irritante. No mezclar con lejía ni desechar junto a ella.",
      proposed: true,
    });
    expect(onStep(4)).toMatchObject({
      substance: "Etanol 96–100 %",
      text: "Inflamable. Mantener lejos de llamas y fuentes de calor.",
      proposed: true,
    });
    expect(safety_warnings.every((w) => w.source === undefined)).toBe(true);
  });

  test("step 5 explains the silica membrane", () => {
    expect(step(5).explanation).toBe(
      "La columna tiene una membrana de sílice. Gracias a la sal del tampón de lisis y al etanol, el ADN se pega a la sílice mientras el resto de la muestra la atraviesa. Al centrifugar, el líquido pasa al tubo colector y el ADN se queda retenido en la columna.",
    );
  });

  test("materials match group, name, detail and source", () => {
    expect(
      materials.map((m) => [m.group, m.name, m.detail, m.source?.page, m.source?.excerpt]),
    ).toEqual(expectedMaterials);
  });

  test("steps match short title, instruction, quantities and timer label", () => {
    for (const expected of expectedSteps) {
      const actual = step(expected.order);
      expect(actual.short_title).toBe(expected.short_title);
      expect(actual.instruction).toBe(expected.instruction);
      expect(actual.quantities.map((q) => [q.value, q.unit, q.label])).toEqual(expected.quantities);
      expect(actual.timer_label).toBe(expected.timer_label);
    }
  });

  test("step 3 source is page 2 with the 70 °C incubation excerpt", () => {
    expect(step(3).source).toEqual({ page: 2, excerpt: "Incubate at 70°C for 10 min." });
  });

  test("steps 1 to 10 have their PDF source and steps 11 and 12 are proposed without source", () => {
    for (const expected of expectedSteps) {
      expect(step(expected.order).source).toEqual(expected.source);
    }
    expect(step(11)).toMatchObject({ proposed: true });
    expect(step(12)).toMatchObject({ proposed: true });
  });
});
