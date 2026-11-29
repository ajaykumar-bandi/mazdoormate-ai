import { describe, expect, it } from "vitest";
import { isExplicitNoAmount, isOptionalSkip } from "../services/voiceAnswers";

describe("voice form answers", () => {
  it.each([
    ["नहीं चाहिए", "skills"],
    ["कौशल नहीं है", "skills"],
    ["फोन नंबर नहीं है", "contractorPhone"],
    ["వద్దు", "notes"],
    ["నైపుణ్యాలు లేవు", "skills"],
    ["నా దగ్గర ఫోన్ లేదు", "contractorPhone"],
    ["నోట్ అవసరం లేదు", "notes"]
  ] as const)("recognizes optional Hindi/Telugu skip answer %s", (answer, field) => {
    expect(isOptionalSkip(answer, field)).toBe(true);
  });

  it("does not allow a required field to be skipped", () => {
    expect(isOptionalSkip("कोई स्किल नहीं है", "paymentDueDate")).toBe(false);
  });

  it.each(["पैसे नहीं मिले", "एडवांस नहीं मिला", "డబ్బు రాలేదు", "అడ్వాన్స్ రాలేదు", "చెల్లింపు అందలేదు"])(
    "recognizes an explicit no-payment answer: %s",
    (answer) => {
      expect(isExplicitNoAmount(answer)).toBe(true);
    }
  );
});
