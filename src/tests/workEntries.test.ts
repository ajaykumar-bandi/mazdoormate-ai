import Dexie from "dexie";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { MazdoorMateDatabase, db } from "../database/db";
import { getActiveWorkerId, setActiveWorkerId } from "../services/activeWorker";
import { transferGuestRecordsToAccount } from "../services/ledgerTransfer";
import { LOCAL_WORKER_ID } from "../types/work";
import {
  allocateAdvance,
  clearAllUserData,
  createWorkRecord,
  deleteWorkRecord,
  getAdvanceBalances,
  getPaymentHistory,
  getWorkEntries,
  recordAdvance,
  recordPayment,
  updateWorkRecord
} from "../services/workEntries";
import { totalPending, totalReceived } from "../financial/wages";

const recordInput = {
  contractorName: "Ramesh",
  contractorPhone: "9876543210",
  workCategory: "Mason",
  workplace: "Site A",
  workDate: "2026-03-08",
  workingHours: 8,
  agreedWagePaise: 80000,
  paymentDueDate: "2026-03-15",
  skills: ["Masonry"]
};

async function createRecord(submissionId = "work-submission") {
  return createWorkRecord(recordInput, { submissionId });
}

describe("Dexie wage ledger", () => {
  beforeEach(async () => {
    await db.open();
    await clearAllUserData();
  });

  afterAll(() => db.close());

  it("records ₹800 earned, ₹300 received and then a further ₹200 payment", async () => {
    const workRecordId = await createWorkRecord(recordInput, {
      submissionId: "scenario-work",
      initialPaymentPaise: 30000,
      initialPaymentDate: "2026-03-08"
    });

    let entries = await getWorkEntries();
    expect(entries[0].id).toBe(workRecordId);
    expect(entries[0].dailyWagePaise).toBe(80000);
    expect(entries[0].paidPaise).toBe(30000);
    expect(entries[0].outstandingPaise).toBe(50000);
    expect(totalReceived(entries)).toBe(30000);
    expect(totalPending(entries)).toBe(50000);

    await recordPayment({
      submissionId: "scenario-second-payment",
      paymentDate: "2026-03-09",
      amountPaise: 20000,
      allocations: [{ workRecordId, amountPaise: 20000 }]
    });
    entries = await getWorkEntries();
    expect(totalReceived(entries)).toBe(50000);
    expect(totalPending(entries)).toBe(30000);
  });

  it("isolates account ledgers and copies guest records only into an empty account", async () => {
    const accountWorkerId = "account:12345678-1234-1234-1234-123456789012";
    await createWorkRecord(recordInput, {
      submissionId: "guest-ledger-work",
      initialPaymentPaise: 30000,
      initialPaymentDate: "2026-03-08"
    });

    setActiveWorkerId(accountWorkerId);
    expect(await getWorkEntries()).toEqual([]);
    await expect(transferGuestRecordsToAccount(accountWorkerId)).resolves.toBe(2);
    const accountEntries = await getWorkEntries();
    expect(accountEntries).toHaveLength(1);
    expect(accountEntries[0].paidPaise).toBe(30000);
    expect(accountEntries[0].outstandingPaise).toBe(50000);

    await clearAllUserData();
    setActiveWorkerId(LOCAL_WORKER_ID);
    expect(getActiveWorkerId()).toBe(LOCAL_WORKER_ID);
    const guestEntries = await getWorkEntries();
    expect(guestEntries).toHaveLength(1);
    expect(guestEntries[0].outstandingPaise).toBe(50000);
    await clearAllUserData();
  });

  it("rejects negative values, overpayments and duplicate payment submissions atomically", async () => {
    const workRecordId = await createRecord();
    await expect(createRecord()).rejects.toThrow();
    await expect(recordPayment({
      submissionId: "negative-payment",
      paymentDate: "2026-03-08",
      amountPaise: -1,
      allocations: [{ workRecordId, amountPaise: -1 }]
    })).rejects.toThrow(/positive whole number/);

    const payment = {
      submissionId: "once-only-payment",
      paymentDate: "2026-03-08",
      amountPaise: 30000,
      allocations: [{ workRecordId, amountPaise: 30000 }]
    };
    await recordPayment(payment);
    await expect(recordPayment(payment)).rejects.toThrow();
    await expect(recordPayment({
      submissionId: "overpayment",
      paymentDate: "2026-03-08",
      amountPaise: 50001,
      allocations: [{ workRecordId, amountPaise: 50001 }]
    })).rejects.toThrow(/exceeds the outstanding balance/);
    const entries = await getWorkEntries();
    expect(entries[0].paidPaise).toBe(30000);
    expect(entries[0].outstandingPaise).toBe(50000);
    expect(await db.paymentTransactions.count()).toBe(1);
  });

  it("keeps an unallocated advance out of earnings and counts it once when applied", async () => {
    const workRecordId = await createRecord();
    const advanceId = await recordAdvance({
      submissionId: "advance-submission",
      contractorName: "Ramesh",
      amountPaise: 50000,
      receivedDate: "2026-03-07"
    });

    expect((await getWorkEntries())[0].paidPaise).toBe(0);
    expect((await getAdvanceBalances())[0].unallocatedPaise).toBe(50000);

    await allocateAdvance(advanceId, workRecordId, 20000, "advance-allocation");
    const [entry] = await getWorkEntries();
    expect(entry.paidPaise).toBe(20000);
    expect(entry.outstandingPaise).toBe(60000);
    const [balance] = await getAdvanceBalances();
    expect(balance.appliedPaise).toBe(20000);
    expect(balance.unallocatedPaise).toBe(30000);

    await expect(allocateAdvance(advanceId, workRecordId, 40000, "too-much-advance"))
      .rejects.toThrow(/unallocated advance balance/);
    await expect(allocateAdvance(advanceId, workRecordId, 20000, "advance-allocation"))
      .rejects.toThrow();
    expect((await getWorkEntries())[0].paidPaise).toBe(20000);
  });

  it("returns payment and advance history without counting an unallocated advance as received", async () => {
    const workRecordId = await createRecord("history-work");
    await recordPayment({
      submissionId: "history-payment",
      paymentDate: "2026-03-09",
      amountPaise: 30000,
      allocations: [{ workRecordId, amountPaise: 30000 }]
    });
    const advanceId = await recordAdvance({
      submissionId: "history-advance",
      contractorName: "Ramesh",
      amountPaise: 20000,
      receivedDate: "2026-03-10"
    });

    let history = await getPaymentHistory();
    expect(history.map(({ kind }) => kind)).toEqual(["advance", "payment"]);
    expect(history[0]).toMatchObject({
      kind: "advance",
      amountPaise: 20000,
      appliedPaise: 0,
      unallocatedPaise: 20000
    });
    expect(totalReceived(await getWorkEntries())).toBe(30000);

    await allocateAdvance(advanceId, workRecordId, 10000, "history-advance-allocation");
    history = await getPaymentHistory();
    expect(history[0]).toMatchObject({
      amountPaise: 20000,
      appliedPaise: 10000,
      unallocatedPaise: 10000
    });
    expect(totalReceived(await getWorkEntries())).toBe(40000);
  });

  it("allocates one contractor payment across valid records and rejects mixed contractors", async () => {
    const firstId = await createRecord("first-work");
    const secondId = await createWorkRecord({ ...recordInput, workDate: "2026-03-09" }, { submissionId: "second-work" });
    await recordPayment({
      submissionId: "multi-record-payment",
      paymentDate: "2026-03-10",
      amountPaise: 100000,
      allocations: [
        { workRecordId: firstId, amountPaise: 50000 },
        { workRecordId: secondId, amountPaise: 50000 }
      ]
    });
    const thirdId = await createWorkRecord({ ...recordInput, contractorName: "Sita" }, { submissionId: "third-work" });
    await expect(recordPayment({
      submissionId: "mixed-contractor-payment",
      paymentDate: "2026-03-10",
      amountPaise: 1000,
      allocations: [
        { workRecordId: firstId, amountPaise: 500 },
        { workRecordId: thirdId, amountPaise: 500 }
      ]
    })).rejects.toThrow(/one contractor at a time/);
    const entries = await getWorkEntries();
    expect(entries.filter((entry) => entry.paidPaise > 0).map((entry) => entry.paidPaise)).toEqual([50000, 50000]);
    expect(await db.paymentTransactions.count()).toBe(1);
  });

  it("writes correction history and prevents deletion after a payment allocation", async () => {
    const workRecordId = await createRecord();
    const [before] = await getWorkEntries();
    await updateWorkRecord(workRecordId, { ...recordInput, agreedWagePaise: 90000 });
    expect(await db.recordCorrections.count()).toBe(1);
    expect((await getWorkEntries())[0].dailyWagePaise).toBe(90000);

    await recordPayment({
      submissionId: "payment-before-delete",
      paymentDate: "2026-03-08",
      amountPaise: 10000,
      allocations: [{ workRecordId, amountPaise: 10000 }]
    });
    await expect(deleteWorkRecord(workRecordId)).rejects.toThrow(/payments or advances allocated/);
    expect((await getWorkEntries())[0].id).toBe(before.id);
  });

  it("preserves ledger records after closing and reopening IndexedDB", async () => {
    await createWorkRecord(recordInput, { submissionId: "persistent-work", initialPaymentPaise: 30000 });
    db.close();
    await db.open();
    const [entry] = await getWorkEntries();
    expect(entry.dailyWagePaise).toBe(80000);
    expect(entry.paidPaise).toBe(30000);
    expect(entry.outstandingPaise).toBe(50000);
  });

  it("migrates legacy rupee entries to paise and keeps paid work allocated", async () => {
    const databaseName = "MazdoorMate-migration-test";
    await Dexie.delete(databaseName);
    const legacy = new Dexie(databaseName);
    legacy.version(1).stores({ workEntries: "++id,date,employer,paid" });
    legacy.version(2).stores({ workEntries: "++id,date,employer,paid,dueDate" });
    await legacy.open();
    await legacy.table("workEntries").add({
      employer: "Ramesh",
      job: "Mason",
      date: "2026-03-08",
      hours: 8,
      dailyWage: 800,
      paid: true,
      paidAt: "2026-03-09",
      dueDate: "2026-03-15",
      skills: ["Masonry"]
    });
    legacy.close();

    const migrated = new MazdoorMateDatabase(databaseName);
    await migrated.open();
    const [record] = await migrated.workRecords.toArray();
    const [payment] = await migrated.paymentTransactions.toArray();
    expect(record.agreedWagePaise).toBe(80000);
    expect(record.workerId).toBe(LOCAL_WORKER_ID);
    expect(payment.amountPaise).toBe(80000);
    expect(payment.allocations[0].workRecordId).toBe(record.id);
    await migrated.delete();
  });
});
