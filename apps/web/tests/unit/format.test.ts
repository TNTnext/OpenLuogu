import { describe, expect, it } from "vitest";
import { formatDateTime, formatShortDate } from "@/lib/api";

describe("date formatting", () => {
  it("formats UTC timestamps in Asia/Shanghai", () => {
    const value = "2026-11-29T08:00:00Z";
    expect(formatDateTime(value)).toContain("2026");
    expect(formatDateTime(value)).toContain("16:00");
    expect(formatShortDate(value)).toBe("11/29");
  });
});
