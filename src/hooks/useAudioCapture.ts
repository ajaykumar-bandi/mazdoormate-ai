import { useEffect, useRef, useState } from "react";

const MAX_RECORDING_BYTES = 3 * 1024 * 1024;
const MAX_RECORDING_MS = 30_000;
const preferredMimeTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];

export type AudioCaptureStatus = "idle" | "requesting" | "recording" | "ready" | "error";

export function useAudioCapture() {
  const [status, setStatus] = useState<AudioCaptureStatus>("idle");
  const [recordedAudio, setRecordedAudio] = useState<Blob | null>(null);
  const [message, setMessage] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const sizeRef = useRef(0);
  const tooLargeRef = useRef(false);
  const recordingErrorRef = useRef(false);
  const mountedRef = useRef(true);
  const captureGenerationRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      captureGenerationRef.current += 1;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.onerror = null;
      }
      if (recorder?.state === "recording") recorder.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatus("error");
      setMessage("Audio recording is not supported in this browser. Use speech input or manual entry instead.");
      return;
    }
    setMessage("");
    setRecordedAudio(null);
    setStatus("requesting");
    const generation = ++captureGenerationRef.current;
    chunksRef.current = [];
    sizeRef.current = 0;
    tooLargeRef.current = false;
    recordingErrorRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current || generation !== captureGenerationRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const mimeType = preferredMimeTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size === 0 || tooLargeRef.current) return;
        if (sizeRef.current + event.data.size > MAX_RECORDING_BYTES) {
          tooLargeRef.current = true;
          chunksRef.current = [];
          stopRecording();
          return;
        }
        chunksRef.current.push(event.data);
        sizeRef.current += event.data.size;
      };
      recorder.onerror = () => {
        recordingErrorRef.current = true;
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setStatus("error");
        setMessage("Audio recording stopped unexpectedly. Please try again.");
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (recordingErrorRef.current) return;
        if (tooLargeRef.current) {
          setStatus("error");
          setMessage("Recording reached the 3 MB limit. Please record a shorter note.");
          return;
        }
        const recording = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        if (recording.size === 0) {
          setStatus("error");
          setMessage("No audio was captured. Check microphone access and try again.");
          return;
        }
        setRecordedAudio(recording);
        setStatus("ready");
      };
      recorder.start(250);
      setStatus("recording");
      timerRef.current = window.setTimeout(stopRecording, MAX_RECORDING_MS);
    } catch (error) {
      if (!mountedRef.current || generation !== captureGenerationRef.current) return;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStatus("error");
      const name = error instanceof DOMException ? error.name : "";
      setMessage(name === "NotAllowedError"
        ? "Microphone access was denied. Allow microphone access in browser settings and try again."
        : name === "NotFoundError"
          ? "No microphone was found. Connect a microphone or use manual entry."
          : "Could not start audio recording. Check microphone access and try again.");
    }
  };

  const discardRecording = () => {
    captureGenerationRef.current += 1;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state === "recording") recorder.stop();
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    recorderRef.current = null;
    streamRef.current = null;
    chunksRef.current = [];
    sizeRef.current = 0;
    setRecordedAudio(null);
    setStatus("idle");
    setMessage("");
  };

  return { status, recordedAudio, message, startRecording, stopRecording, discardRecording };
}
