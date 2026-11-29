import { describe, expect, it } from "vitest";
import { getRecognitionFallbackLocale, getRecognitionLocale } from "../services/preferences";
import { getVoiceErrorMessageKey } from "../translations/voice";
import { resolveSpeechVoice } from "../voice/speech";

function speechVoice(lang: string): SpeechSynthesisVoice {
  return {
    default: false,
    lang,
    localService: true,
    name: `${lang} voice`,
    voiceURI: lang
  };
}

describe("voice language and error handling", () => {
  it("uses the requested regional speech recognition locales", () => {
    expect(getRecognitionLocale("te")).toBe("te-IN");
    expect(getRecognitionLocale("hi")).toBe("hi-IN");
    expect(getRecognitionLocale("en")).toBe("en-IN");
  });

  it("falls back to the base language when a regional recognition locale is unsupported", () => {
    expect(getRecognitionFallbackLocale("te-IN")).toBe("te");
    expect(getRecognitionFallbackLocale("hi-IN")).toBe("hi");
    expect(getRecognitionFallbackLocale("en-IN")).toBe("en");
    expect(getRecognitionFallbackLocale("te")).toBeNull();
  });

  it("prefers an exact regional speech voice and falls back within the language", () => {
    const english = speechVoice("en-IN");
    const genericTelugu = speechVoice("te");
    const regionalTelugu = speechVoice("te-IN");
    const genericHindi = speechVoice("hi");

    expect(resolveSpeechVoice([english, genericTelugu, regionalTelugu], "te-IN")).toBe(regionalTelugu);
    expect(resolveSpeechVoice([english, genericTelugu], "te-IN")).toBe(genericTelugu);
    expect(resolveSpeechVoice([english, genericHindi], "hi-IN")).toBe(genericHindi);
    expect(resolveSpeechVoice([english], "hi-IN")).toBeUndefined();
    expect(resolveSpeechVoice([genericTelugu], "te-IN")).toBe(genericTelugu);
    expect(resolveSpeechVoice([genericHindi], "hi-IN")).toBe(genericHindi);
  });

  it("maps browser recognition failures to actionable localized guidance keys", () => {
    expect(getVoiceErrorMessageKey("not-allowed")).toBe("permissionDenied");
    expect(getVoiceErrorMessageKey("no-speech")).toBe("noSpeech");
    expect(getVoiceErrorMessageKey("audio-capture")).toBe("noMicrophone");
    expect(getVoiceErrorMessageKey("network")).toBe("network");
    expect(getVoiceErrorMessageKey("language-not-supported")).toBe("languageUnavailable");
  });
});
