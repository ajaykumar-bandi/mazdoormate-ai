import type { CSSProperties } from "react";
import { ArrowDownLeft, ArrowRight, BriefcaseBusiness, CalendarDays, Check, IndianRupee, LoaderCircle, Mic, RotateCcw, ShieldCheck, Square, Volume2, VolumeX, Wallet } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { StatCard } from "../components/StatCard";
import { formatPaise, groupPendingByEmployer, totalEarned, totalPending, totalReceived, countWorkDays } from "../financial/wages";
import { useAudioCapture } from "../hooks/useAudioCapture";
import { usePreferences } from "../hooks/usePreferences";
import { useVoiceInput } from "../hooks/useVoiceInput";
import { AiRequestError, interpretAudioNote, interpretWorkNote } from "../ai/gemini";
import { getSpeechRecognition } from "../voice/speech";
import { voiceCopy } from "../translations/voice";
import { getWorkEntries } from "../services/workEntries";
import { clearPendingVoiceWorkDraft, savePendingVoiceWorkDraft } from "../services/pendingVoiceWorkDraft";
import { interpretLocally, isWorkStatement } from "../ai/localFallback";
import { executeVoiceAction, prepareVoiceAction, updateVoiceDraft } from "../services/voiceWorkflow";
import type { VoiceDraft, VoicePendingAction } from "../services/voiceWorkflow";
import type { ConversationInterpretation, SupportedLanguage } from "../../server/ai/schema";
import type { WorkEntry } from "../types/work";

const copy = {
  en: {
    hello: "Namaste", greeting: "Your work deserves to be counted.", today: "TODAY",
    speakTitle: "Tell us about your work", speakHint: "Speak naturally. I’ll open Add Work with the details I hear, ask one question at a time to fill anything missing, and let you review before saving.",
    guidanceTitle: "What to include before recording",
    requiredFields: ["Contractor name", "Work date", "Work type or occupation", "Agreed daily wage or total earnings", "Work description and worksite", "Working hours per day and number of days", "Payment received and advance amount (say ₹0 if none)", "Payment due date; payment/advance dates when an amount is above ₹0"],
    optionalFields: ["Contractor phone, skills and voice notes"],
    guidanceExample: "“Today I worked for Ramesh as an electrician at Site A, installed wiring for 8 hours over 1 day, earned ₹1,000, received ₹600 today, received ₹0 advance, and payment is due 5 December 2026.”",
    speak: "Tap to speak", stop: "Stop listening", listening: "I’m listening…",
    examples: "Try saying", examplesList: ["“I worked as a mason today”", "“I earned ₹800 yesterday”"],
    transcript: "What I heard",
    askAi: "Ask AI to help understand", aiWorking: "Checking your note…", transcriptPrivacy: "Your recognized text is sent to the configured AI provider after you finish speaking. Audio is not stored by MazdoorMate.",
    audioFallback: "Use audio transcription instead", recordAudio: "Record a voice note", stopAudio: "Stop recording", audioRequesting: "Requesting microphone…",
    transcribeAudio: "Transcribe with Gemini", transcribingAudio: "Transcribing audio…", discardAudio: "Discard recording",
    audioPrivacy: "Up to 30 seconds. Audio is sent to Google Gemini only if you choose Transcribe and is not stored by MazdoorMate.",
    audioReady: "Recording ready to transcribe", aiNotSaved: "AI suggestions only. Nothing is saved; review details before adding a record.",
    confirmBeforeSave: "Review and confirm before adding this record.",
    sourceAi: "AI interpretation",
    sourceLocal: "Interpreted on this device",
    reviewNotSaved: "Review the details. Nothing has been saved yet.",
    draftTitle: "Your work draft",
    draftInProgress: "I’ll open Add Work with these details and ask about anything missing. Nothing is saved until you confirm.",
    answerQuestion: "Tap to answer",
    confirmSave: "Confirm and save",
    aiUnavailable: "The AI assistant is unavailable. Check the AI provider configuration and try again. Nothing was saved.",
    aiNotConfigured: "AI key not configured. Supported work details may still be understood on this device; otherwise use the manual form. Nothing was saved.",
    cancelDraft: "Cancel",
    reviewAddWork: "Review & Add Work Record",
    reviewPayment: "Review & Record Payment",
    reviewAdvance: "Review & Record Advance",
    savedWork: "Work record saved.",
    savedPayment: "Payment recorded.",
    savedAdvance: "Advance recorded and left unallocated.",
    correctedRecord: "Work record corrected.",
    cancelledDraft: "Cancelled. No changes were made.",
    confirmPrompt: "Review the details, then say yes or click Confirm and save. Say cancel to discard this draft.",
    noSavedWork: "There are no saved work records yet.",
    noContractorRecord: "There are no saved work records for this contractor.",
    pendingAnswer: "Pending wages from your saved records",
    earningsAnswer: "Total earnings from your saved records",
    contractorAnswer: "Pending wages for",
    historyAnswer: "Recent saved work",
    reminderNoBalance: "There is no pending balance for this contractor.",
    retrySave: "The save did not complete. Review your records before retrying.",
    aiFields: {
      contractorName: "Contractor", workDate: "Work date", paymentDate: "Payment date", advanceDate: "Advance date", workingHours: "Hours",
      workCategory: "Work type", workDescription: "Work description", workplace: "Workplace", daysWorked: "Days worked",
      agreedWageRupees: "Agreed daily wage", totalEarningsRupees: "Total earnings", paymentAmountRupees: "Payment received", advanceAmountRupees: "Advance",
      paymentDueDate: "Payment due", contractorPhone: "Contractor phone", skills: "Skills", notes: "Voice notes", recordReference: "Work record", language: "Detected language"
    },
    saveVoiceNote: "Use this note in a work record",
    earnings: "Total earnings", received: "Received payments", pending: "Pending wages", days: "Days worked",
    allTime: "Across all your recorded work", paidNote: "Payments and advances applied to wages",
    pendingNote: "Still waiting to be paid", daysNote: "Unique work days on record",
    recent: "Recent work", recentHint: "Your latest recorded days", viewAll: "View all",
    emptyTitle: "Your work story starts here", emptyHint: "Add your first work day. Your earnings and payment records will appear here.",
    addWork: "Add your first work day", guardian: "Wage guardian", guardianHint: "Unpaid work you’ve recorded",
    noPending: "You’re all caught up", noPendingHint: "Any unpaid wages you record will show here.",
    seeGuardian: "See payment details", statusPaid: "Received", statusPending: "Unpaid", noVoice: "Voice input is not available in this browser. You can still add work manually.",
    financialSummary: "Your financial summary", privacyNote: "Your records are stored on this device. You choose what to share."
  },
  hi: {
    hello: "नमस्ते", greeting: "आपकी मेहनत का हर दिन मायने रखता है।", today: "आज",
    speakTitle: "अपने काम के बारे में बताएं", speakHint: "आराम से बोलें। आपकी बताई जानकारी के साथ काम का फ़ॉर्म खुलेगा। बाकी जानकारी के लिए एक बार में एक सवाल पूछा जाएगा; सेव करने से पहले आप पूरा फ़ॉर्म जांच सकते हैं।",
    guidanceTitle: "बोलने से पहले ये जानकारी दें",
    requiredFields: ["ठेकेदार का नाम", "काम की तारीख", "काम या पेशा", "तय दैनिक मज़दूरी या कुल कमाई", "काम का विवरण और जगह", "प्रतिदिन के घंटे और काम के दिन", "मिला भुगतान और एडवांस (नहीं मिला तो ₹0 कहें)", "भुगतान की आख़िरी तारीख; राशि मिलने पर भुगतान/एडवांस की तारीख"],
    optionalFields: ["ठेकेदार का फ़ोन, कौशल और वॉइस नोट"],
    guidanceExample: "“आज मैंने Site A पर Ramesh के लिए electrician का काम 8 घंटे, 1 दिन किया, ₹1,000 कमाए, आज ₹600 मिले, एडवांस ₹0 मिला, और भुगतान 5 दिसंबर 2026 तक मिलना है।”",
    speak: "बोलने के लिए दबाएं", stop: "सुनना बंद करें", listening: "मैं सुन रहा हूं…",
    examples: "ऐसे बोलकर देखें", examplesList: ["“मैंने आज मिस्त्री का काम किया”", "“कल ₹800 कमाए”"],
    transcript: "हमने यह सुना",
    askAi: "AI से समझने में मदद लें", aiWorking: "आपकी बात समझ रहे हैं…", transcriptPrivacy: "बोलना पूरा होने पर पहचाना गया टेक्स्ट कॉन्फ़िगर किए गए AI प्रदाता को भेजा जाता है। MazdoorMate आपकी आवाज़ सेव नहीं करता।",
    audioFallback: "ऑडियो से लिखित रूप लें", recordAudio: "आवाज़ रिकॉर्ड करें", stopAudio: "रिकॉर्डिंग रोकें", audioRequesting: "माइक्रोफ़ोन की अनुमति ले रहे हैं…",
    transcribeAudio: "Gemini से लिखित रूप लें", transcribingAudio: "ऑडियो समझ रहे हैं…", discardAudio: "रिकॉर्डिंग हटाएं",
    audioPrivacy: "अधिकतम 30 सेकंड। Transcribe चुनने पर ही ऑडियो Google Gemini को भेजा जाएगा; MazdoorMate इसे सेव नहीं करता।",
    audioReady: "रिकॉर्डिंग लिखित रूप के लिए तैयार है", aiNotSaved: "AI का सुझाव है, रिकॉर्ड सेव नहीं हुआ। जोड़ने से पहले जानकारी जांचें।",
    confirmBeforeSave: "यह रिकॉर्ड जोड़ने से पहले जानकारी जांचें और पुष्टि करें।",
    sourceAi: "AI की समझ",
    sourceLocal: "इस डिवाइस पर समझा गया",
    reviewNotSaved: "जानकारी जांचें। अभी कुछ सेव नहीं हुआ है।",
    draftTitle: "आपका काम का ड्राफ्ट",
    draftInProgress: "इन जानकारियों के साथ काम का फ़ॉर्म खुलेगा और बाकी जानकारी के लिए सवाल पूछे जाएंगे। पुष्टि से पहले कुछ सेव नहीं होगा।",
    answerQuestion: "जवाब देने के लिए दबाएं",
    confirmSave: "पुष्टि करके सेव करें",
    aiUnavailable: "AI सहायक उपलब्ध नहीं है। AI provider configuration जाँचें और फिर कोशिश करें। कुछ भी सेव नहीं हुआ।",
    aiNotConfigured: "AI provider की key सेट नहीं है। कुछ काम की जानकारी इस डिवाइस पर समझी जा सकती है; नहीं तो मैन्युअल फ़ॉर्म इस्तेमाल करें। कुछ भी सेव नहीं हुआ।",
    cancelDraft: "रद्द करें",
    reviewAddWork: "जांचें और काम का रिकॉर्ड जोड़ें",
    reviewPayment: "जांचें और भुगतान दर्ज करें",
    reviewAdvance: "जांचें और एडवांस दर्ज करें",
    savedWork: "काम का रिकॉर्ड सेव हो गया।",
    savedPayment: "भुगतान दर्ज हो गया।",
    savedAdvance: "एडवांस दर्ज हुआ और अभी किसी मज़दूरी में लागू नहीं है।",
    correctedRecord: "काम का रिकॉर्ड सही कर दिया गया।",
    cancelledDraft: "रद्द किया गया। कोई बदलाव नहीं हुआ।",
    confirmPrompt: "जानकारी जांचें, फिर हाँ कहें या पुष्टि करके सेव करें पर क्लिक करें। ड्राफ्ट हटाने के लिए रद्द कहें।",
    noSavedWork: "अभी कोई काम का रिकॉर्ड सेव नहीं है।",
    noContractorRecord: "इस ठेकेदार के लिए कोई काम का रिकॉर्ड सेव नहीं है।",
    pendingAnswer: "आपके सेव रिकॉर्ड की बाकी मज़दूरी",
    earningsAnswer: "आपके सेव रिकॉर्ड की कुल कमाई",
    contractorAnswer: "इनके लिए बाकी मज़दूरी",
    historyAnswer: "हाल का सेव किया काम",
    reminderNoBalance: "इस ठेकेदार के लिए कोई बाकी भुगतान नहीं है।",
    retrySave: "सेव पूरा नहीं हुआ। फिर कोशिश करने से पहले अपने रिकॉर्ड जांचें।",
    aiFields: {
      contractorName: "ठेकेदार", workDate: "काम की तारीख", paymentDate: "भुगतान की तारीख", advanceDate: "एडवांस की तारीख", workingHours: "घंटे",
      workCategory: "काम का प्रकार", workDescription: "काम का विवरण", workplace: "काम की जगह", daysWorked: "काम के दिन",
      agreedWageRupees: "तय दैनिक मज़दूरी", totalEarningsRupees: "कुल कमाई", paymentAmountRupees: "मिला भुगतान", advanceAmountRupees: "एडवांस",
      paymentDueDate: "भुगतान की तारीख", contractorPhone: "ठेकेदार का फ़ोन", skills: "कौशल", notes: "वॉइस नोट", recordReference: "काम का रिकॉर्ड", language: "पहचानी गई भाषा"
    },
    saveVoiceNote: "इस नोट को काम के रिकॉर्ड में जोड़ें",
    earnings: "कुल कमाई", received: "मिले हुए पैसे", pending: "बाकी मज़दूरी", days: "काम के दिन",
    allTime: "आपके दर्ज किए काम से", paidNote: "मज़दूरी पर लागू भुगतान और एडवांस", pendingNote: "जिनका भुगतान बाकी है", daysNote: "दर्ज किए गए अलग-अलग दिन",
    recent: "हाल का काम", recentHint: "आपके दर्ज किए गए दिन", viewAll: "सभी देखें",
    emptyTitle: "आपके काम का सफर यहां से शुरू होता है", emptyHint: "अपना पहला काम दर्ज करें। कमाई और भुगतान यहां दिखेंगे।",
    addWork: "पहला काम जोड़ें", guardian: "मज़दूरी सुरक्षा", guardianHint: "दर्ज की गई बाकी मज़दूरी",
    noPending: "आपका कोई बकाया नहीं", noPendingHint: "दर्ज की गई बाकी मज़दूरी यहां दिखेगी।",
    seeGuardian: "भुगतान विवरण देखें", statusPaid: "मिल गया", statusPending: "बाकी", noVoice: "इस ब्राउज़र में आवाज़ की सुविधा उपलब्ध नहीं है। आप काम मैन्युअल रूप से जोड़ सकते हैं।",
    financialSummary: "आपकी कमाई का सारांश", privacyNote: "आपका रिकॉर्ड इस डिवाइस पर सेव है। क्या शेयर करना है, यह आप तय करें।"
  },
  te: {
    hello: "నమస్కారం", greeting: "మీ పనిలో ప్రతి రోజూ లెక్కలోకి రావాలి.", today: "ఈ రోజు",
    speakTitle: "మీ పని గురించి చెప్పండి", speakHint: "సహజంగా మాట్లాడండి. మీరు చెప్పిన వివరాలతో పని ఫారమ్ తెరుచుకుంటుంది. మిగిలిన వివరాల కోసం ఒక్కో ప్రశ్న అడుగుతాను; సేవ్ చేయడానికి ముందు ఫారమ్‌ను పరిశీలించవచ్చు.",
    guidanceTitle: "రికార్డింగ్‌కు ముందు ఈ వివరాలు చెప్పండి",
    requiredFields: ["కాంట్రాక్టర్ పేరు", "పని తేదీ", "పని రకం లేదా వృత్తి", "అంగీకరించిన రోజువారీ కూలి లేదా మొత్తం సంపాదన", "పని వివరణ మరియు స్థలం", "రోజుకు పని గంటలు మరియు రోజులు", "అందిన చెల్లింపు, అడ్వాన్స్ (లేకపోతే ₹0 చెప్పండి)", "చెల్లింపు గడువు; మొత్తం అందితే చెల్లింపు/అడ్వాన్స్ తేదీ"],
    optionalFields: ["కాంట్రాక్టర్ ఫోన్, నైపుణ్యాలు, వాయిస్ నోట్"],
    guidanceExample: "“ఈ రోజు Site Aలో Ramesh కోసం electricianగా 8 గంటలు, 1 రోజు పని చేశాను, ₹1,000 సంపాదించాను, ఈ రోజు ₹600 అందాయి, అడ్వాన్స్ ₹0, చెల్లింపు 5 డిసెంబర్ 2026కి రావాలి.”",
    speak: "మాట్లాడటానికి నొక్కండి", stop: "వినడం ఆపండి", listening: "వింటున్నాను…",
    examples: "ఇలా చెప్పండి", examplesList: ["“ఈ రోజు మేస్త్రీ పని చేశాను”", "“నిన్న ₹800 సంపాదించాను”"],
    transcript: "మేము విన్నది",
    askAi: "అర్థం చేసుకోవడానికి AI సహాయం", aiWorking: "మీ మాటను పరిశీలిస్తున్నాం…", transcriptPrivacy: "మీరు మాట్లాడటం పూర్తయ్యాక గుర్తించిన వచనం కాన్ఫిగర్ చేసిన AI ప్రొవైడర్‌కు పంపబడుతుంది. MazdoorMate మీ ఆడియోను నిల్వ చేయదు.",
    audioFallback: "ఆడియోను వచనంగా మార్చండి", recordAudio: "వాయిస్ నోట్ రికార్డ్ చేయండి", stopAudio: "రికార్డింగ్ ఆపండి", audioRequesting: "మైక్రోఫోన్ అనుమతి కోరుతున్నాం…",
    transcribeAudio: "Geminiతో వచనంగా మార్చండి", transcribingAudio: "ఆడియోను వచనంగా మారుస్తున్నాం…", discardAudio: "రికార్డింగ్ తొలగించండి",
    audioPrivacy: "గరిష్ఠంగా 30 సెకన్లు. Transcribe ఎంచుకున్నప్పుడే ఆడియో Google Geminiకి పంపబడుతుంది; MazdoorMate దాన్ని నిల్వ చేయదు.",
    audioReady: "రికార్డింగ్ వచనంగా మార్చడానికి సిద్ధంగా ఉంది", aiNotSaved: "ఇది AI సూచన మాత్రమే; ఏ రికార్డూ సేవ్ కాలేదు. జోడించే ముందు వివరాలు పరిశీలించండి.",
    confirmBeforeSave: "ఈ రికార్డును జోడించే ముందు వివరాలను పరిశీలించి నిర్ధారించండి.",
    sourceAi: "AI అర్థం చేసుకుంది",
    sourceLocal: "ఈ పరికరంలో అర్థం చేసుకుంది",
    reviewNotSaved: "వివరాలను పరిశీలించండి. ఇంకా ఏదీ సేవ్ కాలేదు.",
    draftTitle: "మీ పని డ్రాఫ్ట్",
    draftInProgress: "ఈ వివరాలతో పని ఫారమ్ తెరుచుకుంటుంది; మిగిలిన వివరాల కోసం ప్రశ్నలు అడుగుతాను. మీరు నిర్ధారించేవరకు ఏదీ సేవ్ కాదు.",
    answerQuestion: "సమాధానం చెప్పడానికి నొక్కండి",
    confirmSave: "నిర్ధారించి సేవ్ చేయండి",
    aiUnavailable: "AI సహాయకుడు అందుబాటులో లేరు. AI provider configuration తనిఖీ చేసి మళ్లీ ప్రయత్నించండి. ఏదీ సేవ్ కాలేదు.",
    aiNotConfigured: "AI provider కీ కాన్ఫిగర్ చేయలేదు. కొన్ని పని వివరాలను ఈ పరికరంలో అర్థం చేసుకోవచ్చు; లేకపోతే మాన్యువల్ ఫారమ్‌ను వాడండి. ఏదీ సేవ్ కాలేదు.",
    cancelDraft: "రద్దు చేయండి",
    reviewAddWork: "పరిశీలించి పని రికార్డును జోడించండి",
    reviewPayment: "పరిశీలించి చెల్లింపును నమోదు చేయండి",
    reviewAdvance: "పరిశీలించి అడ్వాన్స్ నమోదు చేయండి",
    savedWork: "పని రికార్డు సేవ్ అయింది.",
    savedPayment: "చెల్లింపు నమోదు అయింది.",
    savedAdvance: "అడ్వాన్స్ నమోదు అయింది; ఇంకా కూలికి వర్తింపజేయలేదు.",
    correctedRecord: "పని రికార్డు సరిచేయబడింది.",
    cancelledDraft: "రద్దు చేయబడింది. ఎలాంటి మార్పులు చేయలేదు.",
    confirmPrompt: "వివరాలు పరిశీలించి, అవును అని చెప్పండి లేదా నిర్ధారించి సేవ్ చేయండి బటన్‌ను నొక్కండి. డ్రాఫ్ట్ రద్దు చేయడానికి రద్దు అని చెప్పండి.",
    noSavedWork: "ఇంకా పని రికార్డులు సేవ్ కాలేదు.",
    noContractorRecord: "ఈ కాంట్రాక్టర్‌కు పని రికార్డులు సేవ్ కాలేదు.",
    pendingAnswer: "మీ సేవ్ చేసిన రికార్డులలో రావాల్సిన కూలి",
    earningsAnswer: "మీ సేవ్ చేసిన రికార్డుల మొత్తం సంపాదన",
    contractorAnswer: "వీరికి రావాల్సిన కూలి",
    historyAnswer: "ఇటీవలి సేవ్ చేసిన పని",
    reminderNoBalance: "ఈ కాంట్రాక్టర్‌కు బకాయి చెల్లింపు లేదు.",
    retrySave: "సేవ్ పూర్తికాలేదు. మళ్లీ ప్రయత్నించే ముందు మీ రికార్డులను పరిశీలించండి.",
    aiFields: {
      contractorName: "కాంట్రాక్టర్", workDate: "పని తేదీ", paymentDate: "చెల్లింపు తేదీ", advanceDate: "అడ్వాన్స్ తేదీ", workingHours: "గంటలు",
      workCategory: "పని రకం", workDescription: "పని వివరణ", workplace: "పని స్థలం", daysWorked: "పని చేసిన రోజులు",
      agreedWageRupees: "అంగీకరించిన రోజువారీ కూలి", totalEarningsRupees: "మొత్తం సంపాదన", paymentAmountRupees: "అందిన చెల్లింపు", advanceAmountRupees: "అడ్వాన్స్",
      paymentDueDate: "చెల్లింపు గడువు", contractorPhone: "కాంట్రాక్టర్ ఫోన్", skills: "నైపుణ్యాలు", notes: "వాయిస్ నోట్", recordReference: "పని రికార్డు", language: "గుర్తించిన భాష"
    },
    saveVoiceNote: "ఈ నోట్‌ను పని రికార్డులో ఉపయోగించండి",
    earnings: "మొత్తం సంపాదన", received: "అందిన చెల్లింపులు", pending: "రావాల్సిన కూలి", days: "పని రోజులు",
    allTime: "మీరు నమోదు చేసిన పనుల మొత్తం", paidNote: "కూలికి వర్తింపజేసిన చెల్లింపులు, అడ్వాన్సులు", pendingNote: "ఇంకా అందని మొత్తం", daysNote: "నమోదైన ప్రత్యేక పని రోజులు",
    recent: "ఇటీవలి పని", recentHint: "మీరు నమోదు చేసిన తాజా పని రోజులు", viewAll: "అన్నీ చూడండి",
    emptyTitle: "మీ పని కథ ఇక్కడ మొదలవుతుంది", emptyHint: "మీ మొదటి పని రోజును నమోదు చేయండి. సంపాదన, చెల్లింపులు ఇక్కడ కనిపిస్తాయి.",
    addWork: "మొదటి పనిని జోడించండి", guardian: "వేతన రక్షణ", guardianHint: "మీరు నమోదు చేసిన రావాల్సిన కూలి",
    noPending: "మీకు బకాయి లేదు", noPendingHint: "మీరు నమోదు చేసిన చెల్లించని కూలి ఇక్కడ కనిపిస్తుంది.",
    seeGuardian: "చెల్లింపు వివరాలు", statusPaid: "అందింది", statusPending: "పెండింగ్", noVoice: "ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు. మీరు పనిని మాన్యువల్‌గా జోడించవచ్చు.",
    financialSummary: "మీ ఆర్థిక సారాంశం", privacyNote: "మీ రికార్డులు ఈ పరికరంలోనే ఉంటాయి. ఏమి పంచుకోవాలో మీరే నిర్ణయించండి."
  }
} as const;

type HomeCopy = (typeof copy)[keyof typeof copy];

function newConversationId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function localizedCurrency(amountPaise: number, language: SupportedLanguage): string {
  const locale = language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: amountPaise % 100 ? 2 : 0,
    maximumFractionDigits: 2
  }).format(amountPaise / 100);
}

function queryReply(
  result: ConversationInterpretation,
  entries: WorkEntry[],
  language: SupportedLanguage,
  text: HomeCopy
): { message: string; href?: "/guardian" | "/work" } | null {
  const contractorName = result.entities.contractorName?.trim();
  const matchingEntries = contractorName
    ? entries.filter((entry) => entry.employer.trim().toLocaleLowerCase("en-IN") === contractorName.toLocaleLowerCase("en-IN"))
    : entries;
  const pendingEntries = matchingEntries.filter((entry) => entry.outstandingPaise > 0);
  const dateLabel = (date: string) => new Intl.DateTimeFormat(
    language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN",
    { day: "numeric", month: "short" }
  ).format(new Date(`${date}T00:00:00`));

  if (result.intent === "GET_PENDING_WAGES" || result.intent === "GET_CONTRACTOR_BALANCE") {
    if (result.intent === "GET_CONTRACTOR_BALANCE" && !contractorName) {
      return { message: result.followUpQuestion ?? result.message };
    }
    if (contractorName && matchingEntries.length === 0) return { message: text.noContractorRecord, href: "/work" };
    const amount = pendingEntries.reduce((sum, entry) => sum + entry.outstandingPaise, 0);
    if (!entries.length) return { message: text.noSavedWork, href: "/work" };
    const prefix = result.intent === "GET_CONTRACTOR_BALANCE" || contractorName
      ? `${text.contractorAnswer} ${contractorName ?? ""}: `
      : `${text.pendingAnswer}: `;
    return { message: `${prefix}${localizedCurrency(amount, language)}.`, href: "/guardian" };
  }
  if (result.intent === "GET_TOTAL_EARNINGS") {
    const amount = matchingEntries.reduce((sum, entry) => sum + entry.dailyWagePaise, 0);
    if (!entries.length) return { message: text.noSavedWork, href: "/work" };
    return { message: `${text.earningsAnswer}: ${localizedCurrency(amount, language)}.` };
  }
  if (result.intent === "GET_WORK_HISTORY") {
    const recent = matchingEntries.slice(0, 3);
    if (!recent.length) return { message: text.noSavedWork, href: "/work" };
    const details = recent.map((entry) =>
      `${dateLabel(entry.date)} — ${entry.job}, ${entry.employer}, ${localizedCurrency(entry.dailyWagePaise, language)}`
    ).join("; ");
    return { message: `${text.historyAnswer}: ${details}.`, href: "/work" };
  }
  if (result.intent === "GENERATE_REMINDER") {
    if (!contractorName) return { message: result.followUpQuestion ?? result.message, href: "/guardian" };
    if (!pendingEntries.length) return { message: text.reminderNoBalance, href: "/guardian" };
    const amount = pendingEntries.reduce((sum, entry) => sum + entry.outstandingPaise, 0);
    const dates = [...new Set(pendingEntries.map((entry) => dateLabel(entry.date)))].slice(0, 3).join(", ");
    const amountLabel = localizedCurrency(amount, language);
    const message = language === "hi"
      ? `नमस्ते ${contractorName}, दर्ज किए गए काम${dates ? ` (${dates})` : ""} के लिए ${amountLabel} बाकी है। कृपया सुविधानुसार भुगतान की तारीख बताएं। धन्यवाद।`
      : language === "te"
        ? `నమస్కారం ${contractorName}, నమోదు చేసిన పని${dates ? ` (${dates})` : ""} కోసం ${amountLabel} రావాలి. మీకు వీలైనప్పుడు చెల్లింపు తేదీ తెలియజేయండి. ధన్యవాదాలు.`
        : `Namaste ${contractorName}, ${amountLabel} is pending for recorded work${dates ? ` (${dates})` : ""}. Please let me know a convenient payment date. Thank you.`;
    return { message, href: "/guardian" };
  }
  return null;
}

function successMessage(kind: VoicePendingAction["kind"], text: HomeCopy): string {
  if (kind === "work") return text.savedWork;
  if (kind === "payment") return text.savedPayment;
  if (kind === "advance") return text.savedAdvance;
  return text.correctedRecord;
}

export function HomePage() {
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const language = preferences.language;
  const text = copy[language];
  const voiceTextCopy = voiceCopy[language];
  const locale = language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN";
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [aiResponse, setAiResponse] = useState<ConversationInterpretation | null>(null);
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [assistantReply, setAssistantReply] = useState("");
  const [interpretationSource, setInterpretationSource] = useState<"AI assistant" | "On-device fallback" | null>(null);
  const [workflowLink, setWorkflowLink] = useState<"/work" | "/guardian" | "">("");
  const [voiceDraft, setVoiceDraft] = useState<VoiceDraft | null>(null);
  const [pendingWrite, setPendingWrite] = useState<VoicePendingAction | null>(null);
  const conversationId = useRef<string>(newConversationId());
  const submitNoteRef = useRef<(note: string, audio?: Blob) => Promise<void>>(async () => undefined);
  const savingWriteRef = useRef(false);
  const audioCapture = useAudioCapture();
  const speechRecognitionAvailable = typeof window !== "undefined" && Boolean(getSpeechRecognition());

  const voice = useVoiceInput((transcript) => {
    setVoiceText(transcript);
    setAiResponse(null);
    setAssistantReply("");
    setWorkflowLink("");
    setAiError("");
    void submitNoteRef.current(transcript);
  }, language);

  useEffect(() => {
    let active = true;
    getWorkEntries().then((savedEntries) => {
      if (active) setEntries(savedEntries);
    }).catch((error: unknown) => {
      console.error("Could not load local work history.", error);
      if (active) setLoadError("Work records could not be loaded from this device. Refresh to try again.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const pendingByEmployer = useMemo(() => groupPendingByEmployer(entries), [entries]);
  const earned = totalEarned(entries);
  const received = totalReceived(entries);
  const pending = totalPending(entries);
  const days = countWorkDays(entries);
  const todayLabel = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const greetingName = preferences.name.trim();

  const cancelDraft = async () => {
    clearPendingVoiceWorkDraft();
    setPendingWrite(null);
    setVoiceDraft(null);
    setAiResponse(null);
    conversationId.current = newConversationId();
    setAiError("");
    setWorkflowLink("");
    setAssistantReply(text.cancelledDraft);
    conversationId.current = newConversationId();
    voice.setAssistantStatus("Awaiting Confirmation");
    await voice.speak(text.cancelledDraft);
  };

  const confirmPendingWrite = async () => {
    const action = pendingWrite;
    if (!action || savingWriteRef.current) return;
    savingWriteRef.current = true;
    setAiLoading(true);
    setAiError("");
    voice.setAssistantStatus("Saving");
    try {
      await executeVoiceAction(action);
      setEntries(await getWorkEntries());
      clearPendingVoiceWorkDraft();
      const saved = successMessage(action.kind, text);
      setPendingWrite(null);
      setVoiceDraft(null);
      setAiResponse(null);
      setAssistantReply(saved);
      setWorkflowLink("");
      voice.setAssistantStatus("Success");
      await voice.speak(saved);
    } catch (error) {
      console.error("Could not save confirmed voice action.", error);
      setAiError(`${text.retrySave}${error instanceof Error ? ` ${error.message}` : ""}`);
      voice.setAssistantStatus("Error");
    } finally {
      savingWriteRef.current = false;
      setAiLoading(false);
    }
  };

  const handleInterpretation = async (
    result: ConversationInterpretation,
    source: "AI assistant" | "On-device fallback" = "AI assistant"
  ) => {
    setAiResponse(result);
    setInterpretationSource(source);
    setAiError("");
    setWorkflowLink("");

    if (result.intent === "CANCEL") {
      if (pendingWrite || voiceDraft) {
        await cancelDraft();
        return;
      }
      setAssistantReply(pendingWrite ? text.confirmPrompt : result.message);
      voice.setAssistantStatus("Awaiting Confirmation");
      await voice.speak(result.message);
      return;
    }

    if (result.intent === "CONFIRM") {
      if (pendingWrite) {
        await confirmPendingWrite();
        return;
      }
      setAssistantReply(result.message);
      voice.setAssistantStatus("Awaiting Confirmation");
      await voice.speak(result.message);
      return;
    }

    const preparedDraft = updateVoiceDraft(result, voiceDraft);
    if (preparedDraft) {
      setVoiceDraft(preparedDraft);
      setPendingWrite(null);
      if (preparedDraft.intent === "RECORD_WORK") {
        savePendingVoiceWorkDraft(preparedDraft.entities, undefined, conversationId.current);
        navigate("/work", {
          state: {
            voiceEntities: preparedDraft.entities,
            voiceConversationId: conversationId.current
          }
        });
        return;
      }
      if (!result.requiresConfirmation && !(result.intent === "UNKNOWN" && voiceDraft !== null)) {
        const message = language === "hi"
          ? "यह वित्तीय बदलाव सुरक्षित रूप से पुष्टि नहीं किया जा सका। कुछ सेव नहीं हुआ।"
          : language === "te"
            ? "ఈ ఆర్థిక మార్పును సురక్షితంగా నిర్ధారించలేకపోయాం. ఏదీ సేవ్ కాలేదు."
            : "This financial change could not be safely confirmed. Nothing was saved.";
        setAssistantReply(message);
        setAiError(message);
        voice.setAssistantStatus("Error");
        await voice.speak(message);
        return;
      }

      const preparation = prepareVoiceAction(preparedDraft, entries, language);
      if (preparation.kind === "question") {
        setAssistantReply(preparation.question);
        voice.setAssistantStatus("Awaiting Confirmation");
        await voice.speak(preparation.question);
        return;
      }
      if (preparation.kind === "error") {
        setAssistantReply(preparation.message);
        setAiError(preparation.message);
        voice.setAssistantStatus("Error");
        await voice.speak(preparation.message);
        return;
      }
      setPendingWrite(preparation.action);
      setAssistantReply(text.reviewNotSaved);
      voice.setAssistantStatus("Awaiting Confirmation");
      await voice.speak(`${preparation.action.summary} ${text.confirmPrompt}`);
      return;
    }

    setVoiceDraft(null);
    setPendingWrite(null);
    const reply = queryReply(result, entries, language, text);
    const message = reply?.message ?? result.message;
    setAssistantReply(message);
    setWorkflowLink(reply?.href ?? "");
    voice.setAssistantStatus("Awaiting Confirmation");
    await voice.speak(message);
  };

  const submitNote = async (note: string, audio?: Blob) => {
    const submitted = note.trim();
    if (!submitted && !audio) return;

    setAiLoading(true);
    setAiError("");
    setAssistantReply("");
    voice.setAssistantStatus("Processing");
    try {
      const response = audio
        ? await interpretAudioNote(audio, conversationId.current, language)
        : await interpretWorkNote(submitted, conversationId.current, language);
      conversationId.current = response.conversationId;
      if (response.result.transcript) setVoiceText(response.result.transcript);
      if (response.result.intent === "UNKNOWN" && !audio && isWorkStatement(submitted)) {
        const local = interpretLocally(submitted, entries, language);
        if (local.result?.intent === "RECORD_WORK") {
          await handleInterpretation(local.result, "On-device fallback");
          return;
        }
      }
      await handleInterpretation(response.result);
      if (audio) audioCapture.discardRecording();
    } catch (error) {
      if (!audio && isWorkStatement(submitted)) {
        const local = interpretLocally(submitted, entries, language);
        if (local.result?.intent === "RECORD_WORK") {
          await handleInterpretation(local.result, "On-device fallback");
          return;
        }
      }
      const aiNotConfigured = error instanceof AiRequestError && error.code === "AI_NOT_CONFIGURED";
      const message = aiNotConfigured ? text.aiNotConfigured : text.aiUnavailable;
      const reason = error instanceof Error ? error.message : "The assistant is unavailable right now.";
      setAiResponse(null);
      setInterpretationSource(null);
      setAssistantReply(message);
      setWorkflowLink("");
      setAiError(aiNotConfigured ? "" : reason);
      voice.setAssistantStatus("Error");
      await voice.speak(message);
    } finally {
      setAiLoading(false);
    }
  };
  useEffect(() => {
    submitNoteRef.current = submitNote;
  }, [submitNote]);

  const startVoice = () => {
    if (voice.listening) {
      voice.stopListening();
      return;
    }
    if (voice.paused) {
      voice.resumeListening();
      return;
    }
    if (!preferences.voiceInputEnabled) {
      setAiError(language === "hi"
        ? "प्रोफ़ाइल और गोपनीयता में आवाज़ इनपुट बंद है।"
        : language === "te"
          ? "ప్రొఫైల్ మరియు గోప్యతలో వాయిస్ ఇన్‌పుట్ ఆఫ్‌లో ఉంది."
          : "Voice input is turned off in Profile & privacy.");
      return;
    }
    if (!voiceDraft) {
      clearPendingVoiceWorkDraft();
      conversationId.current = newConversationId();
    }
    setVoiceText("");
    setAiResponse(null);
    setAssistantReply("");
    setInterpretationSource(null);
    setWorkflowLink("");
    setAiError("");
    void voice.startListening();
  };

  const askAi = async () => {
    await submitNote(voiceText);
  };

  const transcribeAudio = async () => {
    if (!audioCapture.recordedAudio) return;
    await submitNote("", audioCapture.recordedAudio);
  };

  type AiField = keyof typeof copy.en.aiFields;
  const displayedEntities = voiceDraft?.intent === "RECORD_WORK"
    ? voiceDraft.entities
    : aiResponse?.entities;
  const aiEntityValues: Array<[AiField, string | number | string[] | null]> = [];
  if (displayedEntities) {
    aiEntityValues.push(
      ["contractorName", displayedEntities.contractorName],
      ["contractorPhone", displayedEntities.contractorPhone],
      ["workDate", displayedEntities.workDate],
      ["workCategory", displayedEntities.workCategory],
      ["workDescription", displayedEntities.workDescription],
      ["workplace", displayedEntities.workplace],
      ["paymentDate", displayedEntities.paymentDate],
      ["advanceDate", displayedEntities.advanceDate],
      ["workingHours", displayedEntities.workingHours],
      ["daysWorked", displayedEntities.daysWorked],
      ["agreedWageRupees", displayedEntities.agreedWageRupees],
      ["totalEarningsRupees", displayedEntities.totalEarningsRupees],
      ["paymentAmountRupees", displayedEntities.paymentAmountRupees],
      ["advanceAmountRupees", displayedEntities.advanceAmountRupees],
      ["paymentDueDate", displayedEntities.paymentDueDate],
      ["skills", displayedEntities.skills],
      ["notes", displayedEntities.notes],
      ["recordReference", displayedEntities.recordReference],
      ["language", displayedEntities.language]
    );
  }
  const visibleAiEntityValues = aiEntityValues.filter(([, value]) => value !== null);
  const currencyFormatter = new Intl.NumberFormat(locale, { style: "currency", currency: "INR" });

  return (
    <div className="dashboard mm-home">
      <section className="welcome-row">
        <div>
          <p className="date-line"><CalendarDays size={17} aria-hidden="true" /><span>{text.today} · {todayLabel}</span></p>
          <h2>{text.hello}{greetingName ? `, ${greetingName}` : ""} <span aria-hidden="true">✦</span></h2>
          <p className="welcome-copy">{text.greeting}</p>
        </div>
        <Link className="button button-outline" to="/work"><BriefcaseBusiness size={18} aria-hidden="true" />{text.addWork}</Link>
      </section>

      <section className={`voice-card${voice.listening ? " is-listening" : ""}`} aria-labelledby="voice-title">
        <div className="voice-copy">
          <div className="voice-kicker"><span className="voice-status-dot" aria-hidden="true" />{voice.listening ? text.listening : text.speakTitle}</div>
          <h3 id="voice-title">{text.speakTitle}</h3>
          <p>{text.speakHint}</p>
          <button className="voice-cta" type="button" onClick={startVoice} aria-pressed={voice.listening} disabled={voice.isStarting || voice.status === "Speaking"}>
            {voice.isStarting ? <LoaderCircle size={22} className="voice-spinner" aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
            {voice.isStarting ? voiceTextCopy.microphoneRequesting : voice.listening ? text.stop : voiceDraft?.intent === "RECORD_WORK" && !pendingWrite ? text.answerQuestion : text.speak}
          </button>
          {voice.listening && <button className="button button-outline voice-pause-toggle" type="button" onClick={voice.pauseListening}>
            {voiceTextCopy.pause}
          </button>}
          {voice.paused && <button className="button button-outline voice-pause-toggle" type="button" onClick={voice.resumeListening} disabled={voice.isStarting}>
            {voice.isStarting ? voiceTextCopy.microphoneRequesting : voiceTextCopy.resume}
          </button>}
          <div className={`waveform${voice.listening ? " active" : ""}`} aria-hidden={!voice.listening} aria-label={voice.listening ? text.listening : undefined}>
            {Array.from({ length: 19 }, (_, index) => <span key={index} style={{ "--wave-index": index } as CSSProperties} />)}
          </div>
          <p className="voice-state" role="status" aria-live="polite">
            <strong>{voiceTextCopy.states[voice.status]}</strong>
            {voice.interimTranscript && <span className="voice-interim"> · {voice.interimTranscript}</span>}
          </p>
          {voice.message && <p className="voice-message" role="alert">{voice.message}<button type="button" onClick={voice.clearMessage} aria-label={voiceTextCopy.dismiss}>×</button></p>}
          {voice.languageVoiceAvailable === false &&
            <p className="voice-regional-warning" role="status">{voiceTextCopy.errors.regionalVoiceUnavailable}</p>}
          <div className="voice-controls" aria-label={voiceTextCopy.spokenControls}>
            <button type="button" onClick={voice.toggleMuted} aria-pressed={voice.muted} aria-label={voice.muted ? voiceTextCopy.unmute : voiceTextCopy.mute}>
              {voice.muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
              {voice.muted ? voiceTextCopy.unmute : voiceTextCopy.mute}
            </button>
            <button type="button" onClick={voice.replayLastResponse} disabled={!voice.lastResponse || voice.muted} aria-label={voiceTextCopy.replay}>
              <RotateCcw size={17} aria-hidden="true" />{voiceTextCopy.replay}
            </button>
            {voice.status === "Speaking" && <button type="button" onClick={voice.cancelSpeech} aria-label={voiceTextCopy.stopSpeaking}>
              <Square size={15} aria-hidden="true" />{voiceTextCopy.stopSpeaking}
            </button>}
          </div>
          <details className="voice-guidance mm-help">
            <summary id="voice-guidance-title">{text.guidanceTitle}</summary>
            <div className="voice-guidance-columns">
              <div><strong>{preferences.language === "hi" ? "ज़रूरी" : preferences.language === "te" ? "తప్పనిసరి" : "Required"}</strong>
                <ul>{text.requiredFields.map((field) => <li key={field}>{field}</li>)}</ul>
              </div>
              <div><strong>{preferences.language === "hi" ? "वैकल्पिक" : preferences.language === "te" ? "ఐచ్ఛికం" : "Optional"}</strong>
                <ul>{text.optionalFields.map((field) => <li key={field}>{field}</li>)}</ul>
              </div>
            </div>
            <p><strong>{text.examples}:</strong> {text.guidanceExample}</p>
          </details>
          <div className="voice-examples"><strong>{text.examples}</strong>{text.examplesList.map((example) => <span key={example}>{example}</span>)}</div>
          <label className="manual-voice-fallback" htmlFor="manual-voice-note">
            <span>{voiceTextCopy.typeFallback}</span>
            <textarea
              id="manual-voice-note"
              aria-label={voiceTextCopy.manualLabel}
              rows={2}
              value={voiceText}
              onChange={(event) => {
                setVoiceText(event.target.value);
                setAiResponse(null);
                voice.setAssistantStatus(event.target.value.trim() ? "Awaiting Confirmation" : "Idle");
              }}
            />
          </label>
          <p className="voice-caveat">{voiceTextCopy.caveat}</p>
          {preferences.voiceInputEnabled && !voice.recognitionActive && (!speechRecognitionAvailable || Boolean(voice.message)) && <div className="audio-fallback">
            <strong>{text.audioFallback}</strong>
            <p>{text.audioPrivacy}</p>
            <button className="audio-record-button" type="button" onClick={() => audioCapture.status === "recording" ? audioCapture.stopRecording() : void audioCapture.startRecording()} aria-pressed={audioCapture.status === "recording"} disabled={
              aiLoading ||
              voice.isStarting ||
              voice.status === "Speaking" ||
              audioCapture.status === "requesting"
            }>
              <Mic size={17} aria-hidden="true" />{audioCapture.status === "requesting" ? text.audioRequesting : audioCapture.status === "recording" ? text.stopAudio : text.recordAudio}
            </button>
            {audioCapture.status === "ready" && <div className="audio-ready">
              <span>{text.audioReady}</span>
              <button className="ai-help-button" type="button" onClick={() => void transcribeAudio()} disabled={aiLoading}>{aiLoading ? text.transcribingAudio : text.transcribeAudio}</button>
              <button className="audio-discard-button" type="button" onClick={audioCapture.discardRecording} disabled={aiLoading}>{text.discardAudio}</button>
            </div>}
            {audioCapture.message && <p className="audio-error" role="alert">{audioCapture.message}</p>}
          </div>}
          {(voiceText || assistantReply) && <div className="transcript-card" aria-live="polite">
            <span className="transcript-label">{text.transcript}</span>
            {voiceText && <p>“{voiceText}”</p>}
            {voiceText && <p className="transcript-privacy">{text.transcriptPrivacy}</p>}
            {!!voiceText.trim() && !aiResponse && !pendingWrite && <button className="ai-help-button" type="button" onClick={() => void askAi()} disabled={aiLoading}>
              {aiLoading ? text.aiWorking : text.askAi}
            </button>}
            {(assistantReply || aiResponse || interpretationSource) && <div className="assistant-result">
              {interpretationSource && <p className="assistant-source" role="status">
                {interpretationSource === "On-device fallback" ? text.sourceLocal : text.sourceAi}
              </p>}
              {assistantReply && <p className="assistant-reply">{assistantReply}</p>}
              {voiceDraft?.intent === "RECORD_WORK" && <div className="voice-draft-progress" aria-live="polite">
                <strong>{text.draftTitle}</strong>
                <p>{pendingWrite ? text.reviewNotSaved : text.draftInProgress}</p>
              </div>}
              <p className="assistant-voice-state" role="status">{voiceTextCopy.states[voice.status]}</p>
              {visibleAiEntityValues.length > 0 && <dl className="assistant-details">
                {visibleAiEntityValues.map(([key, value]) => <div key={key}>
                  <dt>{text.aiFields[key] ?? key}</dt>
                  <dd>{typeof value === "number" && key === "workingHours"
                    ? `${value} h`
                    : typeof value === "number" && key === "daysWorked"
                      ? `${value} ${text.days}`
                      : typeof value === "number"
                        ? currencyFormatter.format(value)
                        : Array.isArray(value)
                          ? value.join(", ")
                      : key === "language"
                        ? value === "hi" ? "हिन्दी" : value === "te" ? "తెలుగు" : "English"
                        : value}</dd>
                </div>)}
              </dl>}
              {aiResponse && !pendingWrite && <p className="ai-not-saved">{aiResponse.requiresConfirmation ? text.confirmBeforeSave : text.aiNotSaved}</p>}
            </div>}
            {pendingWrite && <section className="voice-confirmation" aria-labelledby="voice-confirm-title">
              <h4 id="voice-confirm-title">{text.reviewNotSaved}</h4>
              <p>{pendingWrite.summary}</p>
              <div className="voice-confirm-actions">
                {pendingWrite.kind === "work" && <Link
                  className="button button-outline"
                  to="/work"
                  state={{
                    voiceRecord: pendingWrite.input,
                    initialPaymentPaise: pendingWrite.options.initialPaymentPaise,
                    initialPaymentDate: pendingWrite.options.initialPaymentDate,
                    initialAdvancePaise: pendingWrite.options.initialAdvancePaise,
                    initialAdvanceDate: pendingWrite.options.initialAdvanceDate
                  }}
                  onClick={() => {
                    if (voiceDraft?.intent === "RECORD_WORK") {
                      savePendingVoiceWorkDraft(voiceDraft.entities, undefined, conversationId.current);
                    }
                  }}
                >{text.reviewAddWork}</Link>}
                {pendingWrite.kind === "payment" && <Link
                  className="button button-outline"
                  to="/work"
                  state={{ voicePayment: pendingWrite.input }}
                >{text.reviewPayment}</Link>}
                {pendingWrite.kind === "advance" && <Link
                  className="button button-outline"
                  to="/guardian"
                  state={{ voiceAdvance: pendingWrite.input }}
                >{text.reviewAdvance}</Link>}
                <button className="button button-primary" type="button" onClick={() => void confirmPendingWrite()} disabled={aiLoading}>
                  {aiLoading ? <LoaderCircle size={17} className="voice-spinner" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
                  {text.confirmSave}
                </button>
                <button className="button button-outline" type="button" onClick={() => void cancelDraft()} disabled={aiLoading}>
                  {text.cancelDraft}
                </button>
              </div>
            </section>}
            {workflowLink && <Link className="button voice-record-link" to={workflowLink}>
              {workflowLink === "/guardian" ? text.seeGuardian : text.viewAll}
            </Link>}
            {aiLoading && <p className="assistant-voice-state" role="status">{text.aiWorking}</p>}
            {aiError && <p className="assistant-error" role="alert">{aiError}</p>}
            {!pendingWrite && !workflowLink && voiceText && <Link className="button voice-record-link" to="/work" state={{ voiceNote: voiceText }}>{text.saveVoiceNote}</Link>}
          </div>}
        </div>
        <div className="voice-art" aria-hidden="true">
          <div className="voice-orbit orbit-one" /><div className="voice-orbit orbit-two" />
          <span className="voice-shield"><ShieldCheck size={42} /></span>
        </div>
        <span className="voice-card-foot">YOUR VOICE. YOUR RECORD.</span>
      </section>

      <section className="stats-grid" aria-label={text.financialSummary}>
        <StatCard label={text.earnings} value={formatPaise(earned)} note={entries.length ? text.allTime : text.emptyHint} icon={IndianRupee} tone="blue" />
        <StatCard label={text.received} value={formatPaise(received)} note={text.paidNote} icon={Check} tone="green" />
        <StatCard label={text.pending} value={formatPaise(pending)} note={text.pendingNote} icon={Wallet} tone="amber" />
        <StatCard label={text.days} value={new Intl.NumberFormat(locale).format(days)} note={text.daysNote} icon={BriefcaseBusiness} tone="blue" />
      </section>

      <nav className="mm-quick" aria-label={preferences.language === "hi" ? "त्वरित लिंक" : preferences.language === "te" ? "త్వరిత లింకులు" : "Quick links"}>
        <Link to="/work"><BriefcaseBusiness size={20} aria-hidden="true" />{text.addWork}</Link>
        <Link to="/guardian"><Wallet size={20} aria-hidden="true" />{text.seeGuardian}</Link>
        <Link to="/passport"><CalendarDays size={20} aria-hidden="true" />{preferences.language === "te" ? "పని పాస్‌పోర్ట్" : preferences.language === "hi" ? "काम का पासपोर्ट" : "Work passport"}</Link>
      </nav>
      <div className="content-grid">
        <section className="panel recent-panel" aria-labelledby="recent-title">
          <div className="panel-heading">
            <div><h3 id="recent-title">{text.recent}</h3><p>{text.recentHint}</p></div>
            <Link className="text-link" to="/work">{text.viewAll}<ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          {loadError ? <p className="inline-error" role="alert">{loadError}</p> : loading ? <p className="loading-state" role="status">Loading your work…</p> : entries.length === 0 ? (
            <div className="empty-state"><span className="empty-icon"><BriefcaseBusiness size={25} aria-hidden="true" /></span><h4>{text.emptyTitle}</h4><p>{text.emptyHint}</p><Link className="button button-primary" to="/work">{text.addWork}<ArrowRight size={17} aria-hidden="true" /></Link></div>
          ) : <div className="work-list" role="list">
            {entries.slice(0, 5).map((entry) => <article className="work-row" role="listitem" key={entry.id}>
              <span className="company-avatar" aria-hidden="true">{entry.employer.charAt(0).toUpperCase()}</span>
              <span className="work-company"><strong>{entry.job}</strong><small>{entry.employer}</small></span>
              <time className="work-date" dateTime={entry.date}>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${entry.date}T00:00:00`))}</time>
              <strong className="work-wage">{formatPaise(entry.dailyWagePaise)}</strong>
              <span className={`badge ${entry.paid ? "badge-paid" : "badge-pending"}`}>{entry.paid ? text.statusPaid : text.statusPending}</span>
            </article>)}
          </div>}
        </section>

        <section className="panel guardian-panel" aria-labelledby="guardian-title">
          <div className="guardian-title"><span className="guardian-icon"><ShieldCheck size={21} aria-hidden="true" /></span><span><h3 id="guardian-title">{text.guardian}</h3><small>{text.guardianHint}</small></span></div>
          {pendingByEmployer.length === 0 ? <div className="guardian-empty"><Check size={19} aria-hidden="true" /><strong>{text.noPending}</strong><span>{text.noPendingHint}</span></div> : <>
            <p className="guardian-total">{formatPaise(pending)}</p>
            {pendingByEmployer.slice(0, 3).map(({ employer, amountPaise, entries: employerEntries }) => <div className="due-card" key={employer}>
              <span className="due-icon"><ArrowDownLeft size={18} aria-hidden="true" /></span>
              <span className="due-company"><strong>{employer}</strong><small>{employerEntries.length} {employerEntries.length === 1 ? "work day" : "work days"}</small></span>
              <strong className="due-amount">{formatPaise(amountPaise)}</strong>
            </div>)}
          </>}
          <div className="guardian-footer"><Link to="/guardian">{text.seeGuardian}<ArrowRight size={17} aria-hidden="true" /></Link></div>
        </section>
      </div>

      <p className="privacy-note"><ShieldCheck size={16} aria-hidden="true" /> {text.privacyNote}</p>
    </div>
  );
}
