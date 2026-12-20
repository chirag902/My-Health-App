
import { describe, expect, it } from "vitest";
import {
  getIndiaDateKey,
  getIndiaDayOfYear,
} from "@/lib/date-utils";

describe("India calendar date utilities", () => {
  it("uses the India calendar day before UTC midnight", () => {
    // 2026-11-13 19:00 UTC = 2026-11-14 00:30 IST.
    expect(
      getIndiaDateKey(new Date("2026-11-13T19:00:00.000Z"))
    ).toBe("2026-11-14");
  });

  it("does not advance the India date before local midnight", () => {
    // 2026-11-13 18:20 UTC = 2026-11-13 23:50 IST.
    expect(
      getIndiaDateKey(new Date("2026-11-13T18:20:00.000Z"))
    ).toBe("2026-11-13");
  });

  it("calculates the day of the year using the India date", () => {
    expect(
      getIndiaDayOfYear(new Date("2026-11-13T19:00:00.000Z"))
    ).toBe(318);
  });

  it("rejects invalid dates", () => {
    expect(() =>
      getIndiaDateKey(new Date(Number.NaN))
    ).toThrow(RangeError);
  });
});
