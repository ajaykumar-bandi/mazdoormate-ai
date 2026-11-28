import type { WorkEntry } from "../types/work";

export function filterPassportEntries(entries: WorkEntry[], fromDate: string, toDate: string): WorkEntry[] {
  if (fromDate && toDate && fromDate > toDate) return [];
  return entries.filter((entry) =>
    (!fromDate || entry.date >= fromDate) &&
    (!toDate || entry.date <= toDate)
  );
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function buildPassportCsv(entries: WorkEntry[]): string {
  const rows: Array<Array<string | number>> = [
    [
      "work_date",
      "contractor",
      "work_category",
      "work_description",
      "workplace",
      "hours",
      "days_worked",
      "agreed_daily_wage_paise",
      "agreed_wage_paise",
      "received_paise",
      "pending_paise",
      "payment_due_date",
      "self_reported_skills"
    ],
    ...entries.map((entry) => [
      entry.date,
      entry.employer,
      entry.job,
      entry.workDescription ?? "",
      entry.workplace,
      entry.hours ?? "",
      entry.daysWorked ?? "",
      entry.agreedDailyWagePaise ?? "",
      entry.dailyWagePaise,
      entry.paidPaise,
      entry.outstandingPaise,
      entry.dueDate ?? "",
      (entry.skills ?? []).join("; ")
    ])
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function buildPassportJson(entries: WorkEntry[], exportedAt = new Date().toISOString()): string {
  return JSON.stringify({
    schemaVersion: 1,
    product: "MazdoorMate AI",
    exportedAt,
    selfReported: true,
    currency: "INR",
    moneyUnit: "paise",
    records: entries.map((entry) => ({
      id: entry.id,
      contractor: entry.employer,
      workDate: entry.date,
      workCategory: entry.job,
      workDescription: entry.workDescription ?? null,
      workplace: entry.workplace,
      workingHours: entry.hours,
      daysWorked: entry.daysWorked ?? null,
      agreedDailyWagePaise: entry.agreedDailyWagePaise ?? null,
      agreedWagePaise: entry.dailyWagePaise,
      receivedPaise: entry.paidPaise,
      pendingPaise: entry.outstandingPaise,
      paymentDueDate: entry.dueDate ?? null,
      skills: entry.skills ?? []
    }))
  }, null, 2);
}
