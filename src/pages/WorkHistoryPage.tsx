import type { FormEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BriefcaseBusiness, CalendarDays, Check, Clock3, Edit3, LoaderCircle, Mic, Plus, Search, Trash2, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { filterWorkEntries, formatPaise, parseRupeesToPaise, type WorkPeriod } from "../financial/wages";
import { confirmFinancialChange } from "../services/financialConfirmation";
import { createSubmissionId, createWorkRecord, deleteWorkRecord, getWorkEntries, recordPayment, updateWorkRecord, type WorkRecordInput } from "../services/workEntries";
import { usePreferences } from "../hooks/usePreferences";
import { pageText } from "../translations/pages";
import { useVoiceInput } from "../hooks/useVoiceInput";
import { interpretWorkNote } from "../ai/gemini";
import { parseSpokenDate } from "../services/spokenDate";
import { isExplicitNoAmount, isOptionalSkip } from "../services/voiceAnswers";
import type { WorkEntry } from "../types/work";
import { conversationEntitiesSchema, type ConversationEntities, type SupportedLanguage } from "../../server/ai/schema";
import {
  clearPendingVoiceWorkDraft,
  readPendingVoiceWorkDraft,
  savePendingVoiceWorkDraft
} from "../services/pendingVoiceWorkDraft";
import {
  clearPendingVoiceTransaction,
  readPendingVoiceTransaction,
  savePendingVoiceTransaction
} from "../services/pendingVoiceTransaction";
import {
  getMissingWorkVoiceFields as missingVoiceFields,
  getWorkVoiceFieldStatuses,
  isRequiredVoiceField,
  workVoiceFieldOrder,
  type VoiceFormField,
  type WorkVoiceFormValues
} from "../services/workVoiceSlots";

type WorkForm = WorkVoiceFormValues;

function todayString(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function emptyForm(): WorkForm {
  return {
    contractorName: "",
    contractorPhone: "",
    workCategory: "",
    workDescription: "",
    workplace: "",
    workDate: todayString(),
    workingHours: "",
    daysWorked: "",
    agreedWage: "",
    totalEarnings: "",
    initialPayment: "",
    initialPaymentDate: todayString(),
    initialAdvance: "",
    initialAdvanceDate: todayString(),
    paymentDueDate: "",
    skills: "",
    notes: ""
  };
}

function formFromVoiceEntities(entities: ConversationEntities): WorkForm {
  return {
    ...emptyForm(),
    contractorName: entities.contractorName ?? "",
    contractorPhone: entities.contractorPhone ?? "",
    workCategory: entities.workCategory ?? "",
    workDescription: entities.workDescription ?? "",
    workplace: entities.workplace ?? "",
    workDate: entities.workDate ?? "",
    workingHours: entities.workingHours ?? "",
    daysWorked: entities.daysWorked?.toString() ?? "",
    agreedWage: entities.agreedWageRupees && entities.agreedWageRupees > 0
      ? String(entities.agreedWageRupees)
      : "",
    totalEarnings: entities.totalEarningsRupees && entities.totalEarningsRupees > 0
      ? String(entities.totalEarningsRupees)
      : "",
    initialPayment: entities.paymentAmountRupees !== null
      ? String(entities.paymentAmountRupees)
      : "",
    initialPaymentDate: entities.paymentDate ?? "",
    initialAdvance: entities.advanceAmountRupees !== null
      ? String(entities.advanceAmountRupees)
      : "",
    initialAdvanceDate: entities.advanceDate ?? "",
    paymentDueDate: entities.paymentDueDate ?? "",
    skills: entities.skills?.join(", ") ?? "",
    notes: entities.notes ?? ""
  };
}

function numberValue(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function entitiesFromForm(form: WorkForm, language: SupportedLanguage): ConversationEntities {
  const paymentAmount = numberValue(form.initialPayment);
  const advanceAmount = numberValue(form.initialAdvance);
  const dailyWage = numberValue(form.agreedWage);
  const totalEarnings = numberValue(form.totalEarnings);
  return {
    contractorName: form.contractorName.trim() || null,
    contractorPhone: form.contractorPhone.trim() || null,
    workDate: form.workDate || null,
    workCategory: form.workCategory.trim() || null,
    workDescription: form.workDescription.trim() || null,
    workplace: form.workplace.trim() || null,
    paymentDate: paymentAmount !== null && paymentAmount > 0 ? form.initialPaymentDate || null : null,
    advanceDate: advanceAmount !== null && advanceAmount > 0 ? form.initialAdvanceDate || null : null,
    workingHours: form.workingHours === "" ? null : form.workingHours,
    daysWorked: form.daysWorked.trim() ? Number(form.daysWorked) || null : null,
    agreedWageRupees: dailyWage,
    totalEarningsRupees: totalEarnings,
    paymentAmountRupees: paymentAmount,
    advanceAmountRupees: advanceAmount,
    paymentDueDate: form.paymentDueDate || null,
    skills: form.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
    notes: form.notes.trim() || null,
    recordReference: null,
    language
  };
}

function applyVoiceEntities(form: WorkForm, entities: ConversationEntities): WorkForm {
  return {
    ...form,
    contractorName: entities.contractorName ?? form.contractorName,
    contractorPhone: entities.contractorPhone ?? form.contractorPhone,
    workDate: entities.workDate ?? form.workDate,
    workCategory: entities.workCategory ?? form.workCategory,
    workDescription: entities.workDescription ?? form.workDescription,
    workplace: entities.workplace ?? form.workplace,
    workingHours: entities.workingHours ?? form.workingHours,
    daysWorked: entities.daysWorked?.toString() ?? form.daysWorked,
    agreedWage: entities.agreedWageRupees !== null
      ? String(entities.agreedWageRupees)
      : entities.totalEarningsRupees !== null ? "" : form.agreedWage,
    totalEarnings: entities.totalEarningsRupees !== null
      ? String(entities.totalEarningsRupees)
      : entities.agreedWageRupees !== null ? "" : form.totalEarnings,
    initialPayment: entities.paymentAmountRupees !== null ? String(entities.paymentAmountRupees) : form.initialPayment,
    initialPaymentDate: entities.paymentDate ?? form.initialPaymentDate,
    initialAdvance: entities.advanceAmountRupees !== null ? String(entities.advanceAmountRupees) : form.initialAdvance,
    initialAdvanceDate: entities.advanceDate ?? form.initialAdvanceDate,
    paymentDueDate: entities.paymentDueDate ?? form.paymentDueDate,
    skills: entities.skills?.join(", ") ?? form.skills,
    notes: entities.notes ?? form.notes
  };
}

function applySpokenDate(form: WorkForm, field: VoiceFormField, date: string): WorkForm {
  switch (field) {
    case "workDate": return { ...form, workDate: date };
    case "initialPaymentDate": return { ...form, initialPaymentDate: date };
    case "initialAdvanceDate": return { ...form, initialAdvanceDate: date };
    case "paymentDueDate": return { ...form, paymentDueDate: date };
    default: return form;
  }
}

function voiceQuestion(field: VoiceFormField, language: SupportedLanguage): string {
  const en: Record<VoiceFormField, string> = {
    contractorName: "Who was the contractor?",
    workDate: "What date did you work?",
    workCategory: "What kind of work did you do?",
    workplace: "Where was the work site?",
    workingHours: "How many hours did you work per day?",
    daysWorked: "How many days did you work?",
    wage: "What was your agreed daily wage or total earnings?",
    workDescription: "Describe the work you did.",
    initialPayment: "How much payment did you receive? Say 0 if you received none.",
    initialPaymentDate: "What date did you receive the payment?",
    initialAdvance: "How much advance did you receive? Say 0 if you received none.",
    initialAdvanceDate: "What date did you receive the advance?",
    paymentDueDate: "What date is payment due?",
    contractorPhone: "What is the contractor’s phone number? Say “Skip” if you do not know.",
    skills: "Which skills should I add? Say “Skip” if none.",
    notes: "Would you like to add a voice note? Say “Skip” if not."
  };
  const hi: Record<VoiceFormField, string> = {
    contractorName: "ठेकेदार का नाम क्या है?",
    workDate: "आपने किस तारीख को काम किया?",
    workCategory: "आपने किस तरह का काम किया?",
    workplace: "काम की जगह कहां थी?",
    workingHours: "आपने प्रतिदिन कितने घंटे काम किया?",
    daysWorked: "आपने कितने दिन काम किया?",
    wage: "तय दैनिक मज़दूरी या कुल कमाई कितनी थी?",
    workDescription: "आपने क्या काम किया? उसका विवरण बताएं।",
    initialPayment: "आपको कितना भुगतान मिला? कुछ नहीं मिला तो 0 कहें।",
    initialPaymentDate: "भुगतान किस तारीख को मिला?",
    initialAdvance: "आपको कितना एडवांस मिला? कुछ नहीं मिला तो 0 कहें।",
    initialAdvanceDate: "एडवांस किस तारीख को मिला?",
    paymentDueDate: "भुगतान किस तारीख तक मिलना है?",
    contractorPhone: "ठेकेदार का फ़ोन नंबर क्या है? पता न हो तो “छोड़ें” कहें।",
    skills: "कौन-से कौशल जोड़ूं? नहीं हो तो “छोड़ें” कहें।",
    notes: "क्या वॉइस नोट जोड़ना है? नहीं तो “छोड़ें” कहें।"
  };
  const te: Record<VoiceFormField, string> = {
    contractorName: "కాంట్రాక్టర్ పేరు ఏమిటి?",
    workDate: "మీరు ఏ తేదీన పని చేశారు?",
    workCategory: "మీరు ఏ రకమైన పని చేశారు?",
    workplace: "పని స్థలం ఎక్కడ?",
    workingHours: "రోజుకు ఎన్ని గంటలు పని చేశారు?",
    daysWorked: "ఎన్ని రోజులు పని చేశారు?",
    wage: "అంగీకరించిన రోజువారీ కూలి లేదా మొత్తం సంపాదన ఎంత?",
    workDescription: "మీరు చేసిన పనిని వివరించండి.",
    initialPayment: "ఎంత చెల్లింపు అందింది? ఏదీ అందకపోతే 0 చెప్పండి.",
    initialPaymentDate: "చెల్లింపు ఏ తేదీన అందింది?",
    initialAdvance: "ఎంత అడ్వాన్స్ అందింది? ఏదీ అందకపోతే 0 చెప్పండి.",
    initialAdvanceDate: "అడ్వాన్స్ ఏ తేదీన అందింది?",
    paymentDueDate: "చెల్లింపు ఏ తేదీకి రావాలి?",
    contractorPhone: "కాంట్రాక్టర్ ఫోన్ నంబర్ ఏమిటి? తెలియకపోతే “స్కిప్” అని చెప్పండి.",
    skills: "ఏ నైపుణ్యాలు జోడించాలి? లేకపోతే “స్కిప్” అని చెప్పండి.",
    notes: "వాయిస్ నోట్ జోడించాలా? వద్దంటే “స్కిప్” అని చెప్పండి."
  };
  return (language === "hi" ? hi : language === "te" ? te : en)[field];
}

function voiceAnswerHint(field: VoiceFormField, language: SupportedLanguage): string {
  const en: Record<VoiceFormField, string> = {
    contractorName: "Try saying: “My contractor is Ravi.”",
    workDate: "Try saying: “I worked on 12 Dec 2026” or “I worked yesterday.”",
    workCategory: "Try saying: “I did construction work.”",
    workplace: "Try saying: “I worked near the bus stand.”",
    workingHours: "Try saying: “I worked 8 hours per day.”",
    daysWorked: "Try saying: “I worked for 6 days.”",
    wage: "Try saying: “My daily wage was ₹800” or “I earned ₹4,800 total.”",
    workDescription: "Try saying: “I laid bricks and mixed cement.”",
    initialPayment: "Try saying: “I received ₹2,000 as payment,” or say “0” if none.",
    initialPaymentDate: "Try saying: “I received the payment on 12 Dec 2026.”",
    initialAdvance: "Try saying: “I received ₹200 as an advance,” or say “0” if none.",
    initialAdvanceDate: "Try saying: “I received the advance on 12 Dec 2026.”",
    paymentDueDate: "Try saying: “My payment is due on 12 Dec 2026.”",
    contractorPhone: "Try saying: “My contractor’s number is 9876543210,” or say “skip.”",
    skills: "Try saying: “I can do masonry and painting,” or say “skip.”",
    notes: "Try saying: “Add this note: I can work weekends,” or say “skip.”"
  };
  const hi: Record<VoiceFormField, string> = {
    contractorName: "ऐसे कहें: “मेरे ठेकेदार रवि हैं।”",
    workDate: "ऐसे कहें: “मैंने 12 दिसंबर 2026 को काम किया” या “मैंने कल काम किया।”",
    workCategory: "ऐसे कहें: “मैंने निर्माण का काम किया।”",
    workplace: "ऐसे कहें: “मैंने बस अड्डे के पास काम किया।”",
    workingHours: "ऐसे कहें: “मैंने रोज़ 8 घंटे काम किया।”",
    daysWorked: "ऐसे कहें: “मैंने 6 दिन काम किया।”",
    wage: "ऐसे कहें: “मेरी रोज़ की मज़दूरी ₹800 थी” या “मेरी कुल कमाई ₹4,800 हुई।”",
    workDescription: "ऐसे कहें: “मैंने ईंटें लगाईं और सीमेंट मिलाया।”",
    initialPayment: "ऐसे कहें: “मुझे ₹2,000 भुगतान मिला”; कुछ नहीं मिला तो “0” कहें।",
    initialPaymentDate: "ऐसे कहें: “मुझे 12 दिसंबर 2026 को भुगतान मिला।”",
    initialAdvance: "ऐसे कहें: “मुझे ₹200 एडवांस मिला”; कुछ नहीं मिला तो “0” कहें।",
    initialAdvanceDate: "ऐसे कहें: “मुझे 12 दिसंबर 2026 को एडवांस मिला।”",
    paymentDueDate: "ऐसे कहें: “मुझे 12 दिसंबर 2026 तक भुगतान मिलना है।”",
    contractorPhone: "ऐसे कहें: “ठेकेदार का नंबर 9876543210 है”; पता न हो तो “छोड़ें” कहें।",
    skills: "ऐसे कहें: “मुझे राजमिस्त्री और पेंटिंग का काम आता है”; नहीं जोड़ना हो तो “छोड़ें” कहें।",
    notes: "ऐसे कहें: “मेरा नोट है, मैं सप्ताहांत में काम कर सकता हूँ”; नोट नहीं जोड़ना हो तो “छोड़ें” कहें।"
  };
  const te: Record<VoiceFormField, string> = {
    contractorName: "ఇలా చెప్పండి: “నా కాంట్రాక్టర్ రవి.”",
    workDate: "ఇలా చెప్పండి: “నేను 12 డిసెంబర్ 2026న పని చేశాను” లేదా “నేను నిన్న పని చేశాను.”",
    workCategory: "ఇలా చెప్పండి: “నేను నిర్మాణ పనులు చేశాను.”",
    workplace: "ఇలా చెప్పండి: “నేను బస్ స్టాండ్ దగ్గర పని చేశాను.”",
    workingHours: "ఇలా చెప్పండి: “నేను రోజుకు 8 గంటలు పని చేశాను.”",
    daysWorked: "ఇలా చెప్పండి: “నేను 6 రోజులు పని చేశాను.”",
    wage: "ఇలా చెప్పండి: “నా రోజువారీ కూలి ₹800” లేదా “నా మొత్తం సంపాదన ₹4,800.”",
    workDescription: "ఇలా చెప్పండి: “నేను ఇటుకలు పేర్చి సిమెంట్ కలిపాను.”",
    initialPayment: "ఇలా చెప్పండి: “నాకు ₹2,000 చెల్లింపు వచ్చింది”; ఏదీ రాకపోతే “0” చెప్పండి.",
    initialPaymentDate: "ఇలా చెప్పండి: “నాకు 12 డిసెంబర్ 2026న చెల్లింపు వచ్చింది.”",
    initialAdvance: "ఇలా చెప్పండి: “నాకు ₹200 అడ్వాన్స్ వచ్చింది”; ఏదీ రాకపోతే “0” చెప్పండి.",
    initialAdvanceDate: "ఇలా చెప్పండి: “నాకు 12 డిసెంబర్ 2026న అడ్వాన్స్ వచ్చింది.”",
    paymentDueDate: "ఇలా చెప్పండి: “నాకు 12 డిసెంబర్ 2026న చెల్లింపు రావాలి.”",
    contractorPhone: "ఇలా చెప్పండి: “కాంట్రాక్టర్ నంబర్ 9876543210”; తెలియకపోతే “వదిలేయండి” అని చెప్పండి.",
    skills: "ఇలా చెప్పండి: “నాకు మేస్త్రీ పని, పెయింటింగ్ వచ్చు”; జోడించకూడదంటే “వదిలేయండి” అని చెప్పండి.",
    notes: "ఇలా చెప్పండి: “గమనికగా, నేను వారాంతాల్లో పని చేయగలను”; జోడించకూడదంటే “వదిలేయండి” అని చెప్పండి."
  };
  return (language === "hi" ? hi : language === "te" ? te : en)[field];
}

function voiceFieldLabel(field: VoiceFormField, text: typeof pageText.en): string {
  const labels: Record<VoiceFormField, string> = {
    contractorName: text.contractor,
    workDate: text.workDate,
    workCategory: text.workType,
    workplace: text.workplace,
    workingHours: text.hours,
    daysWorked: text.daysWorked,
    wage: `${text.wage} / ${text.recordedTotal}`,
    workDescription: text.workDescription,
    initialPayment: text.initialPayment,
    initialPaymentDate: text.paymentReceivedDate,
    initialAdvance: text.advanceReceived,
    initialAdvanceDate: text.advanceDate,
    paymentDueDate: text.dueDate,
    contractorPhone: text.phone,
    skills: text.skills,
    notes: text.voiceNote
  };
  return labels[field];
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

export function WorkHistoryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const text = pageText[preferences.language];
  const locale = preferences.language === "hi" ? "hi-IN" : preferences.language === "te" ? "te-IN" : "en-IN";
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<WorkForm>(emptyForm);
  const [submissionId, setSubmissionId] = useState(createSubmissionId);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [period, setPeriod] = useState<WorkPeriod>("all");
  const [payingRecordId, setPayingRecordId] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayString);
  const [paymentSubmissionId, setPaymentSubmissionId] = useState(createSubmissionId);
  const [voicePaymentActive, setVoicePaymentActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const handledVoiceDraftId = useRef<string | null>(null);
  const voiceFormRef = useRef<HTMLFormElement | null>(null);
  const [voiceDraftActive, setVoiceDraftActive] = useState(false);
  const [voiceEntities, setVoiceEntities] = useState<ConversationEntities | null>(null);
  const [voiceConversationId, setVoiceConversationId] = useState<string | null>(null);
  const [skippedFields, setSkippedFields] = useState<string[]>([]);
  const [voiceAnswer, setVoiceAnswer] = useState("");
  const [voiceAssistantReply, setVoiceAssistantReply] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceSavePromptOpen, setVoiceSavePromptOpen] = useState(false);
  const confirmedVoiceSaveRef = useRef(false);
  const promptedVoiceSaveIdRef = useRef<string | null>(null);
  const voiceSaveDialogRef = useRef<HTMLElement | null>(null);
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);
  const voiceAnswerHandler = useRef<(transcript: string) => void>(() => undefined);
  const formVoice = useVoiceInput((transcript) => {
    setVoiceAnswer(transcript);
    voiceAnswerHandler.current(transcript);
  }, preferences.language);
  const missingFields = missingVoiceFields(form, skippedFields);
  const voiceFieldStatuses = getWorkVoiceFieldStatuses(form, skippedFields);
  const fieldValueStatus = (field: VoiceFormField) => voiceFieldStatuses[field];
  const nextVoiceField = missingFields[0] ?? null;
  const voiceFlowComplete = voiceDraftActive && missingFields.length === 0;

  useEffect(() => {
    const question = nextVoiceField ? voiceQuestion(nextVoiceField, preferences.language) : "";
    if (!showForm || !voiceDraftActive || !preferences.voiceInputEnabled || voiceBusy ||
      !question || !voiceAssistantReply.includes(question) ||
      formVoice.status !== "Awaiting Confirmation" || formVoice.recognitionActive || formVoice.isStarting) return;
    formVoice.startListening();
  }, [
    formVoice.isStarting,
    formVoice.recognitionActive,
    formVoice.startListening,
    formVoice.status,
    nextVoiceField,
    preferences.language,
    preferences.voiceInputEnabled,
    showForm,
    voiceAssistantReply,
    voiceBusy,
    voiceDraftActive
  ]);

  useEffect(() => {
    if (!showForm || !voiceDraftActive || !voiceFlowComplete ||
      promptedVoiceSaveIdRef.current === submissionId) return;
    promptedVoiceSaveIdRef.current = submissionId;
    setVoiceSavePromptOpen(true);
  }, [showForm, submissionId, voiceDraftActive, voiceFlowComplete]);

  useEffect(() => {
    if (!voiceSavePromptOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = voiceSaveDialogRef.current;
    const focusable = () => dialog?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    focusable()?.[0]?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        setVoiceSavePromptOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items?.length) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [saving, voiceSavePromptOpen]);

  const load = async () => {
    try {
      setEntries(await getWorkEntries());
      setError("");
    } catch (cause) {
      console.error("Could not load work records.", cause);
      setError("Your local work history could not be loaded. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const state = location.state as {
      voiceNote?: unknown;
      voiceEntities?: unknown;
      voiceRecord?: WorkRecordInput;
      initialPaymentPaise?: number;
      initialPaymentDate?: string;
      initialAdvancePaise?: number;
      initialAdvanceDate?: string;
      voicePayment?: unknown;
      voiceConversationId?: unknown;
    } | null;
    let pendingTransaction = readPendingVoiceTransaction();
    const voicePayment = state?.voicePayment;
    if (typeof voicePayment === "object" && voicePayment !== null &&
      "submissionId" in voicePayment && typeof voicePayment.submissionId === "string" &&
      "paymentDate" in voicePayment && typeof voicePayment.paymentDate === "string" &&
      "amountPaise" in voicePayment && typeof voicePayment.amountPaise === "number" &&
      Number.isSafeInteger(voicePayment.amountPaise) && voicePayment.amountPaise > 0 &&
      "allocations" in voicePayment && Array.isArray(voicePayment.allocations) &&
      voicePayment.allocations.length === 1) {
      const allocation = voicePayment.allocations[0];
      if (typeof allocation === "object" && allocation !== null &&
        "workRecordId" in allocation && typeof allocation.workRecordId === "number" &&
        Number.isSafeInteger(allocation.workRecordId) && allocation.workRecordId > 0) {
        pendingTransaction = {
          kind: "payment",
          submissionId: voicePayment.submissionId,
          workRecordId: allocation.workRecordId,
          amountPaise: voicePayment.amountPaise,
          date: voicePayment.paymentDate
        };
        try {
          savePendingVoiceTransaction(pendingTransaction);
        } catch (cause) {
          console.error("Could not persist the voice payment draft.", cause);
          setError("The payment draft could not be preserved. Keep this page open until you save or cancel it.");
        }
      }
    }
    if (pendingTransaction?.kind === "payment") {
      const { workRecordId, amountPaise, date, submissionId: pendingId } = pendingTransaction;
      setPaymentSubmissionId(pendingId);
      setPaymentAmount((amountPaise / 100).toFixed(2));
      setPaymentDate(date);
      setVoicePaymentActive(true);
      setError("");
      setNotice("");
      void getWorkEntries().then((workItems) => {
        setEntries(workItems);
        if (!workItems.some((entry) => entry.id === workRecordId)) {
          setError("The voice payment draft no longer matches a saved work day. Nothing was recorded.");
          return;
        }
        setPayingRecordId(workRecordId);
      }).catch((cause) => {
        console.error("Could not load the work day for the voice payment draft.", cause);
        setError(errorMessage(cause, "Could not load the selected work day."));
      });
      if (state?.voicePayment) navigate(location.pathname, { replace: true, state: null });
      return;
    }
    const stateEntities = conversationEntitiesSchema.safeParse(state?.voiceEntities);
    const pendingVoiceDraft = stateEntities.success
      ? savePendingVoiceWorkDraft(
          stateEntities.data,
          undefined,
          typeof state?.voiceConversationId === "string" ? state.voiceConversationId : undefined
        )
      : readPendingVoiceWorkDraft();
    if (pendingVoiceDraft && handledVoiceDraftId.current !== pendingVoiceDraft.submissionId) {
      handledVoiceDraftId.current = pendingVoiceDraft.submissionId;
      const voiceForm = formFromVoiceEntities(pendingVoiceDraft.entities);
      setForm(voiceForm);
      setEditingId(null);
      setSubmissionId(pendingVoiceDraft.submissionId);
      setVoiceDraftActive(true);
      setVoiceEntities(pendingVoiceDraft.entities);
      setVoiceConversationId(pendingVoiceDraft.conversationId);
      setSkippedFields(pendingVoiceDraft.skippedFields);
      setVoiceAnswer("");
      const firstQuestion = missingVoiceFields(voiceForm, pendingVoiceDraft.skippedFields)[0];
      const question = firstQuestion
        ? voiceQuestion(firstQuestion, preferences.language)
        : preferences.language === "hi"
          ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
          : preferences.language === "te"
            ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
            : "All details are ready. Review the form and click Save work day.";
      setVoiceAssistantReply(question);
      void formVoice.speak(question);
      setError("");
      setNotice("");
      setShowForm(true);
      requestAnimationFrame(() => {
        voiceFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    if (pendingVoiceDraft) return;

    const voiceRecord = state?.voiceRecord;
    if (voiceRecord && typeof voiceRecord.contractorName === "string" &&
      typeof voiceRecord.workCategory === "string" && typeof voiceRecord.workDate === "string" &&
      Number.isSafeInteger(voiceRecord.agreedWagePaise)) {
      setForm({
        ...emptyForm(),
        contractorName: voiceRecord.contractorName,
        contractorPhone: voiceRecord.contractorPhone ?? "",
        workCategory: voiceRecord.workCategory,
        workDescription: voiceRecord.workDescription ?? "",
        workplace: voiceRecord.workplace ?? "",
        workDate: voiceRecord.workDate,
        workingHours: voiceRecord.workingHours ?? "",
        daysWorked: voiceRecord.daysWorked?.toString() ?? "",
        agreedWage: voiceRecord.agreedDailyWagePaise
          ? (voiceRecord.agreedDailyWagePaise / 100).toFixed(2)
          : "",
        totalEarnings: voiceRecord.agreedWagePaise
          ? (voiceRecord.agreedWagePaise / 100).toFixed(2)
          : "",
        initialPayment: state.initialPaymentPaise
          ? (state.initialPaymentPaise / 100).toFixed(2)
          : "",
        initialPaymentDate: state.initialPaymentDate ?? "",
        initialAdvance: state.initialAdvancePaise
          ? (state.initialAdvancePaise / 100).toFixed(2)
          : "",
        initialAdvanceDate: state.initialAdvanceDate ?? "",
        paymentDueDate: voiceRecord.paymentDueDate ?? "",
        skills: (voiceRecord.skills ?? []).join(", "),
        notes: voiceRecord.notes ?? ""
      });
      setEditingId(null);
      setVoiceDraftActive(true);
      setSubmissionId(createSubmissionId());
      setShowForm(true);
      navigate(location.pathname, { replace: true, state: null });
      return;
    }
    if (typeof state?.voiceNote !== "string" || !state.voiceNote.trim()) return;
    setForm({ ...emptyForm(), notes: state.voiceNote.trim() });
    setEditingId(null);
    setSubmissionId(createSubmissionId());
    setShowForm(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [formVoice.speak, location.key, location.pathname, location.state, navigate, preferences.language]);

  const filteredEntries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return filterWorkEntries(entries, period).filter((entry) => {
      const matchesSearch = !query || [entry.employer, entry.job, entry.workDescription ?? "", entry.workplace, ...(entry.skills ?? [])]
        .some((value) => value.toLocaleLowerCase().includes(query));
      return matchesSearch && (!fromDate || entry.date >= fromDate) && (!toDate || entry.date <= toDate);
    });
  }, [entries, fromDate, period, search, toDate]);

  const openNewForm = () => {
    clearPendingVoiceWorkDraft();
    handledVoiceDraftId.current = null;
    setEditingId(null);
    setForm(emptyForm());
    setSubmissionId(createSubmissionId());
    setVoiceDraftActive(false);
    setVoiceEntities(null);
    setVoiceConversationId(null);
    setSkippedFields([]);
    setVoiceAnswer("");
    setVoiceAssistantReply("");
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const cancelForm = () => {
    clearPendingVoiceWorkDraft();
    handledVoiceDraftId.current = null;
    confirmedVoiceSaveRef.current = false;
    promptedVoiceSaveIdRef.current = null;
    setVoiceSavePromptOpen(false);
    setShowForm(false);
    setEditingId(null);
  };

  const openEditForm = (entry: WorkEntry) => {
    setEditingId(entry.id);
    setVoiceDraftActive(false);
    setForm({
      contractorName: entry.employer,
      contractorPhone: entry.contractorPhone ?? "",
      workCategory: entry.job,
      workDescription: entry.workDescription ?? "",
      workplace: entry.workplace,
      workDate: entry.date,
      workingHours: entry.hours ?? "",
      daysWorked: entry.daysWorked?.toString() ?? "",
      agreedWage: entry.agreedDailyWagePaise ? (entry.agreedDailyWagePaise / 100).toFixed(2) : "",
      totalEarnings: (entry.dailyWagePaise / 100).toFixed(2),
      initialPayment: "",
      initialPaymentDate: todayString(),
      initialAdvance: "",
      initialAdvanceDate: todayString(),
      paymentDueDate: entry.dueDate ?? "",
      skills: entry.skills.join(", "),
      notes: entry.notes ?? ""
    });
    setError("");
    setNotice("");
    setShowForm(true);
  };

  const startVoiceForm = () => {
    const voiceForm = {
      ...form,
      workDate: form.workDate === todayString() ? "" : form.workDate,
      initialPaymentDate: form.initialPayment.trim() ? form.initialPaymentDate : "",
      initialAdvanceDate: form.initialAdvance.trim() ? form.initialAdvanceDate : ""
    };
    setForm(voiceForm);
    const conversation = voiceConversationId ?? createSubmissionId();
    setVoiceDraftActive(true);
    setVoiceConversationId(conversation);
    setVoiceEntities(entitiesFromForm(voiceForm, preferences.language));
    setSkippedFields([]);
    const next = missingVoiceFields(voiceForm, []);
    const question = next[0] ? voiceQuestion(next[0], preferences.language) : "";
    setVoiceAssistantReply(question);
    if (question) void formVoice.speak(question);
  };

  const interpretVoiceAnswer = async (spoken: string) => {
    const answer = spoken.trim();
    if (!answer || voiceBusy) return;
    if (!voiceDraftActive) startVoiceForm();
    const currentQuestion = missingVoiceFields(form, skippedFields)[0] ?? null;
    const isAmountQuestion = currentQuestion === "initialPayment" || currentQuestion === "initialAdvance";
    if (isOptionalSkip(answer, currentQuestion) || (isAmountQuestion && isExplicitNoAmount(answer))) {
      if ((currentQuestion === "initialPayment" || currentQuestion === "initialAdvance") && isExplicitNoAmount(answer)) {
        const updated = currentQuestion === "initialPayment"
          ? { ...form, initialPayment: "0" }
          : { ...form, initialAdvance: "0" };
        setForm(updated);
        setVoiceEntities(entitiesFromForm(updated, preferences.language));
        setVoiceAnswer("");
        const next = missingVoiceFields(updated, skippedFields)[0] ?? null;
        const message = next
          ? voiceQuestion(next, preferences.language)
          : preferences.language === "hi"
            ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
            : preferences.language === "te"
              ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
              : "All details are ready. Review the form and click Save work day.";
        setVoiceAssistantReply(message);
        await formVoice.speak(message);
        return;
      }
      if (!currentQuestion || isRequiredVoiceField(currentQuestion, form)) {
        const message = preferences.language === "hi"
          ? "यह ज़रूरी जानकारी है। कृपया इसका जवाब दें; वैकल्पिक जानकारी छोड़ सकते हैं।"
          : preferences.language === "te"
            ? "ఇది తప్పనిసరి వివరము. దయచేసి సమాధానం చెప్పండి; ఐచ్ఛిక వివరాలను దాటవేయవచ్చు."
            : "That detail is required. Please answer it; optional details can be skipped.";
        setVoiceAssistantReply(message);
        await formVoice.speak(message);
        return;
      }
      const skipped = [...new Set([...skippedFields, currentQuestion])];
      setSkippedFields(skipped);
      const next = missingVoiceFields(form, skipped)[0] ?? null;
      const message = next
        ? voiceQuestion(next, preferences.language)
        : preferences.language === "hi"
          ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
          : preferences.language === "te"
            ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
            : "All details are ready. Review the form and click Save work day.";
      setVoiceAssistantReply(message);
      await formVoice.speak(message);
      return;
    }

    if (currentQuestion === "workDate" || currentQuestion === "initialPaymentDate" ||
      currentQuestion === "initialAdvanceDate" || currentQuestion === "paymentDueDate") {
      const date = parseSpokenDate(answer);
      if (!date) {
        const question = voiceQuestion(currentQuestion, preferences.language);
        const retry = preferences.language === "hi"
          ? "मैं तारीख नहीं समझ पाया। कृपया दिन, महीना और साल फिर से बताएं। उदाहरण: 12 दिसंबर 2026।"
          : preferences.language === "te"
            ? "తేదీ అర్థం కాలేదు. దయచేసి రోజు, నెల, సంవత్సరం మళ్లీ చెప్పండి. ఉదాహరణ: 12 డిసెంబర్ 2026."
            : "I couldn't recognize that date. Please say the day, month, and year again.";
        setVoiceAssistantReply(question);
        setVoiceAnswer("");
        await formVoice.speak(`${retry} ${question}`);
        return;
      }
      const updated = applySpokenDate(form, currentQuestion, date);
      setForm(updated);
      setVoiceEntities(entitiesFromForm(updated, preferences.language));
      setVoiceAnswer("");
      const next = missingVoiceFields(updated, skippedFields)[0] ?? null;
      const message = next
        ? voiceQuestion(next, preferences.language)
        : preferences.language === "hi"
          ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
          : preferences.language === "te"
            ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
            : "All details are ready. Review the form and click Save work day.";
      setVoiceAssistantReply(message);
      await formVoice.speak(message);
      return;
    }

    setVoiceBusy(true);
    setError("");
    try {
      const conversation = voiceConversationId ?? createSubmissionId();
      setVoiceConversationId(conversation);
      const response = await interpretWorkNote(answer, conversation, preferences.language);
      setVoiceConversationId(response.conversationId);
      const updated = applyVoiceEntities(form, response.result.entities);
      setForm(updated);
      setVoiceEntities(entitiesFromForm(updated, preferences.language));
      const next = missingVoiceFields(updated, skippedFields)[0] ?? null;
      const message = next
        ? voiceQuestion(next, preferences.language)
        : preferences.language === "hi"
          ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
          : preferences.language === "te"
            ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
            : "All details are ready. Review the form and click Save work day.";
      setVoiceAssistantReply(message);
      setVoiceAnswer("");
      await formVoice.speak(message);
    } catch (cause) {
      setError(`AI assistant unavailable: ${errorMessage(cause, "Please try again.")}`);
      formVoice.setAssistantStatus("Error");
      await formVoice.speak(preferences.language === "hi"
        ? "AI सहायक अभी उपलब्ध नहीं है। कृपया AI सेटिंग जाँचें और फिर कोशिश करें।"
        : preferences.language === "te"
          ? "AI సహాయకుడు అందుబాటులో లేరు. AI సెట్టింగ్‌లు తనిఖీ చేసి మళ్లీ ప్రయత్నించండి."
          : "The AI assistant is unavailable. Check your AI settings and try again.");
    } finally {
      setVoiceBusy(false);
    }
  };
  voiceAnswerHandler.current = (transcript) => { void interpretVoiceAnswer(transcript); };

  const skipRemainingOptional = () => {
    const nextSkipped = [...new Set([...skippedFields, ...missingFields.filter((field) =>
      !isRequiredVoiceField(field, form))])];
    setSkippedFields(nextSkipped);
    const next = missingVoiceFields(form, nextSkipped)[0] ?? null;
    const message = next
      ? voiceQuestion(next, preferences.language)
      : preferences.language === "hi"
        ? "सभी जानकारी तैयार है। फ़ॉर्म जांचें और काम का दिन सेव करें पर क्लिक करें।"
        : preferences.language === "te"
          ? "అన్ని వివరాలు సిద్ధంగా ఉన్నాయి. ఫారమ్ పరిశీలించి పని రోజును సేవ్ చేయండి నొక్కండి."
          : "All details are ready. Review the form and click Save work day.";
    setVoiceAssistantReply(message);
    void formVoice.speak(message);
  };

  useEffect(() => {
    if (!showForm || !voiceDraftActive || editingId !== null) return;
    try {
      const updated = savePendingVoiceWorkDraft(
        entitiesFromForm(form, preferences.language),
        submissionId,
        voiceConversationId,
        skippedFields
      );
      setVoiceEntities(updated.entities);
    } catch (cause) {
      console.error("Could not persist the editable voice work draft.", cause);
      setError("This draft could not be saved in this browser session. Keep this page open or copy the details before leaving.");
    }
  }, [editingId, form, preferences.language, showForm, skippedFields, submissionId, voiceConversationId, voiceDraftActive]);

  const asInput = (value: WorkForm): WorkRecordInput | null => {
    const dailyWagePaise = value.agreedWage.trim() ? parseRupeesToPaise(value.agreedWage) : null;
    const totalEarningsPaise = value.totalEarnings.trim() ? parseRupeesToPaise(value.totalEarnings) : null;
    const daysWorked = value.daysWorked.trim() ? Number(value.daysWorked) : undefined;
    const agreedWagePaise = totalEarningsPaise ??
      (dailyWagePaise ? dailyWagePaise * (daysWorked ?? 1) : null);
    if (!value.contractorName.trim() || !value.workCategory.trim() || !value.workDate ||
      !agreedWagePaise || !Number.isSafeInteger(agreedWagePaise) ||
      (value.workingHours !== "" && (!Number.isFinite(value.workingHours) ||
        value.workingHours <= 0 || value.workingHours > 24)) ||
      (daysWorked !== undefined && (!Number.isInteger(daysWorked) || daysWorked < 1 || daysWorked > 365)) ||
      (value.contractorPhone.trim() && !/^\+?[\d\s()-]{7,20}$/u.test(value.contractorPhone.trim()))) return null;
    return {
      contractorName: value.contractorName.trim(),
      contractorPhone: value.contractorPhone.trim() || undefined,
      workCategory: value.workCategory.trim(),
      workDescription: value.workDescription.trim() || undefined,
      workplace: value.workplace.trim(),
      workDate: value.workDate,
      workingHours: value.workingHours === "" ? undefined : value.workingHours,
      daysWorked,
      agreedDailyWagePaise: dailyWagePaise ?? undefined,
      agreedWagePaise,
      paymentDueDate: value.paymentDueDate || undefined,
      skills: value.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
      notes: value.notes.trim() || undefined
    };
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (voiceDraftActive && missingVoiceFields(form, skippedFields).length > 0) {
      setError(preferences.language === "hi"
        ? "पहले बाकी ज़रूरी जानकारी भरें या वैकल्पिक फ़ील्ड छोड़ें।"
        : preferences.language === "te"
          ? "ముందుగా తప్పనిసరి వివరాలు నింపండి లేదా ఐచ్ఛిక ఫీల్డ్‌లను దాటవేయండి."
          : "Complete the required details and answer or skip the optional fields before saving.");
      return;
    }
    const input = asInput(form);
    if (!input) {
      setError("Enter a contractor, work type, valid date, and either a daily wage or total earnings above ₹0. Check any hours or day count.");
      return;
    }
    const parseOptionalAmount = (value: string) => {
      if (!value.trim() || Number(value) === 0) return 0;
      return parseRupeesToPaise(value);
    };
    const initialPayment = parseOptionalAmount(form.initialPayment);
    const initialAdvance = parseOptionalAmount(form.initialAdvance);
    if (initialPayment === null || initialPayment > input.agreedWagePaise) {
      setError("The initial payment must be a valid amount between ₹0 and the agreed wage.");
      return;
    }
    if (initialAdvance === null || (initialPayment > 0 && !form.initialPaymentDate) ||
      (initialAdvance > 0 && !form.initialAdvanceDate)) {
      setError("Enter a valid advance amount and any received-payment dates.");
      return;
    }
    if (voiceDraftActive && editingId === null && !confirmedVoiceSaveRef.current) {
      promptedVoiceSaveIdRef.current = submissionId;
      setVoiceSavePromptOpen(true);
      setError("");
      return;
    }
    confirmedVoiceSaveRef.current = false;
    const confirmation = editingId === null
      ? `${text.workType}: ${input.workCategory} · ${text.contractor}: ${input.contractorName}\n${text.recordedTotal}: ${formatPaise(input.agreedWagePaise)}\n${text.initialPayment}: ${formatPaise(initialPayment)}\n${text.advanceReceived}: ${formatPaise(initialAdvance)}`
      : `${text.workType}: ${input.workCategory} · ${text.contractor}: ${input.contractorName}\n${text.wage}: ${formatPaise(input.agreedWagePaise)}`;
    if (!voiceDraftActive && !confirmFinancialChange(preferences.language, confirmation)) return;
    setSaving(true);
    try {
      if (editingId === null) {
        await createWorkRecord(input, {
          submissionId,
          initialPaymentPaise: initialPayment,
          initialPaymentDate: form.initialPaymentDate || input.workDate,
          initialAdvancePaise: initialAdvance,
          initialAdvanceDate: form.initialAdvanceDate || input.workDate
        });
        setNotice("Work day and any initial payment saved on this device.");
        setSubmissionId(createSubmissionId());
      } else {
        await updateWorkRecord(editingId, input);
        setNotice("Work record updated. Your correction history was saved.");
      }
      setShowForm(false);
      setVoiceSavePromptOpen(false);
      promptedVoiceSaveIdRef.current = null;
      setEditingId(null);
      clearPendingVoiceWorkDraft();
      handledVoiceDraftId.current = null;
      setForm(emptyForm());
      setError("");
      await load();
    } catch (cause) {
      console.error("Could not save work record.", cause);
      setError(errorMessage(cause, "Your work entry could not be saved. Check your device storage and try again."));
    } finally {
      setSaving(false);
    }
  };

  const confirmVoiceSave = () => {
    if (!voiceFormRef.current?.reportValidity()) return;
    confirmedVoiceSaveRef.current = true;
    setVoiceSavePromptOpen(false);
    requestAnimationFrame(() => {
      if (voiceFormRef.current) voiceFormRef.current.requestSubmit();
      else confirmedVoiceSaveRef.current = false;
    });
  };

  const openPaymentForm = (entry: WorkEntry) => {
    clearPendingVoiceTransaction();
    setVoicePaymentActive(false);
    setPayingRecordId(entry.id);
    setPaymentAmount("");
    setPaymentDate(todayString());
    setPaymentSubmissionId(createSubmissionId());
    setError("");
    setNotice("");
  };

  const submitPayment = async (event: FormEvent<HTMLFormElement>, entry: WorkEntry) => {
    event.preventDefault();
    const amountPaise = parseRupeesToPaise(paymentAmount);
    if (!amountPaise || !paymentDate) {
      setError("Enter a valid payment amount and date.");
      return;
    }
    if (!voicePaymentActive && !confirmFinancialChange(preferences.language,
      `${text.paymentAmount}: ${formatPaise(amountPaise)}\n${text.contractor}: ${entry.employer}\n${text.workDate}: ${entry.date}`)) return;
    setSaving(true);
    try {
      await recordPayment({
        submissionId: paymentSubmissionId,
        paymentDate,
        amountPaise,
        allocations: [{ workRecordId: entry.id, amountPaise }]
      });
      setPayingRecordId(null);
      setVoicePaymentActive(false);
      clearPendingVoiceTransaction();
      setPaymentSubmissionId(createSubmissionId());
      setNotice("Payment recorded and applied to this work day.");
      setError("");
      await load();
    } catch (cause) {
      console.error("Could not record payment.", cause);
      setError(errorMessage(cause, "Payment could not be recorded. Please check the outstanding amount."));
    } finally {
      setSaving(false);
    }
  };

  const removeEntry = async (entry: WorkEntry) => {
    if (!window.confirm(`Delete the ${entry.job} entry for ${entry.employer}? This cannot be undone.`)) return;
    try {
      await deleteWorkRecord(entry.id);
      setNotice("Work record deleted. The correction was retained.");
      await load();
    } catch (cause) {
      console.error("Could not delete work record.", cause);
      setError(errorMessage(cause, "The work record could not be deleted. Please try again."));
    }
  };

  const setField = <K extends keyof WorkForm>(key: K, value: WorkForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const requiredVoiceFieldsComplete =
    missingFields.every((field) => !isRequiredVoiceField(field, form));
  const statusClass = (field: VoiceFormField) =>
    voiceDraftActive ? `work-voice-field-${fieldValueStatus(field)}` : undefined;
  const reviewInput = voiceFlowComplete ? asInput(form) : null;
  const reviewPayment = form.initialPayment.trim() ? parseRupeesToPaise(form.initialPayment) ?? 0 : 0;
  const reviewPending = reviewInput ? Math.max(0, reviewInput.agreedWagePaise - reviewPayment) : 0;
  const statusLabel = (field: VoiceFormField) => {
    const status = fieldValueStatus(field);
    if (preferences.language === "hi") {
      return status === "complete" ? "पूरा" : status === "skipped" ? "छोड़ा" : status === "invalid" ? "जांचें" : "बाकी";
    }
    if (preferences.language === "te") {
      return status === "complete" ? "పూర్తి" : status === "skipped" ? "దాటవేశారు" : status === "invalid" ? "సరిచూడండి" : "పెండింగ్";
    }
    return status === "complete" ? "Complete" : status === "skipped" ? "Skipped" : status === "invalid" ? "Check" : "Missing";
  };

  return <section className="page-section">
    <div className="section-intro">
      <span className="section-icon" aria-hidden="true"><BriefcaseBusiness size={23} /></span>
      <div><h2>{text.workTitle}</h2><p>{text.workIntro}</p></div>
      <button className="button button-primary" type="button" onClick={openNewForm}><Plus size={19} aria-hidden="true" />{text.addWork}</button>
    </div>

    {notice && <p className="form-notice" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={17} /></button></p>}
    {error && <p className="form-error" id="work-error" role="alert">{error}</p>}

    {showForm && <>
    <form ref={voiceFormRef} className="entry-form panel" onSubmit={submitForm} aria-labelledby="entry-form-title">
      <div className="form-heading"><div><h3 id="entry-form-title">{editingId === null ? text.addForm : text.editForm}</h3><p>{text.localRecord}</p></div><div className="form-heading-actions">{editingId === null && !voiceDraftActive && <button className="button button-outline" type="button" onClick={startVoiceForm}>{preferences.language === "hi" ? "आवाज़ से भरें" : preferences.language === "te" ? "వాయిస్‌తో నింపండి" : "Fill by voice"}</button>}<button className="icon-button" type="button" aria-label="Close form" onClick={cancelForm}><X size={19} /></button></div></div>
      {voiceDraftActive && <section className="work-voice-assistant" aria-labelledby="work-voice-title">
        <div className="subsection-title"><div>
          <h4 id="work-voice-title">{preferences.language === "hi" ? "बोलकर फ़ॉर्म भरें" : preferences.language === "te" ? "మాట్లాడి ఫారమ్ నింపండి" : "Complete this form by voice"}</h4>
          <p>{preferences.language === "hi" ? "हर सवाल के बाद मैं अपने आप सुनूंगा। जवाब फ़ॉर्म में तुरंत भरेंगे; आप उन्हें बदल सकते हैं। सेव करने से पहले कुछ नहीं लिखा जाएगा।" : preferences.language === "te" ? "ప్రతి ప్రశ్న తర్వాత నేను స్వయంచాలకంగా వింటాను. సమాధానాలు ఫారమ్‌లో నిండుతాయి; మీరు సవరించవచ్చు. సేవ్ నొక్కేవరకు ఏదీ నమోదు కాదు." : "After each question, I’ll listen automatically. Answers fill the form immediately, and you can edit any field. Nothing is saved until you click Save work day."}</p>
        </div></div>
        {nextVoiceField && <>
          <p className="work-voice-question" role="status">{voiceQuestion(nextVoiceField, preferences.language)}</p>
          <p className="work-voice-hint">{voiceAnswerHint(nextVoiceField, preferences.language)}</p>
        </>}
        <div className="work-voice-answer">
          <label htmlFor="work-voice-answer">{preferences.language === "hi" ? "अपना जवाब बोलें या लिखें" : preferences.language === "te" ? "సమాధానం మాట్లాడండి లేదా టైప్ చేయండి" : "Speak or type your answer"}</label>
          <textarea id="work-voice-answer" rows={2} value={voiceAnswer} onChange={(event) => setVoiceAnswer(event.target.value)} />
        </div>
        <div className="form-actions work-voice-actions">
          <button className="button button-primary" type="button" onClick={() => formVoice.listening ? formVoice.stopListening() : formVoice.startListening()} disabled={voiceBusy || formVoice.isStarting || formVoice.status === "Speaking"}>
            {voiceBusy || formVoice.isStarting ? <LoaderCircle size={17} className="voice-spinner" aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
            {formVoice.listening ? (preferences.language === "hi" ? "सुनना रोकें" : preferences.language === "te" ? "వినడం ఆపండి" : "Stop listening") : (preferences.language === "hi" ? "बोलकर जवाब दें" : preferences.language === "te" ? "మాట్లాడి సమాధానం ఇవ్వండి" : "Answer by voice")}
          </button>
          <button className="button button-outline" type="button" onClick={() => void interpretVoiceAnswer(voiceAnswer)} disabled={voiceBusy || !voiceAnswer.trim()}>
            {voiceBusy ? (preferences.language === "hi" ? "समझ रहे हैं…" : preferences.language === "te" ? "అర్థం చేసుకుంటున్నాం…" : "Understanding…") : (preferences.language === "hi" ? "समझें और भरें" : preferences.language === "te" ? "అర్థం చేసుకొని నింపండి" : "Understand & fill")}
          </button>
          {requiredVoiceFieldsComplete && missingFields.some((field) => !isRequiredVoiceField(field, form)) &&
            <button className="button button-outline" type="button" onClick={skipRemainingOptional}>{preferences.language === "hi" ? "बाकी वैकल्पिक छोड़ें" : preferences.language === "te" ? "మిగిలిన ఐచ్ఛికాలను దాటవేయండి" : "Skip remaining optional fields"}</button>}
        </div>
        {formVoice.message && <p className="inline-error" role="status">{formVoice.message}</p>}
        {voiceAssistantReply && <p className="work-voice-reply" role="status">{voiceAssistantReply}</p>}
        {voiceEntities && <p className="work-voice-persisted" role="status">
          {preferences.language === "hi" ? "आवाज़ से मिली जानकारी इस सत्र में सुरक्षित है।" : preferences.language === "te" ? "వాయిస్ వివరాలు ఈ సెషన్‌లో భద్రపరచబడ్డాయి." : "Voice details are preserved for this session."}
        </p>}
        <div className="work-voice-checklist" aria-label={preferences.language === "hi" ? "फ़ील्ड की स्थिति" : preferences.language === "te" ? "ఫీల్డ్ స్థితి" : "Field status"}>
          {workVoiceFieldOrder.map((field) => (
            <div
              className={`work-voice-check ${fieldValueStatus(field)}${field === nextVoiceField ? " current-step" : ""}`}
              aria-current={field === nextVoiceField ? "step" : undefined}
              key={field}
            >
              <span>{voiceFieldLabel(field, text)}</span><strong>{statusLabel(field)}</strong>
            </div>
          ))}
        </div>
        {voiceFlowComplete && <div className="work-voice-review" aria-labelledby="work-voice-review-title">
          <h4 id="work-voice-review-title">{preferences.language === "hi" ? "अंतिम समीक्षा" : preferences.language === "te" ? "చివరి సమీక్ష" : "Final review"}</h4>
          <p>{preferences.language === "hi" ? "विवरण जांचें। Save work day दबाने तक कुछ सेव नहीं होगा।" : preferences.language === "te" ? "వివరాలు పరిశీలించండి. Save work day నొక్కేవరకు ఏదీ సేవ్ కాదు." : "Check the details. Nothing is saved until you click Save work day."}</p>
          {reviewInput && <dl>
            <div><dt>{text.contractor}</dt><dd>{reviewInput.contractorName}</dd></div>
            <div><dt>{text.workDate}</dt><dd>{reviewInput.workDate}</dd></div>
            <div><dt>{text.workType}</dt><dd>{reviewInput.workCategory}</dd></div>
            <div><dt>{text.workDescription}</dt><dd>{reviewInput.workDescription ?? "—"}</dd></div>
            <div><dt>{text.workplace}</dt><dd>{reviewInput.workplace || "—"}</dd></div>
            <div><dt>{text.hours}</dt><dd>{reviewInput.workingHours ?? "—"}</dd></div>
            <div><dt>{text.daysWorked}</dt><dd>{reviewInput.daysWorked ?? "—"}</dd></div>
            <div><dt>{text.wage}</dt><dd>{reviewInput.agreedDailyWagePaise ? formatPaise(reviewInput.agreedDailyWagePaise) : "—"}</dd></div>
            <div><dt>{text.recordedTotal}</dt><dd>{formatPaise(reviewInput.agreedWagePaise)}</dd></div>
            <div><dt>{text.initialPayment}</dt><dd>{formatPaise(reviewPayment)}</dd></div>
            <div><dt>{text.paymentReceivedDate}</dt><dd>{form.initialPaymentDate || "—"}</dd></div>
            <div><dt>{text.advanceReceived}</dt><dd>{formatPaise(form.initialAdvance.trim() ? parseRupeesToPaise(form.initialAdvance) ?? 0 : 0)}</dd></div>
            <div><dt>{text.advanceDate}</dt><dd>{form.initialAdvanceDate || "—"}</dd></div>
            <div><dt>{text.outstanding}</dt><dd>{formatPaise(reviewPending)}</dd></div>
            <div><dt>{text.dueDate}</dt><dd>{form.paymentDueDate || "—"}</dd></div>
            <div><dt>{text.phone}</dt><dd>{form.contractorPhone || "—"}</dd></div>
            <div><dt>{text.skills}</dt><dd>{form.skills || "—"}</dd></div>
            <div><dt>{text.voiceNote}</dt><dd>{form.notes || "—"}</dd></div>
          </dl>}
        </div>}
      </section>}
      <div className="form-grid">
        <label className={statusClass("contractorName")}>{text.contractor}<input name="employer" autoComplete="off" value={form.contractorName} onChange={(event) => setField("contractorName", event.target.value)} required /></label>
        <label className={statusClass("workCategory")}>{text.workType}<input name="job" autoComplete="off" value={form.workCategory} onChange={(event) => setField("workCategory", event.target.value)} required /></label>
        <label className={statusClass("workplace")}>{text.workplace}<input name="workplace" autoComplete="off" value={form.workplace} onChange={(event) => setField("workplace", event.target.value)} required={editingId === null} /></label>
        <label className={statusClass("workDate")}>{text.workDate}<input name="date" type="date" value={form.workDate} onChange={(event) => setField("workDate", event.target.value)} required /></label>
        <label className={statusClass("workingHours")}>{text.hours}<input name="hours" type="number" inputMode="decimal" min="0.5" max="24" step="0.5" value={form.workingHours} onChange={(event) => setField("workingHours", event.target.value ? Number(event.target.value) : "")} required={editingId === null} /></label>
        <label className={statusClass("daysWorked")}>{text.daysWorked}<input name="daysWorked" type="number" inputMode="numeric" min="1" max="365" step="1" value={form.daysWorked} onChange={(event) => setField("daysWorked", event.target.value)} required={editingId === null} /></label>
        <label className={statusClass("wage")}>{text.wage} <span className="optional-label">({text.optional})</span><input name="dailyWage" type="number" inputMode="decimal" min="0.01" step="0.01" value={form.agreedWage} onChange={(event) => setForm((current) => ({ ...current, agreedWage: event.target.value, totalEarnings: "" }))} /></label>
        <label className={statusClass("wage")}>{text.recordedTotal} <span className="optional-label">({text.optional})</span><input name="totalEarnings" type="number" inputMode="decimal" min="0.01" step="0.01" value={form.totalEarnings} onChange={(event) => setForm((current) => ({ ...current, totalEarnings: event.target.value, agreedWage: "" }))} /></label>
        <label className={`voice-note-field ${statusClass("workDescription") ?? ""}`}>{text.workDescription}<textarea name="workDescription" maxLength={500} value={form.workDescription} onChange={(event) => setField("workDescription", event.target.value)} required={editingId === null} /></label>
        {editingId === null && <>
          <label className={statusClass("initialPayment")}>{text.initialPayment}<input name="initialPayment" type="number" inputMode="decimal" min="0" step="0.01" value={form.initialPayment} onChange={(event) => setField("initialPayment", event.target.value)} required /></label>
          <label className={statusClass("initialPaymentDate")}>{text.paymentReceivedDate}<input name="initialPaymentDate" type="date" value={form.initialPaymentDate} onChange={(event) => setField("initialPaymentDate", event.target.value)} required={(numberValue(form.initialPayment) ?? 0) > 0} /></label>
          <label className={statusClass("initialAdvance")}>{text.advanceReceived}<input name="initialAdvance" type="number" inputMode="decimal" min="0" step="0.01" value={form.initialAdvance} onChange={(event) => setField("initialAdvance", event.target.value)} required /></label>
          <label className={statusClass("initialAdvanceDate")}>{text.advanceDate}<input name="initialAdvanceDate" type="date" value={form.initialAdvanceDate} onChange={(event) => setField("initialAdvanceDate", event.target.value)} required={(numberValue(form.initialAdvance) ?? 0) > 0} /></label>
        </>}
        <label className={statusClass("paymentDueDate")}>{text.dueDate}<input name="dueDate" type="date" value={form.paymentDueDate} onChange={(event) => setField("paymentDueDate", event.target.value)} required={editingId === null} /></label>
        <label className={statusClass("contractorPhone")}>{text.phone} <span className="optional-label">({text.optional})</span><input name="contractorPhone" type="tel" autoComplete="tel" value={form.contractorPhone} onChange={(event) => setField("contractorPhone", event.target.value)} placeholder={text.phone} /></label>
        <label className={statusClass("skills")}>{text.skills}<input name="skills" autoComplete="off" value={form.skills} onChange={(event) => setField("skills", event.target.value)} placeholder={text.skills} /></label>
        <label className={`voice-note-field ${statusClass("notes") ?? ""}`}>{text.voiceNote}<textarea name="notes" maxLength={1000} value={form.notes} onChange={(event) => setField("notes", event.target.value)} /></label>
      </div>
      <div className="form-actions"><button ref={saveButtonRef} className="button button-primary" type="submit" disabled={saving || (voiceDraftActive && !voiceFlowComplete)}>{saving ? "Saving…" : editingId === null ? text.save : text.saveChanges}</button><button className="button button-outline" type="button" onClick={cancelForm}>{text.cancel}</button></div>
    </form>
    {voiceSavePromptOpen && reviewInput && <div className="voice-save-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) setVoiceSavePromptOpen(false);
    }}>
      <section ref={voiceSaveDialogRef} className="voice-save-dialog panel" role="dialog" aria-modal="true" aria-labelledby="voice-save-title" aria-describedby="voice-save-description">
        <h3 id="voice-save-title">{preferences.language === "hi" ? "काम का रिकॉर्ड सेव करें?" : preferences.language === "te" ? "పని రికార్డును సేవ్ చేయాలా?" : "Save this work record?"}</h3>
        <p id="voice-save-description">{preferences.language === "hi" ? "सेव करने से पहले दर्ज की गई जानकारी जांचें।" : preferences.language === "te" ? "సేవ్ చేయడానికి ముందు నమోదు చేసిన వివరాలను పరిశీలించండి." : "Review the details before saving this work record."}</p>
        <dl>
          <div><dt>{text.contractor}</dt><dd>{reviewInput.contractorName}</dd></div>
          <div><dt>{text.workType}</dt><dd>{reviewInput.workCategory}</dd></div>
          <div><dt>{text.workDate}</dt><dd>{reviewInput.workDate}</dd></div>
          <div><dt>{text.workplace}</dt><dd>{reviewInput.workplace}</dd></div>
          <div><dt>{text.recordedTotal}</dt><dd>{formatPaise(reviewInput.agreedWagePaise)}</dd></div>
          <div><dt>{text.initialPayment}</dt><dd>{formatPaise(reviewPayment)}</dd></div>
          <div><dt>{text.advanceReceived}</dt><dd>{formatPaise(form.initialAdvance.trim() ? parseRupeesToPaise(form.initialAdvance) ?? 0 : 0)}</dd></div>
          <div><dt>{text.dueDate}</dt><dd>{form.paymentDueDate || "—"}</dd></div>
        </dl>
        <div className="form-actions voice-save-actions">
          <button className="button button-outline" type="button" onClick={() => setVoiceSavePromptOpen(false)} disabled={saving}>{preferences.language === "hi" ? "वापस जाकर जांचें" : preferences.language === "te" ? "తిరిగి వెళ్లి పరిశీలించండి" : "Go back and review"}</button>
          <button className="button button-danger" type="button" onClick={cancelForm} disabled={saving}>{preferences.language === "hi" ? "रद्द करें" : preferences.language === "te" ? "రద్దు చేయండి" : "Cancel"}</button>
          <button className="button button-primary" type="button" onClick={confirmVoiceSave} disabled={saving}>{saving ? text.save : preferences.language === "hi" ? "हाँ, सेव करें" : preferences.language === "te" ? "అవును, సేవ్ చేయండి" : "Yes, save work"}</button>
        </div>
      </section>
    </div>}
    </>}

    <div className="history-toolbar panel">
      <label className="search-field"><Search size={19} aria-hidden="true" /><span className="sr-only">{text.search}</span><input type="search" name="work-search" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.search} /></label>
      <label className="filter-field"><span>{text.periodFilter}</span><select aria-label={text.periodFilter} value={period} onChange={(event) => setPeriod(event.target.value as WorkPeriod)}>
        <option value="all">{text.allPeriod}</option><option value="day">{text.dayPeriod}</option><option value="week">{text.weekPeriod}</option><option value="month">{text.monthPeriod}</option>
      </select></label>
      <label className="filter-field"><span>{text.from}</span><input aria-label={text.from} type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
      <label className="filter-field"><span>{text.to}</span><input aria-label={text.to} type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
      {(search || fromDate || toDate || period !== "all") && <button className="clear-filter" type="button" onClick={() => { setSearch(""); setFromDate(""); setToDate(""); setPeriod("all"); }}>{text.clearFilters}</button>}
    </div>

    {loading ? <div className="panel empty-state" role="status"><p>{text.loading}</p></div> : filteredEntries.length === 0 ? (
      <div className="panel empty-state"><span className="empty-icon"><BriefcaseBusiness size={25} aria-hidden="true" /></span><h3>{entries.length ? text.noMatches : text.workEmptyTitle}</h3><p>{entries.length ? text.filterHint : text.workEmptyHint}</p>{!entries.length && <button className="button button-primary" type="button" onClick={openNewForm}><Plus size={18} aria-hidden="true" />{text.addWork}</button>}</div>
    ) : <div className="history-list" aria-label="Work records">
      {filteredEntries.map((entry) => <article className="history-card panel" key={entry.id}>
        <div className="history-card-main">
          <span className="company-avatar" aria-hidden="true">{entry.employer.charAt(0).toUpperCase()}</span>
          <div className="history-work"><h3>{entry.job}</h3><p>{entry.employer} · {entry.workplace}</p>{entry.contractorPhone && <a className="contractor-phone" href={`tel:${entry.contractorPhone}`}>{entry.contractorPhone}</a>}</div>
          <time className="history-date" dateTime={entry.date}><CalendarDays size={16} aria-hidden="true" />{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${entry.date}T00:00:00`))}</time>
          <strong className="history-wage">{formatPaise(entry.dailyWagePaise)}</strong>
          <span className={`badge ${entry.paid ? "badge-paid" : "badge-pending"}`}>{entry.paid ? <><Check size={14} aria-hidden="true" />{text.received}</> : entry.paidPaise > 0 ? text.partiallyPaid : <><Clock3 size={14} aria-hidden="true" />{text.unpaid}</>}</span>
        </div>
        <div className="history-card-meta">{entry.hours !== undefined && <span>{entry.hours} {text.hoursUnit}</span>}{entry.daysWorked !== undefined && <span>{entry.daysWorked} {text.workDays}</span>}{entry.agreedDailyWagePaise !== undefined && <span>{text.wage}: {formatPaise(entry.agreedDailyWagePaise)}</span>}<span>{text.received}: {formatPaise(entry.paidPaise)}</span><strong>{text.outstanding}: {formatPaise(entry.outstandingPaise)}</strong>{entry.dueDate && <span>{text.expectedBy} {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${entry.dueDate}T00:00:00`))}</span>}{entry.workDescription && <span>{entry.workDescription}</span>}{entry.skills.length ? <span>{entry.skills.join(" · ")}</span> : null}{entry.notes && <span className="saved-voice-note">{entry.notes}</span>}</div>
        <div className="history-card-actions">
          {entry.outstandingPaise > 0 && <button type="button" className="button button-outline" onClick={() => openPaymentForm(entry)}>{text.recordPayment}</button>}
          <button type="button" className="button button-outline" onClick={() => openEditForm(entry)}><Edit3 size={16} aria-hidden="true" />{text.edit}</button>
          <button type="button" className="button button-danger" onClick={() => void removeEntry(entry)}><Trash2 size={16} aria-hidden="true" />{text.delete}</button>
        </div>
        {payingRecordId === entry.id && <form className="payment-form panel" onSubmit={(event) => void submitPayment(event, entry)}>
          <label>{text.paymentAmount}<input type="number" inputMode="decimal" min="0.01" step="0.01" max={(entry.outstandingPaise / 100).toFixed(2)} value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} required /></label>
          <label>{text.paymentDate}<input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} required /></label>
          <span>Outstanding: {formatPaise(entry.outstandingPaise)}</span>
          <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : text.savePayment}</button><button className="button button-outline" type="button" onClick={() => { setPayingRecordId(null); setVoicePaymentActive(false); clearPendingVoiceTransaction(); }}>{text.cancel}</button></div>
        </form>}
      </article>)}
    </div>}
  </section>;
}
