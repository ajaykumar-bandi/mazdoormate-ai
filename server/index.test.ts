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
  vi.unstubAllGlobals();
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

  it("validates cloud speech requests and reports when Gemini is not configured", async () => {
    const invalid = await fetch(`${baseUrl}/api/ai/tts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "Hello", language: "fr" })
    });
    expect(invalid.status).toBe(400);

    const unconfigured = await fetch(`${baseUrl}/api/ai/tts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "నమస్కారం", language: "te" })
    });
    expect(unconfigured.status).toBe(503);
    await expect(unconfigured.json()).resolves.toMatchObject({ code: "AI_NOT_CONFIGURED" });
  });

  it("returns synthesized audio without exposing the Gemini key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-server-key");
    const originalFetch = globalThis.fetch;
    const audio = Buffer.from([0, 0, 1, 0]).toString("base64");
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl = input instanceof Request ? input.url : String(input);
      if (requestUrl.startsWith("https://generativelanguage.googleapis.com/")) {
        expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("test-server-key");
        return new Response(JSON.stringify({
          candidates: [{
            content: {
              parts: [{ inlineData: { data: audio, mimeType: "audio/L16;codec=pcm;rate=24000" } }]
            }
          }]
        }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return originalFetch(input, init);
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await fetch(`${baseUrl}/api/ai/tts`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "నమస్కారం", language: "te" })
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("audio/wav");
    const wav = Buffer.from(await response.arrayBuffer());
    expect(wav.subarray(0, 4).toString()).toBe("RIFF");
    expect(wav.subarray(8, 12).toString()).toBe("WAVE");
    expect(wav.toString("utf8")).not.toContain("test-server-key");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
