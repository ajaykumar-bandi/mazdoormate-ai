import { GeminiServiceError } from "./gemini";

type GeminiSpeechResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        inlineData?: {
          data?: string;
          mimeType?: string;
        };
      }>;
    };
  }>;
};

function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  if (pcm.length === 0 || pcm.length % 2 !== 0) {
    throw new GeminiServiceError("TTS_INVALID_AUDIO", 502, "The speech provider returned invalid audio.");
  }

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(pcm.length + 36, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export async function generateSpeech(text: string, language: string): Promise<Buffer> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new GeminiServiceError("AI_NOT_CONFIGURED", 503, "Configure GEMINI_API_KEY to enable online speech.");
  }

  const model = process.env.GEMINI_TTS_MODEL?.trim() || "gemini-2.5-flash-preview-tts";
  const languageName = language === "te" ? "Telugu" : language === "hi" ? "Hindi" : "English";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(30_000),
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Read the following text verbatim in ${languageName}, naturally and clearly:\n${text}`
          }]
        }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" }
            }
          }
        }
      })
    }
  );

  if (!response.ok) {
    throw new GeminiServiceError(
      response.status === 429 ? "AI_RATE_LIMITED" : "TTS_PROVIDER_ERROR",
      response.status === 429 ? 429 : 502,
      `The speech provider returned HTTP ${response.status}.`
    );
  }

  const payload = await response.json() as GeminiSpeechResponse;
  const audio = payload.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
  if (!audio?.data) {
    throw new GeminiServiceError("TTS_EMPTY", 502, "The speech provider returned no audio.");
  }

  const audioBytes = Buffer.from(audio.data, "base64");
  if (audio.mimeType?.toLowerCase().includes("wav")) return audioBytes;

  const mimeType = audio.mimeType?.toLowerCase() ?? "";
  if (!mimeType.includes("audio/l16") && !mimeType.includes("audio/pcm")) {
    throw new GeminiServiceError("TTS_UNSUPPORTED_AUDIO", 502, "The speech provider returned an unsupported audio format.");
  }
  const sampleRate = Number(mimeType.match(/rate=(\d+)/)?.[1] ?? 24_000);
  return pcmToWav(audioBytes, sampleRate);
}
