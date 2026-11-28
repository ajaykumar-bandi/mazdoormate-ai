export type SpeechRecognitionResultItem = {
  transcript: string;
};

export type SpeechRecognitionResult = ArrayLike<SpeechRecognitionResultItem> & {
  isFinal: boolean;
};

export type SpeechRecognitionEvent = {
  results: ArrayLike<SpeechRecognitionResult>;
  resultIndex: number;
};

export type SpeechRecognitionErrorEvent = {
  error: string;
};

export type SpeechRecognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export type SpeechRecognizerConstructor = new () => SpeechRecognizer;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognizerConstructor;
  webkitSpeechRecognition?: SpeechRecognizerConstructor;
};

export type SpeechUtteranceSetup = {
  utterance: SpeechSynthesisUtterance;
  languageVoiceAvailable: boolean;
};

function normalizeLocale(locale: string): string {
  return locale.toLowerCase().replace(/_/g, "-");
}

export function getSpeechRecognition(): SpeechRecognizerConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  const browser = window as SpeechWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function isSpeechSynthesisAvailable(): boolean {
  return typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined";
}

export function resolveSpeechVoice(
  voices: readonly SpeechSynthesisVoice[],
  locale: string
): SpeechSynthesisVoice | undefined {
  const normalizedLocale = normalizeLocale(locale);
  const exactMatch = voices.find((voice) => normalizeLocale(voice.lang) === normalizedLocale);
  if (exactMatch) return exactMatch;

  const language = normalizedLocale.split("-")[0];
  return voices.find((voice) => normalizeLocale(voice.lang).split("-")[0] === language);
}

export function createSpeechUtterance(text: string, locale: string): SpeechUtteranceSetup | null {
  if (!isSpeechSynthesisAvailable()) return null;

  const voices = window.speechSynthesis.getVoices();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  const voice = resolveSpeechVoice(voices, locale);
  if (voice) utterance.voice = voice;

  return {
    utterance,
    languageVoiceAvailable: Boolean(voice)
  };
}
