import { conversationEntitiesSchema, type ConversationEntities } from "../../server/ai/schema";
import { createSubmissionId } from "./workEntries";

const STORAGE_KEY = "mazdoormate.pending-voice-work.v1";

export type PendingVoiceWorkDraft = {
  entities: ConversationEntities;
  submissionId: string;
  conversationId: string | null;
  skippedFields: string[];
};

export function readPendingVoiceWorkDraft(): PendingVoiceWorkDraft | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null ||
      !("entities" in value) || !("submissionId" in value) ||
      typeof value.submissionId !== "string" || !value.submissionId.trim()) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const entities = conversationEntitiesSchema.safeParse(value.entities);
    if (!entities.success) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const conversationId = "conversationId" in value && typeof value.conversationId === "string"
      ? value.conversationId
      : null;
    const skippedFields = "skippedFields" in value && Array.isArray(value.skippedFields)
      ? value.skippedFields.filter((field): field is string => typeof field === "string")
      : [];
    return { entities: entities.data, submissionId: value.submissionId, conversationId, skippedFields };
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function savePendingVoiceWorkDraft(
  entities: ConversationEntities,
  submissionId?: string,
  conversationId?: string | null,
  skippedFields?: string[]
): PendingVoiceWorkDraft {
  const current = readPendingVoiceWorkDraft();
  const draft = {
    entities,
    submissionId: submissionId ?? current?.submissionId ?? createSubmissionId(),
    conversationId: conversationId === undefined ? current?.conversationId ?? null : conversationId,
    skippedFields: skippedFields ?? current?.skippedFields ?? []
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  return draft;
}

export function clearPendingVoiceWorkDraft(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
