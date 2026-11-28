import type {
  ConversationEntities,
  ConversationInterpretation,
  MissingField,
  SupportedIntent,
  SupportedLanguage
} from "../../server/ai/schema";
import { formatPaise, parseRupeesToPaise } from "../financial/wages";
import {
  createSubmissionId,
  createWorkRecord,
  recordAdvance,
  recordPayment,
  updateWorkRecord
} from "./workEntries";
import type {
  CreateWorkRecordOptions,
  RecordAdvanceInput,
  RecordPaymentInput,
  WorkRecordInput
} from "./workEntries";
import type { WorkEntry } from "../types/work";

type VoiceWriteIntent = Extract<SupportedIntent,
  "RECORD_WORK" | "RECORD_PAYMENT" | "RECORD_ADVANCE" | "CORRECT_RECORD">;

export type VoiceDraft = {
  intent: VoiceWriteIntent;
  entities: ConversationEntities;
  requestedAction: string;
};

type PendingActionBase = { summary: string };
export type VoicePendingAction =
  | (PendingActionBase & {
      kind: "work";
      input: WorkRecordInput;
      options: CreateWorkRecordOptions;
    })
  | (PendingActionBase & { kind: "payment"; input: RecordPaymentInput })
  | (PendingActionBase & { kind: "advance"; input: RecordAdvanceInput })
  | (PendingActionBase & { kind: "correction"; workRecordId: number; input: WorkRecordInput });

export type VoicePreparation =
  | { kind: "question"; draft: VoiceDraft; question: string }
  | { kind: "confirmation"; draft: VoiceDraft; action: VoicePendingAction }
  | { kind: "error"; message: string };

const fieldQuestions: Record<MissingField, Record<SupportedLanguage, string>> = {
  contractorName: {
    en: "Which contractor should I use?",
    hi: "किस ठेकेदार का नाम दर्ज करूं?",
    te: "ఏ కాంట్రాక్టర్ పేరును నమోదు చేయాలి?"
  },
  workDate: {
    en: "What date did you do this work?",
    hi: "आपने यह काम किस तारीख को किया?",
    te: "ఈ పని ఏ తేదీన చేశారు?"
  },
  workCategory: {
    en: "What kind of work did you do?",
    hi: "आपने किस तरह का काम किया?",
    te: "మీరు ఏ రకమైన పని చేశారు?"
  },
  workDescription: {
    en: "Describe the work you did.",
    hi: "आपने क्या काम किया? उसका विवरण बताएं।",
    te: "మీరు చేసిన పనిని వివరించండి."
  },
  workplace: {
    en: "Where did you do this work?",
    hi: "आपने यह काम कहां किया?",
    te: "ఈ పని ఎక్కడ చేశారు?"
  },
  workingHours: {
    en: "How many hours did you work per day?",
    hi: "आपने प्रतिदिन कितने घंटे काम किया?",
    te: "మీరు రోజుకు ఎన్ని గంటలు పని చేశారు?"
  },
  daysWorked: {
    en: "How many days did you work?",
    hi: "आपने कितने दिन काम किया?",
    te: "మీరు ఎన్ని రోజులు పని చేశారు?"
  },
  agreedWageRupees: {
    en: "What wage was agreed for this work?",
    hi: "इस काम के लिए कितनी मज़दूरी तय हुई?",
    te: "ఈ పనికి ఎంత కూలి నిర్ణయించారు?"
  },
  totalEarningsRupees: {
    en: "What were your total earnings for this work?",
    hi: "इस काम की कुल कमाई कितनी थी?",
    te: "ఈ పనికి మొత్తం సంపాదన ఎంత?"
  },
  paymentAmountRupees: {
    en: "How much payment did you receive? Say 0 if you received none.",
    hi: "आपको कितना भुगतान मिला? कुछ नहीं मिला तो 0 कहें।",
    te: "మీకు ఎంత చెల్లింపు అందింది? ఏదీ అందకపోతే 0 చెప్పండి."
  },
  paymentDate: {
    en: "When did you receive this money?",
    hi: "आपको यह पैसा कब मिला?",
    te: "ఈ డబ్బు మీకు ఎప్పుడు అందింది?"
  },
  advanceDate: {
    en: "When did you receive the advance?",
    hi: "आपको एडवांस किस तारीख को मिला?",
    te: "అడ్వాన్స్ ఏ తేదీన అందింది?"
  },
  advanceAmountRupees: {
    en: "How much advance did you receive? Say 0 if you received none.",
    hi: "आपको कितना एडवांस मिला? कुछ नहीं मिला तो 0 कहें।",
    te: "మీకు ఎంత అడ్వాన్స్ అందింది? ఏదీ అందకపోతే 0 చెప్పండి."
  },
  paymentDueDate: {
    en: "What date is payment due?",
    hi: "भुगतान किस तारीख तक मिलना है?",
    te: "చెల్లింపు ఏ తేదీకి రావాలి?"
  },
  recordReference: {
    en: "Which recorded work day should I use? Please mention its date or work.",
    hi: "किस दर्ज किए काम का उपयोग करूं? उसकी तारीख या काम बताएं।",
    te: "ఏ నమోదు చేసిన పని రోజును ఉపయోగించాలి? దాని తేదీ లేదా పనిని చెప్పండి."
  },
  requestedAction: {
    en: "What change would you like to make?",
    hi: "आप कौन-सा बदलाव करना चाहते हैं?",
    te: "మీరు ఏ మార్పు చేయాలనుకుంటున్నారు?"
  }
};

function isWriteIntent(intent: SupportedIntent): intent is VoiceWriteIntent {
  return intent === "RECORD_WORK" || intent === "RECORD_PAYMENT" ||
    intent === "RECORD_ADVANCE" || intent === "CORRECT_RECORD";
}

function mergeEntities(previous: ConversationEntities, current: ConversationEntities): ConversationEntities {
  const merged = { ...previous, language: current.language };
  for (const key of Object.keys(current) as Array<keyof ConversationEntities>) {
    if (key === "language") continue;
    const value = current[key];
    if (value !== null) Object.assign(merged, { [key]: value });
  }
  return merged;
}

export function updateVoiceDraft(
  result: ConversationInterpretation,
  previous: VoiceDraft | null
): VoiceDraft | null {
  if (result.intent === "CANCEL" || result.intent === "CONFIRM") return previous;
  if (!isWriteIntent(result.intent)) {
    if (result.intent === "UNKNOWN" && previous) {
      return { ...previous, entities: mergeEntities(previous.entities, result.entities) };
    }
    return null;
  }
  const sameIntent = previous?.intent === result.intent;
  return {
    intent: result.intent,
    entities: sameIntent ? mergeEntities(previous.entities, result.entities) : result.entities,
    requestedAction: result.requestedAction.trim() || (sameIntent ? previous.requestedAction : "")
  };
}

function amountPaise(value: number | null): number | null {
  if (value === null) return null;
  return parseRupeesToPaise(String(value));
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
}

function matchingContractor(entries: WorkEntry[], name: string): WorkEntry[] {
  const contractorName = normalize(name);
  return entries.filter((entry) => normalize(entry.employer) === contractorName);
}

function recordReferenceMatches(entry: WorkEntry, reference: string): boolean {
  const needle = normalize(reference);
  return [entry.employer, entry.job, entry.workDescription ?? "", entry.workplace, entry.date]
    .some((value) => normalize(value).includes(needle) || needle.includes(normalize(value)));
}

function formatDate(date: string, language: SupportedLanguage): string {
  const locale = language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${date}T00:00:00`));
}

function ask(field: MissingField, draft: VoiceDraft, language: SupportedLanguage): VoicePreparation {
  return { kind: "question", draft, question: fieldQuestions[field][language] };
}

function candidateQuestion(entries: WorkEntry[], language: SupportedLanguage): string {
  const examples = entries.slice(0, 4)
    .map((entry) => `${formatDate(entry.date, language)} — ${entry.job}, ${formatPaise(entry.outstandingPaise)}`)
    .join("; ");
  if (language === "hi") return `इस ठेकेदार के कई काम बाकी हैं। इनमें से किस पर भुगतान लागू करूं: ${examples}?`;
  if (language === "te") return `ఈ కాంట్రాక్టర్‌కు పలు పని రికార్డులు బకాయిగా ఉన్నాయి. ఏ పనికి చెల్లింపును వర్తింపజేయాలి: ${examples}?`;
  return `There are several unpaid work records for this contractor. Which one should receive the payment: ${examples}?`;
}

function failure(language: SupportedLanguage, key: "noOutstanding" | "overpayment" | "noCorrection" | "ambiguousCorrection" | "noChange"): string {
  const messages: Record<typeof key, Record<SupportedLanguage, string>> = {
    noOutstanding: {
      en: "I could not find an unpaid work record for this contractor. Record the work first; nothing was saved.",
      hi: "इस ठेकेदार के लिए कोई बाकी काम का रिकॉर्ड नहीं मिला। पहले काम दर्ज करें; कुछ सेव नहीं हुआ।",
      te: "ఈ కాంట్రాక్టర్‌కు బకాయి పని రికార్డు కనిపించలేదు. ముందుగా పనిని నమోదు చేయండి; ఏదీ సేవ్ కాలేదు."
    },
    overpayment: {
      en: "That payment is more than the selected work's remaining balance. Nothing was saved. Record any extra money separately as an advance if that is what happened.",
      hi: "यह भुगतान चुने गए काम की बाकी रकम से अधिक है। कुछ सेव नहीं हुआ। अतिरिक्त रकम एडवांस थी तो उसे अलग दर्ज करें।",
      te: "ఈ చెల్లింపు ఎంచుకున్న పనికి మిగిలిన బకాయి కంటే ఎక్కువ. ఏదీ సేవ్ కాలేదు. అదనపు మొత్తం అడ్వాన్స్ అయితే విడిగా నమోదు చేయండి."
    },
    noCorrection: {
      en: "I could not find that saved work record. Please name its contractor and date; nothing was changed.",
      hi: "वह सेव किया हुआ काम का रिकॉर्ड नहीं मिला। कृपया ठेकेदार और तारीख बताएं; कुछ नहीं बदला।",
      te: "ఆ సేవ్ చేసిన పని రికార్డు కనిపించలేదు. కాంట్రాక్టర్, తేదీ చెప్పండి; ఏదీ మారలేదు."
    },
    ambiguousCorrection: {
      en: "More than one saved work record matches. Please mention its date or work; nothing was changed.",
      hi: "एक से अधिक काम के रिकॉर्ड मिले। कृपया तारीख या काम बताएं; कुछ नहीं बदला।",
      te: "ఒకటి కంటే ఎక్కువ పని రికార్డులు సరిపోతున్నాయి. తేదీ లేదా పనిని చెప్పండి; ఏదీ మారలేదు."
    },
    noChange: {
      en: "I could not identify a new value to change. Say the corrected date, work type, description, site, hours, days, wage or due date; nothing was changed.",
      hi: "बदलने के लिए नई जानकारी नहीं मिली। सही तारीख, काम, विवरण, जगह, घंटे, दिन, मज़दूरी या भुगतान तारीख बताएं; कुछ नहीं बदला।",
      te: "మార్చడానికి కొత్త వివరాలు గుర్తించలేదు. సరైన తేదీ, పని, వివరణ, స్థలం, గంటలు, రోజులు, కూలి లేదా గడువు తేదీ చెప్పండి; ఏదీ మారలేదు."
    }
  };
  return messages[key][language];
}

function summaryForWork(
  input: WorkRecordInput,
  paymentPaise: number,
  paymentDate: string | undefined,
  advancePaise: number,
  advanceDate: string | undefined,
  language: SupportedLanguage
): string {
  const date = formatDate(input.workDate, language);
  const details = [
    input.workDescription,
    input.workplace ? `${language === "hi" ? "जगह" : language === "te" ? "స్థలం" : "site"} ${input.workplace}` : undefined,
    input.workingHours !== undefined ? `${input.workingHours} ${language === "hi" ? "घंटे/दिन" : language === "te" ? "గంటలు/రోజు" : "hours/day"}` : undefined,
    input.daysWorked !== undefined ? `${input.daysWorked} ${language === "hi" ? "दिन" : language === "te" ? "రోజులు" : "days"}` : undefined,
    input.agreedDailyWagePaise !== undefined
      ? `${language === "hi" ? "दैनिक मज़दूरी" : language === "te" ? "రోజువారీ కూలి" : "daily wage"} ${formatPaise(input.agreedDailyWagePaise)}`
      : undefined,
    `${language === "hi" ? "कुल कमाई" : language === "te" ? "మొత్తం సంపాదన" : "total earnings"} ${formatPaise(input.agreedWagePaise)}`,
    `${language === "hi" ? "मिला भुगतान" : language === "te" ? "అందిన చెల్లింపు" : "payment received"} ${formatPaise(paymentPaise)}${paymentDate && paymentPaise > 0 ? ` (${formatDate(paymentDate, language)})` : ""}`,
    `${language === "hi" ? "एडवांस" : language === "te" ? "అడ్వాన్స్" : "advance received"} ${formatPaise(advancePaise)}${advanceDate && advancePaise > 0 ? ` (${formatDate(advanceDate, language)})` : ""}${advancePaise > 0 ? `; ${language === "hi" ? "अभी मज़दूरी में लागू नहीं" : language === "te" ? "ఇది ఇంకా కూలికి వర్తించలేదు" : "not applied to wages"}` : ""}`,
    `${language === "hi" ? "बाकी" : language === "te" ? "బకాయి" : "pending"} ${formatPaise(input.agreedWagePaise - paymentPaise)}`,
    input.paymentDueDate
      ? `${language === "hi" ? "भुगतान की तारीख" : language === "te" ? "చెల్లింపు గడువు" : "payment due"} ${formatDate(input.paymentDueDate, language)}`
      : undefined,
    input.contractorPhone
      ? `${language === "hi" ? "ठेकेदार का फ़ोन" : language === "te" ? "కాంట్రాక్టర్ ఫోన్" : "contractor phone"} ${input.contractorPhone}`
      : undefined,
    input.skills?.length
      ? `${language === "hi" ? "कौशल" : language === "te" ? "నైపుణ్యాలు" : "skills"} ${input.skills.join(", ")}`
      : undefined,
    input.notes
      ? `${language === "hi" ? "वॉइस नोट" : language === "te" ? "వాయిస్ నోట్" : "voice note"} ${input.notes}`
      : undefined
  ].filter((value): value is string => Boolean(value));
  if (language === "hi") return `${date} को ${input.contractorName} के लिए ${input.workCategory} का काम: ${details.join("; ")}। पुष्टि करने तक कुछ सेव नहीं होगा।`;
  if (language === "te") return `${date}న ${input.contractorName} కోసం ${input.workCategory} పని: ${details.join("; ")}. మీరు నిర్ధారించే వరకు ఏదీ సేవ్ కాదు.`;
  return `${input.workCategory} work for ${input.contractorName} on ${date}: ${details.join("; ")}. Nothing is saved until you confirm.`;
}

function summaryForPayment(entry: WorkEntry, amount: number, date: string, language: SupportedLanguage): string {
  if (language === "hi") return `${entry.employer} से ${formatDate(date, language)} को मिले ${formatPaise(amount)} को ${formatDate(entry.date, language)} के ${entry.job} काम में दर्ज करें। पुष्टि तक कुछ सेव नहीं होगा।`;
  if (language === "te") return `${entry.employer} నుంచి ${formatDate(date, language)}న అందిన ${formatPaise(amount)}ను ${formatDate(entry.date, language)} ${entry.job} పనికి నమోదు చేయండి. నిర్ధారించే వరకు సేవ్ కాదు.`;
  return `Record ${formatPaise(amount)} received from ${entry.employer} on ${formatDate(date, language)} against ${entry.job} work from ${formatDate(entry.date, language)}. Nothing is saved until you confirm.`;
}

function summaryForAdvance(name: string, amount: number, date: string, language: SupportedLanguage): string {
  if (language === "hi") return `${name} से ${formatDate(date, language)} को मिला ${formatPaise(amount)} एडवांस दर्ज करें। यह अभी किसी मज़दूरी में लागू नहीं होगा। पुष्टि तक कुछ सेव नहीं होगा।`;
  if (language === "te") return `${name} నుంచి ${formatDate(date, language)}న అందిన ${formatPaise(amount)} అడ్వాన్స్‌ను నమోదు చేయండి. ఇది ఇంకా ఏ కూలికి వర్తించదు. నిర్ధారించే వరకు సేవ్ కాదు.`;
  return `Record the ${formatPaise(amount)} advance received from ${name} on ${formatDate(date, language)}. It will remain unallocated until applied to earned wages. Nothing is saved until you confirm.`;
}

function findCorrectionEntry(draft: VoiceDraft, entries: WorkEntry[]): WorkEntry[] {
  let candidates = draft.entities.contractorName
    ? matchingContractor(entries, draft.entities.contractorName)
    : entries;
  if (draft.entities.workDate) candidates = candidates.filter((entry) => entry.date === draft.entities.workDate);
  if (draft.entities.recordReference) {
    const matching = candidates.filter((entry) => recordReferenceMatches(entry, draft.entities.recordReference!));
    if (matching.length) candidates = matching;
  }
  return candidates;
}

export function prepareVoiceAction(
  draft: VoiceDraft,
  entries: WorkEntry[],
  language: SupportedLanguage
): VoicePreparation {
  const entities = draft.entities;
  if (draft.intent === "RECORD_WORK") {
    const required: Array<[MissingField, boolean]> = [
      ["contractorName", !entities.contractorName],
      ["workCategory", !entities.workCategory],
      ["agreedWageRupees",
        (entities.agreedWageRupees === null || entities.agreedWageRupees <= 0) &&
        (entities.totalEarningsRupees === null || entities.totalEarningsRupees <= 0)],
      ["workingHours", entities.workingHours === null || entities.workingHours <= 0],
      ["daysWorked", entities.daysWorked === null],
      ["workDate", !entities.workDate],
      ["workDescription", !entities.workDescription],
      ["workplace", !entities.workplace],
      ["paymentAmountRupees", entities.paymentAmountRupees === null],
      ["advanceAmountRupees", entities.advanceAmountRupees === null],
      ["paymentDueDate", !entities.paymentDueDate]
    ];
    const missing = required.find(([, isMissing]) => isMissing)?.[0];
    if (missing) return ask(missing, draft, language);
    if ((entities.paymentAmountRupees ?? 0) > 0 && !entities.paymentDate) {
      return ask("paymentDate", draft, language);
    }
    if ((entities.advanceAmountRupees ?? 0) > 0 && !entities.advanceDate) {
      return ask("advanceDate", draft, language);
    }
    const initialPaymentPaise = amountPaise(entities.paymentAmountRupees) ?? 0;
    const initialAdvancePaise = amountPaise(entities.advanceAmountRupees) ?? 0;
    const dailyWagePaise = amountPaise(entities.agreedWageRupees);
    const daysWorked = entities.daysWorked ?? undefined;
    const agreedWagePaise = amountPaise(entities.totalEarningsRupees) ??
      (dailyWagePaise ? dailyWagePaise * (daysWorked ?? 1) : null);
    if (!agreedWagePaise || !Number.isSafeInteger(agreedWagePaise)) {
      return { kind: "error", message: fieldQuestions.agreedWageRupees[language] };
    }
    if (initialPaymentPaise > agreedWagePaise) return { kind: "error", message: failure(language, "overpayment") };
    const workDate = entities.workDate!;
    const input: WorkRecordInput = {
      contractorName: entities.contractorName!,
      contractorPhone: entities.contractorPhone ?? undefined,
      workCategory: entities.workCategory!,
      workDescription: entities.workDescription ?? undefined,
      workplace: entities.workplace ?? "",
      workDate,
      workingHours: entities.workingHours && entities.workingHours > 0 ? entities.workingHours : undefined,
      daysWorked,
      agreedDailyWagePaise: dailyWagePaise ?? undefined,
      agreedWagePaise,
      paymentDueDate: entities.paymentDueDate ?? undefined,
      skills: entities.skills ?? undefined,
      notes: entities.notes ?? undefined
    };
    const initialPaymentDate = entities.paymentDate ?? undefined;
    const initialAdvanceDate = entities.advanceDate ?? undefined;
    const options: CreateWorkRecordOptions = {
      submissionId: createSubmissionId(),
      ...(initialPaymentPaise > 0 ? { initialPaymentPaise, initialPaymentDate: initialPaymentDate! } : {}),
      ...(initialAdvancePaise > 0 ? { initialAdvancePaise, initialAdvanceDate: initialAdvanceDate! } : {})
    };
    return {
      kind: "confirmation",
      draft,
      action: {
        kind: "work",
        input,
        options,
        summary: summaryForWork(input, initialPaymentPaise,
          initialPaymentPaise > 0 ? initialPaymentDate : undefined,
          initialAdvancePaise, initialAdvancePaise > 0 ? initialAdvanceDate : undefined, language)
      }
    };
  }

  if (draft.intent === "RECORD_PAYMENT") {
    const missing: MissingField | null = !entities.contractorName
      ? "contractorName"
      : !entities.paymentAmountRupees || entities.paymentAmountRupees <= 0
        ? "paymentAmountRupees"
        : !entities.paymentDate
          ? "paymentDate"
          : null;
    if (missing) return ask(missing, draft, language);
    const amount = amountPaise(entities.paymentAmountRupees);
    if (!amount) return { kind: "error", message: fieldQuestions.paymentAmountRupees[language] };
    let candidates = matchingContractor(entries, entities.contractorName!).filter((entry) => entry.outstandingPaise > 0);
    if (entities.workDate) candidates = candidates.filter((entry) => entry.date === entities.workDate);
    if (entities.recordReference) {
      const matching = candidates.filter((entry) => recordReferenceMatches(entry, entities.recordReference!));
      if (matching.length) candidates = matching;
    }
    if (!candidates.length) return { kind: "error", message: failure(language, "noOutstanding") };
    if (candidates.length > 1) return {
      kind: "question",
      draft,
      question: candidateQuestion(candidates, language)
    };
    const [entry] = candidates;
    if (amount > entry.outstandingPaise) return { kind: "error", message: failure(language, "overpayment") };
    const input: RecordPaymentInput = {
      submissionId: createSubmissionId(),
      paymentDate: entities.paymentDate!,
      amountPaise: amount,
      allocations: [{ workRecordId: entry.id, amountPaise: amount }]
    };
    return {
      kind: "confirmation",
      draft,
      action: { kind: "payment", input, summary: summaryForPayment(entry, amount, entities.paymentDate!, language) }
    };
  }

  if (draft.intent === "RECORD_ADVANCE") {
    const advanceDate = entities.advanceDate;
    const missing: MissingField | null = !entities.contractorName
      ? "contractorName"
      : !entities.advanceAmountRupees || entities.advanceAmountRupees <= 0
        ? "advanceAmountRupees"
        : !advanceDate
          ? "advanceDate"
          : null;
    if (missing) return ask(missing, draft, language);
    const amount = amountPaise(entities.advanceAmountRupees);
    if (!amount) return { kind: "error", message: fieldQuestions.advanceAmountRupees[language] };
    const input: RecordAdvanceInput = {
      submissionId: createSubmissionId(),
      contractorName: entities.contractorName!,
      amountPaise: amount,
      receivedDate: advanceDate!
    };
    return {
      kind: "confirmation",
      draft,
      action: { kind: "advance", input, summary: summaryForAdvance(input.contractorName, amount, input.receivedDate, language) }
    };
  }

  if (!entities.recordReference) return ask("recordReference", draft, language);
  if (!draft.requestedAction) return ask("requestedAction", draft, language);
  const candidates = findCorrectionEntry(draft, entries);
  if (!candidates.length) return { kind: "error", message: failure(language, "noCorrection") };
  if (candidates.length > 1) return {
    kind: "question",
    draft,
    question: candidateQuestion(candidates, language)
  };
  const [entry] = candidates;
  const hasChange = entities.workDate !== null || entities.workCategory !== null ||
    entities.workDescription !== null || entities.daysWorked !== null ||
    entities.workplace !== null || entities.workingHours !== null ||
    entities.agreedWageRupees !== null || entities.totalEarningsRupees !== null || entities.paymentDueDate !== null;
  if (!hasChange) return { kind: "error", message: failure(language, "noChange") };
  const daysWorked = entities.daysWorked ?? entry.daysWorked;
  const dailyWagePaise = amountPaise(entities.agreedWageRupees) ?? entry.agreedDailyWagePaise;
  const wagePaise = amountPaise(entities.totalEarningsRupees) ??
    (dailyWagePaise ? dailyWagePaise * (daysWorked ?? 1) : entry.dailyWagePaise);
  const input: WorkRecordInput = {
    contractorName: entry.employer,
    contractorPhone: entry.contractorPhone,
    workCategory: entities.workCategory ?? entry.job,
    workDescription: entities.workDescription ?? entry.workDescription,
    workplace: entities.workplace ?? entry.workplace,
    workDate: entities.workDate ?? entry.date,
    workingHours: entities.workingHours ?? entry.hours,
    daysWorked,
    agreedDailyWagePaise: dailyWagePaise,
    agreedWagePaise: wagePaise,
    paymentDueDate: entities.paymentDueDate ?? entry.dueDate,
    skills: entry.skills,
    notes: entry.notes
  };
  const summary = language === "hi"
    ? `${formatDate(entry.date, language)} के ${entry.job} रिकॉर्ड को ${draft.requestedAction} के अनुसार बदलें। पुष्टि तक कुछ नहीं बदलेगा।`
    : language === "te"
      ? `${formatDate(entry.date, language)} ${entry.job} రికార్డును “${draft.requestedAction}” ప్రకారం మార్చండి. నిర్ధారించే వరకు ఏదీ మారదు.`
      : `Change the ${entry.job} record from ${formatDate(entry.date, language)} as requested: ${draft.requestedAction}. Nothing changes until you confirm.`;
  return {
    kind: "confirmation",
    draft,
    action: { kind: "correction", workRecordId: entry.id, input, summary }
  };
}

export async function executeVoiceAction(action: VoicePendingAction): Promise<void> {
  switch (action.kind) {
    case "work":
      await createWorkRecord(action.input, action.options);
      return;
    case "payment":
      await recordPayment(action.input);
      return;
    case "advance":
      await recordAdvance(action.input);
      return;
    case "correction":
      await updateWorkRecord(action.workRecordId, action.input);
      return;
  }
}
