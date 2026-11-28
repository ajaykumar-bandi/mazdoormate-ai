// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/workEntries", () => ({
  createSubmissionId: () => "voice-submission-1"
}));

import {
  clearPendingVoiceWorkDraft,
  readPendingVoiceWorkDraft,
  savePendingVoiceWorkDraft
} from "../services/pendingVoiceWorkDraft";
import type { ConversationEntities } from "../../server/ai/schema";

const entities: ConversationEntities = {
  contractorName: "Ramesh",
  contractorPhone: null,
  workDate: null,
  workCategory: null,
  workDescription: null,
  workplace: null,
  paymentDate: null,
  advanceDate: null,
  workingHours: 2,
  daysWorked: null,
  agreedWageRupees: null,
  totalEarningsRupees: null,
  paymentAmountRupees: 3000,
  advanceAmountRupees: null,
  paymentDueDate: null,
  skills: null,
  notes: null,
  recordReference: null,
  language: "en"
};

describe("pending voice work draft", () => {
  beforeEach(() => sessionStorage.clear());

  it("persists extracted fields and a stable submission ID through refresh-like reloads", () => {
    const saved = savePendingVoiceWorkDraft(entities);
    sessionStorage.clear();
    savePendingVoiceWorkDraft(entities, saved.submissionId);

    expect(readPendingVoiceWorkDraft()).toEqual(saved);
  });

  it("merges new extracted details without changing the submission ID", () => {
    const first = savePendingVoiceWorkDraft(entities);
    const updated = savePendingVoiceWorkDraft({
      ...entities,
      workDate: "2026-11-28",
      workCategory: "Mason"
    });

    expect(updated.submissionId).toBe(first.submissionId);
    expect(readPendingVoiceWorkDraft()?.entities).toMatchObject({
      contractorName: "Ramesh",
      workDate: "2026-11-28",
      workCategory: "Mason",
      workingHours: 2,
      paymentAmountRupees: 3000
    });
  });

  it("persists conversation context and skipped optional fields", () => {
    const saved = savePendingVoiceWorkDraft(entities, "stable-work-id", "conversation-123", ["workplace"]);
    expect(readPendingVoiceWorkDraft()).toEqual({
      ...saved,
      conversationId: "conversation-123",
      skippedFields: ["workplace"]
    });
  });

  it("clears the draft after cancellation or save", () => {
    savePendingVoiceWorkDraft(entities);
    clearPendingVoiceWorkDraft();

    expect(readPendingVoiceWorkDraft()).toBeNull();
  });
});
