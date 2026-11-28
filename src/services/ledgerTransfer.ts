import { z } from "zod";
import { db } from "../database/db";
import { getActiveWorkerId } from "./activeWorker";
import type {
  Advance,
  AdvanceAllocation,
  PaymentTransaction,
  RecordCorrection,
  WorkRecord,
  WorkerProfile
} from "../types/work";
import { getSupabaseClient, isSupabaseConfigured } from "../auth/supabase";

const positiveId = z.number().int().positive().safe();
const positivePaise = z.number().int().positive().safe();
const date = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const timestamp = z.string().datetime({ offset: true });

const workRecordSchema = z.object({
  id: positiveId,
  workerId: z.string().min(1),
  contractorId: positiveId,
  workDate: date,
  workCategory: z.string().min(1),
  workDescription: z.string().max(500).optional(),
  workplace: z.string(),
  workingHours: z.number().positive().max(24).optional(),
  daysWorked: z.number().int().min(1).max(365).optional(),
  agreedDailyWagePaise: positivePaise.optional(),
  agreedWagePaise: positivePaise,
  paymentDueDate: date.optional(),
  skills: z.array(z.string()),
  notes: z.string().optional(),
  submissionId: z.string().min(1),
  createdAt: timestamp,
  updatedAt: timestamp
});

const ledgerSchema = z.object({
  workerProfiles: z.array(z.object({
    id: z.string().min(1),
    name: z.string(),
    createdAt: timestamp,
    updatedAt: timestamp
  })),
  contractors: z.array(z.object({
    id: positiveId,
    workerId: z.string().min(1),
    name: z.string().min(1),
    normalizedName: z.string().min(1),
    phone: z.string().optional(),
    createdAt: timestamp,
    updatedAt: timestamp
  })),
  workRecords: z.array(workRecordSchema),
  paymentTransactions: z.array(z.object({
    transactionId: z.string().min(1),
    idempotencyKey: z.string().min(1),
    workerId: z.string().min(1),
    contractorId: positiveId,
    amountPaise: positivePaise,
    paymentDate: date,
    allocations: z.array(z.object({ workRecordId: positiveId, amountPaise: positivePaise })).min(1),
    workRecordIds: z.array(positiveId).min(1),
    createdAt: timestamp
  })),
  advances: z.array(z.object({
    id: positiveId,
    workerId: z.string().min(1),
    contractorId: positiveId,
    amountPaise: positivePaise,
    receivedDate: date,
    notes: z.string().optional(),
    submissionId: z.string().min(1),
    createdAt: timestamp
  })),
  advanceAllocations: z.array(z.object({
    id: positiveId,
    advanceId: positiveId,
    workRecordId: positiveId,
    amountPaise: positivePaise,
    submissionId: z.string().min(1),
    allocatedAt: timestamp
  })),
  recordCorrections: z.array(z.object({
    id: positiveId,
    workerId: z.string().min(1),
    workRecordId: positiveId,
    action: z.enum(["updated", "deleted"]),
    before: workRecordSchema,
    after: workRecordSchema.optional(),
    correctedAt: timestamp
  }))
});

export type LedgerSnapshot = z.infer<typeof ledgerSchema>;

const dbTables = [
  db.workerProfiles, db.contractors, db.workRecords, db.paymentTransactions,
  db.advances, db.advanceAllocations, db.recordCorrections
];

function assertUnique(values: string[], label: string): void {
  if (new Set(values).size !== values.length) throw new Error(`The ${label} list contains duplicates.`);
}

function validateLedger(snapshot: LedgerSnapshot): void {
  const contractorIds = new Set(snapshot.contractors.map(({ id }) => id));
  const records = new Map(snapshot.workRecords.map((record) => [record.id, record]));
  const advances = new Map(snapshot.advances.map((advance) => [advance.id, advance]));
  const paidByRecord = new Map<number, number>();
  const appliedByAdvance = new Map<number, number>();
  assertUnique(snapshot.workerProfiles.map(({ id }) => id), "worker profile");
  assertUnique(snapshot.contractors.map(({ id }) => String(id)), "contractor ID");
  assertUnique(snapshot.workRecords.map(({ id }) => String(id)), "work record ID");
  assertUnique(snapshot.paymentTransactions.map(({ transactionId }) => transactionId), "payment transaction ID");
  assertUnique(snapshot.advances.map(({ id }) => String(id)), "advance ID");
  assertUnique(snapshot.advanceAllocations.map(({ id }) => String(id)), "advance allocation ID");
  assertUnique(snapshot.workRecords.map(({ submissionId }) => submissionId), "work submission");
  assertUnique(snapshot.paymentTransactions.map(({ idempotencyKey }) => idempotencyKey), "payment idempotency");
  assertUnique(snapshot.advances.map(({ submissionId }) => submissionId), "advance submission");
  assertUnique(snapshot.advanceAllocations.map(({ submissionId }) => submissionId), "advance allocation");

  for (const contractor of snapshot.contractors) {
    if (!snapshot.workerProfiles.some(({ id }) => id === contractor.workerId)) {
      throw new Error("A contractor is not owned by a worker profile in this backup.");
    }
  }
  for (const record of snapshot.workRecords) {
    if (!contractorIds.has(record.contractorId) ||
      !snapshot.workerProfiles.some(({ id }) => id === record.workerId)) {
      throw new Error("A work record references data outside this backup.");
    }
  }
  for (const payment of snapshot.paymentTransactions) {
    const allocated = payment.allocations.reduce((sum, item) => sum + item.amountPaise, 0);
    if (!Number.isSafeInteger(allocated) || allocated !== payment.amountPaise ||
      payment.workRecordIds.length !== payment.allocations.length ||
      new Set(payment.allocations.map(({ workRecordId }) => workRecordId)).size !== payment.allocations.length ||
      payment.workRecordIds.some((id) => !payment.allocations.some((allocation) => allocation.workRecordId === id)) ||
      payment.allocations.some(({ workRecordId }) => !records.has(workRecordId)) ||
      !snapshot.workerProfiles.some(({ id }) => id === payment.workerId)) {
      throw new Error("A payment allocation in this backup is invalid.");
    }
    for (const allocation of payment.allocations) {
      const record = records.get(allocation.workRecordId)!;
      if (record.contractorId !== payment.contractorId) throw new Error("A payment crosses contractor records.");
      paidByRecord.set(record.id!, (paidByRecord.get(record.id!) ?? 0) + allocation.amountPaise);
    }
  }
  for (const advance of snapshot.advances) {
    if (!contractorIds.has(advance.contractorId) ||
      !snapshot.workerProfiles.some(({ id }) => id === advance.workerId)) {
      throw new Error("An advance references data outside this backup.");
    }
  }
  for (const allocation of snapshot.advanceAllocations) {
    const advance = advances.get(allocation.advanceId);
    const record = records.get(allocation.workRecordId);
    if (!advance || !record || advance.contractorId !== record.contractorId ||
      advance.workerId !== record.workerId) {
      throw new Error("An advance allocation in this backup is invalid.");
    }
    appliedByAdvance.set(advance.id!, (appliedByAdvance.get(advance.id!) ?? 0) + allocation.amountPaise);
    paidByRecord.set(record.id!, (paidByRecord.get(record.id!) ?? 0) + allocation.amountPaise);
  }
  for (const advance of snapshot.advances) {
    if ((appliedByAdvance.get(advance.id!) ?? 0) > advance.amountPaise) {
      throw new Error("An advance is over-allocated in this backup.");
    }
  }
  for (const record of snapshot.workRecords) {
    if ((paidByRecord.get(record.id!) ?? 0) > record.agreedWagePaise) {
      throw new Error("A backup allocates more than the agreed wage.");
    }
  }
}

export async function exportLedgerForWorker(workerId = getActiveWorkerId()): Promise<LedgerSnapshot> {
  const [workerProfiles, contractors, workRecords, paymentTransactions, advances, allAllocations, recordCorrections] =
    await Promise.all([
      db.workerProfiles.where("id").equals(workerId).toArray(),
      db.contractors.where("workerId").equals(workerId).toArray(),
      db.workRecords.where("workerId").equals(workerId).toArray(),
      db.paymentTransactions.where("workerId").equals(workerId).toArray(),
      db.advances.where("workerId").equals(workerId).toArray(),
      db.advanceAllocations.toArray(),
      db.recordCorrections.where("workerId").equals(workerId).toArray()
    ]);
  const advanceIds = new Set(advances.map(({ id }) => id));
  const snapshot = ledgerSchema.parse({
    workerProfiles, contractors, workRecords, paymentTransactions, advances,
    advanceAllocations: allAllocations.filter(({ advanceId }) => advanceIds.has(advanceId)),
    recordCorrections
  });
  validateLedger(snapshot);
  return snapshot;
}

function createImportId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function insertSnapshot(snapshot: LedgerSnapshot, targetWorkerId: string): Promise<number> {
  const parsed = ledgerSchema.parse(snapshot);
  validateLedger(parsed);
  return db.transaction("rw", dbTables, async () => {
    const [existingContractors, existingRecords, existingPayments, existingAdvances] = await Promise.all([
      db.contractors.where("workerId").equals(targetWorkerId).toArray(),
      db.workRecords.where("workerId").equals(targetWorkerId).toArray(),
      db.paymentTransactions.where("workerId").equals(targetWorkerId).toArray(),
      db.advances.where("workerId").equals(targetWorkerId).toArray()
    ]);
    if (existingContractors.length + existingRecords.length + existingPayments.length +
      existingAdvances.length > 0) {
      throw new Error("This account already has records. Restore or transfer only into an empty account.");
    }

    const sourceProfile = parsed.workerProfiles[0];
    const timestamp = new Date().toISOString();
    const profile: WorkerProfile = {
      id: targetWorkerId,
      name: sourceProfile?.name ?? "",
      createdAt: sourceProfile?.createdAt ?? timestamp,
      updatedAt: timestamp
    };
    await db.workerProfiles.put(profile);

    const contractorIds = new Map<number, number>();
    for (const contractor of parsed.contractors) {
      const { id: oldId, ...fields } = contractor;
      const existing = existingContractors.find(({ normalizedName }) => normalizedName === contractor.normalizedName);
      if (existing?.id !== undefined) {
        contractorIds.set(oldId, existing.id);
        continue;
      }
      const id = await db.contractors.add({ ...fields, workerId: targetWorkerId });
      contractorIds.set(oldId, id);
    }

    const recordIds = new Map<number, number>();
    for (const record of parsed.workRecords) {
      const { id: oldId, ...fields } = record;
      const id = await db.workRecords.add({
        ...fields,
        workerId: targetWorkerId,
        contractorId: contractorIds.get(record.contractorId)!,
        submissionId: `import:${createImportId()}`
      });
      recordIds.set(oldId, id);
    }

    for (const payment of parsed.paymentTransactions) {
      const allocations = payment.allocations.map(({ workRecordId, amountPaise }) => ({
        workRecordId: recordIds.get(workRecordId)!,
        amountPaise
      }));
      const copied: PaymentTransaction = {
        ...payment,
        transactionId: `import:${createImportId()}`,
        idempotencyKey: `import:${createImportId()}`,
        workerId: targetWorkerId,
        contractorId: contractorIds.get(payment.contractorId)!,
        allocations,
        workRecordIds: allocations.map(({ workRecordId }) => workRecordId)
      };
      await db.paymentTransactions.add(copied);
    }

    const advanceIds = new Map<number, number>();
    for (const advance of parsed.advances) {
      const { id: oldId, ...fields } = advance;
      const id = await db.advances.add({
        ...fields,
        workerId: targetWorkerId,
        contractorId: contractorIds.get(advance.contractorId)!,
        submissionId: `import:${createImportId()}`
      } as Omit<Advance, "id">);
      advanceIds.set(oldId, id);
    }

    for (const allocation of parsed.advanceAllocations) {
      const { id: _oldId, ...fields } = allocation;
      await db.advanceAllocations.add({
        ...fields,
        advanceId: advanceIds.get(allocation.advanceId)!,
        workRecordId: recordIds.get(allocation.workRecordId)!,
        submissionId: `import:${createImportId()}`
      } as Omit<AdvanceAllocation, "id">);
    }

    for (const correction of parsed.recordCorrections) {
      const { id: _oldId, ...fields } = correction;
      const mapCorrectionRecord = (record: WorkRecord): WorkRecord => ({
        ...record,
        workerId: targetWorkerId,
        contractorId: contractorIds.get(record.contractorId) ?? record.contractorId,
        id: record.id === undefined ? undefined : recordIds.get(record.id) ?? record.id
      });
      await db.recordCorrections.add({
        ...fields,
        workerId: targetWorkerId,
        workRecordId: recordIds.get(correction.workRecordId) ?? correction.workRecordId,
        before: mapCorrectionRecord(correction.before),
        after: correction.after ? mapCorrectionRecord(correction.after) : undefined
      } as Omit<RecordCorrection, "id">);
    }
    return parsed.workRecords.length + parsed.paymentTransactions.length + parsed.advances.length;
  });
}

export async function transferGuestRecordsToAccount(accountWorkerId: string): Promise<number> {
  if (!/^account:[0-9a-f-]{36}$/i.test(accountWorkerId) || accountWorkerId !== getActiveWorkerId()) {
    throw new Error("Sign in to the account that should receive these records.");
  }
  const guestSnapshot = await exportLedgerForWorker("local-worker");
  if (!guestSnapshot.workRecords.length && !guestSnapshot.paymentTransactions.length &&
    !guestSnapshot.advances.length) return 0;
  return insertSnapshot(guestSnapshot, accountWorkerId);
}

async function getCurrentSupabaseUser(expectedWorkerId: string) {
  const client = await getSupabaseClient();
  if (!isSupabaseConfigured || !client) throw new Error("Supabase account storage is not configured.");
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw error;
  if (!user || expectedWorkerId !== `account:${user.id}`) {
    throw new Error("Your active account could not be verified. Sign in again.");
  }
  return { client, user };
}

export async function saveCloudBackup(workerId: string): Promise<void> {
  const { client, user } = await getCurrentSupabaseUser(workerId);
  const payload = await exportLedgerForWorker(workerId);
  const { error } = await client.from("user_ledgers").upsert({
    user_id: user.id,
    payload,
    updated_at: new Date().toISOString()
  }, { onConflict: "user_id" });
  if (error) throw error;
}

export async function restoreCloudBackup(workerId: string): Promise<number> {
  const { client, user } = await getCurrentSupabaseUser(workerId);
  const { data, error } = await client.from("user_ledgers")
    .select("payload")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("No cloud backup was found for this account.");
  return insertSnapshot(ledgerSchema.parse(data.payload), workerId);
}

export async function deleteCloudBackup(workerId: string): Promise<void> {
  const { client, user } = await getCurrentSupabaseUser(workerId);
  const { error } = await client.from("user_ledgers").delete().eq("user_id", user.id);
  if (error) throw error;
}
