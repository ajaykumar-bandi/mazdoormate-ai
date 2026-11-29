import { afterEach, describe, expect, it, vi } from "vitest";
import { interpretWorkNote } from "../ai/gemini";
import type { ConversationInterpretation, ConversationEntities } from "../../server/ai/schema";

const currentResult: ConversationInterpretation = {
  intent: "RECORD_WORK",
  entities: {
    contractorName: "Ramesh",
    contractorPhone: null,
    workDate: "2026-11-28",
    workCategory: "Mason",
    workDescription: null,
    workplace: null,
    paymentDate: null,
    advanceDate: null,
    workingHours: 2,
    daysWorked: null,
    agreedWageRupees: 800,
    totalEarningsRupees: null,
    paymentAmountRupees: null,
    advanceAmountRupees: null,
    paymentDueDate: null,
    skills: null,
    notes: null,
    recordReference: null,
    language: "en"
  },
  requestedAction: "Record work",
  transcript: "I worked for Ramesh as a mason.",
  message: "I understood the work details.",
  followUpQuestion: null,
  missingFields: [],
  requiresConfirmation: true
};

describe("AI client response compatibility", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("preserves the explicit AI_NOT_CONFIGURED error when no provider keys are set", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: vi.fn().mockResolvedValue({
        code: "AI_NOT_CONFIGURED",
        error: "AI assistance is not configured."
      })
    }));

    await expect(interpretWorkNote(
      "I worked for Ramesh today.",
      "8c96785c-f754-4c63-8750-07117e6027b7",
      "en"
    )).rejects.toMatchObject({
      name: "AiRequestError",
      code: "AI_NOT_CONFIGURED",
      status: 503
    });
  });

  it("accepts older API responses that omit newer nullable entity fields", async () => {
    const legacyEntities: Partial<ConversationEntities> = { ...currentResult.entities };
    delete legacyEntities.contractorPhone;
    delete legacyEntities.skills;
    delete legacyEntities.notes;
    delete legacyEntities.paymentDueDate;
    const legacyResult = { ...currentResult, entities: legacyEntities };

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        conversationId: "8c96785c-f754-4c63-8750-07117e6027b7",
        result: legacyResult
      })
    }));

    const response = await interpretWorkNote(
      "I worked for Ramesh as a mason.",
      "8c96785c-f754-4c63-8750-07117e6027b7",
      "en"
    );

    expect(response.result.entities.contractorPhone).toBeNull();
    expect(response.result.entities.skills).toBeNull();
    expect(response.result.entities.notes).toBeNull();
    expect(response.result.entities.paymentDueDate).toBeNull();
  });
});
