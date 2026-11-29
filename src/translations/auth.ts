import type { AppLanguage } from "../services/preferences";

export const authText: Record<AppLanguage, {
  welcomeEyebrow: string;
  welcomeTitle: string;
  welcomeCopy: string;
  hearWelcome: string;
  selectLanguage: string;
  createAccount: string;
  signIn: string;
  accountRequired: string;
  guest: string;
  guestNote: string;
  localAccessError: string;
  cloudUnavailable: string;
  back: string;
  name: string;
  email: string;
  password: string;
  submitLogin: string;
  submitRegister: string;
  haveAccount: string;
  needAccount: string;
  confirmation: string;
  authError: string;
  signingIn: string;
  accountMode: string;
  guestMode: string;
  signedInAs: string;
  cloudBackup: string;
  cloudRestore: string;
  transferGuest: string;
  signOut: string;
  accountSetupHint: string;
  backupSaved: string;
  backupRestored: string;
  guestTransferred: string;
  deleteCloudWarning: string;
  backupConfirm: string;
  restoreConfirm: string;
  transferConfirm: string;
}> = {
  en: {
    welcomeEyebrow: "YOUR WORK. YOUR WAGES. YOUR VOICE.",
    welcomeTitle: "Keep your work and wages in your hands.",
    welcomeCopy: "A private, simple way to remember each work day, payment and advance.",
    hearWelcome: "Hear welcome",
    selectLanguage: "Choose your language",
    createAccount: "Create an account",
    signIn: "Sign in",
    accountRequired: "Create an account or sign in to access your work records.",
    guest: "Continue without account",
    guestNote: "Guest records stay on this device. You can use MazdoorMate without an account.",
    localAccessError: "Could not enable local access. Check this browser's storage permissions and try again.",
    cloudUnavailable: "Account access is not available until Supabase is configured.",
    back: "Back",
    name: "Name (optional)",
    email: "Email address",
    password: "Password",
    submitLogin: "Sign in securely",
    submitRegister: "Create account",
    haveAccount: "Already have an account?",
    needAccount: "New to MazdoorMate?",
    confirmation: "Check your email to confirm your account, then sign in.",
    authError: "We could not complete sign-in. Check your details and try again.",
    signingIn: "Please wait…",
    accountMode: "Account workspace",
    guestMode: "Guest workspace",
    signedInAs: "Signed in as",
    cloudBackup: "Save cloud backup",
    cloudRestore: "Restore cloud backup",
    transferGuest: "Copy guest records to this account",
    signOut: "Sign out",
    accountSetupHint: "Your work records are available only while signed in. Cloud backup is optional and user-initiated.",
    backupSaved: "Your account backup was saved to Supabase.",
    backupRestored: "Your backup was added to this empty account workspace.",
    guestTransferred: "Guest records were copied. The originals remain on this device.",
    deleteCloudWarning: "This also removes this account's Supabase backup. It does not delete your Supabase account.",
    backupConfirm: "Upload this account's work, wage, payment, advance and note records to Supabase? This replaces its previous backup.",
    restoreConfirm: "Import the cloud backup into this empty account workspace? Existing records are never overwritten.",
    transferConfirm: "Copy guest work, wage, payment and advance records into this signed-in account? Guest originals stay on this device."
  },
  hi: {
    welcomeEyebrow: "आपका काम। आपकी मज़दूरी। आपकी आवाज़।",
    welcomeTitle: "अपने काम और मज़दूरी का हिसाब अपने पास रखें।",
    welcomeCopy: "काम के दिन, भुगतान और एडवांस का निजी और आसान रिकॉर्ड।",
    hearWelcome: "स्वागत संदेश सुनें",
    selectLanguage: "अपनी भाषा चुनें",
    createAccount: "खाता बनाएं",
    signIn: "साइन इन",
    accountRequired: "अपने काम के रिकॉर्ड देखने के लिए खाता बनाएं या साइन इन करें।",
    guest: "खाते के बिना जारी रखें",
    guestNote: "मेहमान रिकॉर्ड इसी डिवाइस पर रहते हैं। अकाउंट के बिना भी ऐप इस्तेमाल करें।",
    localAccessError: "लोकल इस्तेमाल शुरू नहीं हो सका। ब्राउज़र स्टोरेज की अनुमति जांचें और फिर कोशिश करें।",
    cloudUnavailable: "Supabase सेट होने तक खाता सुविधा उपलब्ध नहीं है।",
    back: "वापस",
    name: "नाम (वैकल्पिक)",
    email: "ईमेल पता",
    password: "पासवर्ड",
    submitLogin: "सुरक्षित साइन इन",
    submitRegister: "खाता बनाएं",
    haveAccount: "पहले से खाता है?",
    needAccount: "MazdoorMate पर नए हैं?",
    confirmation: "खाते की पुष्टि के लिए ईमेल देखें, फिर साइन इन करें।",
    authError: "साइन इन नहीं हो पाया। विवरण जांचें और फिर कोशिश करें।",
    signingIn: "कृपया रुकें…",
    accountMode: "खाता कार्यक्षेत्र",
    guestMode: "मेहमान कार्यक्षेत्र",
    signedInAs: "साइन इन किया है",
    cloudBackup: "क्लाउड बैकअप सेव करें",
    cloudRestore: "क्लाउड बैकअप वापस लाएं",
    transferGuest: "मेहमान रिकॉर्ड इस खाते में कॉपी करें",
    signOut: "साइन आउट",
    accountSetupHint: "काम के रिकॉर्ड केवल साइन इन रहने पर उपलब्ध हैं। क्लाउड बैकअप वैकल्पिक है और आपकी अनुमति से ही होता है।",
    backupSaved: "आपका खाता बैकअप Supabase में सेव हुआ।",
    backupRestored: "बैकअप खाली खाते के कार्यक्षेत्र में जोड़ा गया।",
    guestTransferred: "मेहमान रिकॉर्ड कॉपी हुए। मूल रिकॉर्ड इसी डिवाइस पर हैं।",
    deleteCloudWarning: "इससे खाते का Supabase बैकअप भी हटेगा। आपका Supabase खाता नहीं हटेगा।",
    backupConfirm: "क्या इस खाते के काम, मज़दूरी, भुगतान, एडवांस और नोट रिकॉर्ड Supabase पर भेजें? इससे पुराना बैकअप बदलेगा।",
    restoreConfirm: "क्या क्लाउड बैकअप को इस खाली खाते में जोड़ें? मौजूदा रिकॉर्ड कभी नहीं बदले जाएंगे।",
    transferConfirm: "क्या मेहमान के काम, मज़दूरी, भुगतान और एडवांस रिकॉर्ड इस खाते में कॉपी करें? मूल रिकॉर्ड इसी डिवाइस पर रहेंगे।"
  },
  te: {
    welcomeEyebrow: "మీ పని. మీ వేతనం. మీ గొంతు.",
    welcomeTitle: "మీ పని, వేతనాల లెక్క మీ చేతుల్లో ఉంచుకోండి.",
    welcomeCopy: "పని రోజులు, చెల్లింపులు, అడ్వాన్స్‌లను గుర్తుంచుకునే సులభమైన ప్రైవేట్ మార్గం.",
    hearWelcome: "స్వాగత సందేశం వినండి",
    selectLanguage: "మీ భాషను ఎంచుకోండి",
    createAccount: "ఖాతాను సృష్టించండి",
    signIn: "సైన్ ఇన్",
    accountRequired: "మీ పని రికార్డులను చూడటానికి ఖాతా సృష్టించండి లేదా సైన్ ఇన్ చేయండి.",
    guest: "ఖాతా లేకుండా కొనసాగండి",
    guestNote: "అతిథి రికార్డులు ఈ పరికరంలోనే ఉంటాయి. ఖాతా లేకుండానే MazdoorMate వాడవచ్చు.",
    localAccessError: "స్థానిక ప్రాప్యతను ప్రారంభించలేకపోయాం. బ్రౌజర్ స్టోరేజ్ అనుమతులను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.",
    cloudUnavailable: "Supabaseను కాన్ఫిగర్ చేసే వరకు ఖాతా సదుపాయం అందుబాటులో ఉండదు.",
    back: "వెనక్కి",
    name: "పేరు (ఐచ్ఛికం)",
    email: "ఈమెయిల్ చిరునామా",
    password: "పాస్‌వర్డ్",
    submitLogin: "సురక్షితంగా సైన్ ఇన్",
    submitRegister: "ఖాతాను సృష్టించండి",
    haveAccount: "ఇప్పటికే ఖాతా ఉందా?",
    needAccount: "MazdoorMate‌కు కొత్తా?",
    confirmation: "ఖాతాను నిర్ధారించడానికి మీ ఈమెయిల్ చూడండి, తరువాత సైన్ ఇన్ చేయండి.",
    authError: "సైన్ ఇన్ కాలేదు. వివరాలు సరిచూసి మళ్లీ ప్రయత్నించండి.",
    signingIn: "దయచేసి వేచి ఉండండి…",
    accountMode: "ఖాతా వర్క్‌స్పేస్",
    guestMode: "అతిథి వర్క్‌స్పేస్",
    signedInAs: "సైన్ ఇన్ చేసినవారు",
    cloudBackup: "క్లౌడ్ బ్యాకప్ సేవ్ చేయండి",
    cloudRestore: "క్లౌడ్ బ్యాకప్‌ను తిరిగి తెచ్చుకోండి",
    transferGuest: "అతిథి రికార్డులను ఈ ఖాతాకు కాపీ చేయండి",
    signOut: "సైన్ అవుట్",
    accountSetupHint: "సైన్ ఇన్ చేసినప్పుడు మాత్రమే మీ పని రికార్డులు అందుబాటులో ఉంటాయి. క్లౌడ్ బ్యాకప్ ఐచ్ఛికం; మీ అనుమతితోనే జరుగుతుంది.",
    backupSaved: "మీ ఖాతా బ్యాకప్ Supabaseలో సేవ్ అయింది.",
    backupRestored: "బ్యాకప్ ఖాళీ ఖాతా వర్క్‌స్పేస్‌లో జోడించబడింది.",
    guestTransferred: "అతిథి రికార్డులు కాపీ అయ్యాయి. అసలు రికార్డులు ఈ పరికరంలోనే ఉన్నాయి.",
    deleteCloudWarning: "ఇది ఖాతా Supabase బ్యాకప్‌ను కూడా తొలగిస్తుంది. మీ Supabase ఖాతా తొలగించబడదు.",
    backupConfirm: "ఈ ఖాతాలోని పని, వేతనం, చెల్లింపు, అడ్వాన్స్, నోట్ రికార్డులను Supabaseకు పంపాలా? ఇది పాత బ్యాకప్‌ను భర్తీ చేస్తుంది.",
    restoreConfirm: "క్లౌడ్ బ్యాకప్‌ను ఈ ఖాళీ ఖాతాలోకి దిగుమతి చేయాలా? ఉన్న రికార్డులు ఎప్పుడూ భర్తీ కావు.",
    transferConfirm: "అతిథి పని, వేతనం, చెల్లింపు, అడ్వాన్స్ రికార్డులను ఈ ఖాతాకు కాపీ చేయాలా? అసలు రికార్డులు ఈ పరికరంలోనే ఉంటాయి."
  }
};
