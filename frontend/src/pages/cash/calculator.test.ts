import { describe, expect, it } from "vitest";
import { calculateExpression, canUseCashResult } from "./calculator";

describe("cash arithmetic", () => {
  it.each([
    ["3 × 50000 + 2 × 20000", 190000],
    ["(100000 − 5000) ÷ 5", 19000],
    ["-2 * -3", 6],
    ["0,5 × 2000", 1000],
    ["0.1 + 0.2", 0.3],
    ["5000 - 5000", 0],
  ])("calculates %s", (expression, result) => expect(calculateExpression(expression)).toBe(result));

  it.each(["1 / 0", "2 +", "(3 * 2", "2  + alert(1)", "globalThis.location", "1e9", "", "9".repeat(201)])("rejects invalid expression %s", (expression) => {
    expect(() => calculateExpression(expression)).toThrow();
  });

  it("accepts only valid whole COP for the cash count", () => {
    expect(canUseCashResult(0)).toBe(true);
    expect(canUseCashResult(190000)).toBe(true);
    expect(canUseCashResult(-1)).toBe(false);
    expect(canUseCashResult(0.5)).toBe(false);
    expect(canUseCashResult(2_000_000_001)).toBe(false);
    expect(canUseCashResult(null)).toBe(false);
  });
});
