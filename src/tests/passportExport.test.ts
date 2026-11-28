import { describe, expect, it } from "vitest";
import { buildPassportCsv, buildPassportJson, filterPassportEntries } from "../services/passportExport";
import type { WorkEntry } from "../types/work";

const entries: WorkEntry[] = [
  {
    id: 2, workerId: "local-worker", contractorId: 1, employer: 'Ramesh "Raju"',
    job: "Mason", workDescription: "Brick repairs", workplace: "Site, A", date: "2026-03-10", hours: 8,
    daysWorked: 2, agreedDailyWagePaise: 40000,
    dailyWagePaise: 80000, paidPaise: 30000, outstandingPaise: 50000, paid: false,
    dueDate: "2026-03-20", skills: ["Masonry", "Scaffolding"], createdAt: "", updatedAt: ""
  },
  {
    id: 1, workerId: "local-worker", contractorId: 2, employer: "Sita",
    job: "Painter", workplace: "Site B", date: "2026-03-08", hours: 6,
    dailyWagePaise: 60000, paidPaise: 60000, outstandingPaise: 0, paid: true,
    skills: [], createdAt: "", updatedAt: ""
  }
];

describe("Digital Work Passport export", () => {
  it("filters inclusively by work date and rejects a reversed range", () => {
    expect(filterPassportEntries(entries, "2026-03-09", "2026-03-10").map(({ id }) => id)).toEqual([2]);
    expect(filterPassportEntries(entries, "2026-03-11", "2026-03-10")).toEqual([]);
    expect(filterPassportEntries(entries, "", "").map(({ id }) => id)).toEqual([2, 1]);
  });

  it("escapes contractor and workplace values in CSV while retaining exact paise", () => {
    const csv = buildPassportCsv(entries.slice(0, 1));
    expect(csv).toContain('"Ramesh ""Raju"""');
    expect(csv).toContain('"Site, A"');
    expect(csv).toContain('"80000","30000","50000"');
    expect(csv).toContain('"Brick repairs"');
  });

  it("exports only self-reported ledger facts and integer-paise amounts to JSON", () => {
    const payload = JSON.parse(buildPassportJson(entries.slice(0, 1), "2026-03-11T00:00:00.000Z")) as {
      selfReported: boolean;
      moneyUnit: string;
      records: Array<{
        agreedWagePaise: number; receivedPaise: number; pendingPaise: number;
        workDescription: string | null; daysWorked: number | null; workerId?: string;
      }>;
    };
    expect(payload.selfReported).toBe(true);
    expect(payload.moneyUnit).toBe("paise");
    expect(payload.records[0]).toMatchObject({
      agreedWagePaise: 80000,
      receivedPaise: 30000,
      pendingPaise: 50000,
      workDescription: "Brick repairs",
      daysWorked: 2
    });
    expect(payload.records[0]).not.toHaveProperty("workerId");
  });
});
