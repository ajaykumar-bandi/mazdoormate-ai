import { z } from "zod";

export const supportedIntents = [
  "RECORD_WORK",
  "RECORD_PAYMENT",
  "RECORD_ADVANCE",
  "GET_PENDING_WAGES",
  "GET_TOTAL_EARNINGS",
  "GET_WORK_HISTORY",
  "GET_CONTRACTOR_BALANCE",
  "GENERATE_REMINDER",
  "CORRECT_RECORD",
  "CONFIRM",
  "CANCEL",
  "UNKNOWN"
] as const;

export const supportedLanguages = ["te", "hi", "en"] as const;
export const missingFieldNames = [
  "contractorName",
  "workDate",
  "workCategory",
  "workDescription",
  "workplace",
  "workingHours",
  "daysWorked",
  "agreedWageRupees",
  "totalEarningsRupees",
  "paymentAmountRupees",
  "paymentDate",
  "advanceDate",
  "advanceAmountRupees",
  "paymentDueDate",
  "recordReference",
  "requestedAction"
] as const;

const calendarDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  });
const optionalDateSchema = calendarDateSchema.nullable();
const optionalMoneySchema = z.number().finite().min(0).max(100_000_000).nullable();

export const conversationEntitiesSchema = z.object({
  contractorName: z.string().trim().min(1).max(120).nullable(),
  contractorPhone: z.string().trim().min(3).max(32).nullable(),
  workDate: optionalDateSchema,
  workCategory: z.string().trim().min(1).max(120).nullable(),
  workDescription: z.string().trim().min(1).max(500).nullable(),
  workplace: z.string().trim().min(1).max(160).nullable(),
  paymentDate: optionalDateSchema,
  advanceDate: optionalDateSchema,
  workingHours: z.number().finite().min(0).max(24).nullable(),
  daysWorked: z.number().int().min(1).max(365).nullable(),
  agreedWageRupees: optionalMoneySchema,
  totalEarningsRupees: optionalMoneySchema,
  paymentAmountRupees: optionalMoneySchema,
  advanceAmountRupees: optionalMoneySchema,
  paymentDueDate: optionalDateSchema,
  skills: z.array(z.string().trim().min(1).max(80)).max(30).nullable(),
  notes: z.string().trim().min(1).max(1000).nullable(),
  recordReference: z.string().trim().min(1).max(160).nullable(),
  language: z.enum(supportedLanguages)
}).strict();

export const geminiOutputSchema = z.object({
  intent: z.enum(supportedIntents),
  entities: conversationEntitiesSchema,
  requestedAction: z.string().trim().min(1).max(160),
  transcript: z.string().trim().min(1).max(2000).nullable()
}).strict();

export const conversationInterpretationSchema = geminiOutputSchema.extend({
  message: z.string().trim().min(1).max(320),
  followUpQuestion: z.string().trim().min(1).max(180).nullable(),
  missingFields: z.array(z.enum(missingFieldNames)).max(missingFieldNames.length),
  requiresConfirmation: z.boolean()
}).strict();

const generatedSchema = z.toJSONSchema(geminiOutputSchema, { target: "draft-7" });
export const geminiResponseJsonSchema = Object.fromEntries(
  Object.entries(generatedSchema).filter(([key]) => key !== "$schema")
);

export type SupportedIntent = typeof supportedIntents[number];
export type SupportedLanguage = typeof supportedLanguages[number];
export type MissingField = typeof missingFieldNames[number];
export type ConversationInterpretation = z.infer<typeof conversationInterpretationSchema>;
export type ConversationEntities = z.infer<typeof conversationEntitiesSchema>;
