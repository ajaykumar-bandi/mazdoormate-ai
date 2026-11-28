import { conversationInterpretationSchema, type ConversationInterpretation } from "../../server/ai/schema";
import type { AppLanguage } from "../services/preferences";

type AiResponse = {
  conversationId: string;
  result: ConversationInterpretation;
};

function addNullableEntityDefaults(value: unknown): unknown {
  if (typeof value !== "object" || value === null || !("entities" in value) ||
      typeof value.entities !== "object" || value.entities === null || Array.isArray(value.entities)) {
    return value;
  }
  return {
    ...value,
    entities: {
      contractorPhone: null,
      skills: null,
      notes: null,
      paymentDueDate: null,
      ...value.entities
    }
  };
}

export class AiRequestError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number
  ) {
    super(message);
    this.name = "AiRequestError";
  }
}

async function postInterpretation(
  url: string,
  body: Record<string, string>,
  fallbackMessage: string
): Promise<AiResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(response.ok ? "The assistant returned an invalid response." : fallbackMessage);
  }

  if (typeof payload !== "object" || payload === null) {
    throw new Error(fallbackMessage);
  }
  const value = payload as { error?: unknown; code?: unknown; conversationId?: unknown; result?: unknown };
  if (!response.ok) {
    throw new AiRequestError(
      typeof value.error === "string" ? value.error : fallbackMessage,
      typeof value.code === "string" ? value.code : "AI_UNAVAILABLE",
      response.status
    );
  }
  if (typeof value.conversationId !== "string") {
    throw new Error("The assistant returned an invalid response.");
  }

  const result = conversationInterpretationSchema.safeParse(addNullableEntityDefaults(value.result));
  if (!result.success) {
    const invalidField = result.error.issues[0]?.path.join(".") || "response";
    throw new Error(`The AI server returned an incompatible ${invalidField}. Restart the API server so it matches this app, then retry.`);
  }
  return { conversationId: value.conversationId, result: result.data };
}

export async function interpretWorkNote(
  text: string,
  conversationId: string,
  language: AppLanguage
): Promise<AiResponse> {
  return postInterpretation(
    "/api/ai/interpret",
    { text, conversationId, language },
    "Could not understand that note."
  );
}

async function toBase64(audio: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      if (typeof dataUrl !== "string") {
        reject(new Error("Could not read the recording."));
        return;
      }
      const separator = dataUrl.indexOf(",");
      if (separator < 0) {
        reject(new Error("Could not read the recording."));
        return;
      }
      resolve(dataUrl.slice(separator + 1));
    };
    reader.onerror = () => reject(new Error("Could not read the recording."));
    reader.readAsDataURL(audio);
  });
}

export async function interpretAudioNote(
  audio: Blob,
  conversationId: string,
  language: AppLanguage
): Promise<AiResponse> {
  if (audio.size === 0 || audio.size > 3 * 1024 * 1024) {
    throw new Error("Recording must be between 1 byte and 3 MB.");
  }
  const mimeType = audio.type.split(";")[0]?.toLowerCase();
  const supportedTypes = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg", "audio/aac", "audio/flac"]);
  if (!mimeType || !supportedTypes.has(mimeType)) {
    throw new Error("This browser recorded an unsupported audio format. Try the text or manual entry instead.");
  }

  const audioBase64 = await toBase64(audio);
  return postInterpretation(
    "/api/ai/interpret-audio",
    { audioBase64, mimeType, conversationId, language },
    "Could not transcribe that recording."
  );
}
