import { useCallback, useEffect, useRef, useState } from "react";
import type { AppLanguage } from "../services/preferences";
import { getRecognitionFallbackLocale, getRecognitionLocale } from "../services/preferences";
import { voiceCopy, getVoiceErrorMessageKey } from "../translations/voice";
import type { VoiceErrorKey } from "../translations/voice";
import {
  createSpeechUtterance,
  getSpeechRecognition,
  isSpeechSynthesisAvailable,
  resolveSpeechVoice,
  playCloudSpeech
} from "../voice/speech";
import type { SpeechRecognizer } from "../voice/speech";

export type VoiceAssistantState =
  | "Idle"
  | "Listening"
  | "Processing"
  | "Speaking"
  | "Awaiting Confirmation"
  | "Saving"
  | "Success"
  | "Error";

type StopReason = "user" | "speech" | "pause" | "language" | null;

export function useVoiceInput(onTranscript: (text: string) => void, language: AppLanguage = "en") {
  const [status, setStatus] = useState<VoiceAssistantState>("Idle");
  const [isStarting, setIsStarting] = useState(false);
  const [recognitionActive, setRecognitionActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [message, setMessage] = useState("");
  const [lastResponse, setLastResponse] = useState("");
  const [muted, setMuted] = useState(false);
  const [languageVoiceAvailable, setLanguageVoiceAvailable] = useState<boolean | null>(null);
  const recognitionRef = useRef<SpeechRecognizer | null>(null);
  const fallbackLocaleRef = useRef<string | null>(null);
  const fallbackAttemptedRef = useRef(false);
  const startListeningRef = useRef<(preserveTranscript?: boolean, recognitionLocale?: string) => void>(() => undefined);
  const cloudSpeechRef = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const errorSeenRef = useRef(false);
  const stopReasonRef = useRef<StopReason>(null);
  const stopWaiterRef = useRef<(() => void) | null>(null);
  const speakingRef = useRef(false);
  const mountedRef = useRef(false);
  const lastResponseRef = useRef("");
  const locale = getRecognitionLocale(language);
  const messages = voiceCopy[language];

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const clearStopWaiter = useCallback(() => {
    const resolve = stopWaiterRef.current;
    stopWaiterRef.current = null;
    resolve?.();
  }, []);

  const stopRecognition = useCallback((reason: Exclude<StopReason, null>) => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    stopReasonRef.current = reason;
    try {
      recognition.stop();
    } catch {
      try {
        recognition.abort();
      } catch {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
          if (mountedRef.current) {
            setRecognitionActive(false);
            setIsStarting(false);
            setMessage(messages.errors.interrupted);
            setStatus("Error");
          }
          clearStopWaiter();
        }
      }
    }
  }, [clearStopWaiter, messages]);

  const stopListening = useCallback(() => {
    stopRecognition("user");
  }, [stopRecognition]);

  const pauseListening = useCallback(() => {
    if (!recognitionRef.current) return;
    setPaused(true);
    stopRecognition("pause");
  }, [stopRecognition]);

  const startListening = useCallback((preserveTranscript = false, recognitionLocale = locale) => {
    if (recognitionRef.current || speakingRef.current) return;
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setMessage(messages.errors.unsupported);
      setStatus("Error");
      return;
    }

    setIsStarting(true);
    setPaused(false);
    setMessage("");
    setInterimTranscript("");
    interimTranscriptRef.current = "";
    if (!preserveTranscript) {
      finalTranscriptRef.current = "";
      fallbackAttemptedRef.current = false;
      fallbackLocaleRef.current = null;
    }
    errorSeenRef.current = false;
    stopReasonRef.current = null;

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    setRecognitionActive(true);
    recognition.lang = recognitionLocale;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
      if (!mountedRef.current) return;
      setIsStarting(false);
      setStatus("Listening");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript?.trim();
        if (!transcript) continue;
        if (result.isFinal) {
          finalTranscriptRef.current = [finalTranscriptRef.current, transcript].filter(Boolean).join(" ").trim();
        } else {
          interim = [interim, transcript].filter(Boolean).join(" ");
        }
      }
      interimTranscriptRef.current = interim;
      setInterimTranscript(interim);
    };

    recognition.onerror = (event) => {
      if (stopReasonRef.current && event.error === "aborted") return;
      const fallbackLocale = event.error === "language-not-supported"
        ? getRecognitionFallbackLocale(recognition.lang)
        : null;
      if (fallbackLocale && !fallbackAttemptedRef.current) {
        fallbackAttemptedRef.current = true;
        fallbackLocaleRef.current = fallbackLocale;
        return;
      }
      errorSeenRef.current = true;
      if (!mountedRef.current) return;
      setIsStarting(false);
      setMessage(messages.errors[getVoiceErrorMessageKey(event.error)] ?? messages.errors.startFailed);
      setStatus("Error");
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      const reason = stopReasonRef.current;
      stopReasonRef.current = null;
      const finalTranscript = finalTranscriptRef.current.trim();
      const partialTranscript = interimTranscriptRef.current.trim();
      const fallbackLocale = fallbackLocaleRef.current;
      fallbackLocaleRef.current = null;

      if (fallbackLocale && !finalTranscript && reason !== "user" && reason !== "pause" && reason !== "language") {
        if (mountedRef.current) {
          setRecognitionActive(false);
          setIsStarting(false);
          setInterimTranscript("");
          setMessage("");
          setStatus("Idle");
          window.setTimeout(() => {
            if (mountedRef.current) startListeningRef.current(true, fallbackLocale);
          }, 0);
        }
        clearStopWaiter();
        return;
      }

      if (mountedRef.current) {
        setRecognitionActive(false);
        setIsStarting(false);
        if (reason === "pause") {
          setPaused(true);
          setInterimTranscript("");
          setStatus("Idle");
        } else if (!speakingRef.current && reason !== "speech") {
          if (finalTranscript) {
            onTranscriptRef.current(finalTranscript);
            if (!errorSeenRef.current) setStatus("Awaiting Confirmation");
          } else if (reason === "language") {
            setInterimTranscript("");
            setStatus("Idle");
          } else if (!errorSeenRef.current) {
            setMessage(partialTranscript ? messages.errors.incompleteSpeech : messages.errors.noSpeech);
            setStatus("Error");
          }
        }
      }

      clearStopWaiter();
    };

    try {
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      setRecognitionActive(false);
      setIsStarting(false);
      const errorName = error instanceof DOMException ? error.name : "";
      const errorKey: VoiceErrorKey = errorName === "NotAllowedError"
        ? "permissionDenied"
        : errorName === "NotFoundError"
          ? "noMicrophone"
          : "startFailed";
      setMessage(messages.errors[errorKey]);
      setStatus("Error");
    }
  }, [locale, messages]);
  startListeningRef.current = startListening;

  const resumeListening = useCallback(() => {
    if (!paused) return;
    startListening(true);
  }, [paused, startListening]);

  const speak = useCallback(async (text: string) => {
    const response = text.trim();
    if (!response) return;
    lastResponseRef.current = response;
    setLastResponse(response);
    setMessage("");
    if (muted) {
      setStatus("Awaiting Confirmation");
      return;
    }

    const setup = createSpeechUtterance(response, locale);
    cloudSpeechRef.current?.abort();
    cloudSpeechRef.current = null;
    const cloudController = setup?.languageVoiceAvailable ? null : new AbortController();
    if (cloudController) cloudSpeechRef.current = cloudController;
    const previousUtterance = utteranceRef.current;
    if (previousUtterance) {
      previousUtterance.onstart = null;
      previousUtterance.onend = null;
      previousUtterance.onerror = null;
    }
    utteranceRef.current = null;
    if (isSpeechSynthesisAvailable()) window.speechSynthesis.cancel();
    if (recognitionRef.current) {
      await new Promise<void>((resolve) => {
        stopWaiterRef.current = resolve;
        stopRecognition("speech");
      });
    }
    if (!mountedRef.current || cloudController?.signal.aborted) return;

    if (!setup?.languageVoiceAvailable) {
      if (!cloudController) {
        setMessage(messages.errors.speechFailed);
        setStatus("Awaiting Confirmation");
        return;
      }
      setLanguageVoiceAvailable(false);
      setPaused(false);
      speakingRef.current = true;
      setStatus("Speaking");
      try {
        await playCloudSpeech(response, language, cloudController.signal);
        if (mountedRef.current && !cloudController.signal.aborted) setStatus("Awaiting Confirmation");
      } catch {
        if (mountedRef.current && !cloudController.signal.aborted) {
          setMessage(messages.errors.speechFailed);
          setStatus("Awaiting Confirmation");
        }
      } finally {
        if (cloudSpeechRef.current === cloudController) {
          speakingRef.current = false;
          cloudSpeechRef.current = null;
        }
      }
      return;
    }

    setLanguageVoiceAvailable(setup.languageVoiceAvailable);
    setPaused(false);
    speakingRef.current = true;
    setStatus("Speaking");
    utteranceRef.current = setup.utterance;
    setup.utterance.onstart = () => {
      if (mountedRef.current) setStatus("Speaking");
    };
    setup.utterance.onend = () => {
      speakingRef.current = false;
      utteranceRef.current = null;
      if (mountedRef.current) setStatus("Awaiting Confirmation");
    };
    setup.utterance.onerror = (event) => {
      speakingRef.current = false;
      utteranceRef.current = null;
      if (!mountedRef.current || event.error === "canceled" || event.error === "interrupted") return;
      setMessage(messages.errors.speechFailed);
      setStatus("Awaiting Confirmation");
    };
    window.speechSynthesis.speak(setup.utterance);
  }, [locale, language, messages, muted, stopRecognition]);

  const cancelSpeech = useCallback(() => {
    cloudSpeechRef.current?.abort();
    cloudSpeechRef.current = null;
    const utterance = utteranceRef.current;
    if (utterance) {
      utterance.onstart = null;
      utterance.onend = null;
      utterance.onerror = null;
    }
    utteranceRef.current = null;
    speakingRef.current = false;
    if (isSpeechSynthesisAvailable()) window.speechSynthesis.cancel();
    setStatus(lastResponseRef.current ? "Awaiting Confirmation" : "Idle");
  }, []);

  const replayLastResponse = useCallback(() => {
    if (lastResponseRef.current) void speak(lastResponseRef.current);
  }, [speak]);

  const toggleMuted = useCallback(() => {
    setMuted((currentlyMuted) => {
      const nextMuted = !currentlyMuted;
      if (nextMuted) cancelSpeech();
      return nextMuted;
    });
  }, [cancelSpeech]);

  const clearMessage = useCallback(() => {
    setMessage("");
    if (status === "Error") setStatus("Idle");
  }, [status]);

  useEffect(() => {
    mountedRef.current = true;
    const synthesisAvailable = isSpeechSynthesisAvailable();
    const updateVoiceAvailability = () => {
      if (!synthesisAvailable) return;
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        setLanguageVoiceAvailable(Boolean(resolveSpeechVoice(voices, locale)));
      }
    };
    if (!synthesisAvailable) {
      setLanguageVoiceAvailable(false);
    } else {
      setLanguageVoiceAvailable(null);
      updateVoiceAvailability();
      window.speechSynthesis.addEventListener("voiceschanged", updateVoiceAvailability);
    }

    return () => {
      mountedRef.current = false;
      cloudSpeechRef.current?.abort();
      cloudSpeechRef.current = null;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      if (recognition) {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
          recognition.abort();
        } catch {
          recognition.stop();
        }
      }
      clearStopWaiter();
      const utterance = utteranceRef.current;
      if (utterance) {
        utterance.onstart = null;
        utterance.onend = null;
        utterance.onerror = null;
      }
      utteranceRef.current = null;
      speakingRef.current = false;
      if (synthesisAvailable) {
        window.speechSynthesis.removeEventListener("voiceschanged", updateVoiceAvailability);
        window.speechSynthesis.cancel();
      }
    };
  }, [clearStopWaiter, locale]);

  useEffect(() => {
    cloudSpeechRef.current?.abort();
    cloudSpeechRef.current = null;
    if (recognitionRef.current) stopRecognition("language");
    if (isSpeechSynthesisAvailable()) window.speechSynthesis.cancel();
    speakingRef.current = false;
    utteranceRef.current = null;
    setStatus("Idle");
    setPaused(false);
    setInterimTranscript("");
  }, [language, stopRecognition]);

  return {
    status,
    isStarting,
    recognitionActive,
    paused,
    listening: status === "Listening",
    interimTranscript,
    message,
    lastResponse,
    muted,
    languageVoiceAvailable,
    speechSynthesisAvailable: isSpeechSynthesisAvailable(),
    startListening,
    pauseListening,
    resumeListening,
    stopListening,
    speak,
    cancelSpeech,
    replayLastResponse,
    toggleMuted,
    setAssistantStatus: setStatus,
    clearMessage
  };
}
