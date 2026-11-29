import type { VoiceFormField } from "./workVoiceSlots";

const skipAnswer = /^(?:skip|not available|i don't know|dont know|none|no|no thanks|no need|not needed|leave it|leave blank|not applicable|i don't have it|छोड़ें|छोड़ो|छोड़ दीजिए|छोड़ दीजिये|छोड़ दो|रहने दीजिए|रहने दो|नहीं चाहिए|नहीं चाहिये|मत जोड़ें|मत जोड़ो|नहीं पता|मुझे नहीं पता|मुझे नहीं मालूम|नहीं है|कोई नहीं|कोई जरूरत नहीं|कोई ज़रूरत नहीं|స్కిప్|వద్దు|వదిలేయండి|వదిలేయ్|అవసరం లేదు|అక్కర్లేదు|జోడించవద్దు|తెలియదు|నాకు తెలియదు|నా దగ్గర లేదు|ఏమీ వద్దు|ఏమీ లేదు|లేదు)[.!?।,]*$/iu;

const optionalFieldAnswer: Partial<Record<VoiceFormField, RegExp>> = {
  contractorPhone: /(?:ఫోన్|నంబరు?|నంబర్|ఫోన్ నంబర్|फोन|नंबर|फ़ोन|मोबाइल).*(?:లేదు|లేవు|వద్దు|తెలియదు|नहीं|नही|पता नहीं)|(?:లేదు|లేవు|వద్దు|नहीं है|नहीं चाहिए).*(?:ఫోన్|నంబరు?|नंबर|फ़ोन|मोबाइल)/iu,
  skills: /(?:నైపుణ్యాలు|నైపుణ్యం|స్కిల్స్?|కౌశల్యాలు|कौशल|स्किल्स?).*(?:లేవు|లేదు|వద్దు|నहीं|नही)|(?:లేవు|లేదు|వద్దు|नहीं हैं|नहीं है).*(?:నైపుణ్యాలు|స్కిల్స్?|कौशल|स्किल्स?)/iu,
  notes: /(?:నోట్|వాయిస్ నోట్|గమనిక|नोट|वॉइस नोट).*(?:వద్దు|అవసరం లేదు|లేదు|नहीं|नही|नहीं चाहिए)|(?:వద్దు|అవసరం లేదు|లేదు|नहीं चाहिए|नहीं|नही).*(?:నోట్|గమనిక|नोट)/iu
};

const noAmountAnswer = /^(?:0+(?:\.0+)?|₹\s*0|none|no|no payment|no advance|nothing|not received|did not receive(?: any)? (?:payment|advance)|didn't receive(?: any)? (?:payment|advance)|कोई नहीं|कुछ नहीं|कुछ भी नहीं मिला|मुझे कुछ नहीं मिला|भुगतान नहीं मिला|पेमेंट नहीं मिला|एडवांस नहीं मिला|पैसे नहीं मिले|नहीं मिला(?: है)?|नहीं है|शून्य|ఏమీ లేదు|ఏదీ లేదు|ఏమీ రాలేదు|ఏమీ అందలేదు|చెల్లింపు అందలేదు|పేమెంట్ రాలేదు|అడ్వాన్స్ రాలేదు|అడ్వాన్స్ లేదు|డబ్బు రాలేదు|డబ్బులు రాలేదు|నాకు ఏమీ రాలేదు|లేదు|రాలేదు)[.!?।,]*$/iu;

export function isOptionalSkip(text: string, field: VoiceFormField | null): boolean {
  const answer = text.trim();
  return skipAnswer.test(answer) || Boolean(field && optionalFieldAnswer[field]?.test(answer));
}

export function isExplicitNoAmount(text: string): boolean {
  return noAmountAnswer.test(text.trim());
}
