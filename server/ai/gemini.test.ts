// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdkMock = vi.hoisted(() => ({
  generateContent: vi.fn(),
  options: [] as Array<{ apiKey: string }>
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: sdkMock.generateContent };

    constructor(options: { apiKey: string }) {
      sdkMock.options.push(options);
    }
  }
}));

import {
  clearConversationMemory,
  GeminiServiceError,
  interpretAudioWithGemini,
  interpretWithGemini
} from "./gemini";

const output = {
  intent: "RECORD_WORK",
  entities: {
    contractorName: "Ramesh",
    contractorPhone: null,
    workDate: "2026-11-25",
    workCategory: "Mason",
    workDescription: "Masonry work",
    workplace: "Site A",
    paymentDate: null,
    advanceDate: null,
    workingHours: 8,
    daysWorked: 1,
    agreedWageRupees: 800,
    totalEarningsRupees: null,
    paymentAmountRupees: 0,
    advanceAmountRupees: 0,
    paymentDueDate: "2026-12-05",
    skills: null,
    notes: null,
    recordReference: null,
    language: "en"
  },
  requestedAction: "Record today's work",
  transcript: null
};

function modelResponse(value: unknown = output) {
  return { text: JSON.stringify(value) };
}

describe("Gemini conversation interpretation", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-server-key");
    vi.stubEnv("GEMINI_MODEL", "test-flash-model");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GROQ_MODEL", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    vi.stubEnv("OPENROUTER_MODEL", "");
    sdkMock.generateContent.mockReset();
    sdkMock.options.length = 0;
    clearConversationMemory();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the configured server key and returns validated structured work details", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse());

    const result = await interpretWithGemini(
      "I worked for Ramesh today for eight hours. Wage is 800 rupees.",
      "8f150d10-3aa2-4c0c-9727-98aed90c31f6",
      "en"
    );

    expect(sdkMock.options).toEqual([{ apiKey: "test-server-key" }]);
    expect(sdkMock.generateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: "test-flash-model",
      config: expect.objectContaining({
        responseMimeType: "application/json",
        responseJsonSchema: expect.any(Object),
        systemInstruction: expect.stringContaining("'I got 3000 rupees'")
      })
    }));
    expect(result.intent).toBe("RECORD_WORK");
    expect(result.entities.agreedWageRupees).toBe(800);
    expect(result.missingFields).toEqual([]);
    expect(result.requiresConfirmation).toBe(true);
    expect(result.transcript).toContain("Ramesh");
  });

  it("asks a localized deterministic follow-up for missing information", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse({
      ...output,
      entities: { ...output.entities, contractorName: null, agreedWageRupees: null, language: "te" }
    }));

    const result = await interpretWithGemini(
      "ఈ రోజు పని చేశాను",
      "fb6f0442-a2aa-4ac7-ae98-8a8cabf11462",
      "te"
    );

    expect(result.missingFields).toContain("contractorName");
    expect(result.followUpQuestion).toBe("ఏ కాంట్రాక్టర్ పేరును నమోదు చేయాలి?");
  });

  it("asks for the payment due date when that required field is missing", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse({
      ...output,
      entities: { ...output.entities, paymentDueDate: null }
    }));

    const result = await interpretWithGemini(
      "I worked for Ramesh today",
      "8f150d10-3aa2-4c0c-9727-98aed90c31f6",
      "en"
    );

    expect(result.missingFields).toContain("paymentDueDate");
    expect(result.followUpQuestion).toBe("What date is payment due?");
  });

  it("does not accept an AI-inferred work date when no date was stated", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse({
      ...output,
      entities: { ...output.entities, workDate: "2026-11-28" }
    }));

    const result = await interpretWithGemini(
      "I worked for Ramesh as a mason and earned 800 rupees.",
      "78496993-818e-4d6b-8b9b-1e249c3c6021",
      "en"
    );

    expect(result.entities.workDate).toBeNull();
    expect(result.missingFields).toContain("workDate");
  });

  it("uses extracted context for follow-up messages without retaining the original transcript", async () => {
    sdkMock.generateContent
      .mockResolvedValueOnce(modelResponse())
      .mockResolvedValueOnce(modelResponse({
        ...output,
        intent: "RECORD_PAYMENT",
        entities: {
          ...output.entities,
          paymentDate: "2026-11-25",
          paymentAmountRupees: 300,
          agreedWageRupees: null,
          workingHours: null
        },
        requestedAction: "Record a payment",
      }));

    const id = "315e725f-0c71-4420-820f-32c2bafaf304";
    await interpretWithGemini("I worked for Ramesh today for eight hours. Wage was 800.", id, "en");
    const result = await interpretWithGemini("He paid 300 today.", id, "en");

    const secondRequest = sdkMock.generateContent.mock.calls[1][0] as { contents: Array<{ parts: Array<{ text?: string }> }> };
    expect(secondRequest.contents[0]?.parts[0]?.text).toContain('"contractorName":"Ramesh"');
    expect(secondRequest.contents[0]?.parts[0]?.text).not.toContain("Wage was 800");
    expect(result.intent).toBe("RECORD_PAYMENT");
    expect(result.missingFields).toEqual([]);
    expect(result.followUpQuestion).toBeNull();
  });

  it("merges a fragment answer into the active structured work conversation", async () => {
    sdkMock.generateContent
      .mockResolvedValueOnce(modelResponse())
      .mockResolvedValueOnce(modelResponse({
        ...output,
        intent: "UNKNOWN",
        requestedAction: "Unknown request",
        entities: {
          ...output.entities,
          contractorName: null,
          workDate: null,
          workCategory: null,
          workDescription: null,
          workplace: "Site B",
          workingHours: null,
          daysWorked: null,
          agreedWageRupees: null,
          totalEarningsRupees: null,
          paymentAmountRupees: null,
          advanceAmountRupees: null,
          paymentDueDate: null
        }
      }));

    const id = "315e725f-0c71-4420-820f-32c2bafaf304";
    await interpretWithGemini("I worked for Ramesh today as a mason.", id, "en");
    const result = await interpretWithGemini("At Site B.", id, "en");

    expect(result.intent).toBe("RECORD_WORK");
    expect(result.entities).toMatchObject({
      contractorName: "Ramesh",
      workCategory: "Mason",
      workplace: "Site B",
      workingHours: 8,
      agreedWageRupees: 800
    });
    expect(result.missingFields).toEqual([]);
  });

  it("treats a first-person gained amount as a new work record, not a balance query", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse({
      ...output,
      intent: "GET_TOTAL_EARNINGS",
      requestedAction: "Check total earnings",
      entities: {
        ...output.entities,
        contractorName: null,
        workDate: null,
        workCategory: null,
        agreedWageRupees: null,
        paymentAmountRupees: null,
        advanceAmountRupees: null,
        totalEarningsRupees: null
      }
    }));

    const result = await interpretWithGemini(
      "today I have gained 8000",
      "695e5a89-3166-4148-adbb-a84e0c3e1f64",
      "en"
    );

    expect(result.intent).toBe("RECORD_WORK");
    expect(result.entities.totalEarningsRupees).toBe(8000);
    expect(result.entities.paymentAmountRupees).toBeNull();
    expect(result.entities.workDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.missingFields).toEqual([
      "contractorName", "workCategory", "paymentAmountRupees", "advanceAmountRupees"
    ]);
    expect(result.followUpQuestion).toBe("Which contractor should I use?");
  });

  it("sends a recording as inline audio and returns its transcript in the same response", async () => {
    sdkMock.generateContent.mockResolvedValueOnce(modelResponse({
      ...output,
      transcript: "ఈ రోజు రమేష్ దగ్గర ఎనిమిది గంటలు పని చేశాను."
    }));

    const result = await interpretAudioWithGemini(
      Buffer.from("audio bytes"),
      "audio/webm",
      "26a9e3b0-a6ae-4e31-9ab6-13678c61d123",
      "te"
    );

    const request = sdkMock.generateContent.mock.calls[0][0] as {
      contents: Array<{ parts: Array<{ inlineData?: { mimeType: string; data: string } }> }>;
    };
    expect(request.contents[0]?.parts[1]?.inlineData).toEqual({
      mimeType: "audio/webm",
      data: Buffer.from("audio bytes").toString("base64")
    });
    expect(result.transcript).toContain("రమేష్");
  });

  it("returns an explicit configuration error when no API key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");

    await expect(interpretWithGemini(
      "Show my work history.",
      "9fb1bf82-a2b9-486e-bcd6-c0b6d521b3b0",
      "en"
    )).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED", status: 503 });
    expect(sdkMock.generateContent).not.toHaveBeenCalled();
  });

  it("uses OpenRouter when Gemini is not configured and validates structured output", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(output) } }]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await interpretWithGemini(
      "I worked for Ramesh today as a mason and earned 800 rupees.",
      "10936744-20a0-4b6c-a63e-ce087640cbce",
      "en"
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://openrouter.ai/api/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer test-openrouter-key" })
      })
    );
    const request = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect(request.model).toBe("openai/gpt-4o-mini");
    expect(request.response_format.json_schema.strict).toBe(true);
    expect(result.intent).toBe("RECORD_WORK");
    expect(result.missingFields).toEqual([]);
    expect(sdkMock.generateContent).not.toHaveBeenCalled();
  });

  it("uses Groq JSON mode and validates the same structured response", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "test-groq-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(output) } }]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await interpretWithGemini(
      "I worked for Ramesh today and earned 800 rupees.",
      "bf990d6e-4d49-41db-8f65-eae8479c249a",
      "en"
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer test-groq-key" })
      })
    );
    const request = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect(request.model).toBe("llama-3.3-70b-versatile");
    expect(request.response_format).toEqual({ type: "json_object" });
    expect(result.intent).toBe("RECORD_WORK");
    expect(result.missingFields).toEqual([]);
  });

  it("falls back to OpenRouter when a configured Gemini request fails", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
    sdkMock.generateContent.mockRejectedValueOnce(Object.assign(new Error("provider unavailable"), { status: 503 }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(output) } }]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const result = await interpretWithGemini(
      "I worked for Ramesh today and earned 800 rupees.",
      "6ebd2632-abf1-4bb9-8119-a2e57f303c6c",
      "en"
    );

    expect(result.intent).toBe("RECORD_WORK");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith("Gemini request failed; trying configured fallback providers.", {
      code: "AI_PROVIDER_UNAVAILABLE"
    });
    warn.mockRestore();
  });

  it("falls back to OpenRouter when Gemini returns invalid structured output", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-openrouter-key");
    sdkMock.generateContent.mockResolvedValueOnce({ text: "not json" });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(output) } }]
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await interpretWithGemini(
      "I worked for Ramesh today and earned 800 rupees.",
      "2c1e3e15-08cf-4e8c-afc8-ea917e7b0dc1",
      "en"
    );

    expect(result.intent).toBe("RECORD_WORK");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("maps provider quota failures clearly and rejects malformed model output", async () => {
    sdkMock.generateContent.mockRejectedValueOnce(Object.assign(new Error("quota"), { status: 429 }));
    await expect(interpretWithGemini(
      "Show my work history.",
      "da32cb44-bd1f-4847-bfaa-a60b0d90749b",
      "en"
    )).rejects.toMatchObject({ code: "AI_RATE_LIMITED", status: 429 });

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    sdkMock.generateContent.mockRejectedValueOnce(Object.assign(new Error("provider unavailable"), { status: 503 }));
    await expect(interpretWithGemini(
      "Show my work history.",
      "88fd4af6-2b47-42dc-9e83-fb75a1d6dc2a",
      "en"
    )).rejects.toMatchObject({ code: "AI_PROVIDER_UNAVAILABLE", status: 503 });
    expect(warn).toHaveBeenCalledWith("Gemini provider returned a server error.", { status: 503 });
    warn.mockRestore();

    sdkMock.generateContent.mockResolvedValueOnce({ text: "not json" });
    await expect(interpretWithGemini(
      "Show my work history.",
      "5df42e68-c701-4bd0-9c2c-183ae58da52f",
      "en"
    )).rejects.toBeInstanceOf(GeminiServiceError);
  });
});
