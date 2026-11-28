import type { AppLanguage } from "../services/preferences";
import { formatPaise, totalEarned, totalPending } from "../financial/wages";
import type { WorkEntry } from "../types/work";
import type { ConversationEntities, ConversationInterpretation, MissingField, SupportedIntent, SupportedLanguage } from "../../server/ai/schema";

export type LocalFallbackResult = {
  message: string;
  href?: "/work" | "/guardian";
  result?: ConversationInterpretation;
};

function languageLocale(language: AppLanguage): string {
  return language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN";
}

function currency(amountPaise: number, language: AppLanguage): string {
  return new Intl.NumberFormat(languageLocale(language), {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amountPaise % 100 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(amountPaise / 100);
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase(languageLocale("en"));
}

export function isAffirmativeConfirmation(text: string): boolean {
  const value = normalize(text).replace(/[.!?।،,]+/gu, " ").replace(/\s+/g, " ").trim();
  return new Set([
    "yes", "yeah", "yep", "yup", "ok", "okay", "confirm", "confirmed", "save", "save it",
    "haan", "han", "हाँ", "हां", "जी", "ठीक है", "हाँ सेव करें", "हां सेव करें",
    "అవును", "అవునండి", "సరే", "అవును సేవ్ చేయండి", "సరే సేవ్ చేయండి"
  ]).has(value);
}

export function isNegativeConfirmation(text: string): boolean {
  const value = normalize(text).replace(/[.!?।،,]+/gu, " ").replace(/\s+/g, " ").trim();
  return new Set([
    "no", "no cancel", "cancel", "discard", "don't save", "do not save", "stop",
    "नहीं", "नही", "नहीं सेव करें", "नही सेव करें", "रद्द", "रद्द करें", "कैंसल", "मत सेव करें",
    "వద్దు", "వద్దు రద్దు చేయండి", "రద్దు", "రద్దు చేయండి", "క్యాన్సిల్", "సేవ్ చేయవద్దు"
  ]).has(value);
}

function contractorFromText(text: string, entries: WorkEntry[]): string | null {
  const content = normalize(text);
  return [...new Set(entries.map(({ employer }) => employer))]
    .sort((a, b) => b.length - a.length)
    .find((name) => content.includes(normalize(name))) ?? null;
}

function queryKind(text: string, language: AppLanguage): "reminder" | "pending" | "earnings" | "history" | null {
  const input = text.toLocaleLowerCase(languageLocale(language));
  if (language === "hi") {
    if (/याद दिला|रिमाइंडर|भुगतान याद/.test(input)) return "reminder";
    if (/बकाया|बाकी मज़दूरी|बाकी मजदूरी|कितना बाकी/.test(input)) return "pending";
    if (/कुल कमाई|कितना कमाया|कमाई/.test(input)) return "earnings";
    if (/काम का इतिहास|काम के रिकॉर्ड|कहां काम/.test(input)) return "history";
    return null;
  }
  if (language === "te") {
    if (/గుర్తు చేయ|రిమైండర్|చెల్లింపు అడుగు/.test(input)) return "reminder";
    if (/బకాయి|రావాల్సిన కూలి|ఎంత రావాలి/.test(input)) return "pending";
    if (/మొత్తం సంపాదన|ఎంత సంపాదించ|సంపాదన/.test(input)) return "earnings";
    if (/పని చరిత్ర|పని రికార్డులు|ఎక్కడ పని/.test(input)) return "history";
    return null;
  }
  if (/\b(remind(?:er)?|payment reminder|ask(?:ing)? for payment)\b/.test(input)) return "reminder";
  if (/\b(pending|unpaid|outstanding|wage balance|balance due|contractor balance|balance)\b/.test(input)) return "pending";
  if (/\b(total earnings?|how much (?:did i )?earn|income)\b/.test(input)) return "earnings";
  if (/\b(work history|work records|where did i work|recent work)\b/.test(input)) return "history";
  return null;
}

function dateLabel(date: string, language: AppLanguage): string {
  return new Intl.DateTimeFormat(languageLocale(language), { day: "numeric", month: "short" })
    .format(new Date(`${date}T00:00:00`));
}

function normalizeDigits(text: string): string {
  const numeralSets = ["०१२३४५६७८९", "౦౧౨౩౪౫౬౭౮౯"];
  return [...text].map((character) => {
    for (const numerals of numeralSets) {
      const index = numerals.indexOf(character);
      if (index >= 0) return String(index);
    }
    return character;
  }).join("");
}

function currentIndiaDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function validDate(year: string, month: string, day: string): string | null {
  const result = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = new Date(`${result}T00:00:00.000Z`);
  return parsed.getUTCFullYear() === Number(year) &&
    parsed.getUTCMonth() + 1 === Number(month) &&
    parsed.getUTCDate() === Number(day)
    ? result
    : null;
}

function dateFromText(text: string, language: AppLanguage): string | null {
  const normalized = normalizeDigits(text);
  const iso = normalized.match(/\b(20\d{2}-\d{1,2}-\d{1,2})\b/);
  if (iso) {
    const [year, month, day] = iso[1]!.split("-");
    return validDate(year!, month!, day!);
  }
  const numeric = normalized.match(/\b(\d{1,2})[/. -](\d{1,2})[/. -](20\d{2})\b/);
  if (numeric) return validDate(numeric[3]!, numeric[2]!, numeric[1]!);
  if (/\btoday\b|आज|ఈ రోజు|నేడు/i.test(normalized)) return currentIndiaDate();
  if (/\byesterday\b|कल|నిన్న/i.test(normalized)) return shiftDate(currentIndiaDate(), -1);
  if (/\btomorrow\b/i.test(normalized)) return shiftDate(currentIndiaDate(), 1);
  if (language === "hi" && /आज/.test(normalized)) return currentIndiaDate();
  return null;
}

function numberAfter(text: string, pattern: RegExp): number | null {
  const normalized = normalizeDigits(text);
  const match = normalized.match(pattern);
  if (!match) return null;
  const value = match[1];
  if (value && /^\d+(?:\.\d+)?$/.test(value)) return Number(value);
  const word = value?.toLocaleLowerCase();
  const words: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
    ఒకటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10
  };
  return word ? words[word] ?? null : null;
}

function parseAmount(raw: string): number | null {
  const normalized = raw.replace(/,/g, "").trim();
  const thousands = /k$/iu.test(normalized);
  const amount = Number(thousands ? normalized.slice(0, -1) : normalized);
  const value = thousands ? amount * 1000 : amount;
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function amountAfter(text: string, phrase: string): number | null {
  const normalized = normalizeDigits(text);
  const match = normalized.match(new RegExp(
    `(?:${phrase})\\s*(?:(?:₹|rs\\.?|inr)\\s*)?([\\d,]+(?:\\.\\d{1,2})?\\s*k?)`,
    "iu"
  ));
  if (!match?.[1]) return null;
  return parseAmount(match[1]);
}

function amountBefore(text: string, phrase: string): number | null {
  const normalized = normalizeDigits(text);
  const match = normalized.match(new RegExp(
    `(?:₹|rs\\.?|inr)?\\s*([\\d,]+(?:\\.\\d{1,2})?\\s*k?)\\s*(?:rupees?|रुपये|रुपए|రూపాయలు?)?\\s*(?:${phrase})`,
    "iu"
  ));
  if (!match?.[1]) return null;
  return parseAmount(match[1]);
}

function extractWorkEntities(text: string, entries: WorkEntry[], language: AppLanguage): ConversationEntities {
  const input = normalizeDigits(text);
  const lower = input.toLocaleLowerCase(languageLocale(language));
  const knownContractor = contractorFromText(input, entries);
  const contractorMatch = knownContractor ? null : input.match(
    /(?:\bfor\b|\bwith\b|\bfrom\b)\s+([\p{L}][\p{L}'-]*(?:\s+(?!and\b|i\b|we\b|today\b|yesterday\b)[\p{L}][\p{L}'-]*)?)(?=\s+(?:and\b|as\b|at\b|for\b|today\b|yesterday\b|काम|के लिए|దగ్గర|కోసం)|[,।]|$)/iu
  );
  const namedContractor = input.match(
    /\b(?:contractor|employer)\s*(?:name\s*)?(?:is|:|to)\s*([\p{L}][\p{L}'-]*(?:\s+(?!and\b|i\b|we\b|today\b|yesterday\b)[\p{L}][\p{L}'-]*)?)(?=\s+(?:and|i|we|he|she|today|yesterday|for|as|at|got|received|worked|earned)\b|[,.;।]|$)/iu
  );
  const hindiContractor = input.match(/([\p{L}][\p{L}'-]*)\s+(?:के लिए|के पास|के साथ)/u);
  const teluguContractor = input.match(/([\p{L}][\p{L}'-]*)\s+(?:దగ్గర|కోసం|తో)/u);
  const contractorName = knownContractor ?? namedContractor?.[1]?.trim() ?? contractorMatch?.[1]?.trim() ??
    hindiContractor?.[1] ?? teluguContractor?.[1] ?? null;

  const categoryTerms = [
    "electrician", "mason", "carpenter", "plumber", "painter", "farmer", "farm worker", "driver", "cleaner",
    "इलेक्ट्रीशियन", "मिस्त्री", "राजमिस्त्री", "बढ़ई", "बढ़ईगीरी", "प्लंबर", "पेंटर", "किसान", "मज़दूर", "मजदूर",
    "ఎలక్ట్రీషియన్", "మేస్త్రీ", "వడ్రంగి", "కార్పెంటర్", "ప్లంబర్", "పెయింటర్", "రైతు", "కూలీ"
  ];
  const category = categoryTerms.find((term) => lower.includes(term.toLocaleLowerCase(languageLocale(language)))) ?? null;
  const siteMatch = input.match(/(?:\bat\b|\bsite(?:d)?\s+(?:at|in)\b|\bsite\b|साइट|स्थल|స్థలం|సైట్)\s+([\p{L}\d][\p{L}\d -]{0,50}?)(?=(?:\s*(?:पर|में|లో)(?:\s|[,।]|$)|\s+(?:for\b|today\b|yesterday\b|worked\b|పని|గంటలు|hours?\b))|[,।]|$)/iu);
  const hours = numberAfter(input, /(?:\bfor\s+)?(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|ఒకటి|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది)\s*(?:hours?\b|hrs?\b|h\b|घंटे|घंटा|గంటలు|గంట)/iu);
  const days = numberAfter(input, /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|एक|दो|तीन|चार|पांच|पाँच|छह|सात|आठ|नौ|दस|ఒకటి|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది)\s*(?:days?\b|दिन|రోజులు?)/iu);

  const totalEarningsRupees = amountAfter(input, "\\b(?:earned|earnings|gained|gain|made|total earnings|total wage)\\b|कुल कमाई|कमाए|कमाई|సంపాదించా\\p{L}*|మొత్తం సంపాదన");
  const agreedWageRupees = amountAfter(input, "\\b(?:daily wage|wage per day|agreed wage|wage is)\\b|दैनिक मज़दूरी|रोज़ की मज़दूरी|रोजు కూలి|రోజువారీ కూలి");
  const paymentPhrases = "\\b(?:received|got|have\\s+got|have\\s+get|got paid|paid me|payment received|get)\\b|मिले|मिला|प्राप्त हुए|అందింది|వచ్చింది|పొందాను";
  const paymentAmountRupees = amountAfter(input, paymentPhrases) ?? amountBefore(input, paymentPhrases);
  const advancePhrases = "\\badvance\\b|एडवांस|अग्रिम|అడ్వాన్స్";
  const advanceAmountRupees = amountAfter(input, advancePhrases) ?? amountBefore(input, advancePhrases);
  const date = dateFromText(input, language);
  const explicitDate = date ?? null;
  const descMatch = input.match(/(?:work description|काम का विवरण|పని వివరణ)\s*[:=-]\s*([^,।.]+)/iu);
  const dueDateMatch = input.match(/(?:due|payment due|भुगतान की तारीख|చెల్లింపు గడువు)\s*(?:on|date|को|తేదీ)?\s*[:=-]?\s*(20\d{2}-\d{2}-\d{2})/iu);
  const phoneMatch = input.match(/(?:phone|mobile|number|फोन|मोबाइल|ఫోన్|నంబర్)\s*(?:number|నంబరు)?\s*(?:is|హె|है|:)?\s*([+\d][\d\s-]{7,18}\d)/iu);
  const skillsMatch = input.match(/(?:skills?|నైపుణ్యాలు|कौशल)\s*[:=-]\s*(.*?)(?=(?:,\s*|\s+)(?:voice note|notes?)\s*[:=-]|[।.]|$)/iu);
  const notesMatch = input.match(/(?:voice note|notes?|గమనిక|नोट)\s*[:=-]\s*([^।.]+)/iu);
  return {
    contractorName,
    contractorPhone: phoneMatch?.[1]?.replace(/\s+/g, " ").trim() ?? null,
    workDate: explicitDate,
    workCategory: category,
    workDescription: descMatch?.[1]?.trim() || null,
    workplace: siteMatch?.[1]?.trim() || null,
    paymentDate: paymentAmountRupees !== null ? explicitDate : null,
    advanceDate: advanceAmountRupees !== null ? explicitDate : null,
    workingHours: hours,
    daysWorked: days,
    agreedWageRupees,
    totalEarningsRupees,
    paymentAmountRupees,
    advanceAmountRupees,
    paymentDueDate: dueDateMatch?.[1] ?? null,
    skills: skillsMatch?.[1]?.split(/\s*,\s*/u).map((skill) => skill.trim()).filter(Boolean) ?? null,
    notes: notesMatch?.[1]?.trim() ?? null,
    recordReference: null,
    language
  };
}

function localWorkInterpretation(
  text: string,
  entities: ConversationEntities,
  language: SupportedLanguage
): ConversationInterpretation {
  const missingFields: MissingField[] = [];
  if (!entities.contractorName) missingFields.push("contractorName" as const);
  if (!entities.workDate) missingFields.push("workDate" as const);
  if (!entities.workCategory) missingFields.push("workCategory" as const);
  if ((!entities.agreedWageRupees || entities.agreedWageRupees <= 0) &&
    (!entities.totalEarningsRupees || entities.totalEarningsRupees <= 0)) {
    missingFields.push("agreedWageRupees" as const);
  }
  if ((entities.paymentAmountRupees ?? 0) > 0 && !entities.paymentDate) missingFields.push("paymentDate");
  if ((entities.advanceAmountRupees ?? 0) > 0 && !entities.advanceDate) missingFields.push("advanceDate");
  const questions: Partial<Record<MissingField, Record<SupportedLanguage, string>>> = {
    contractorName: { en: "Which contractor should I use?", hi: "किस ठेकेदार का नाम दर्ज करूं?", te: "ఏ కాంట్రాక్టర్ పేరును నమోదు చేయాలి?" },
    workDate: { en: "What date did you do this work?", hi: "आपने यह काम किस तारीख को किया?", te: "ఈ పని ఏ తేదీన చేశారు?" },
    workCategory: { en: "What kind of work did you do?", hi: "आपने किस तरह का काम किया?", te: "మీరు ఏ రకమైన పని చేశారు?" },
    agreedWageRupees: { en: "What was your agreed daily wage or total earnings?", hi: "तय दैनिक मज़दूरी या कुल कमाई कितनी थी?", te: "అంగీకరించిన రోజువారీ కూలి లేదా మొత్తం సంపాదన ఎంత?" },
    paymentDate: { en: "When did you receive this payment?", hi: "आपको यह भुगतान किस तारीख को मिला?", te: "ఈ చెల్లింపు ఏ తేదీన అందింది?" },
    advanceDate: { en: "When did you receive the advance?", hi: "आपకు एडवांस किस तारीख को मिला?", te: "అడ్వాన్స్ ఏ తేదీన అందింది?" }
  } as const;
  const firstMissing = missingFields[0];
  const message = language === "hi"
    ? "काम की जानकारी समझ ली। पुष्टि से पहले रिकॉर्ड जांचें; कुछ सेव नहीं हुआ है।"
    : language === "te"
      ? "పని వివరాలు అర్థమయ్యాయి. నిర్ధారించే ముందు రికార్డును పరిశీలించండి; ఏదీ సేవ్ కాలేదు."
      : "I understood the work details. Review the record before confirming; nothing has been saved.";
  return {
    intent: "RECORD_WORK",
    entities,
    requestedAction: "Record work",
    transcript: text,
    message,
    followUpQuestion: firstMissing ? questions[firstMissing]?.[language] ?? null : null,
    missingFields,
    requiresConfirmation: true
  };
}

type LocalWorkContext = {
  intent: SupportedIntent;
  entities: ConversationEntities;
  requestedAction: string;
};

type LocalExpectedField =
  | "contractorName" | "workDate" | "workCategory" | "wage" | "paymentDate" | "advanceDate"
  | "workplace" | "workingHours" | "daysWorked" | "workDescription" | "paymentAmount"
  | "advanceAmount" | "paymentDueDate" | "contractorPhone" | "skills" | "notes";

function nextLocalField(entities: ConversationEntities): LocalExpectedField | null {
  if (!entities.contractorName) return "contractorName";
  if (!entities.workDate) return "workDate";
  if (!entities.workCategory) return "workCategory";
  if ((!entities.agreedWageRupees || entities.agreedWageRupees <= 0) &&
    (!entities.totalEarningsRupees || entities.totalEarningsRupees <= 0)) return "wage";
  if ((entities.paymentAmountRupees ?? 0) > 0 && !entities.paymentDate) return "paymentDate";
  if ((entities.advanceAmountRupees ?? 0) > 0 && !entities.advanceDate) return "advanceDate";
  if (!entities.workplace) return "workplace";
  if (entities.workingHours === null) return "workingHours";
  if (entities.daysWorked === null) return "daysWorked";
  if (!entities.workDescription) return "workDescription";
  if (entities.paymentAmountRupees === null) return "paymentAmount";
  if (entities.paymentAmountRupees > 0 && !entities.paymentDate) return "paymentDate";
  if (entities.advanceAmountRupees === null) return "advanceAmount";
  if (entities.advanceAmountRupees > 0 && !entities.advanceDate) return "advanceDate";
  if (!entities.paymentDueDate) return "paymentDueDate";
  if (!entities.contractorPhone) return "contractorPhone";
  if (!entities.skills?.length) return "skills";
  if (!entities.notes) return "notes";
  return null;
}

function continueLocalWork(
  text: string,
  entries: WorkEntry[],
  language: AppLanguage,
  previous: LocalWorkContext
): ConversationEntities {
  const parsed = extractWorkEntities(text, entries, language);
  const entities = { ...previous.entities, language };
  const expected = nextLocalField(previous.entities);
  if (expected === "paymentDate" && parsed.workDate) {
    parsed.paymentDate = parsed.workDate;
    parsed.workDate = null;
  } else if (expected === "advanceDate" && parsed.workDate) {
    parsed.advanceDate = parsed.workDate;
    parsed.workDate = null;
  } else if (expected === "paymentDueDate" && parsed.workDate) {
    parsed.paymentDueDate = parsed.workDate;
    parsed.workDate = null;
  }
  let addedValue = false;
  for (const key of Object.keys(parsed) as Array<keyof ConversationEntities>) {
    if (key === "language") continue;
    const value = parsed[key];
    if (value !== null) {
      Object.assign(entities, { [key]: value });
      addedValue = true;
    }
  }
  if (addedValue) return entities;

  const normalized = normalizeDigits(text).trim();
  if (!normalized) return entities;
  const parsedDate = dateFromText(normalized, language);
  const amountMatch = normalized.match(/(?:₹|rs\.?\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?\s*k?)\s*(?:rupees?|रुपये|रुपए|రూపాయలు?)?/iu);
  const amount = amountMatch?.[1] ? parseAmount(amountMatch[1]) : null;
  switch (expected) {
    case "contractorName": entities.contractorName = normalized.slice(0, 120); break;
    case "workDate": entities.workDate = parsedDate; break;
    case "workCategory": entities.workCategory = normalized.slice(0, 120); break;
    case "wage": if (amount !== null) entities.totalEarningsRupees = amount; break;
    case "paymentDate": entities.paymentDate = parsedDate; break;
    case "advanceDate": entities.advanceDate = parsedDate; break;
    case "workplace": entities.workplace = normalized.slice(0, 160); break;
    case "workingHours": entities.workingHours = numberAfter(normalized, /(\d+(?:\.\d+)?)\s*(?:hours?\b|hrs?\b|h\b|घंटे|घंटा|గంటలు|గంట)/iu); break;
    case "daysWorked": entities.daysWorked = numberAfter(normalized, /(\d+)\s*(?:days?\b|दिन|రోజులు?)/iu); break;
    case "workDescription": entities.workDescription = normalized.slice(0, 500); break;
    case "paymentAmount": if (amount !== null) entities.paymentAmountRupees = amount; break;
    case "advanceAmount": if (amount !== null) entities.advanceAmountRupees = amount; break;
    case "paymentDueDate": entities.paymentDueDate = parsedDate; break;
    case "contractorPhone": {
      const digits = normalized.match(/\+?[\d\s()-]{7,20}/u)?.[0]?.trim();
      if (digits) entities.contractorPhone = digits;
      break;
    }
    case "skills": entities.skills = normalized.split(/[,،]+/u).map((skill) => skill.trim()).filter(Boolean); break;
    case "notes": entities.notes = normalized.slice(0, 1000); break;
    case null: break;
  }
  return entities;
}

export function interpretLocally(
  text: string,
  entries: WorkEntry[],
  language: AppLanguage,
  previous?: LocalWorkContext | null
): LocalFallbackResult {
  if (previous?.intent === "RECORD_WORK" && isNegativeConfirmation(text)) {
    const message = language === "hi"
      ? "रद्द किया गया। कोई रिकॉर्ड नहीं बदला।"
      : language === "te"
        ? "రద్దు చేయబడింది. ఏ రికార్డూ మార్చలేదు."
        : "Cancelled. No records were changed.";
    return {
      message,
      result: {
        intent: "CANCEL",
        entities: previous.entities,
        requestedAction: previous.requestedAction,
        transcript: text,
        message,
        followUpQuestion: null,
        missingFields: [],
        requiresConfirmation: true
      }
    };
  }
  if (previous?.intent === "RECORD_WORK" && isAffirmativeConfirmation(text)) {
    const draft = localWorkInterpretation(text, previous.entities, language);
    if (draft.missingFields.length) {
      return { message: draft.followUpQuestion ?? draft.message, result: draft };
    }
    const message = language === "hi"
      ? "पुष्टि मिल गई। रिकॉर्ड सेव किया जा रहा है।"
      : language === "te"
        ? "నిర్ధారణ అందింది. రికార్డు సేవ్ చేస్తున్నాం."
        : "Confirmed. Saving the work record.";
    return {
      message,
      result: {
        ...draft,
        intent: "CONFIRM",
        transcript: text,
        message,
        followUpQuestion: null,
        missingFields: []
      }
    };
  }

  const workMention = /\bworked\b|\bdid\s+(?:some\s+)?work\b|\bwork(?:ed)?\s+for\b|\bi\s+have\s+get\b|\bi\s+(?:got|have\s+got)\b|\b(?:received|gained|earned)\b|काम.{0,60}(?:किया|की|था|करा)|मजदूरी की|मज़दूरी की|పని చేశా|పని చేశాను|పనిచేశాను/iu.test(text);
  if (workMention || previous?.intent === "RECORD_WORK") {
    const entities = previous?.intent === "RECORD_WORK"
      ? continueLocalWork(text, entries, language, previous)
      : extractWorkEntities(text, entries, language);
    const result = localWorkInterpretation(text, entities, language);
    return { message: result.followUpQuestion ?? result.message, result };
  }
  const kind = queryKind(text, language);
  const contractorName = contractorFromText(text, entries);
  const contractorEntries = contractorName
    ? entries.filter((entry) => normalize(entry.employer) === normalize(contractorName))
    : entries;
  if (kind === "pending") {
    const amount = contractorName
      ? contractorEntries.reduce((sum, entry) => sum + entry.outstandingPaise, 0)
      : totalPending(entries);
    if (language === "hi") return { message: `${contractorName ? `${contractorName} के लिए ` : ""}दर्ज काम का बाकी भुगतान ${currency(amount, language)} है। यह आपके इस डिवाइस के सेव रिकॉर्ड से गिना गया है।`, href: "/guardian" };
    if (language === "te") return { message: `${contractorName ? `${contractorName} కోసం ` : ""}నమోదు చేసిన పనికి రావాల్సిన మొత్తం ${currency(amount, language)}. ఇది ఈ పరికరంలోని సేవ్ చేసిన రికార్డుల ఆధారంగా లెక్కించబడింది.`, href: "/guardian" };
    return { message: `${contractorName ? `${contractorName}: ` : ""}pending wages from saved work records are ${formatPaise(amount)}. This was calculated locally from this device's records.`, href: "/guardian" };
  }
  if (kind === "earnings") {
    if (contractorName && contractorEntries.length === 0) {
      return { message: language === "hi" ? "इस ठेकेदार के लिए कोई काम का रिकॉर्ड सेव नहीं है।" : language === "te" ? "ఈ కాంట్రాక్టర్‌కు పని రికార్డులు సేవ్ కాలేదు." : "There are no saved work records for this contractor." };
    }
    const amount = contractorName
      ? contractorEntries.reduce((sum, entry) => sum + entry.dailyWagePaise, 0)
      : totalEarned(entries);
    if (language === "hi") return { message: `दर्ज काम की कुल कमाई ${currency(amount, language)} है। यह आपके सेव रिकॉर्ड से गिनी गई है।` };
    if (language === "te") return { message: `నమోదు చేసిన పనికి మొత్తం సంపాదన ${currency(amount, language)}. ఇది మీ సేవ్ చేసిన రికార్డుల ఆధారంగా లెక్కించబడింది.` };
    return { message: `Total earnings in saved work records are ${formatPaise(amount)}. This was calculated locally.` };
  }
  if (kind === "history") {
    const records = (contractorName ? contractorEntries : entries).slice(0, 3);
    if (!records.length) {
      if (language === "hi") return { message: "अभी कोई काम का रिकॉर्ड सेव नहीं है।" };
      if (language === "te") return { message: "ఇంకా పని రికార్డులు సేవ్ కాలేదు." };
      return { message: "There are no saved work records yet." };
    }
    const lines = records.map((entry) => `${dateLabel(entry.date, language)} — ${entry.job}, ${entry.employer}, ${currency(entry.dailyWagePaise, language)}`);
    const heading = language === "hi" ? "आपके सेव किए गए हाल के काम:" : language === "te" ? "మీ సేవ్ చేసిన ఇటీవలి పనులు:" : "Recent saved work:";
    return { message: `${heading} ${lines.join("; ")}`, href: "/work" };
  }
  if (kind === "reminder") {
    if (!contractorName) {
      const question = language === "hi" ? "किस ठेकेदार के लिए भुगतान रिमाइंडर तैयार करूं?" : language === "te" ? "ఏ కాంట్రాక్టర్ కోసం చెల్లింపు రిమైండర్ సిద్ధం చేయాలి?" : "Which contractor should the reminder be for?";
      return { message: question, href: "/guardian" };
    }
    const pending = contractorEntries.filter((entry) => entry.outstandingPaise > 0);
    const amount = pending.reduce((sum, entry) => sum + entry.outstandingPaise, 0);
    const dates = pending.map((entry) => dateLabel(entry.date, language)).slice(0, 3).join(", ");
    const reminder = language === "hi"
      ? `नमस्ते ${contractorName}, दर्ज किए गए काम${dates ? ` (${dates})` : ""} के लिए ${currency(amount, language)} बाकी है। कृपया सुविधानुसार भुगतान की तारीख बताएं। धन्यवाद।`
      : language === "te"
        ? `నమస్కారం ${contractorName}, నమోదు చేసిన పని${dates ? ` (${dates})` : ""} కోసం ${currency(amount, language)} రావాలి. మీకు వీలైనప్పుడు చెల్లింపు తేదీ తెలియజేయండి. ధన్యవాదాలు.`
        : `Namaste ${contractorName}, ${currency(amount, language)} is pending for recorded work${dates ? ` (${dates})` : ""}. Please let me know a convenient payment date. Thank you.`;
    return { message: amount ? reminder : (language === "hi" ? "इस ठेकेदार के लिए कोई बाकी भुगतान नहीं है।" : language === "te" ? "ఈ కాంట్రాక్టర్‌కు బకాయి చెల్లింపు లేదు." : "There is no pending balance for this contractor."), href: "/guardian" };
  }

  if (language === "hi") {
    return { message: "AI उपलब्ध नहीं है। स्थानीय नियम-आधारित मोड सामान्य वाक्यांशों से काम का ड्राफ्ट बना सकता है और सेव रिकॉर्ड पढ़ सकता है; इसकी भाषा पहचान सीमित है। कुछ सेव नहीं हुआ।", href: "/work" };
  }
  if (language === "te") {
    return { message: "AI అందుబాటులో లేదు. స్థానిక నియమ-ఆధారిత విధానం సాధారణ వాక్యాల నుంచి పని డ్రాఫ్ట్‌ను తయారు చేయగలదు, సేవ్ చేసిన రికార్డులను చూపగలదు; భాషా గుర్తింపు పరిమితంగా ఉంటుంది. ఏదీ సేవ్ కాలేదు.", href: "/work" };
  }
  return { message: "AI is unavailable. Rule-based mode can prepare a work draft from common phrases and read saved records, but its language coverage is limited. Nothing was saved.", href: "/work" };
}
