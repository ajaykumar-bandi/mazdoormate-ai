import { getActiveWorkerId } from "./activeWorker";

export type AppLanguage = "en" | "hi" | "te";

export type WorkerPreferences = {
  name: string;
  language: AppLanguage;
  voiceInputEnabled: boolean;
  theme: "light" | "dark";
};

const legacyStorageKey = "mazdoormate.preferences";
const storageKey = () => `mazdoormate.preferences.${encodeURIComponent(getActiveWorkerId())}`;
const defaults: WorkerPreferences = {
  name: "",
  language: "en",
  voiceInputEnabled: true,
  theme: "light"
};

export function getPreferences(): WorkerPreferences {
  try {
    const key = storageKey();
    const saved = localStorage.getItem(key) ??
      (getActiveWorkerId() === "local-worker" ? localStorage.getItem(legacyStorageKey) : null);
    if (!saved) return defaults;
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed !== "object" || parsed === null) return defaults;
    const value = parsed as Partial<WorkerPreferences>;
    const preferences: WorkerPreferences = {
      name: typeof value.name === "string" ? value.name : "",
      language: value.language === "hi" || value.language === "te" ? value.language : "en",
      voiceInputEnabled: typeof value.voiceInputEnabled === "boolean" ? value.voiceInputEnabled : true,
      theme: value.theme === "dark" ? "dark" : "light"
    };
    if (!localStorage.getItem(key) && saved) localStorage.setItem(key, JSON.stringify(preferences));
    return preferences;
  } catch {
    return defaults;
  }
}

export function savePreferences(preferences: WorkerPreferences): void {
  localStorage.setItem(storageKey(), JSON.stringify(preferences));
  window.dispatchEvent(new Event("mazdoormate:preferences"));
}

export function removePreferences(): void {
  localStorage.removeItem(storageKey());
  if (getActiveWorkerId() === "local-worker") localStorage.removeItem(legacyStorageKey);
  window.dispatchEvent(new Event("mazdoormate:preferences"));
}

export function getRecognitionLocale(language: AppLanguage): string {
  if (language === "hi") return "hi-IN";
  if (language === "te") return "te-IN";
  return "en-IN";
}

export function getRecognitionFallbackLocale(locale: string): string | null {
  const separator = locale.indexOf("-");
  return separator > 0 ? locale.slice(0, separator) : null;
}

export const languageNames: Record<AppLanguage, string> = {
  en: "English",
  hi: "हिन्दी",
  te: "తెలుగు"
};
