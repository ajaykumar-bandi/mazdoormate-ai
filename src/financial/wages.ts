import type { WorkEntry } from "../types/work";

export type WorkPeriod = "all" | "day" | "week" | "month";

export type ContractorBalance = {
  contractorId: number;
  employer: string;
  amountPaise: number;
  entries: WorkEntry[];
};

export type WageSummary = {
  earnedPaise: number;
  receivedPaise: number;
  pendingPaise: number;
  workingDays: number;
};

export function calculateWageSummary(entries: WorkEntry[]): WageSummary {
  return {
    earnedPaise: totalEarned(entries),
    receivedPaise: totalReceived(entries),
    pendingPaise: totalPending(entries),
    workingDays: countWorkDays(entries)
  };
}

export function totalEarned(entries: WorkEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.dailyWagePaise, 0);
}

export function totalReceived(entries: WorkEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.paidPaise, 0);
}

export function totalPending(entries: WorkEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.outstandingPaise, 0);
}

export function countWorkDays(entries: WorkEntry[]): number {
  const daysByDate = new Map<string, number>();
  for (const entry of entries) {
    daysByDate.set(entry.date, Math.max(daysByDate.get(entry.date) ?? 0, entry.daysWorked ?? 1));
  }
  return [...daysByDate.values()].reduce((sum, days) => sum + days, 0);
}

export function groupPendingByEmployer(entries: WorkEntry[]): ContractorBalance[] {
  const grouped = new Map<number, WorkEntry[]>();
  for (const entry of entries) {
    if (entry.outstandingPaise <= 0) continue;
    const records = grouped.get(entry.contractorId) ?? [];
    records.push(entry);
    grouped.set(entry.contractorId, records);
  }
  return Array.from(grouped, ([contractorId, records]) => ({
    contractorId,
    employer: records[0].employer,
    amountPaise: records.reduce((sum, entry) => sum + entry.outstandingPaise, 0),
    entries: records
  })).sort((a, b) => b.amountPaise - a.amountPaise);
}

export function formatPaise(amountPaise: number): string {
  if (!Number.isSafeInteger(amountPaise)) throw new RangeError("Money must be stored as whole paise.");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amountPaise % 100 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(amountPaise / 100);
}

export function parseRupeesToPaise(value: string): number | null {
  const cleaned = value.trim();
  if (!/^(?:\d+)(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const rupees = Number(cleaned);
  const paise = Math.round(rupees * 100);
  return Number.isSafeInteger(paise) && paise > 0 ? paise : null;
}

export function filterWorkEntries(entries: WorkEntry[], period: WorkPeriod, today = localDate()): WorkEntry[] {
  if (period === "all") return entries;
  const date = new Date(`${today}T00:00:00`);
  let start: string;
  let end: string;
  if (period === "day") {
    start = today;
    const tomorrow = new Date(date);
    tomorrow.setDate(date.getDate() + 1);
    end = localDate(tomorrow);
  } else if (period === "month") {
    start = `${today.slice(0, 7)}-01`;
    const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1);
    end = localDate(nextMonth);
  } else {
    const day = date.getDay();
    const daysFromMonday = (day + 6) % 7;
    const monday = new Date(date);
    monday.setDate(date.getDate() - daysFromMonday);
    const nextMonday = new Date(monday);
    nextMonday.setDate(monday.getDate() + 7);
    start = localDate(monday);
    end = localDate(nextMonday);
  }
  return entries.filter((entry) => entry.date >= start && entry.date < end);
}

function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
