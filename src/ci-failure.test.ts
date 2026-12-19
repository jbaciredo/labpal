import { expect, it } from "vitest";

it("fails on purpose to check that production is not updated", () => {
  expect(1).toBe(2);
});
