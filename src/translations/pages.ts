import type { AppLanguage } from "../services/preferences";

type PageStrings = {
  workTitle: string; workIntro: string; addWork: string; search: string; from: string; to: string; clearFilters: string;
  workEmptyTitle: string; workEmptyHint: string; noMatches: string; filterHint: string; loading: string;
  addForm: string; editForm: string; localRecord: string; contractor: string; workType: string; workDate: string; hours: string;
  wage: string; dueDate: string; optional: string; phone: string; skills: string; voiceNote: string; paid: string; save: string; saveChanges: string;
  cancel: string; received: string; partiallyPaid: string; unpaid: string; edit: string; delete: string; hoursUnit: string; expectedBy: string;
  workplace: string; initialPayment: string; recordPayment: string; paymentDate: string; paymentAmount: string; savePayment: string;
  workDescription: string; daysWorked: string; recordedTotal: string; paymentReceivedDate: string; advanceReceived: string;
  periodFilter: string; allPeriod: string; dayPeriod: string; weekPeriod: string; monthPeriod: string;
  passportTitle: string; passportIntro: string; selfReported: string; privateDevice: string; daysRecorded: string;
  passportFrom: string; passportTo: string; clearRange: string; passportRangeHint: string; invalidRange: string;
  totalEarnings: string; exportCsv: string; exportJson: string; exportComplete: string; exportFailedPassport: string;
  noFilteredRecords: string;
  contractorsRecorded: string; skillsRecorded: string; skillHeading: string; noSkills: string; timeline: string;
  timelineIntro: string; timelineEmpty: string; timelineEmptyHint: string; addHistory: string; privateNotice: string;
  guardianTitle: string; guardianIntro: string; outstanding: string; overdue: string; overdueHint: string;
  noOutstanding: string; noOutstandingHint: string; outstandingHint: string; workDay: string; workDays: string;
  copyReminder: string; reminderCopied: string; copyUnavailable: string; noMessages: string;
  reminderPreview: string; shareWhatsApp: string; shareConfirm: string; shareUnavailable: string;
  upcomingDue: string; upcomingHint: string; noUpcomingDue: string; dueToday: string;
  paymentHistory: string; paymentHistoryHint: string; noPaymentHistory: string; paymentKind: string; advanceKind: string;
  amountApplied: string;
  advancesTitle: string; advancesIntro: string; recordAdvance: string; advanceAmount: string; advanceDate: string;
  saveAdvance: string; noAdvances: string; unallocated: string; applied: string; allocateAdvance: string;
  profileTitle: string; profileIntro: string; name: string; namePlaceholder: string; saveName: string;
  language: string; languageHint: string; voice: string; voiceHint: string; allowMicrophone: string;
  microphoneHint: string; voicePrivacy: string; privacy: string; privacyHint: string; export: string;
  deleteAll: string; savedName: string; clearedName: string; exportReady: string; exportFailed: string;
  deleteConfirm: string; deleted: string; deletedFailed: string; records: string; record: string;
};

const en: PageStrings = {
  workTitle: "Your work, remembered", workIntro: "Keep a private record of the days you worked and the wages you earned.",
  addWork: "Add work day", search: "Search contractors, work or skills…", from: "From", to: "To", clearFilters: "Clear filters",
  workEmptyTitle: "Your work story starts here", workEmptyHint: "Add a work day to start keeping track of your earnings and payments.",
  noMatches: "No work matches these filters", filterHint: "Try a different search or date range.", loading: "Loading your records…",
  addForm: "Add a work day", editForm: "Edit work record", localRecord: "Your record is saved only on this device.",
  contractor: "Contractor or employer", workType: "Work type", workDate: "Work date", hours: "Hours worked", wage: "Agreed daily wage (₹)",
  dueDate: "Expected payment date", optional: "optional", phone: "Contractor phone", skills: "Skills used (comma separated)", voiceNote: "Voice note (optional)",
  workplace: "Workplace / site", workDescription: "Work description", daysWorked: "Days worked", recordedTotal: "Total earnings (₹)",
  initialPayment: "Payment received (₹, optional)", paymentReceivedDate: "Payment received date", advanceReceived: "Advance received (₹, optional)", recordPayment: "Record payment",
  paymentDate: "Payment date", paymentAmount: "Amount received (₹)", savePayment: "Save payment",
  periodFilter: "Filter by period", allPeriod: "All time", dayPeriod: "Today", weekPeriod: "This week", monthPeriod: "This month",
  paid: "Payment has been received", save: "Save work day", saveChanges: "Save changes", cancel: "Cancel",
  received: "Received", partiallyPaid: "Partially paid", unpaid: "Awaiting payment", edit: "Edit", delete: "Delete", hoursUnit: "hours", expectedBy: "Expected by",
  passportTitle: "Your work. Your story.", passportIntro: "A private summary of the work days and skills you’ve chosen to record.",
  selfReported: "SELF-REPORTED RECORD", privateDevice: "Private · Stored on this device", daysRecorded: "Work days recorded",
  passportFrom: "From work date", passportTo: "To work date", clearRange: "Clear date range",
  passportRangeHint: "The selected dates apply to totals, the timeline and exports.",
  invalidRange: "The start date must be on or before the end date.", totalEarnings: "Recorded earnings",
  exportCsv: "Export CSV", exportJson: "Export JSON", exportComplete: "Passport export prepared.",
  exportFailedPassport: "The Passport export could not be prepared.", noFilteredRecords: "No work records fall within this date range.",
  contractorsRecorded: "Contractors recorded", skillsRecorded: "Skills recorded", skillHeading: "SKILLS YOU’VE RECORDED",
  noSkills: "Skills you add to a work record will appear here. No skills have been assumed.",
  timeline: "Employment timeline", timelineIntro: "Work recorded by contractor, newest activity first.",
  timelineEmpty: "No employment history yet", timelineEmptyHint: "Once you record work, your timeline will be built from your own entries.",
  addHistory: "Add work history", privateNotice: "All information is self-reported, not independently verified. Share only if you choose.",
  guardianTitle: "Every unpaid rupee, accounted for", guardianIntro: "Only the unpaid work days you’ve recorded appear here. Reminders are yours to send.",
  outstanding: "Outstanding wages", overdue: "Past the agreed payment date", overdueHint: "These records have a due date you entered that has passed.",
  noOutstanding: "No wages waiting to be collected", noOutstandingHint: "When you add unpaid work to your history, balances and payment details will appear here. No employers are contacted automatically.",
  outstandingHint: "Grouped by contractor, from the records you’ve kept.", workDay: "work day", workDays: "work days",
  copyReminder: "Copy a polite reminder", reminderCopied: "Reminder copied. You decide when and whether to send it.",
  copyUnavailable: "Copy is unavailable. Select and copy the reminder text below.", noMessages: "No messages are sent to contractors unless you choose to send them yourself.",
  reminderPreview: "Review and edit this reminder", shareWhatsApp: "Open WhatsApp draft",
  shareConfirm: "Open WhatsApp with this reminder? You can review it there. It will not be sent automatically.",
  shareUnavailable: "WhatsApp could not be opened. You can copy the reminder instead.",
  upcomingDue: "Upcoming payment dates", upcomingHint: "Only dates you entered for unpaid work appear here.",
  noUpcomingDue: "No upcoming due dates have been recorded.", dueToday: "Due today",
  paymentHistory: "Payment history", paymentHistoryHint: "Payments and advances recorded on this device.",
  noPaymentHistory: "New payments and advances will appear here.", paymentKind: "Payment", advanceKind: "Advance",
  amountApplied: "Applied to wages",
  advancesTitle: "Advances received", advancesIntro: "Unallocated advances stay separate from earned wages until you apply them to recorded work.",
  recordAdvance: "Record an advance", advanceAmount: "Advance received (₹)", advanceDate: "Date received", saveAdvance: "Save advance",
  noAdvances: "No advances recorded", unallocated: "Unallocated", applied: "Applied to wages", allocateAdvance: "Allocate to work",
  profileTitle: "Your profile", profileIntro: "Set your preferences and stay in control of your information.", name: "Worker name",
  namePlaceholder: "Add your name (optional)", saveName: "Save name", language: "Language",
  languageHint: "Choose your language for voice input and navigation labels.", voice: "Voice input",
  voiceHint: "Speech recognition runs in your browser. Availability depends on your device.",
  allowMicrophone: "Allow microphone input", microphoneHint: "Turn this off any time to disable voice capture in MazdoorMate.",
  voicePrivacy: "This browser may process speech according to its own privacy policy. MazdoorMate does not store audio recordings.",
  privacy: "Privacy & your data", privacyHint: "Entries stay in this browser unless you choose an account and cloud backup. Download all data as JSON or work records as CSV.",
  export: "Download my data", deleteAll: "Delete all my data", savedName: "Your name has been saved on this device.",
  clearedName: "Your name has been cleared.", exportReady: "Export ready.", exportFailed: "Your data could not be exported. Check browser storage access and try again.",
  deleteConfirm: "Delete all work records and profile preferences stored in this browser? This cannot be undone. Download an export first if you want to keep a copy.",
  deleted: "Your local work records and profile preferences have been deleted.",
  deletedFailed: "Some local data could not be deleted. Check browser storage settings and try again.", records: "work records", record: "work record"
};

const hi: PageStrings = {
  workTitle: "आपका काम, अब दर्ज", workIntro: "काम के दिनों और मज़दूरी का निजी रिकॉर्ड रखें।",
  addWork: "काम का दिन जोड़ें", search: "ठेकेदार, काम या कौशल खोजें…", from: "से", to: "तक", clearFilters: "फ़िल्टर हटाएं",
  workEmptyTitle: "आपके काम का सफर यहां से शुरू होता है", workEmptyHint: "कमाई और भुगतान का हिसाब रखने के लिए काम का दिन जोड़ें।",
  noMatches: "इन फ़िल्टर से कोई काम नहीं मिला", filterHint: "दूसरी खोज या तारीख की सीमा आज़माएं।", loading: "रिकॉर्ड लोड हो रहे हैं…",
  addForm: "काम का दिन जोड़ें", editForm: "काम का रिकॉर्ड बदलें", localRecord: "आपका रिकॉर्ड सिर्फ़ इस डिवाइस पर सेव होगा।",
  contractor: "ठेकेदार या मालिक", workType: "काम का प्रकार", workDate: "काम की तारीख", hours: "काम के घंटे", wage: "तय दैनिक मज़दूरी (₹)",
  dueDate: "भुगतान की उम्मीद की तारीख", optional: "वैकल्पिक", phone: "ठेकेदार का फ़ोन", skills: "काम के कौशल (कॉमा लगाएं)", voiceNote: "आवाज़ का नोट (वैकल्पिक)",
  workplace: "काम की जगह / साइट", workDescription: "काम का विवरण", daysWorked: "काम के दिन", recordedTotal: "कुल कमाई (₹)",
  initialPayment: "मिला भुगतान (₹, वैकल्पिक)", paymentReceivedDate: "भुगतान मिलने की तारीख", advanceReceived: "मिला एडवांस (₹, वैकल्पिक)", recordPayment: "भुगतान दर्ज करें",
  paymentDate: "भुगतान की तारीख", paymentAmount: "मिली रकम (₹)", savePayment: "भुगतान सेव करें",
  periodFilter: "अवधि के अनुसार फ़िल्टर", allPeriod: "सभी समय", dayPeriod: "आज", weekPeriod: "इस सप्ताह", monthPeriod: "इस महीने",
  paid: "भुगतान मिल गया है", save: "काम सेव करें", saveChanges: "बदलाव सेव करें", cancel: "रद्द करें",
  received: "मिल गया", partiallyPaid: "कुछ भुगतान मिला", unpaid: "भुगतान बाकी", edit: "बदलें", delete: "हटाएं", hoursUnit: "घंटे", expectedBy: "भुगतान की उम्मीद",
  passportTitle: "आपका काम। आपकी कहानी।", passportIntro: "आपके दर्ज किए काम और कौशल का निजी सारांश।",
  selfReported: "स्वयं दर्ज किया रिकॉर्ड", privateDevice: "निजी · इस डिवाइस पर सेव", daysRecorded: "काम के दर्ज दिन",
  passportFrom: "काम की तारीख से", passportTo: "काम की तारीख तक", clearRange: "तारीखें हटाएं",
  passportRangeHint: "चुनी तारीखें कुल, इतिहास और डाउनलोड पर लागू होंगी।",
  invalidRange: "शुरू की तारीख, आखिरी तारीख से आगे नहीं हो सकती।", totalEarnings: "दर्ज की गई कुल कमाई",
  exportCsv: "CSV डाउनलोड करें", exportJson: "JSON डाउनलोड करें", exportComplete: "पासपोर्ट डेटा तैयार है।",
  exportFailedPassport: "पासपोर्ट डेटा तैयार नहीं हो पाया।", noFilteredRecords: "इस तारीख की सीमा में कोई काम का रिकॉर्ड नहीं है।",
  contractorsRecorded: "दर्ज ठेकेदार", skillsRecorded: "दर्ज कौशल", skillHeading: "आपके दर्ज किए कौशल",
  noSkills: "काम के रिकॉर्ड में जोड़े गए कौशल यहां दिखेंगे। कोई कौशल अपने आप नहीं जोड़ा गया है।",
  timeline: "काम का इतिहास", timelineIntro: "ठेकेदार के अनुसार दर्ज काम, नए रिकॉर्ड पहले।",
  timelineEmpty: "अभी कोई काम का इतिहास नहीं", timelineEmptyHint: "काम दर्ज करने के बाद आपका इतिहास यहां बनेगा।",
  addHistory: "काम का इतिहास जोड़ें", privateNotice: "सारी जानकारी आपने दर्ज की है, इसकी स्वतंत्र पुष्टि नहीं हुई। शेयर करना आपकी मर्ज़ी है।",
  guardianTitle: "बाकी मज़दूरी का पूरा हिसाब", guardianIntro: "यहां सिर्फ़ आपके दर्ज किए बकाया दिन दिखते हैं। रिमाइंडर भेजना आपकी मर्ज़ी है।",
  outstanding: "बाकी मज़दूरी", overdue: "तय तारीख निकल गई", overdueHint: "आपके दर्ज किए भुगतान की तारीख निकल चुकी है।",
  noOutstanding: "कोई मज़दूरी बाकी नहीं", noOutstandingHint: "काम दर्ज करने पर बाकी रकम और भुगतान का विवरण यहां दिखेगा। किसी मालिक से अपने आप संपर्क नहीं किया जाता।",
  outstandingHint: "आपके रिकॉर्ड, ठेकेदार के अनुसार।", workDay: "काम का दिन", workDays: "काम के दिन",
  copyReminder: "नम्र रिमाइंडर कॉपी करें", reminderCopied: "रिमाइंडर कॉपी हुआ। भेजना है या नहीं, यह आप तय करें।",
  copyUnavailable: "कॉपी नहीं हो पाया। नीचे का संदेश चुनकर कॉपी करें।", noMessages: "आपकी मर्ज़ी के बिना किसी ठेकेदार को संदेश नहीं भेजा जाएगा।",
  reminderPreview: "रिमाइंडर जांचें और बदलें", shareWhatsApp: "WhatsApp ड्राफ्ट खोलें",
  shareConfirm: "क्या यह रिमाइंडर WhatsApp में खोलें? वहां आप इसे देख सकते हैं। संदेश अपने आप नहीं भेजा जाएगा।",
  shareUnavailable: "WhatsApp नहीं खुला। आप रिमाइंडर कॉपी कर सकते हैं।",
  upcomingDue: "आने वाली भुगतान तारीखें", upcomingHint: "यहां सिर्फ़ बाकी काम के लिए दर्ज तारीखें दिखती हैं।",
  noUpcomingDue: "आने वाली कोई भुगतान तारीख दर्ज नहीं है।", dueToday: "आज भुगतान की तारीख",
  paymentHistory: "भुगतान का इतिहास", paymentHistoryHint: "इस डिवाइस पर दर्ज भुगतान और एडवांस।",
  noPaymentHistory: "नए भुगतान और एडवांस यहां दिखेंगे।", paymentKind: "भुगतान", advanceKind: "एडवांस",
  amountApplied: "मज़दूरी पर लागू",
  advancesTitle: "मिले हुए एडवांस", advancesIntro: "एडवांस को कमाई से अलग रखा जाता है, जब तक आप उसे दर्ज किए काम पर लागू न करें।",
  recordAdvance: "एडवांस दर्ज करें", advanceAmount: "मिला एडवांस (₹)", advanceDate: "मिलने की तारीख", saveAdvance: "एडवांस सेव करें",
  noAdvances: "कोई एडवांस दर्ज नहीं", unallocated: "बिना आवंटित", applied: "मज़दूरी पर लागू", allocateAdvance: "काम पर लागू करें",
  profileTitle: "आपकी प्रोफ़ाइल", profileIntro: "अपनी पसंद सेट करें और अपनी जानकारी पर नियंत्रण रखें।", name: "कामगार का नाम",
  namePlaceholder: "अपना नाम जोड़ें (वैकल्पिक)", saveName: "नाम सेव करें", language: "भाषा",
  languageHint: "आवाज़ और नेविगेशन के लिए अपनी भाषा चुनें।", voice: "आवाज़ से जानकारी",
  voiceHint: "आवाज़ पहचान आपके ब्राउज़र में चलती है। सुविधा आपके डिवाइस पर निर्भर करती है।",
  allowMicrophone: "माइक्रोफ़ोन की अनुमति दें", microphoneHint: "MazdoorMate में आवाज़ बंद करने के लिए इसे कभी भी बंद करें।",
  voicePrivacy: "ब्राउज़र अपनी गोपनीयता नीति के अनुसार आवाज़ प्रोसेस कर सकता है। MazdoorMate आवाज़ की रिकॉर्डिंग सेव नहीं करता।",
  privacy: "गोपनीयता और आपका डेटा", privacyHint: "रिकॉर्ड इसी ब्राउज़र में रहते हैं; अकाउंट और क्लाउड बैकअप वैकल्पिक हैं। पूरा डेटा JSON में या काम के रिकॉर्ड CSV में डाउनलोड करें।",
  export: "मेरा डेटा डाउनलोड करें", deleteAll: "मेरा सारा डेटा हटाएं", savedName: "आपका नाम इस डिवाइस पर सेव हुआ।",
  clearedName: "आपका नाम हटा दिया गया।", exportReady: "डेटा तैयार है।", exportFailed: "डेटा डाउनलोड नहीं हो पाया। ब्राउज़र स्टोरेज जांचें और फिर कोशिश करें।",
  deleteConfirm: "क्या इस ब्राउज़र में सेव सभी काम के रिकॉर्ड और प्रोफ़ाइल सेटिंग हटाएं? यह वापस नहीं होगा। डेटा रखना हो तो पहले डाउनलोड करें।",
  deleted: "इस डिवाइस से आपके काम के रिकॉर्ड और प्रोफ़ाइल सेटिंग हटा दिए गए।",
  deletedFailed: "कुछ डेटा नहीं हट पाया। ब्राउज़र स्टोरेज जांचें और फिर कोशिश करें।", records: "काम के रिकॉर्ड", record: "काम का रिकॉर्ड"
};

const te: PageStrings = {
  workTitle: "మీ పని, మీ రికార్డు", workIntro: "మీ పని రోజులు, సంపాదన వివరాలను ప్రైవేట్‌గా నమోదు చేయండి.",
  addWork: "పని రోజును జోడించండి", search: "కాంట్రాక్టర్, పని లేదా నైపుణ్యం వెతకండి…", from: "నుండి", to: "వరకు", clearFilters: "ఫిల్టర్లను తొలగించండి",
  workEmptyTitle: "మీ పని కథ ఇక్కడ మొదలవుతుంది", workEmptyHint: "సంపాదన, చెల్లింపులను లెక్కించేందుకు పని రోజును నమోదు చేయండి.",
  noMatches: "ఈ ఫిల్టర్లకు పని రికార్డులు లేవు", filterHint: "వేరే పదం లేదా తేదీ పరిధిని ప్రయత్నించండి.", loading: "రికార్డులు లోడ్ అవుతున్నాయి…",
  addForm: "పని రోజును జోడించండి", editForm: "పని రికార్డును సవరించండి", localRecord: "మీ రికార్డు ఈ పరికరంలో మాత్రమే సేవ్ అవుతుంది.",
  contractor: "కాంట్రాక్టర్ లేదా యజమాని", workType: "పని రకం", workDate: "పని తేదీ", hours: "పని గంటలు", wage: "అంగీకరించిన రోజువారీ కూలి (₹)",
  dueDate: "చెల్లింపు అంచనా తేదీ", optional: "ఐచ్ఛికం", phone: "కాంట్రాక్టర్ ఫోన్", skills: "ఉపయోగించిన నైపుణ్యాలు (కామాలతో)", voiceNote: "వాయిస్ నోట్ (ఐచ్ఛికం)",
  workplace: "పని ప్రదేశం / సైట్", workDescription: "పని వివరణ", daysWorked: "పని చేసిన రోజులు", recordedTotal: "మొత్తం సంపాదన (₹)",
  initialPayment: "అందిన చెల్లింపు (₹, ఐచ్ఛికం)", paymentReceivedDate: "చెల్లింపు అందిన తేదీ", advanceReceived: "అందిన అడ్వాన్స్ (₹, ఐచ్ఛికం)", recordPayment: "చెల్లింపును నమోదు చేయండి",
  paymentDate: "చెల్లింపు తేదీ", paymentAmount: "అందిన మొత్తం (₹)", savePayment: "చెల్లింపును సేవ్ చేయండి",
  periodFilter: "కాలవ్యవధి ప్రకారం ఫిల్టర్", allPeriod: "మొత్తం", dayPeriod: "ఈ రోజు", weekPeriod: "ఈ వారం", monthPeriod: "ఈ నెల",
  paid: "చెల్లింపు అందింది", save: "పని రోజును సేవ్ చేయండి", saveChanges: "మార్పులను సేవ్ చేయండి", cancel: "రద్దు",
  received: "అందింది", partiallyPaid: "పాక్షిక చెల్లింపు", unpaid: "చెల్లింపు రావాలి", edit: "సవరించండి", delete: "తొలగించండి", hoursUnit: "గంటలు", expectedBy: "అంచనా తేదీ",
  passportTitle: "మీ పని. మీ కథ.", passportIntro: "మీరు నమోదు చేసిన పని రోజులు, నైపుణ్యాల ప్రైవేట్ సారాంశం.",
  selfReported: "స్వయంగా నమోదు చేసిన రికార్డు", privateDevice: "ప్రైవేట్ · ఈ పరికరంలో సేవ్", daysRecorded: "నమోదైన పని రోజులు",
  passportFrom: "పని తేదీ నుండి", passportTo: "పని తేదీ వరకు", clearRange: "తేదీ పరిధిని తొలగించండి",
  passportRangeHint: "ఎంచుకున్న తేదీలు మొత్తం, చరిత్ర, ఎగుమతులకు వర్తిస్తాయి.",
  invalidRange: "ప్రారంభ తేదీ ముగింపు తేదీ కంటే ముందుగా లేదా అదే రోజుగా ఉండాలి.", totalEarnings: "నమోదు చేసిన సంపాదన",
  exportCsv: "CSV ఎగుమతి", exportJson: "JSON ఎగుమతి", exportComplete: "పాస్‌పోర్ట్ ఎగుమతి సిద్ధమైంది.",
  exportFailedPassport: "పాస్‌పోర్ట్ ఎగుమతిని సిద్ధం చేయలేకపోయాం.", noFilteredRecords: "ఈ తేదీ పరిధిలో పని రికార్డులు లేవు.",
  contractorsRecorded: "నమోదైన కాంట్రాక్టర్లు", skillsRecorded: "నమోదైన నైపుణ్యాలు", skillHeading: "మీరు నమోదు చేసిన నైపుణ్యాలు",
  noSkills: "పని రికార్డులో మీరు జోడించిన నైపుణ్యాలు ఇక్కడ కనిపిస్తాయి. ఏ నైపుణ్యమూ ఊహించి చేర్చలేదు.",
  timeline: "పని చరిత్ర", timelineIntro: "కాంట్రాక్టర్ వారీగా, ఇటీవలి పని ముందుగా.",
  timelineEmpty: "ఇంకా పని చరిత్ర లేదు", timelineEmptyHint: "మీ పని వివరాలను నమోదు చేసిన తర్వాత చరిత్ర ఇక్కడ కనిపిస్తుంది.",
  addHistory: "పని చరిత్రను జోడించండి", privateNotice: "ఈ సమాచారం మీరే నమోదు చేశారు; స్వతంత్రంగా ధృవీకరించలేదు. పంచుకోవాలా వద్దా మీ ఇష్టం.",
  guardianTitle: "చెల్లించాల్సిన ప్రతి రూపాయికి లెక్క", guardianIntro: "మీరు నమోదు చేసిన చెల్లించని పనులు మాత్రమే ఇక్కడ కనిపిస్తాయి. రిమైండర్ పంపడం మీ ఇష్టం.",
  outstanding: "చెల్లించాల్సిన కూలి", overdue: "అంగీకరించిన తేదీ దాటింది", overdueHint: "మీరు నమోదు చేసిన చెల్లింపు గడువు దాటిన రికార్డులు.",
  noOutstanding: "వసూలు చేయాల్సిన కూలి లేదు", noOutstandingHint: "చెల్లించని పనిని నమోదు చేస్తే మొత్తం, చెల్లింపు వివరాలు ఇక్కడ కనిపిస్తాయి. యజమానులను స్వయంచాలకంగా సంప్రదించము.",
  outstandingHint: "మీరు నమోదు చేసిన రికార్డులు, కాంట్రాక్టర్ వారీగా.", workDay: "పని రోజు", workDays: "పని రోజులు",
  copyReminder: "మర్యాదపూర్వక రిమైండర్ కాపీ చేయండి", reminderCopied: "రిమైండర్ కాపీ అయింది. పంపాలా వద్దా మీరే నిర్ణయించండి.",
  copyUnavailable: "కాపీ సాధ్యం కాలేదు. కింద సందేశాన్ని ఎంచుకుని కాపీ చేయండి.", noMessages: "మీరు స్వయంగా ఎంచుకోనంతవరకు కాంట్రాక్టర్లకు సందేశాలు పంపబడవు.",
  reminderPreview: "రిమైండర్‌ను పరిశీలించి మార్చండి", shareWhatsApp: "WhatsApp డ్రాఫ్ట్ తెరవండి",
  shareConfirm: "ఈ రిమైండర్‌ను WhatsAppలో తెరవాలా? అక్కడ మీరు పరిశీలించవచ్చు. సందేశం స్వయంచాలకంగా పంపబడదు.",
  shareUnavailable: "WhatsApp తెరవలేకపోయాం. బదులుగా రిమైండర్‌ను కాపీ చేయండి.",
  upcomingDue: "రాబోయే చెల్లింపు తేదీలు", upcomingHint: "చెల్లించని పనికి మీరు నమోదు చేసిన తేదీలు మాత్రమే ఇక్కడ కనిపిస్తాయి.",
  noUpcomingDue: "రాబోయే గడువు తేదీలు నమోదు చేయలేదు.", dueToday: "ఈరోజే గడువు",
  paymentHistory: "చెల్లింపుల చరిత్ర", paymentHistoryHint: "ఈ పరికరంలో నమోదు చేసిన చెల్లింపులు, అడ్వాన్సులు.",
  noPaymentHistory: "కొత్త చెల్లింపులు, అడ్వాన్సులు ఇక్కడ కనిపిస్తాయి.", paymentKind: "చెల్లింపు", advanceKind: "అడ్వాన్స్",
  amountApplied: "కూలికి వర్తింపజేసిన మొత్తం",
  advancesTitle: "అందిన అడ్వాన్సులు", advancesIntro: "నమోదైన పనికి కేటాయించే వరకు అడ్వాన్సులు సంపాదనకు వేరుగా ఉంటాయి.",
  recordAdvance: "అడ్వాన్స్ నమోదు చేయండి", advanceAmount: "అందిన అడ్వాన్స్ (₹)", advanceDate: "అందిన తేదీ", saveAdvance: "అడ్వాన్స్ సేవ్ చేయండి",
  noAdvances: "అడ్వాన్సులు నమోదు కాలేదు", unallocated: "కేటాయించనిది", applied: "కూలికి వర్తింపజేసినది", allocateAdvance: "పనికి కేటాయించండి",
  profileTitle: "మీ ప్రొఫైల్", profileIntro: "మీ అభిరుచులను ఎంచుకుని, మీ సమాచారంపై నియంత్రణ ఉంచండి.", name: "కార్మికుడి పేరు",
  namePlaceholder: "మీ పేరు జోడించండి (ఐచ్ఛికం)", saveName: "పేరును సేవ్ చేయండి", language: "భాష",
  languageHint: "వాయిస్ ఇన్‌పుట్, నావిగేషన్ కోసం మీ భాషను ఎంచుకోండి.", voice: "వాయిస్ ఇన్‌పుట్",
  voiceHint: "స్పీచ్ గుర్తింపు మీ బ్రౌజర్‌లో నడుస్తుంది. మీ పరికరాన్ని బట్టి అందుబాటులో ఉంటుంది.",
  allowMicrophone: "మైక్రోఫోన్ ఇన్‌పుట్ అనుమతించండి", microphoneHint: "MazdoorMateలో వాయిస్ క్యాప్చర్‌ను ఎప్పుడైనా నిలిపివేయవచ్చు.",
  voicePrivacy: "మీ బ్రౌజర్ గోప్యతా విధానం ప్రకారం ప్రసంగాన్ని ప్రాసెస్ చేయవచ్చు. MazdoorMate ఆడియో రికార్డింగ్‌లను సేవ్ చేయదు.",
  privacy: "గోప్యత & మీ డేటా", privacyHint: "రికార్డులు ఈ బ్రౌజర్‌లోనే ఉంటాయి; ఖాతా, క్లౌడ్ బ్యాకప్ ఐచ్ఛికం. మొత్తం డేటాను JSONగా లేదా పని రికార్డులను CSVగా డౌన్‌లోడ్ చేయండి.",
  export: "నా డేటాను డౌన్‌లోడ్ చేయండి", deleteAll: "నా మొత్తం డేటాను తొలగించండి", savedName: "మీ పేరు ఈ పరికరంలో సేవ్ అయింది.",
  clearedName: "మీ పేరు తొలగించబడింది.", exportReady: "ఎగుమతి సిద్ధంగా ఉంది.", exportFailed: "మీ డేటాను ఎగుమతి చేయలేకపోయాం. బ్రౌజర్ స్టోరేజ్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
  deleteConfirm: "ఈ బ్రౌజర్‌లోని పని రికార్డులు, ప్రొఫైల్ అభిరుచులన్నింటినీ తొలగించాలా? ఇది తిరిగి పొందలేరు. కాపీ కావాలంటే ముందుగా డౌన్‌లోడ్ చేయండి.",
  deleted: "ఈ పరికరంలోని మీ పని రికార్డులు, ప్రొఫైల్ అభిరుచులు తొలగించబడ్డాయి.",
  deletedFailed: "కొంత స్థానిక డేటాను తొలగించలేకపోయాం. బ్రౌజర్ స్టోరేజ్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.", records: "పని రికార్డులు", record: "పని రికార్డు"
};

export const pageText: Record<AppLanguage, PageStrings> = { en, hi, te };
