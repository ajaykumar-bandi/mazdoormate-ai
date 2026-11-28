import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import path from "node:path";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { GeminiServiceError, interpretAudioWithGemini, interpretWithGemini } from "./ai/gemini";
import { generateSpeech } from "./ai/tts";
import { supportedLanguages } from "./ai/schema";

export const app = express();

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", service: "mazdoormate-api" });
});

const aiRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "AI request limit reached. Please wait a minute and try again.", code: "AI_RATE_LIMITED" }
});
const ttsRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Speech request limit reached. Please wait a minute and try again.", code: "TTS_RATE_LIMITED" }
});

const conversationFields = {
  conversationId: z.uuid().optional(),
  language: z.enum(supportedLanguages).default("en")
};
const textInterpretSchema = z.object({
  ...conversationFields,
  text: z.string().trim().min(1).max(2000)
});
const audioInterpretSchema = z.object({
  ...conversationFields,
  mimeType: z.enum(["audio/webm", "audio/ogg", "audio/mp4", "audio/wav", "audio/mpeg", "audio/aac", "audio/flac"]),
  audioBase64: z.string().min(8).max(4_194_304).base64()
});

function respondWithAiError(error: unknown, response: express.Response): void {
  if (error instanceof GeminiServiceError) {
    response.status(error.status).json({ error: error.message, code: error.code });
    return;
  }
  response.status(502).json({ error: "AI service is unavailable. Please try again.", code: "AI_UNAVAILABLE" });
}

app.post("/api/ai/interpret", aiRateLimit, express.json({ limit: "16kb" }), async (request, response) => {
  const parsed = textInterpretSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Provide a note, supported language, and valid conversation ID.", code: "INVALID_REQUEST" });
    return;
  }

  const conversationId = parsed.data.conversationId ?? randomUUID();
  try {
    const result = await interpretWithGemini(parsed.data.text, conversationId, parsed.data.language);
    response.json({ conversationId, result });
  } catch (error) {
    respondWithAiError(error, response);
  }
});

app.post("/api/ai/interpret-audio", aiRateLimit, express.json({ limit: "4.2mb" }), async (request, response) => {
  const parsed = audioInterpretSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Provide a supported audio format and a valid conversation ID.", code: "INVALID_AUDIO_REQUEST" });
    return;
  }

  const bytes = Buffer.from(parsed.data.audioBase64, "base64");
  if (bytes.length === 0 || bytes.length > 3 * 1024 * 1024) {
    response.status(413).json({ error: "Recording must be smaller than 3 MB.", code: "AUDIO_TOO_LARGE" });
    return;
  }

  const conversationId = parsed.data.conversationId ?? randomUUID();
  try {
    const result = await interpretAudioWithGemini(
      bytes,
      parsed.data.mimeType,
      conversationId,
      parsed.data.language
    );
    response.json({ conversationId, result });
  } catch (error) {
    respondWithAiError(error, response);
  } finally {
    bytes.fill(0);
  }
});

app.post("/api/ai/tts", ttsRateLimit, express.json({ limit: "16kb" }), async (request, response) => {
  const parsed = z.object({
    text: z.string().trim().min(1).max(2000),
    language: z.enum(supportedLanguages)
  }).safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: "Provide speech text and a supported language.", code: "INVALID_TTS_REQUEST" });
    return;
  }

  try {
    const audio = await generateSpeech(parsed.data.text, parsed.data.language);
    response.set("Cache-Control", "no-store").type("audio/wav").send(audio);
  } catch (error) {
    respondWithAiError(error, response);
  }
});

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  const parseError = error as { status?: number; type?: string };
  if (parseError.type === "entity.too.large" || parseError.status === 413) {
    response.status(413).json({ error: "The request is too large.", code: "REQUEST_TOO_LARGE" });
    return;
  }
  if (error instanceof SyntaxError && parseError.status === 400) {
    response.status(400).json({ error: "Request body must be valid JSON.", code: "INVALID_JSON" });
    return;
  }
  next(error);
});

const clientPath = path.resolve(process.cwd(), "dist/client");
if (process.env.VERCEL !== "1") {
  app.use(express.static(clientPath));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(clientPath, "index.html"));
  });
}

if (typeof require !== "undefined" && require.main === module) {
  const port = Number(process.env.PORT ?? 3001);
  app.listen(port, "0.0.0.0", () => {
    console.log(`MazdoorMate API listening on port ${port}`);
  });
}
