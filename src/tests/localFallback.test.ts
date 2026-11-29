import { describe, expect, it } from "vitest";
import { interpretLocally } from "../ai/localFallback";
import type { WorkEntry } from "../types/work";

const entries: WorkEntry[] = [{
  id: 1,
  workerId: "local-worker",
  contractorId: 1,
  employer: "Ramesh",
  job: "Mason",
  workplace: "Site A",
  date: "2026-03-08",
  hours: 8,
  dailyWagePaise: 80000,
  paidPaise: 30000,
  outstandingPaise: 50000,
  paid: false,
  skills: [],
  createdAt: "",
  updatedAt: ""
}];

describe("clearly labelled local fallback", () => {
  it("recognizes spoken work statements in English, Hindi and Telugu", () => {
    const statements: Array<[string, "en" | "hi" | "te"]> = [
      ["I am working for Ramesh today as a mason", "en"],
      ["आज मैं Ramesh के साथ मिस्त्री का काम करता हूँ", "hi"],
      ["ఈ రోజు Ramesh దగ్గర మేస్త్రీ పని చేసాను", "te"]
    ];

    for (const [statement, language] of statements) {
      const result = interpretLocally(statement, entries, language);
      expect(result.result?.intent).toBe("RECORD_WORK");
    }
  });

  it("answers wage queries from saved integer-paise records only", () => {
    const result = interpretLocally("What are my pending wages?", entries, "en");
    expect(result.message).toContain("₹500");
    expect(result.message).toContain("calculated locally");
    expect(result.href).toBe("/guardian");
  });

  it("generates a reminder with the actual contractor, balance and work date", () => {
    const result = interpretLocally("Prepare a reminder for Ramesh", entries, "en");
    expect(result.message).toContain("Ramesh");
    expect(result.message).toContain("₹500");
    expect(result.message).toContain("8 Mar");
    expect(result.message).toContain("Please let me know");
  });

  it("extracts a structured work draft without saving when Gemini is unavailable", () => {
    const result = interpretLocally("I worked for Ramesh today and earned 800 rupees", entries, "en");
    expect(result.result?.intent).toBe("RECORD_WORK");
    expect(result.result?.entities).toMatchObject({
      contractorName: "Ramesh",
      totalEarningsRupees: 800,
      paymentAmountRupees: null
    });
    expect(result.result?.missingFields).toContain("workCategory");
  });

  it("keeps a non-native received amount as payment instead of earnings", () => {
    const result = interpretLocally("i have get 8000 rupees", entries, "en");
    expect(result.result?.intent).toBe("RECORD_WORK");
    expect(result.result?.entities).toMatchObject({
      paymentAmountRupees: 8000,
      totalEarningsRupees: null,
      agreedWageRupees: null
    });
    expect(result.result?.missingFields).toContain("contractorName");
  });

  it("extracts the exact contractor, hour and received-payment utterance without inventing fields", () => {
    const result = interpretLocally(
      "I worked 2 hrs per day and I got 3000 rupees and the contractor is Ramesh.",
      entries,
      "en"
    );
    expect(result.result?.intent).toBe("RECORD_WORK");
    expect(result.result?.entities).toMatchObject({
      contractorName: "Ramesh",
      workingHours: 2,
      paymentAmountRupees: 3000,
      totalEarningsRupees: null,
      workDate: null,
      workCategory: null,
      workDescription: null,
      workplace: null,
      daysWorked: null,
      agreedWageRupees: null,
      advanceAmountRupees: null,
      paymentDueDate: null
    });
    expect(result.result?.missingFields[0]).toBe("workDate");
    expect(result.result?.followUpQuestion).toBe("What date did you do this work?");
  });

  it("supports abbreviated hours and k-suffix payment amounts", () => {
    const result = interpretLocally(
      "I worked for Suresh as a mason for two hrs and got 3k",
      entries,
      "en"
    );
    expect(result.result?.entities).toMatchObject({
      contractorName: "Suresh",
      workCategory: "mason",
      workingHours: 2,
      paymentAmountRupees: 3000
    });
  });

  it("extracts a simple stated earning and asks only for remaining required work details", () => {
    const result = interpretLocally("today I have gained 8000", entries, "en");
    expect(result.result?.entities).toMatchObject({
      workDate: expect.any(String),
      totalEarningsRupees: 8000,
      paymentAmountRupees: null,
      agreedWageRupees: null
    });
    expect(result.result?.missingFields[0]).toBe("contractorName");
  });

  it("extracts mixed Hindi and English work, earnings, and payment without conflating amounts", () => {
    const result = interpretLocally(
      "आज Ramesh के लिए electrician का काम किया, 8 घंटे। कुल कमाई ₹1,000 और ₹600 मिले।",
      entries,
      "hi"
    );
    expect(result.result?.entities).toMatchObject({
      contractorName: "Ramesh",
      workCategory: "electrician",
      workingHours: 8,
      totalEarningsRupees: 1000,
      paymentAmountRupees: 600,
      agreedWageRupees: null
    });
    expect(result.result?.entities.workDate).not.toBeNull();
  });

  it("extracts a Hindi site and keeps invalid fallback dates missing", () => {
    const result = interpretLocally(
      "आज Ramesh के लिए electrician का काम साइट B पर किया, कुल कमाई ₹1,000",
      entries,
      "hi"
    );
    expect(result.result?.entities).toMatchObject({
      contractorName: "Ramesh",
      workCategory: "electrician",
      workplace: "B",
      totalEarningsRupees: 1000
    });

    const invalidDate = interpretLocally(
      "I worked for Ramesh today on 2026-02-31 as a mason and earned 500",
      entries,
      "en"
    );
    expect(invalidDate.result?.entities.workDate).toBeNull();
  });

  it("extracts form-only phone, skills and voice-note fields without filling unknowns", () => {
    const result = interpretLocally(
      "I worked for Suresh today as a painter and earned 1200. Phone number is 9876543210, skills: brushwork, finishing, voice note: repaired the north wall.",
      entries,
      "en"
    );
    expect(result.result?.entities).toMatchObject({
      contractorName: "Suresh",
      contractorPhone: "9876543210",
      skills: ["brushwork", "finishing"],
      notes: "repaired the north wall",
      totalEarningsRupees: 1200,
      paymentAmountRupees: null,
      advanceAmountRupees: null
    });
  });

  it("extracts Telugu mixed-language work and supports one-question fallback context", () => {
    const first = interpretLocally("Sita దగ్గర పని చేశాను", entries, "te");
    expect(first.result?.followUpQuestion).toBeTruthy();
    const second = interpretLocally(
      "ఈ రోజు",
      entries,
      "te",
      {
        intent: "RECORD_WORK",
        entities: first.result!.entities,
        requestedAction: first.result!.requestedAction
      }
    );
    const third = interpretLocally(
      "electrician",
      entries,
      "te",
      {
        intent: "RECORD_WORK",
        entities: second.result!.entities,
        requestedAction: second.result!.requestedAction
      }
    );
    const fourth = interpretLocally(
      "₹900",
      entries,
      "te",
      {
        intent: "RECORD_WORK",
        entities: third.result!.entities,
        requestedAction: third.result!.requestedAction
      }
    );
    expect(fourth.result?.entities).toMatchObject({
      contractorName: "Sita",
      workCategory: "electrician",
      totalEarningsRupees: 900
    });
    expect(fourth.result?.missingFields).toEqual([]);
  });

  it("extracts Telugu work facts and keeps earnings separate from money received", () => {
    const result = interpretLocally(
      "ఈ రోజు Sita దగ్గర electrician గా 8 గంటలు పని చేశాను. మొత్తం సంపాదన ₹1,000; ₹600 అందింది.",
      entries,
      "te"
    );
    expect(result.result?.entities).toMatchObject({
      contractorName: "Sita",
      workCategory: "electrician",
      workingHours: 8,
      totalEarningsRupees: 1000,
      paymentAmountRupees: 600,
      agreedWageRupees: null
    });
    expect(result.result?.entities.workDate).not.toBeNull();
  });

  it("recognizes multilingual yes and no against a complete work draft", () => {
    const first = interpretLocally("I worked for Ramesh today as a mason and earned 800", entries, "en");
    const previous = {
      intent: "RECORD_WORK" as const,
      entities: first.result!.entities,
      requestedAction: first.result!.requestedAction
    };

    const confirmed = interpretLocally("Yes!", entries, "en", previous);
    expect(confirmed.result?.intent).toBe("CONFIRM");

    const cancelled = interpretLocally("వద్దు", entries, "te", previous);
    expect(cancelled.result?.intent).toBe("CANCEL");

    const hindiConfirmation = interpretLocally("हाँ", entries, "hi", previous);
    expect(hindiConfirmation.result?.intent).toBe("CONFIRM");
  });
});
