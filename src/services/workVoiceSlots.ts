import { z } from "zod";

export type VoiceFormField =
  | "contractorName" | "workDate" | "workCategory" | "workplace" | "workingHours" | "daysWorked"
  | "wage" | "workDescription" | "initialPayment" | "initialPaymentDate" | "initialAdvance"
  | "initialAdvanceDate" | "paymentDueDate" | "contractorPhone" | "skills" | "notes";

export type VoiceFieldStatus = "complete" | "missing" | "skipped" | "invalid";
export type WorkVoiceFormValues = {
  contractorName: string;
  workDate: string;
  workCategory: string;
  workplace: string;
  workingHours: number | "";
  daysWorked: string;
  agreedWage: string;
  totalEarnings: string;
  workDescription: string;
  initialPayment: string;
  initialPaymentDate: string;
  initialAdvance: string;
  initialAdvanceDate: string;
  paymentDueDate: string;
  contractorPhone: string;
  skills: string;
  notes: string;
};

const calendarDateSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
});
const positiveMoneyTextSchema = z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/u)
  .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0);
const nonNegativeMoneyTextSchema = z.string().trim().regex(/^\d+(?:\.\d{1,2})?$/u)
  .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0);

export const workVoiceFormSchema = z.object({
  contractorName: z.string().trim().min(1).max(120),
  workDate: calendarDateSchema,
  workCategory: z.string().trim().min(1).max(120),
  workplace: z.string().trim().min(1).max(160),
  workingHours: z.union([z.literal(""), z.number().finite().min(0.5).max(24)]),
  daysWorked: z.string().trim().regex(/^\d+$/u)
    .refine((value) => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 365),
  agreedWage: z.string().trim().refine((value) => !value || positiveMoneyTextSchema.safeParse(value).success),
  totalEarnings: z.string().trim().refine((value) => !value || positiveMoneyTextSchema.safeParse(value).success),
  workDescription: z.string().trim().min(1).max(500),
  initialPayment: nonNegativeMoneyTextSchema,
  initialPaymentDate: z.string(),
  initialAdvance: nonNegativeMoneyTextSchema,
  initialAdvanceDate: z.string(),
  paymentDueDate: calendarDateSchema,
  contractorPhone: z.string().trim().refine((value) => !value || /^\+?[\d\s()-]{7,20}$/u.test(value)),
  skills: z.string().max(2400).refine((value) => value.split(",").every((skill) => skill.trim().length <= 80)),
  notes: z.string().max(1000)
}).superRefine((form, context) => {
  if (form.workingHours === "") {
    context.addIssue({ code: "custom", path: ["workingHours"], message: "Working hours are required." });
  }
  if (!form.agreedWage && !form.totalEarnings) {
    context.addIssue({ code: "custom", path: ["wage"], message: "Enter a daily wage or total earnings." });
  }
  if (Number(form.initialPayment) > 0 && !calendarDateSchema.safeParse(form.initialPaymentDate).success) {
    context.addIssue({ code: "custom", path: ["initialPaymentDate"], message: "A valid payment date is required." });
  }
  if (Number(form.initialAdvance) > 0 && !calendarDateSchema.safeParse(form.initialAdvanceDate).success) {
    context.addIssue({ code: "custom", path: ["initialAdvanceDate"], message: "A valid advance date is required." });
  }
});

const optionalFields = new Set<VoiceFormField>(["contractorPhone", "skills", "notes"]);
const requiredFields: VoiceFormField[] = [
  "contractorName", "workCategory", "wage", "workingHours", "daysWorked", "workDate",
  "workDescription", "workplace", "initialPayment", "initialAdvance", "paymentDueDate"
];
export const workVoiceFieldOrder: VoiceFormField[] = [
  ...requiredFields, "initialPaymentDate", "initialAdvanceDate", "contractorPhone", "skills", "notes"
];

function isBlank(value: string | number): boolean {
  return value === "" || (typeof value === "string" && value.trim() === "");
}

function fieldValue(field: VoiceFormField, form: WorkVoiceFormValues): string | number {
  if (field === "wage") return form.agreedWage || form.totalEarnings;
  return form[field];
}

function fieldIsValid(field: VoiceFormField, form: WorkVoiceFormValues): boolean {
  if (field === "wage") {
    return workVoiceFormSchema.shape.agreedWage.safeParse(form.agreedWage).success &&
      workVoiceFormSchema.shape.totalEarnings.safeParse(form.totalEarnings).success &&
      Boolean(form.agreedWage || form.totalEarnings);
  }
  const value = fieldValue(field, form);
  if (field === "initialPaymentDate") {
    return Number(form.initialPayment) <= 0 ||
      calendarDateSchema.safeParse(form.initialPaymentDate).success;
  }
  if (field === "initialAdvanceDate") {
    return Number(form.initialAdvance) <= 0 ||
      calendarDateSchema.safeParse(form.initialAdvanceDate).success;
  }
  if (field === "contractorPhone") return workVoiceFormSchema.shape.contractorPhone.safeParse(value).success;
  if (field === "skills") return workVoiceFormSchema.shape.skills.safeParse(value).success;
  if (field === "notes") return workVoiceFormSchema.shape.notes.safeParse(value).success;
  return workVoiceFormSchema.shape[field].safeParse(value).success;
}

export function isRequiredVoiceField(field: VoiceFormField, form: WorkVoiceFormValues): boolean {
  return requiredFields.includes(field) ||
    (field === "initialPaymentDate" && Number(form.initialPayment) > 0) ||
    (field === "initialAdvanceDate" && Number(form.initialAdvance) > 0);
}

export function getWorkVoiceFieldStatuses(
  form: WorkVoiceFormValues,
  skippedFields: readonly string[]
): Record<VoiceFormField, VoiceFieldStatus> {
  return Object.fromEntries(workVoiceFieldOrder.map((field) => {
    const value = fieldValue(field, form);
    const blank = isBlank(value);

    if (field === "initialPaymentDate" && (!form.initialPayment.trim() || Number(form.initialPayment) <= 0)) {
      return [field, "skipped"];
    }
    if (field === "initialAdvanceDate" && (!form.initialAdvance.trim() || Number(form.initialAdvance) <= 0)) {
      return [field, "skipped"];
    }
    if (!blank && !fieldIsValid(field, form)) return [field, "invalid"];
    if (!blank && fieldIsValid(field, form)) return [field, "complete"];
    if (field === "wage" && !blank) return [field, "invalid"];
    if (skippedFields.includes(field) && optionalFields.has(field)) return [field, "skipped"];
    return [field, "missing"];
  })) as Record<VoiceFormField, VoiceFieldStatus>;
}

export function getMissingWorkVoiceFields(
  form: WorkVoiceFormValues,
  skippedFields: readonly string[]
): VoiceFormField[] {
  const statuses = getWorkVoiceFieldStatuses(form, skippedFields);
  return workVoiceFieldOrder.filter((field) =>
    statuses[field] === "missing" || statuses[field] === "invalid"
  );
}
