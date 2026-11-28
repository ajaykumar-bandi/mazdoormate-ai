// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "./index";

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

beforeEach(async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  vi.stubEnv("GROQ_API_KEY", "");
  vi.stubEnv("OPENROUTER_API_KEY", "");
  baseUrl = await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address !== "string") resolve(`http://127.0.0.1:${address.port}`);
    });
  });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

describe("AI API routes", () => {
  it("reports health and keeps the text interpretation route explicit when AI is unconfigured", async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    await expect(health.json()).resolves.toMatchObject({ status: "ok" });

    const response = await fetch(`${baseUrl}/api/ai/interpret`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "Show my work history.",
        language: "en",
        conversationId: "fa6acebf-cc1e-4d82-b1b7-e81d88481085"
      })
    });
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ code: "AI_NOT_CONFIGURED" });
  });

  it("rejects malformed text and audio inputs before calling Gemini", async () => {
    const invalidText = await fetch(`${baseUrl}/api/ai/interpret`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: " ", language: "en" })
    });
    expect(invalidText.status).toBe(400);

    const invalidAudio = await fetch(`${baseUrl}/api/ai/interpret-audio`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ audioBase64: "bm90LWF1ZGlv", mimeType: "application/octet-stream", language: "en" })
    });
    expect(invalidAudio.status).toBe(400);
  });

  it("returns an explicit configuration response for audio transcription too", async () => {
    const response = await fetch(`${baseUrl}/api/ai/interpret-audio`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ audioBase64: "YXVkaW8=", mimeType: "audio/webm", language: "te" })
    });
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({ code: "AI_NOT_CONFIGURED" });
  });
});
