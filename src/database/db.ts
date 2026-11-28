import Dexie, { type Table } from "dexie";
import type {
  Advance,
  AdvanceAllocation,
  Contractor,
  LegacyWorkEntry,
  PaymentTransaction,
  RecordCorrection,
  WorkRecord,
  WorkerProfile
} from "../types/work";

const LEGACY_WORKER_ID = "local-worker";

function normalizeContractorName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
}

function timestampForDate(date: string | undefined, fallback: string): string {
  return date ? `${date}T12:00:00.000Z` : fallback;
}

export class MazdoorMateDatabase extends Dexie {
  workerProfiles!: Table<WorkerProfile, string>;
  contractors!: Table<Contractor, number>;
  workRecords!: Table<WorkRecord, number>;
  paymentTransactions!: Table<PaymentTransaction, string>;
  advances!: Table<Advance, number>;
  advanceAllocations!: Table<AdvanceAllocation, number>;
  recordCorrections!: Table<RecordCorrection, number>;
  workEntries!: Table<LegacyWorkEntry, number>;

  constructor(name = "MazdoorMate") {
    super(name);
    this.version(1).stores({
      workEntries: "++id, date, employer, paid"
    });
    this.version(2).stores({
      workEntries: "++id, date, employer, paid, dueDate"
    });
    this.version(21).stores({
      workerProfiles: "&id, updatedAt",
      contractors: "++id, workerId, [workerId+normalizedName], name",
      workRecords: "++id, workerId, contractorId, workDate, [workerId+workDate], [workerId+contractorId], &submissionId",
      paymentTransactions: "&transactionId, workerId, contractorId, paymentDate, *workRecordIds, &idempotencyKey",
      advances: "++id, workerId, contractorId, receivedDate, &submissionId",
      advanceAllocations: "++id, advanceId, workRecordId, &submissionId",
      recordCorrections: "++id, workerId, workRecordId, correctedAt",
      workEntries: "++id, date, employer, paid, dueDate"
    }).upgrade(async (transaction) => {
      const now = new Date().toISOString();
      const workerProfiles = transaction.table("workerProfiles");
      const contractors = transaction.table("contractors");
      const workRecords = transaction.table("workRecords");
      const paymentTransactions = transaction.table("paymentTransactions");
      const legacyRows = await transaction.table("workEntries").toArray() as LegacyWorkEntry[];
      await workerProfiles.put({ id: LEGACY_WORKER_ID, name: "", createdAt: now, updatedAt: now });

      for (const legacy of legacyRows) {
        const wagePaise = Math.round(legacy.dailyWage * 100);
        if (!legacy.id || !legacy.employer?.trim() || !legacy.job?.trim() ||
          !Number.isSafeInteger(wagePaise) || wagePaise <= 0) continue;

        const name = legacy.employer.trim().replace(/\s+/g, " ");
        const normalizedName = normalizeContractorName(name);
        let contractor = await contractors.where("[workerId+normalizedName]")
          .equals([LEGACY_WORKER_ID, normalizedName]).first() as Contractor | undefined;
        if (!contractor) {
          const contractorId = await contractors.add({
            workerId: LEGACY_WORKER_ID,
            name,
            normalizedName,
            phone: legacy.contractorPhone,
            createdAt: now,
            updatedAt: now
          } satisfies Contractor) as number;
          contractor = await contractors.get(contractorId) as Contractor;
        }

        const workRecord: WorkRecord = {
          workerId: LEGACY_WORKER_ID,
          contractorId: contractor.id!,
          workDate: legacy.date,
          workCategory: legacy.job.trim(),
          workplace: "",
          workingHours: legacy.hours,
          agreedWagePaise: wagePaise,
          paymentDueDate: legacy.dueDate,
          skills: legacy.skills ?? [],
          notes: legacy.notes,
          submissionId: `legacy-work-${legacy.id}`,
          createdAt: timestampForDate(legacy.date, now),
          updatedAt: timestampForDate(legacy.date, now)
        };
        const workRecordId = await workRecords.add(workRecord) as number;

        if (legacy.paid) {
          const transactionId = `legacy-payment-${legacy.id}`;
          await paymentTransactions.add({
            transactionId,
            idempotencyKey: transactionId,
            workerId: LEGACY_WORKER_ID,
            contractorId: contractor.id!,
            amountPaise: wagePaise,
            paymentDate: legacy.paidAt ?? legacy.date,
            allocations: [{ workRecordId, amountPaise: wagePaise }],
            workRecordIds: [workRecordId],
            createdAt: timestampForDate(legacy.paidAt ?? legacy.date, now)
          } satisfies PaymentTransaction);
        }
      }
    });
  }
}

export const db = new MazdoorMateDatabase();
