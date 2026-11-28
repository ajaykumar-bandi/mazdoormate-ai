// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearPendingVoiceTransaction,
  readPendingVoiceTransaction,
  savePendingVoiceTransaction
} from "../services/pendingVoiceTransaction";

describe("pending voice transaction", () => {
  beforeEach(() => sessionStorage.clear());

  it("preserves payment details and the idempotency key across reloads", () => {
    const payment = {
      kind: "payment" as const,
      submissionId: "payment-submission-1",
      workRecordId: 12,
      amountPaise: 30000,
      date: "2026-11-28"
    };
    savePendingVoiceTransaction(payment);

    expect(readPendingVoiceTransaction()).toEqual(payment);
  });

  it("preserves advance edits and clears the draft after cancellation or save", () => {
    const advance = {
      kind: "advance" as const,
      submissionId: "advance-submission-1",
      contractorName: "Ramesh",
      amountPaise: 80000,
      date: "2026-11-27"
    };
    savePendingVoiceTransaction(advance);
    expect(readPendingVoiceTransaction()).toEqual(advance);

    clearPendingVoiceTransaction();
    expect(readPendingVoiceTransaction()).toBeNull();
  });

  it("rejects malformed or invalid-date drafts", () => {
    sessionStorage.setItem("mazdoormate.pending-voice-transaction.v1", JSON.stringify({
      kind: "payment",
      submissionId: "bad",
      workRecordId: 1,
      amountPaise: 10,
      date: "2026-02-31"
    }));

    expect(readPendingVoiceTransaction()).toBeNull();
    expect(sessionStorage.getItem("mazdoormate.pending-voice-transaction.v1")).toBeNull();
  });
});
