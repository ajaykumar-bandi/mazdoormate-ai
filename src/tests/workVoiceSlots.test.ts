import { describe, expect, it } from "vitest";
import {
  getMissingWorkVoiceFields,
  getWorkVoiceFieldStatuses,
  isRequiredVoiceField,
  type WorkVoiceFormValues
} from "../services/workVoiceSlots";

const completeForm: WorkVoiceFormValues = {
  contractorName: "Ramesh",
  workDate: "2026-11-28",
  workCategory: "Electrician",
  workplace: "Site A",
  workingHours: 8,
  daysWorked: "1",
  agreedWage: "1000",
  totalEarnings: "",
  workDescription: "Installed wiring",
  initialPayment: "0",
  initialPaymentDate: "",
  initialAdvance: "0",
  initialAdvanceDate: "",
  paymentDueDate: "2026-12-05",
  contractorPhone: "",
  skills: "",
  notes: ""
};

describe("schema-driven work voice slots", () => {
  it("distinguishes complete, conditional, and explicitly skipped fields", () => {
    const statuses = getWorkVoiceFieldStatuses(completeForm, ["contractorPhone", "skills", "notes"]);

    expect(statuses.contractorName).toBe("complete");
    expect(statuses.initialPaymentDate).toBe("skipped");
    expect(statuses.initialAdvanceDate).toBe("skipped");
    expect(statuses.contractorPhone).toBe("skipped");
    expect(getMissingWorkVoiceFields(completeForm, ["contractorPhone", "skills", "notes"])).toEqual([]);
    expect(isRequiredVoiceField("paymentDueDate", completeForm)).toBe(true);
    expect(isRequiredVoiceField("initialPaymentDate", completeForm)).toBe(false);
  });

  it("requires dates for positive payments and flags invalid values instead of completing them", () => {
    const form = {
      ...completeForm,
      workDate: "2026-02-30",
      workingHours: 25,
      initialPayment: "125",
      initialPaymentDate: ""
    };
    const statuses = getWorkVoiceFieldStatuses(form, []);

    expect(statuses.workDate).toBe("invalid");
    expect(statuses.workingHours).toBe("invalid");
    expect(statuses.initialPayment).toBe("complete");
    expect(statuses.initialPaymentDate).toBe("missing");
    expect(isRequiredVoiceField("initialPaymentDate", form)).toBe(true);
    expect(getMissingWorkVoiceFields(form, [])).toContain("initialPaymentDate");
  });

  it("keeps malformed amounts and out-of-range day counts from satisfying required slots", () => {
    const form = {
      ...completeForm,
      daysWorked: "0",
      agreedWage: "abc"
    };
    const statuses = getWorkVoiceFieldStatuses(form, []);

    expect(statuses.daysWorked).toBe("invalid");
    expect(statuses.wage).toBe("invalid");
    expect(getMissingWorkVoiceFields(form, [])).toContain("daysWorked");
    expect(getMissingWorkVoiceFields(form, [])).toContain("wage");
  });

  it("asks for wages and hours before moving on to dates and optional details", () => {
    const form: WorkVoiceFormValues = {
      ...completeForm,
      agreedWage: "",
      workDate: "",
      workingHours: "",
      daysWorked: ""
    };

    expect(getMissingWorkVoiceFields(form, []).slice(0, 4)).toEqual([
      "wage", "workingHours", "daysWorked", "workDate"
    ]);
  });
});
