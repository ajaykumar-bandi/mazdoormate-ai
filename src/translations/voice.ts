import type { AppLanguage } from "../services/preferences";

export const voiceCopy = {
  en: {
    states: {
      Idle: "Ready",
      Listening: "Listening",
      Processing: "Processing",
      Speaking: "Speaking",
      "Awaiting Confirmation": "Review your note",
      Saving: "Saving",
      Success: "Done",
      Error: "Needs attention"
    },
    errors: {
      unsupported: "Speech recognition is not available in this browser. You can type a note or use manual entry.",
      permissionDenied: "Microphone access is blocked. Allow microphone access in browser settings, then try again.",
      serviceNotAllowed: "The browser speech service is unavailable or not permitted. Try again later or use the audio/text option.",
      noSpeech: "We did not hear speech. Move closer to the microphone, reduce background noise, and try again.",
      incompleteSpeech: "That sounded incomplete. Speak a full phrase, pause briefly, and try again.",
      network: "Speech recognition needs a network connection in this browser. Check your connection and retry.",
      noMicrophone: "No microphone was found. Connect a microphone or use audio capture or manual entry.",
      languageUnavailable: "Speech recognition does not support this language setting on this browser. Try another language or use the fallback.",
      interrupted: "Listening was interrupted. Start again and speak a complete phrase.",
      startFailed: "Could not start listening. Check microphone access and try again.",
      speechUnavailable: "Spoken responses are not supported in this browser. The written response is still available.",
      speechFailed: "The spoken response could not be played. You can read the response and try replaying it.",
      regionalVoiceUnavailable: "A voice for this language is not installed on this device. Spoken responses may use the browser's default voice; install a Hindi or Telugu text-to-speech voice in your device settings for better pronunciation.",
      muted: "Spoken responses are muted."
    },
    microphoneRequesting: "Requesting microphone…",
    pause: "Pause listening",
    resume: "Resume listening",
    typeFallback: "Or type a note instead (accessibility option)",
    caveat: "Recognition availability, internet requirements and accent accuracy vary by browser and device. It may not work offline.",
    replay: "Replay last spoken response",
    stopSpeaking: "Stop spoken response",
    mute: "Mute spoken responses",
    unmute: "Unmute spoken responses",
    spokenControls: "Spoken response controls",
    manualLabel: "Type a work or payment note",
    dismiss: "Dismiss voice message"
  },
  hi: {
    states: {
      Idle: "तैयार",
      Listening: "सुन रहे हैं",
      Processing: "जांच रहे हैं",
      Speaking: "बोल रहे हैं",
      "Awaiting Confirmation": "अपना नोट जांचें",
      Saving: "सेव हो रहा है",
      Success: "पूरा हुआ",
      Error: "ध्यान दें"
    },
    errors: {
      unsupported: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। आप नोट टाइप कर सकते हैं या मैन्युअल एंट्री कर सकते हैं।",
      permissionDenied: "माइक्रोफ़ोन की अनुमति बंद है। ब्राउज़र सेटिंग में अनुमति दें और फिर कोशिश करें।",
      serviceNotAllowed: "ब्राउज़र की आवाज़ सेवा उपलब्ध नहीं है या इसकी अनुमति नहीं है। बाद में फिर कोशिश करें या ऑडियो/टेक्स्ट विकल्प चुनें।",
      noSpeech: "आवाज़ सुनाई नहीं दी। माइक्रोफ़ोन के पास बोलें, आसपास का शोर कम करें और फिर कोशिश करें।",
      incompleteSpeech: "बात पूरी नहीं सुनाई दी। पूरा वाक्य बोलें, थोड़ी देर रुकें और फिर कोशिश करें।",
      network: "इस ब्राउज़र में आवाज़ पहचान के लिए इंटरनेट चाहिए। कनेक्शन जांचकर फिर कोशिश करें।",
      noMicrophone: "माइक्रोफ़ोन नहीं मिला। माइक्रोफ़ोन जोड़ें या ऑडियो/मैन्युअल विकल्प चुनें।",
      languageUnavailable: "इस ब्राउज़र में चुनी हुई भाषा की आवाज़ पहचान उपलब्ध नहीं है। दूसरी भाषा या विकल्प आज़माएं।",
      interrupted: "सुनना बीच में रुक गया। फिर शुरू करें और पूरा वाक्य बोलें।",
      startFailed: "सुनना शुरू नहीं हो सका। माइक्रोफ़ोन की अनुमति जांचकर फिर कोशिश करें।",
      speechUnavailable: "इस ब्राउज़र में जवाब बोलकर सुनाना उपलब्ध नहीं है। लिखित जवाब पढ़ा जा सकता है।",
      speechFailed: "जवाब की आवाज़ नहीं चल सकी। लिखित जवाब पढ़ें या फिर से चलाने की कोशिश करें।",
      regionalVoiceUnavailable: "इस डिवाइस में हिंदी बोलने वाली आवाज़ इंस्टॉल नहीं है। जवाब लिखित रूप में उपलब्ध रहेगा; बेहतर उच्चारण के लिए डिवाइस की टेक्स्ट-टू-स्पीच सेटिंग में हिंदी आवाज़ जोड़ें।",
      muted: "बोले गए जवाब म्यूट हैं।"
    },
    microphoneRequesting: "माइक्रोफ़ोन की अनुमति मांगी जा रही है…",
    pause: "सुनना रोकें",
    resume: "फिर से सुनें",
    typeFallback: "या इसके बजाय नोट टाइप करें (सुलभता विकल्प)",
    caveat: "आवाज़ पहचान, इंटरनेट की ज़रूरत और उच्चारण की सटीकता ब्राउज़र व डिवाइस पर निर्भर करती है। यह ऑफलाइन काम न करे।",
    replay: "आखिरी जवाब फिर सुनें",
    stopSpeaking: "बोला गया जवाब रोकें",
    mute: "बोले गए जवाब म्यूट करें",
    unmute: "बोले गए जवाब चालू करें",
    spokenControls: "बोले गए जवाब के नियंत्रण",
    manualLabel: "काम या भुगतान का नोट टाइप करें",
    dismiss: "आवाज़ संदेश हटाएं"
  },
  te: {
    states: {
      Idle: "సిద్ధంగా ఉంది",
      Listening: "వింటున్నాం",
      Processing: "పరిశీలిస్తున్నాం",
      Speaking: "మాట్లాడుతున్నాం",
      "Awaiting Confirmation": "మీ నోట్‌ను పరిశీలించండి",
      Saving: "సేవ్ చేస్తున్నాం",
      Success: "పూర్తయింది",
      Error: "శ్రద్ధ అవసరం"
    },
    errors: {
      unsupported: "ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు. మీరు నోట్ టైప్ చేయవచ్చు లేదా మాన్యువల్‌గా నమోదు చేయవచ్చు.",
      permissionDenied: "మైక్రోఫోన్ అనుమతి నిలిపివేయబడింది. బ్రౌజర్ సెట్టింగ్‌లలో అనుమతించి మళ్లీ ప్రయత్నించండి.",
      serviceNotAllowed: "బ్రౌజర్ వాయిస్ సేవ అందుబాటులో లేదు లేదా అనుమతించబడలేదు. తర్వాత మళ్లీ ప్రయత్నించండి లేదా ఆడియో/టెక్స్ట్ ఎంపిక వాడండి.",
      noSpeech: "మాట వినిపించలేదు. మైక్రోఫోన్‌కు దగ్గరగా మాట్లాడి, పరిసర శబ్దాన్ని తగ్గించి మళ్లీ ప్రయత్నించండి.",
      incompleteSpeech: "మాట పూర్తిగా వినిపించలేదు. పూర్తి వాక్యం మాట్లాడి, కాసేపు ఆగి మళ్లీ ప్రయత్నించండి.",
      network: "ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపుకు ఇంటర్నెట్ అవసరం. కనెక్షన్‌ను పరిశీలించి మళ్లీ ప్రయత్నించండి.",
      noMicrophone: "మైక్రోఫోన్ కనబడలేదు. మైక్రోఫోన్‌ను అనుసంధానించండి లేదా ఆడియో/మాన్యువల్ ఎంపికను వాడండి.",
      languageUnavailable: "ఈ బ్రౌజర్‌లో ఎంచుకున్న భాషకు వాయిస్ గుర్తింపు మద్దతు లేదు. మరో భాష లేదా ప్రత్యామ్నాయాన్ని ప్రయత్నించండి.",
      interrupted: "వినడం మధ్యలో ఆగిపోయింది. మళ్లీ ప్రారంభించి పూర్తి వాక్యం మాట్లాడండి.",
      startFailed: "వినడం ప్రారంభం కాలేదు. మైక్రోఫోన్ అనుమతిని పరిశీలించి మళ్లీ ప్రయత్నించండి.",
      speechUnavailable: "ఈ బ్రౌజర్‌లో సమాధానాలను చదివి వినిపించడం అందుబాటులో లేదు. రాత సమాధానం మాత్రం ఉంటుంది.",
      speechFailed: "సమాధానం వినిపించలేదు. రాత సమాధానాన్ని చదవండి లేదా మళ్లీ వినిపించండి.",
      regionalVoiceUnavailable: "ఈ పరికరంలో తెలుగు వాయిస్ ఇన్‌స్టాల్ కాలేదు. సమాధానం వచనంగా కనిపిస్తుంది; మెరుగైన ఉచ్చారణ కోసం పరికరంలోని Text-to-Speech సెట్టింగ్‌లలో తెలుగు వాయిస్‌ను జోడించండి.",
      muted: "మాట్లాడే సమాధానాలు మ్యూట్‌లో ఉన్నాయి."
    },
    microphoneRequesting: "మైక్రోఫోన్ అనుమతి కోరుతున్నాం…",
    pause: "వినడం పాజ్ చేయండి",
    resume: "మళ్లీ వినండి",
    typeFallback: "లేదా నోట్‌ను టైప్ చేయండి (అందుబాటు ఎంపిక)",
    caveat: "వాయిస్ గుర్తింపు, ఇంటర్నెట్ అవసరం, యాసల ఖచ్చితత్వం బ్రౌజర్ మరియు పరికరాన్ని బట్టి మారుతాయి. ఇది ఆఫ్‌లైన్‌లో పని చేయకపోవచ్చు.",
    replay: "చివరి సమాధానాన్ని మళ్లీ వినండి",
    stopSpeaking: "మాట్లాడే సమాధానాన్ని ఆపండి",
    mute: "మాట్లాడే సమాధానాలను మ్యూట్ చేయండి",
    unmute: "మాట్లాడే సమాధానాలను ఆన్ చేయండి",
    spokenControls: "మాట్లాడే సమాధాన నియంత్రణలు",
    manualLabel: "పని లేదా చెల్లింపు నోట్ టైప్ చేయండి",
    dismiss: "వాయిస్ సందేశాన్ని మూసివేయండి"
  }
} as const satisfies Record<AppLanguage, {
  states: Record<"Idle" | "Listening" | "Processing" | "Speaking" | "Awaiting Confirmation" | "Saving" | "Success" | "Error", string>;
  errors: Record<string, string>;
  microphoneRequesting: string;
  pause: string;
  resume: string;
  typeFallback: string;
  caveat: string;
  replay: string;
  stopSpeaking: string;
  mute: string;
  unmute: string;
  spokenControls: string;
  manualLabel: string;
  dismiss: string;
}>;

export type VoiceErrorKey = keyof typeof voiceCopy.en.errors;

export function getVoiceErrorMessageKey(error: string): VoiceErrorKey {
  const errors: Record<string, VoiceErrorKey> = {
    "not-allowed": "permissionDenied",
    "service-not-allowed": "serviceNotAllowed",
    "no-speech": "noSpeech",
    "audio-capture": "noMicrophone",
    network: "network",
    "language-not-supported": "languageUnavailable",
    aborted: "interrupted"
  };
  return errors[error] ?? "startFailed";
}
