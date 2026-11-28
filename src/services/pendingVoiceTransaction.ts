const STORAGE_KEY = "mazdoormate.pending-voice-transaction.v1";

export type PendingVoiceTransaction =
  | {
      kind: "payment";
      submissionId: string;
      workRecordId: number;
      amountPaise: number;
      date: string;
    }
  | {
      kind: "advance";
      submissionId: string;
      contractorName: string;
      amountPaise: number;
      date: string;
    };

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export function readPendingVoiceTransaction(): PendingVoiceTransaction | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null ||
      !("kind" in value) || !("submissionId" in value) ||
      typeof value.submissionId !== "string" || !value.submissionId.trim() ||
      !("amountPaise" in value) || typeof value.amountPaise !== "number" ||
      !Number.isSafeInteger(value.amountPaise) || value.amountPaise <= 0 ||
      !("date" in value) || !isValidDate(value.date)) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    if (value.kind === "payment" && "workRecordId" in value &&
      typeof value.workRecordId === "number" && Number.isSafeInteger(value.workRecordId) && value.workRecordId > 0) {
      return { kind: "payment", submissionId: value.submissionId, workRecordId: value.workRecordId, amountPaise: value.amountPaise, date: value.date };
    }
    if (value.kind === "advance" && "contractorName" in value &&
      typeof value.contractorName === "string" && value.contractorName.trim()) {
      return { kind: "advance", submissionId: value.submissionId, contractorName: value.contractorName, amountPaise: value.amountPaise, date: value.date };
    }
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function savePendingVoiceTransaction(transaction: PendingVoiceTransaction): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(transaction));
}

export function clearPendingVoiceTransaction(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
