import { describe, expect, it } from "vitest";
import { formatCount, formatDuration, initialsOf } from "./format";

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [812, "812"],
    [8_901, "8,901"],
    [9_999, "9,999"],
  ])("writes %i in full", (n, expected) => {
    expect(formatCount(n)).toBe(expected);
  });

  it.each([
    [10_000, "10K"],
    [12_400, "12.4K"],
    [104_000, "104K"],
    [1_240_000, "1.2M"],
  ])("compacts %i", (n, expected) => {
    expect(formatCount(n)).toBe(expected);
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0:00"],
    [9, "0:09"],
    [62, "1:02"],
    [127.9, "2:07"],
    [-5, "0:00"],
  ])("formats %d seconds as %s", (s, expected) => {
    expect(formatDuration(s)).toBe(expected);
  });
});

describe("initialsOf", () => {
  it("uses the first and last word", () => {
    expect(initialsOf("Ada Byron Lovelace", "ada")).toBe("AL");
  });

  it("uses two letters of a single word", () => {
    expect(initialsOf("madonna", "m")).toBe("MA");
  });

  it("falls back to the handle when the name is blank", () => {
    expect(initialsOf("   ", "jack")).toBe("JA");
  });
});
