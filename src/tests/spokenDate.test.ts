import { describe, expect, it } from "vitest";
import { parseSpokenDate } from "../services/spokenDate";

describe("spoken date parsing", () => {
  it.each([
    ["12 dec 2026", "2026-12-12"],
    ["12th December 2026", "2026-12-12"],
    ["December 12, 2026", "2026-12-12"],
    ["बारह दिसंबर दो हजार छब्बीस", "2026-12-12"],
    ["बारह दिसंबर", `${new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric" }).format(new Date())}-12-12`],
    ["పన్నెండు డిసెంబర్ రెండు వేల ఇరవై ఆరు", "2026-12-12"],
    ["డిసెంబర్ 12, 2026", "2026-12-12"],
    ["१२ दिसंबर २०२६", "2026-12-12"],
    ["12 డిసెంబరు 2026", "2026-12-12"],
    ["12/12/2026", "2026-12-12"],
    ["2026-12-12", "2026-12-12"]
  ])("converts %s to a valid calendar date", (spoken, expected) => {
    expect(parseSpokenDate(spoken)).toBe(expected);
  });

  it("rejects impossible dates instead of filling the date field", () => {
    expect(parseSpokenDate("31 February 2026")).toBeNull();
    expect(parseSpokenDate("2026-02-30")).toBeNull();
    expect(parseSpokenDate("31 డిసెంబర్ 2026")).toBe("2026-12-31");
  });
});
