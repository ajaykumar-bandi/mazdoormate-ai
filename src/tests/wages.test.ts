import { describe, expect, it } from "vitest";
import {
  calculateWageSummary,
  countWorkDays,
  filterWorkEntries,
  formatPaise,
  groupPendingByEmployer,
  parseRupeesToPaise
} from "../financial/wages";
import type { WorkEntry } from "../types/work";

function entry(overrides: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id: 1,
    workerId: "local-worker",
    contractorId: 1,
    employer: "Ramesh",
    job: "Mason",
    workplace: "Site A",
    date: "2026-03-08",
    hours: 8,
    dailyWagePaise: 80000,
    paidPaise: 0,
    outstandingPaise: 80000,
    paid: false,
    skills: [],
    createdAt: "2026-03-08T08:00:00.000Z",
    updatedAt: "2026-03-08T08:00:00.000Z",
    ...overrides
  };
}

describe("integer-paise wage calculations", () => {
  it("calculates earned, received, pending and distinct work days from allocations", () => {
    const records = [
      entry({ id: 1, paidPaise: 30000, outstandingPaise: 50000 }),
      entry({ id: 2, date: "2026-03-09", dailyWagePaise: 40000, paidPaise: 20000, outstandingPaise: 20000 })
    ];
    expect(calculateWageSummary(records)).toEqual({
      earnedPaise: 120000,
      receivedPaise: 50000,
      pendingPaise: 70000,
      workingDays: 2
    });
  });

  it("groups only outstanding wages by contractor", () => {
    const records = [
      entry({ id: 1, paidPaise: 30000, outstandingPaise: 50000 }),
      entry({ id: 2, contractorId: 2, employer: "Sita", paid: true, paidPaise: 50000, outstandingPaise: 0 }),
      entry({ id: 3, contractorId: 1, dailyWagePaise: 15000, outstandingPaise: 15000 })
    ];
    expect(groupPendingByEmployer(records)).toEqual([
      { contractorId: 1, employer: "Ramesh", amountPaise: 65000, entries: [records[0], records[2]] }
    ]);
  });

  it("filters inclusive day, Monday-to-Sunday week, and calendar month", () => {
    const records = [
      entry({ id: 1, date: "2026-03-08" }),
      entry({ id: 2, date: "2026-03-09" }),
      entry({ id: 3, date: "2026-03-31" }),
      entry({ id: 4, date: "2026-04-01" })
    ];
    expect(filterWorkEntries(records, "day", "2026-03-09").map(({ id }) => id)).toEqual([2]);
    expect(filterWorkEntries(records, "week", "2026-03-11").map(({ id }) => id)).toEqual([2]);
    expect(filterWorkEntries(records, "month", "2026-03-11").map(({ id }) => id)).toEqual([1, 2, 3]);
    expect(countWorkDays([records[0], records[0], records[1]])).toBe(2);
  });

  it("accepts only positive rupee amounts with at most two decimals", () => {
    expect(parseRupeesToPaise("800.50")).toBe(80050);
    expect(parseRupeesToPaise("0")).toBeNull();
    expect(parseRupeesToPaise("-1")).toBeNull();
    expect(parseRupeesToPaise("1.234")).toBeNull();
    expect(formatPaise(1250050)).toContain("12,500.50");
  });
});
