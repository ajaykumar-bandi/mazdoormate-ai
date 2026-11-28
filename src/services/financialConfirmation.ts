import type { AppLanguage } from "./preferences";

const confirmationCopy: Record<AppLanguage, { prefix: string; suffix: string }> = {
  en: { prefix: "Please review this financial change:", suffix: "Continue and save it?" },
  hi: { prefix: "कृपया इस वित्तीय बदलाव को जांचें:", suffix: "क्या इसे सेव करना है?" },
  te: { prefix: "ఈ ఆర్థిక మార్పును పరిశీలించండి:", suffix: "దీన్ని సేవ్ చేయాలా?" }
};

export function confirmFinancialChange(language: AppLanguage, details: string): boolean {
  const copy = confirmationCopy[language];
  return window.confirm(`${copy.prefix}\n${details}\n\n${copy.suffix}`);
}
