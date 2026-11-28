import { db } from "../database/db";
import { getActiveWorkerId } from "./activeWorker";
import { getPreferences } from "./preferences";
import {
  LOCAL_WORKER_ID,
  type Advance,
  type AdvanceAllocation,
  type AdvanceBalance,
  type Contractor,
  type PaymentAllocation,
  type PaymentTransaction,
  type RecordCorrection,
  type WorkEntry,
  type WorkRecord,
  type WorkerProfile
} from "../types/work";

export type WorkRecordInput = {
  contractorName: string;
  contractorPhone?: string;
  workCategory: string;
  workDescription?: string;
  workplace: string;
  workDate: string;
  workingHours?: number;
  daysWorked?: number;
  agreedDailyWagePaise?: number;
  agreedWagePaise: number;
  paymentDueDate?: string;
  skills?: string[];
  notes?: string;
};

export type CreateWorkRecordOptions = {
  submissionId: string;
  initialPaymentPaise?: number;
  initialPaymentDate?: string;
  initialAdvancePaise?: number;
  initialAdvanceDate?: string;
};

export type RecordPaymentInput = {
  submissionId: string;
  paymentDate: string;
  amountPaise: number;
  allocations: PaymentAllocation[];
};

export type RecordAdvanceInput = {
  submissionId: string;
  contractorName: string;
  amountPaise: number;
  receivedDate: string;
  notes?: string;
};

export type LedgerHistoryItem = {
  id: string;
  kind: "payment" | "advance";
  contractorName: string;
  amountPaise: number;
  date: string;
  appliedPaise: number;
  unallocatedPaise: number;
  workRecords: Array<{ workRecordId: number; workDate: string; workCategory: string; amountPaise: number }>;
};

const now = () => new Date().toISOString();
const tables = [
  db.workerProfiles,
  db.contractors,
  db.workRecords,
  db.paymentTransactions,
  db.advances,
  db.advanceAllocations,
  db.recordCorrections,
  db.workEntries
];

export function createSubmissionId(): string {
  return globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function assertPositivePaise(amount: number, label: string): void {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new RangeError(`${label} must be a positive whole number of paise.`);
  }
}

function assertSubmissionId(submissionId: string): void {
  if (!submissionId.trim()) throw new TypeError("A unique submission ID is required.");
}

function assertDate(date: string, label: string): void {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new TypeError(`${label} must be a valid calendar date.`);
  }
}

function normalizeContractorName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
}

async function ensureWorkerProfile(workerId = getActiveWorkerId()): Promise<WorkerProfile> {
  const profile = await db.workerProfiles.get(workerId);
  const savedName = getPreferences().name.trim();
  if (profile) {
    if (profile.name !== savedName) {
      const updated = { ...profile, name: savedName, updatedAt: now() };
      await db.workerProfiles.put(updated);
      return updated;
    }
    return profile;
  }
  const timestamp = now();
  const created: WorkerProfile = {
    id: workerId,
    name: savedName,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  await db.workerProfiles.put(created);
  return created;
}

function validateWorkRecordInput(input: WorkRecordInput): void {
  if (!input.contractorName.trim() || !input.workCategory.trim()) {
    throw new TypeError("Contractor and work category are required.");
  }
  if (input.daysWorked !== undefined && (!Number.isInteger(input.daysWorked) || input.daysWorked < 1 || input.daysWorked > 365)) {
    throw new RangeError("Days worked must be a whole number from 1 to 365.");
  }
  if (input.agreedDailyWagePaise !== undefined) assertPositivePaise(input.agreedDailyWagePaise, "Daily wage");
  if (input.workDescription && input.workDescription.length > 500) {
    throw new RangeError("Work description must be 500 characters or fewer.");
  }
}

async function ensureContractor(name: string, phone?: string, workerId = getActiveWorkerId()): Promise<Contractor> {
  const cleanName = name.trim().replace(/\s+/g, " ");
  if (!cleanName) throw new TypeError("A contractor name is required.");
  const normalizedName = normalizeContractorName(cleanName);
  const existing = await db.contractors.where("[workerId+normalizedName]")
    .equals([workerId, normalizedName]).first();
  if (existing) {
    if (phone?.trim() && phone.trim() !== existing.phone) {
      await db.contractors.update(existing.id!, { phone: phone.trim(), updatedAt: now() });
      return { ...existing, phone: phone.trim(), updatedAt: now() };
    }
    return existing;
  }
  const timestamp = now();
  const id = await db.contractors.add({
    workerId,
    name: cleanName,
    normalizedName,
    phone: phone?.trim() || undefined,
    createdAt: timestamp,
    updatedAt: timestamp
  });
  return (await db.contractors.get(id))!;
}

async function getWorkRecordAmounts(workRecordId: number): Promise<{ paidPaise: number; latestPaymentDate?: string }> {
  const payments = await db.paymentTransactions.where("workRecordIds").equals(workRecordId).toArray();
  const allocations = await db.advanceAllocations.where("workRecordId").equals(workRecordId).toArray();
  let paidPaise = 0;
  let latestPaymentDate: string | undefined;
  for (const payment of payments) {
    for (const allocation of payment.allocations) {
      if (allocation.workRecordId === workRecordId) {
        paidPaise += allocation.amountPaise;
        if (!latestPaymentDate || payment.paymentDate > latestPaymentDate) latestPaymentDate = payment.paymentDate;
      }
    }
  }
  for (const allocation of allocations) {
    paidPaise += allocation.amountPaise;
    const advance = await db.advances.get(allocation.advanceId);
    if (advance && (!latestPaymentDate || advance.receivedDate > latestPaymentDate)) {
      latestPaymentDate = advance.receivedDate;
    }
  }
  return { paidPaise, latestPaymentDate };
}

function toWorkEntry(
  record: WorkRecord,
  contractor: Contractor,
  amounts: { paidPaise: number; latestPaymentDate?: string }
): WorkEntry {
  const outstandingPaise = record.agreedWagePaise - amounts.paidPaise;
  return {
    id: record.id!,
    workerId: record.workerId,
    contractorId: record.contractorId,
    employer: contractor.name,
    contractorPhone: contractor.phone,
    job: record.workCategory,
    workDescription: record.workDescription,
    workplace: record.workplace,
    date: record.workDate,
    hours: record.workingHours,
    daysWorked: record.daysWorked,
    agreedDailyWagePaise: record.agreedDailyWagePaise,
    dailyWagePaise: record.agreedWagePaise,
    paidPaise: amounts.paidPaise,
    outstandingPaise,
    paid: outstandingPaise === 0,
    paidAt: amounts.latestPaymentDate,
    dueDate: record.paymentDueDate,
    skills: record.skills,
    notes: record.notes,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

function toStoredRecord(
  input: WorkRecordInput,
  workerId: string,
  contractorId: number,
  submissionId: string,
  timestamp: string
): WorkRecord {
  return {
    workerId,
    contractorId,
    workDate: input.workDate,
    workCategory: input.workCategory.trim(),
    workDescription: input.workDescription?.trim() || undefined,
    workplace: input.workplace.trim(),
    workingHours: input.workingHours,
    daysWorked: input.daysWorked,
    agreedDailyWagePaise: input.agreedDailyWagePaise,
    agreedWagePaise: input.agreedWagePaise,
    paymentDueDate: input.paymentDueDate || undefined,
    skills: (input.skills ?? []).map((skill) => skill.trim()).filter(Boolean),
    notes: input.notes?.trim() || undefined,
    submissionId,
    createdAt: timestamp,
    updatedAt: timestamp
  };
}

async function createPayment(
  workerId: string,
  contractorId: number,
  amountPaise: number,
  paymentDate: string,
  allocations: PaymentAllocation[],
  submissionId: string
): Promise<void> {
  const transactionId = createSubmissionId();
  const payment: PaymentTransaction = {
    transactionId,
    idempotencyKey: submissionId,
    workerId,
    contractorId,
    amountPaise,
    paymentDate,
    allocations,
    workRecordIds: allocations.map(({ workRecordId }) => workRecordId),
    createdAt: now()
  };
  await db.paymentTransactions.add(payment);
}

export async function createWorkRecord(input: WorkRecordInput, options: CreateWorkRecordOptions): Promise<number> {
  const workerId = getActiveWorkerId();
  assertSubmissionId(options.submissionId);
  validateWorkRecordInput(input);
  assertDate(input.workDate, "Work date");
  if (input.paymentDueDate) assertDate(input.paymentDueDate, "Payment due date");
  if (input.workingHours !== undefined &&
    (!Number.isFinite(input.workingHours) || input.workingHours <= 0 || input.workingHours > 24)) {
    throw new RangeError("Working hours must be greater than zero and no more than 24.");
  }
  assertPositivePaise(input.agreedWagePaise, "Agreed wage");
  const initialPaymentPaise = options.initialPaymentPaise ?? 0;
  if (!Number.isSafeInteger(initialPaymentPaise) || initialPaymentPaise < 0 ||
    initialPaymentPaise > input.agreedWagePaise) {
    throw new RangeError("Initial payment must be zero or no more than the agreed wage.");
  }
  const paymentDate = options.initialPaymentDate ?? input.workDate;
  if (initialPaymentPaise > 0) assertDate(paymentDate, "Initial payment date");
  const initialAdvancePaise = options.initialAdvancePaise ?? 0;
  if (!Number.isSafeInteger(initialAdvancePaise) || initialAdvancePaise < 0) {
    throw new RangeError("Initial advance must be zero or a positive whole number of paise.");
  }
  const advanceDate = options.initialAdvanceDate ?? input.workDate;
  if (initialAdvancePaise > 0) assertDate(advanceDate, "Initial advance date");

  return db.transaction("rw", tables, async () => {
    await ensureWorkerProfile(workerId);
    const contractor = await ensureContractor(input.contractorName, input.contractorPhone, workerId);
    const record = toStoredRecord(input, workerId, contractor.id!, options.submissionId, now());
    const id = await db.workRecords.add(record);
    if (initialPaymentPaise > 0) {
      await createPayment(workerId, contractor.id!, initialPaymentPaise, paymentDate,
        [{ workRecordId: id, amountPaise: initialPaymentPaise }], `${options.submissionId}:initial`);
    }
    if (initialAdvancePaise > 0) {
      await db.advances.add({
        workerId,
        contractorId: contractor.id!,
        amountPaise: initialAdvancePaise,
        receivedDate: advanceDate,
        submissionId: `${options.submissionId}:initial-advance`,
        createdAt: now()
      });
    }
    return id;
  });
}

export async function getWorkEntries(): Promise<WorkEntry[]> {
  const workerId = getActiveWorkerId();
  await ensureWorkerProfile(workerId);
  return db.transaction("r", [
    db.workRecords,
    db.contractors,
    db.paymentTransactions,
    db.advances,
    db.advanceAllocations
  ], async () => {
    const [records, contractorRows, payments, advances, advanceAllocations] = await Promise.all([
      db.workRecords.where("workerId").equals(workerId).toArray(),
      db.contractors.where("workerId").equals(workerId).toArray(),
      db.paymentTransactions.where("workerId").equals(workerId).toArray(),
      db.advances.where("workerId").equals(workerId).toArray(),
      db.advanceAllocations.toArray()
    ]);
    const contractors = new Map(contractorRows.filter((contractor) => contractor.id !== undefined)
      .map((contractor) => [contractor.id!, contractor]));
    const advanceById = new Map(advances.filter((advance) => advance.id !== undefined)
      .map((advance) => [advance.id!, advance]));
    const amounts = new Map<number, { paidPaise: number; latestPaymentDate?: string }>();
    for (const payment of payments) {
      for (const allocation of payment.allocations) {
        const total = amounts.get(allocation.workRecordId) ?? { paidPaise: 0 };
        total.paidPaise += allocation.amountPaise;
        if (!total.latestPaymentDate || payment.paymentDate > total.latestPaymentDate) total.latestPaymentDate = payment.paymentDate;
        amounts.set(allocation.workRecordId, total);
      }
    }
    for (const allocation of advanceAllocations) {
      const advance = advanceById.get(allocation.advanceId);
      if (!advance) continue;
      const total = amounts.get(allocation.workRecordId) ?? { paidPaise: 0 };
      total.paidPaise += allocation.amountPaise;
      if (!total.latestPaymentDate || advance.receivedDate > total.latestPaymentDate) total.latestPaymentDate = advance.receivedDate;
      amounts.set(allocation.workRecordId, total);
    }
    return records.map((record) => {
      const contractor = contractors.get(record.contractorId);
      if (!contractor) throw new Error(`Work record ${record.id} references a missing contractor.`);
      return toWorkEntry(record, contractor, amounts.get(record.id!) ?? { paidPaise: 0 });
    }).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  });
}

export async function updateWorkRecord(
  id: number,
  input: WorkRecordInput
): Promise<void> {
  const workerId = getActiveWorkerId();
  validateWorkRecordInput(input);
  assertDate(input.workDate, "Work date");
  if (input.paymentDueDate) assertDate(input.paymentDueDate, "Payment due date");
  if (input.workingHours !== undefined &&
    (!Number.isFinite(input.workingHours) || input.workingHours <= 0 || input.workingHours > 24)) {
    throw new RangeError("Working hours must be greater than zero and no more than 24.");
  }
  assertPositivePaise(input.agreedWagePaise, "Agreed wage");

  await db.transaction("rw", tables, async () => {
    const previous = await db.workRecords.get(id);
    if (!previous || previous.workerId !== workerId) throw new Error("The work record no longer exists.");
    const { paidPaise } = await getWorkRecordAmounts(id);
    if (input.agreedWagePaise < paidPaise) {
      throw new RangeError("The agreed wage cannot be lower than payments and advances already allocated.");
    }
    const contractor = await ensureContractor(input.contractorName, input.contractorPhone, workerId);
    if (contractor.id !== previous.contractorId && paidPaise > 0) {
      throw new Error("A contractor cannot be changed after money has been allocated to this work record.");
    }
    const updated: WorkRecord = {
      ...toStoredRecord(input, previous.workerId, contractor.id!, previous.submissionId, previous.createdAt),
      id,
      updatedAt: now()
    };
    const correction: RecordCorrection = {
      workerId: previous.workerId,
      workRecordId: id,
      action: "updated",
      before: previous,
      after: updated,
      correctedAt: now()
    };
    await db.recordCorrections.add(correction);
    await db.workRecords.put(updated);
  });
}

export async function deleteWorkRecord(id: number): Promise<void> {
  const workerId = getActiveWorkerId();
  await db.transaction("rw", tables, async () => {
    const previous = await db.workRecords.get(id);
    if (!previous || previous.workerId !== workerId) throw new Error("The work record no longer exists.");
    const { paidPaise } = await getWorkRecordAmounts(id);
    if (paidPaise > 0) throw new Error("This record has payments or advances allocated. Reconcile those allocations before deleting it.");
    await db.recordCorrections.add({
      workerId: previous.workerId,
      workRecordId: id,
      action: "deleted",
      before: previous,
      correctedAt: now()
    });
    await db.workRecords.delete(id);
  });
}

export async function recordPayment(input: RecordPaymentInput): Promise<string> {
  const workerId = getActiveWorkerId();
  assertSubmissionId(input.submissionId);
  assertDate(input.paymentDate, "Payment date");
  assertPositivePaise(input.amountPaise, "Payment");
  if (!input.allocations.length) throw new TypeError("Allocate the payment to at least one work record.");
  const ids = input.allocations.map(({ workRecordId }) => workRecordId);
  if (new Set(ids).size !== ids.length) throw new TypeError("A payment cannot list the same work record twice.");
  const allocatedTotal = input.allocations.reduce((sum, allocation) => sum + allocation.amountPaise, 0);
  if (!Number.isSafeInteger(allocatedTotal) || allocatedTotal !== input.amountPaise) {
    throw new RangeError("The payment amount must equal the total allocated to work records.");
  }
  input.allocations.forEach(({ amountPaise }) => assertPositivePaise(amountPaise, "Payment allocation"));

  const transactionId = createSubmissionId();
  await db.transaction("rw", tables, async () => {
    const records = await Promise.all(input.allocations.map(({ workRecordId }) => db.workRecords.get(workRecordId)));
    if (records.some((record) => !record || record.workerId !== workerId)) {
      throw new Error("Every payment allocation must reference one of your work records.");
    }
    const existing = records as WorkRecord[];
    const contractorId = existing[0].contractorId;
    if (existing.some((record) => record.contractorId !== contractorId)) {
      throw new Error("A payment must be allocated to work for one contractor at a time.");
    }
    for (const allocation of input.allocations) {
      const record = existing.find(({ id }) => id === allocation.workRecordId)!;
      const { paidPaise } = await getWorkRecordAmounts(allocation.workRecordId);
      if (allocation.amountPaise > record.agreedWagePaise - paidPaise) {
        throw new RangeError("Payment exceeds the outstanding balance for a work record.");
      }
    }
    await db.paymentTransactions.add({
      transactionId,
      idempotencyKey: input.submissionId,
      workerId,
      contractorId,
      amountPaise: input.amountPaise,
      paymentDate: input.paymentDate,
      allocations: input.allocations,
      workRecordIds: ids,
      createdAt: now()
    });
  });
  return transactionId;
}

export async function recordAdvance(input: RecordAdvanceInput): Promise<number> {
  const workerId = getActiveWorkerId();
  assertSubmissionId(input.submissionId);
  assertDate(input.receivedDate, "Advance date");
  assertPositivePaise(input.amountPaise, "Advance");
  return db.transaction("rw", tables, async () => {
    await ensureWorkerProfile(workerId);
    const contractor = await ensureContractor(input.contractorName, undefined, workerId);
    return db.advances.add({
      workerId,
      contractorId: contractor.id!,
      amountPaise: input.amountPaise,
      receivedDate: input.receivedDate,
      notes: input.notes?.trim() || undefined,
      submissionId: input.submissionId,
      createdAt: now()
    });
  });
}

export async function allocateAdvance(
  advanceId: number,
  workRecordId: number,
  amountPaise: number,
  submissionId: string
): Promise<void> {
  const workerId = getActiveWorkerId();
  assertSubmissionId(submissionId);
  assertPositivePaise(amountPaise, "Advance allocation");
  await db.transaction("rw", tables, async () => {
    const [advance, record] = await Promise.all([
      db.advances.get(advanceId),
      db.workRecords.get(workRecordId)
    ]);
    if (!advance || advance.workerId !== workerId) throw new Error("The advance no longer exists.");
    if (!record || record.workerId !== workerId) throw new Error("Choose one of your recorded work days.");
    if (advance.contractorId !== record.contractorId) throw new Error("An advance can only be allocated to the same contractor's work.");
    const existingAllocations = await db.advanceAllocations.where("advanceId").equals(advanceId).toArray();
    const alreadyAppliedPaise = existingAllocations.reduce((sum, allocation) => sum + allocation.amountPaise, 0);
    if (amountPaise > advance.amountPaise - alreadyAppliedPaise) {
      throw new RangeError("Advance allocation exceeds the unallocated advance balance.");
    }
    const { paidPaise } = await getWorkRecordAmounts(workRecordId);
    if (amountPaise > record.agreedWagePaise - paidPaise) {
      throw new RangeError("Advance allocation exceeds the outstanding wage for this work record.");
    }
    await db.advanceAllocations.add({
      advanceId,
      workRecordId,
      amountPaise,
      submissionId,
      allocatedAt: now()
    });
  });
}

export async function getAdvanceBalances(): Promise<AdvanceBalance[]> {
  const workerId = getActiveWorkerId();
  await ensureWorkerProfile(workerId);
  const [advances, contractors, allocations] = await Promise.all([
    db.advances.where("workerId").equals(workerId).toArray(),
    db.contractors.where("workerId").equals(workerId).toArray(),
    db.advanceAllocations.toArray()
  ]);
  const contractorsById = new Map(contractors.map((contractor) => [contractor.id!, contractor.name]));
  return advances.map((advance) => {
    const appliedPaise = allocations.filter((allocation) => allocation.advanceId === advance.id)
      .reduce((sum, allocation) => sum + allocation.amountPaise, 0);
    const contractorName = contractorsById.get(advance.contractorId);
    if (!contractorName) throw new Error(`Advance ${advance.id} references a missing contractor.`);
    return { advance, contractorName, appliedPaise, unallocatedPaise: advance.amountPaise - appliedPaise };
  }).sort((a, b) => b.advance.receivedDate.localeCompare(a.advance.receivedDate));
}

export async function getPaymentHistory(): Promise<LedgerHistoryItem[]> {
  const workerId = getActiveWorkerId();
  await ensureWorkerProfile(workerId);
  return db.transaction("r", [
    db.contractors,
    db.workRecords,
    db.paymentTransactions,
    db.advances,
    db.advanceAllocations
  ], async () => {
    const [contractors, workRecords, payments, advances, allAdvanceAllocations] = await Promise.all([
      db.contractors.where("workerId").equals(workerId).toArray(),
      db.workRecords.where("workerId").equals(workerId).toArray(),
      db.paymentTransactions.where("workerId").equals(workerId).toArray(),
      db.advances.where("workerId").equals(workerId).toArray(),
      db.advanceAllocations.toArray()
    ]);
    const contractorById = new Map(contractors.map((contractor) => [contractor.id!, contractor]));
    const workById = new Map(workRecords.map((record) => [record.id!, record]));
    const ownedAdvanceIds = new Set(advances.map((advance) => advance.id!));
    const advanceAllocations = allAdvanceAllocations.filter((allocation) => ownedAdvanceIds.has(allocation.advanceId));
    const history: LedgerHistoryItem[] = payments.map((payment) => {
      const contractor = contractorById.get(payment.contractorId);
      if (!contractor) throw new Error(`Payment ${payment.transactionId} references a missing contractor.`);
      const relatedRecords = payment.allocations.map((allocation) => {
        const record = workById.get(allocation.workRecordId);
        if (!record) throw new Error(`Payment ${payment.transactionId} references a missing work record.`);
        return {
          workRecordId: allocation.workRecordId,
          workDate: record.workDate,
          workCategory: record.workCategory,
          amountPaise: allocation.amountPaise
        };
      });
      return {
        id: payment.transactionId,
        kind: "payment",
        contractorName: contractor.name,
        amountPaise: payment.amountPaise,
        date: payment.paymentDate,
        appliedPaise: payment.amountPaise,
        unallocatedPaise: 0,
        workRecords: relatedRecords
      };
    });
    for (const advance of advances) {
      const contractor = contractorById.get(advance.contractorId);
      if (!contractor) throw new Error(`Advance ${advance.id} references a missing contractor.`);
      const allocations = advanceAllocations.filter((allocation) => allocation.advanceId === advance.id);
      let appliedPaise = 0;
      const relatedRecords = allocations.map((allocation) => {
        const record = workById.get(allocation.workRecordId);
        if (!record) throw new Error(`Advance ${advance.id} references a missing work record.`);
        appliedPaise += allocation.amountPaise;
        return {
          workRecordId: allocation.workRecordId,
          workDate: record.workDate,
          workCategory: record.workCategory,
          amountPaise: allocation.amountPaise
        };
      });
      history.push({
        id: `advance-${advance.id}`,
        kind: "advance",
        contractorName: contractor.name,
        amountPaise: advance.amountPaise,
        date: advance.receivedDate,
        appliedPaise,
        unallocatedPaise: advance.amountPaise - appliedPaise,
        workRecords: relatedRecords
      });
    }
    return history.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  });
}

export async function getContractors(): Promise<Contractor[]> {
  const workerId = getActiveWorkerId();
  await ensureWorkerProfile(workerId);
  return db.contractors.where("workerId").equals(workerId).sortBy("name");
}

export async function getWorkerProfile(): Promise<WorkerProfile> {
  const workerId = getActiveWorkerId();
  return db.transaction("rw", db.workerProfiles, async () => ensureWorkerProfile(workerId));
}

export async function saveWorkerProfileName(name: string): Promise<void> {
  const workerId = getActiveWorkerId();
  await db.transaction("rw", db.workerProfiles, async () => {
    const profile = await ensureWorkerProfile(workerId);
    await db.workerProfiles.put({ ...profile, name: name.trim(), updatedAt: now() });
  });
}

export async function getLedgerExport(): Promise<{
  workerProfiles: WorkerProfile[];
  contractors: Contractor[];
  workRecords: WorkRecord[];
  paymentTransactions: PaymentTransaction[];
  advances: Advance[];
  advanceAllocations: AdvanceAllocation[];
  recordCorrections: RecordCorrection[];
}> {
  const workerId = getActiveWorkerId();
  await ensureWorkerProfile(workerId);
  const [workerProfiles, contractors, workRecords, paymentTransactions, advances, advanceAllocations, recordCorrections] = await Promise.all([
    db.workerProfiles.where("id").equals(workerId).toArray(),
    db.contractors.where("workerId").equals(workerId).toArray(),
    db.workRecords.where("workerId").equals(workerId).toArray(),
    db.paymentTransactions.where("workerId").equals(workerId).toArray(),
    db.advances.where("workerId").equals(workerId).toArray(),
    db.advanceAllocations.toArray(),
    db.recordCorrections.where("workerId").equals(workerId).toArray()
  ]);
  const advanceIds = new Set(advances.map(({ id }) => id));
  return {
    workerProfiles,
    contractors,
    workRecords,
    paymentTransactions,
    advances,
    advanceAllocations: advanceAllocations.filter(({ advanceId }) => advanceIds.has(advanceId)),
    recordCorrections
  };
}

export async function clearAllUserData(): Promise<void> {
  const workerId = getActiveWorkerId();
  await db.transaction("rw", tables, async () => {
    const [contractors, workRecords, advances, allocations] = await Promise.all([
      db.contractors.where("workerId").equals(workerId).toArray(),
      db.workRecords.where("workerId").equals(workerId).toArray(),
      db.advances.where("workerId").equals(workerId).toArray(),
      db.advanceAllocations.toArray()
    ]);
    const advanceIds = new Set(advances.map(({ id }) => id));
    const allocationIds = allocations
      .filter(({ advanceId }) => advanceIds.has(advanceId))
      .map(({ id }) => id!);
    await Promise.all([
      db.workerProfiles.delete(workerId),
      db.contractors.bulkDelete(contractors.map(({ id }) => id!)),
      db.workRecords.bulkDelete(workRecords.map(({ id }) => id!)),
      db.paymentTransactions.where("workerId").equals(workerId).delete(),
      db.advances.bulkDelete(advances.map(({ id }) => id!)),
      db.advanceAllocations.bulkDelete(allocationIds),
      db.recordCorrections.where("workerId").equals(workerId).delete(),
      ...(workerId === LOCAL_WORKER_ID ? [db.workEntries.clear()] : [])
    ]);
  });
}

export const clearWorkEntries = clearAllUserData;

