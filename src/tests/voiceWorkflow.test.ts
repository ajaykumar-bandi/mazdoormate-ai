import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../database/db";
import { clearAllUserData, createWorkRecord, getAdvanceBalances, getWorkEntries } from "../services/workEntries";
import { executeVoiceAction, prepareVoiceAction, updateVoiceDraft } from "../services/voiceWorkflow";
import type { ConversationInterpretation, ConversationEntities, SupportedIntent } from "../../server/ai/schema";

const baseEntities: ConversationEntities = {
  contractorName: "Ramesh",
  contractorPhone: null,
  workDate: "2026-03-08",
  workCategory: "Mason",
  workDescription: "Foundation work",
  workplace: "Site A",
  paymentDate: null,
  advanceDate: null,
  workingHours: 8,
  daysWorked: 1,
  agreedWageRupees: 800,
  totalEarningsRupees: null,
  paymentAmountRupees: 0,
  advanceAmountRupees: 0,
  paymentDueDate: "2026-03-15",
  skills: null,
  notes: null,
  recordReference: null,
  language: "en"
};

function interpretation(
  intent: SupportedIntent,
  entities: ConversationEntities = baseEntities,
  requestedAction = "Record work"
): ConversationInterpretation {
  const isWrite = ["RECORD_WORK", "RECORD_PAYMENT", "RECORD_ADVANCE", "CORRECT_RECORD"].includes(intent);
  return {
    intent,
    entities,
    requestedAction,
    transcript: null,
    message: "Ready",
    followUpQuestion: null,
    missingFields: [],
    requiresConfirmation: isWrite
  };
}

describe("confirmed voice ledger workflow", () => {
  beforeEach(async () => {
    await db.open();
    await clearAllUserData();
  });

  afterAll(() => db.close());

  it("keeps a new work record unsaved until the prepared action is executed", async () => {
    const draft = updateVoiceDraft(interpretation("RECORD_WORK"), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("confirmation");
    expect(await getWorkEntries()).toEqual([]);
    if (prepared.kind !== "confirmation") throw new Error("Expected a confirmation preview.");

    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry.dailyWagePaise).toBe(80000);
    expect(entry.paidPaise).toBe(0);
    expect(entry.outstandingPaise).toBe(80000);
  });

  it("records an initial partial payment with the work and calculates the remaining wage", async () => {
    const entities = {
      ...baseEntities,
      paymentAmountRupees: 300,
      paymentDate: "2026-03-08"
    };
    const draft = updateVoiceDraft(interpretation("RECORD_WORK", entities), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("confirmation");
    if (prepared.kind !== "confirmation") throw new Error("Expected a confirmation preview.");

    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry.dailyWagePaise).toBe(80000);
    expect(entry.paidPaise).toBe(30000);
    expect(entry.outstandingPaise).toBe(50000);
  });

  it("saves the full voice record and keeps received payment separate from total earnings", async () => {
    const entities: ConversationEntities = {
      ...baseEntities,
      contractorPhone: "9876543210",
      workCategory: "Electrician",
      workDescription: "Wiring repairs",
      workplace: "Apartment site",
      daysWorked: 1,
      agreedWageRupees: null,
      totalEarningsRupees: 1000,
      paymentAmountRupees: 600,
      paymentDate: "2026-03-08",
      skills: ["Wiring"],
      notes: "Bring safety gloves"
    };
    const draft = updateVoiceDraft(interpretation("RECORD_WORK", entities), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("confirmation");
    if (prepared.kind !== "confirmation") throw new Error("Expected a complete work confirmation.");
    expect(prepared.action.summary).toContain("₹1,000");
    expect(prepared.action.summary).toContain("₹600");
    expect(prepared.action.summary).toContain("₹400");
    expect(prepared.action.summary).toContain("9876543210");
    expect(prepared.action.summary).toContain("Wiring");
    expect(prepared.action.summary).toContain("Bring safety gloves");
    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry).toMatchObject({
      employer: "Ramesh",
      contractorPhone: "9876543210",
      job: "Electrician",
      workDescription: "Wiring repairs",
      workplace: "Apartment site",
      skills: ["Wiring"],
      notes: "Bring safety gloves",
      hours: 8,
      dailyWagePaise: 100000,
      paidPaise: 60000,
      outstandingPaise: 40000
    });

    expect(entry.daysWorked).toBe(1);
    expect(entry.agreedDailyWagePaise).toBeUndefined();
    db.close();
    await db.open();
    const [persistedEntry] = await getWorkEntries();
    expect(persistedEntry).toMatchObject({
      workDescription: "Wiring repairs",
      dailyWagePaise: 100000,
      paidPaise: 60000,
      outstandingPaise: 40000
    });

    await expect(executeVoiceAction(prepared.action)).rejects.toThrow();
    expect(await getWorkEntries()).toHaveLength(1);
    expect((await getWorkEntries())[0]?.paidPaise).toBe(60000);
  });

  it("asks for the date of a received payment instead of assuming the work date", () => {
    const entities = { ...baseEntities, paymentAmountRupees: 200, paymentDate: null };
    const draft = updateVoiceDraft(interpretation("RECORD_WORK", entities), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("question");
    if (prepared.kind === "question") expect(prepared.question).toContain("When did you receive");
  });

  it("asks for a selected work detail when it is missing", () => {
    const entities = { ...baseEntities, workDescription: null };
    const draft = updateVoiceDraft(interpretation("RECORD_WORK", entities), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("question");
    if (prepared.kind === "question") expect(prepared.question).toContain("Describe");
  });

  it("accepts explicitly stated zero payment and advance amounts", () => {
    const draft = updateVoiceDraft(interpretation("RECORD_WORK"), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("confirmation");
    if (prepared.kind === "confirmation") {
      expect(prepared.action.summary).toContain("payment received ₹0");
      expect(prepared.action.summary).toContain("advance received ₹0");
    }
  });

  it("calculates total wages from an agreed daily rate and days, without applying an advance twice", async () => {
    const entities: ConversationEntities = {
      ...baseEntities,
      daysWorked: 2,
      agreedWageRupees: 500,
      totalEarningsRupees: null,
      paymentAmountRupees: 600,
      paymentDate: "2026-03-08",
      advanceAmountRupees: 100,
      advanceDate: "2026-03-08"
    };
    const draft = updateVoiceDraft(interpretation("RECORD_WORK", entities), null)!;
    const prepared = prepareVoiceAction(draft, [], "en");
    expect(prepared.kind).toBe("confirmation");
    if (prepared.kind !== "confirmation") throw new Error("Expected a complete work confirmation.");

    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry.dailyWagePaise).toBe(100000);
    expect(entry.agreedDailyWagePaise).toBe(50000);
    expect(entry.daysWorked).toBe(2);
    expect(entry.paidPaise).toBe(60000);
    expect(entry.outstandingPaise).toBe(40000);
    expect((await getAdvanceBalances())[0]).toMatchObject({
      advance: { amountPaise: 10000 },
      unallocatedPaise: 10000
    });
  });

  it("records a later partial payment only after confirmation and preserves the exact balance", async () => {
    const workRecordId = await createWorkRecord({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site A",
      workDate: "2026-03-08",
      workingHours: 8,
      agreedWagePaise: 80000
    }, { submissionId: "voice-existing-work" });
    const paymentEntities: ConversationEntities = {
      ...baseEntities,
      workDate: null,
      paymentDate: "2026-03-09",
      workingHours: null,
      agreedWageRupees: null,
      paymentAmountRupees: 300,
      recordReference: null
    };
    const draft = updateVoiceDraft(interpretation("RECORD_PAYMENT", paymentEntities, "Record payment"), null)!;
    const prepared = prepareVoiceAction(draft, await getWorkEntries(), "en");
    expect(prepared.kind).toBe("confirmation");
    expect((await getWorkEntries())[0].paidPaise).toBe(0);
    if (prepared.kind !== "confirmation") throw new Error("Expected a confirmation preview.");

    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry.id).toBe(workRecordId);
    expect(entry.paidPaise).toBe(30000);
    expect(entry.outstandingPaise).toBe(50000);
  });

  it("asks the worker to choose when a contractor has multiple unpaid work records", async () => {
    await createWorkRecord({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site A",
      workDate: "2026-03-08",
      workingHours: 8,
      agreedWagePaise: 80000
    }, { submissionId: "voice-first-work" });
    await createWorkRecord({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site B",
      workDate: "2026-03-09",
      workingHours: 8,
      agreedWagePaise: 70000
    }, { submissionId: "voice-second-work" });
    const paymentEntities: ConversationEntities = {
      ...baseEntities,
      workDate: null,
      paymentDate: "2026-03-10",
      workingHours: null,
      agreedWageRupees: null,
      paymentAmountRupees: 200,
      recordReference: null
    };
    const draft = updateVoiceDraft(interpretation("RECORD_PAYMENT", paymentEntities, "Record payment"), null)!;

    const prepared = prepareVoiceAction(draft, await getWorkEntries(), "en");
    expect(prepared.kind).toBe("question");
    if (prepared.kind !== "question") throw new Error("Expected a work-record selection question.");
    expect(prepared.question).toContain("several unpaid work records");
    expect((await getWorkEntries()).every((entry) => entry.paidPaise === 0)).toBe(true);
  });

  it("does not allow a voice payment above the selected outstanding balance", async () => {
    await createWorkRecord({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site A",
      workDate: "2026-03-08",
      workingHours: 8,
      agreedWagePaise: 80000
    }, { submissionId: "voice-overpayment-work" });
    const entities: ConversationEntities = {
      ...baseEntities,
      paymentDate: "2026-03-09",
      paymentAmountRupees: 801,
      recordReference: null
    };
    const draft = updateVoiceDraft(interpretation("RECORD_PAYMENT", entities, "Record payment"), null)!;

    const prepared = prepareVoiceAction(draft, await getWorkEntries(), "en");
    expect(prepared.kind).toBe("error");
    if (prepared.kind !== "error") throw new Error("Expected an overpayment rejection.");
    expect(prepared.message).toContain("more than the selected work's remaining balance");
    expect((await getWorkEntries())[0].paidPaise).toBe(0);
  });

  it("preserves partial work details across one-question follow-ups", () => {
    const first = interpretation("RECORD_WORK", {
      ...baseEntities,
      workCategory: null,
      workplace: null
    });
    const draft = updateVoiceDraft(first, null)!;
    const followUp = interpretation("UNKNOWN", {
      ...baseEntities,
      workCategory: "Mason",
      workplace: "Site A"
    });
    const merged = updateVoiceDraft(followUp, draft)!;
    expect(merged.intent).toBe("RECORD_WORK");
    expect(merged.entities.contractorName).toBe("Ramesh");
    expect(merged.entities.workplace).toBe("Site A");
    expect(prepareVoiceAction(merged, [], "en").kind).toBe("confirmation");
  });

  it("requires a preview and confirmation for voice corrections", async () => {
    const workRecordId = await createWorkRecord({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site A",
      workDate: "2026-03-08",
      workingHours: 8,
      agreedWagePaise: 80000
    }, { submissionId: "voice-correction-work" });
    const correctionEntities: ConversationEntities = {
      ...baseEntities,
      contractorName: null,
      workDate: null,
      workCategory: null,
      workplace: null,
      workingHours: null,
      agreedWageRupees: 900,
      recordReference: "2026-03-08"
    };
    const draft = updateVoiceDraft(
      interpretation("CORRECT_RECORD", correctionEntities, "Change the wage to 900"),
      null
    )!;
    const prepared = prepareVoiceAction(draft, await getWorkEntries(), "en");
    expect(prepared.kind).toBe("confirmation");
    expect((await getWorkEntries())[0].dailyWagePaise).toBe(80000);
    if (prepared.kind !== "confirmation") throw new Error("Expected a correction preview.");

    await executeVoiceAction(prepared.action);
    const [entry] = await getWorkEntries();
    expect(entry.id).toBe(workRecordId);
    expect(entry.dailyWagePaise).toBe(90000);
  });
});
