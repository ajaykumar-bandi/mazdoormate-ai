const monthNames = [
  ["jan", "january", "जनवरी", "జनवरी", "జనవరి", "జనవరి"],
  ["feb", "february", "फरवरी", "ఫरवरी", "ఫిబ్రవరి", "ఫిబ్రవరి"],
  ["mar", "march", "मार्च", "మార్చి"],
  ["apr", "april", "अप्रैल", "ఏప్రిల్", "ఏప్రియల్"],
  ["may", "मई", "మే"],
  ["jun", "june", "जून", "జూన్", "జూన్"],
  ["jul", "july", "जुलाई", "జూలై", "జులై"],
  ["aug", "august", "अगस्त", "ఆగస్టు"],
  ["sep", "sept", "september", "सितंबर", "सितम्बर", "సెప్టెంబర్", "సెప్టెంబరు"],
  ["oct", "october", "अक्टूबर", "అక్టోబర్", "అక్టోబరు"],
  ["nov", "november", "नवंबर", "नवम्बर", "నవంబర్", "నవంబరు"],
  ["dec", "december", "दिसंबर", "दिसम्बर", "డిసెంబర్", "డిసెంబరు"]
];

const hindiNumbers = [
  ["एक", "इक"], ["दो"], ["तीन"], ["चार"], ["पाँच", "पांच"], ["छह", "छः"],
  ["सात"], ["आठ"], ["नौ"], ["दस"], ["ग्यारह"], ["बारह"], ["तेरह"], ["चौदह"],
  ["पंद्रह", "पन्द्रह"], ["सोलह"], ["सत्रह"], ["अठारह"], ["उन्नीस"], ["बीस"],
  ["इक्कीस"], ["बाईस", "बाइस"], ["तेईस"], ["चौबीस"], ["पच्चीस"], ["छब्बीस"],
  ["सत्ताईस"], ["अट्ठाईस", "अट्ठाइस"], ["उनतीस"], ["तीस"], ["इकतीस"]
];
const teluguNumbers = [
  ["ఒకటి", "ఒక"], ["రెండు"], ["మూడు"], ["నాలుగు"], ["ఐదు"], ["ఆరు"],
  ["ఏడు"], ["ఎనిమిది"], ["తొమ్మిది"], ["పది"], ["పదకొండు"], ["పన్నెండు"],
  ["పదమూడు"], ["పద్నాలుగు"], ["పదిహేను"], ["పదహారు"], ["పదిహేడు"],
  ["పద్దెనిమిది"], ["పంతొమ్మిది"], ["ఇరవై"], ["ఇరవై ఒకటి"], ["ఇరవై రెండు"],
  ["ఇరవై మూడు"], ["ఇరవై నాలుగు"], ["ఇరవై ఐదు"], ["ఇరవై ఆరు"], ["ఇరవై ఏడు"],
  ["ఇరవై ఎనిమిది"], ["ఇరవై తొమ్మిది"], ["ముప్పై"], ["ముప్పై ఒకటి"]
];
const spokenNumberPhrases: Array<[string, number]> = [
  ...hindiNumbers.flatMap((names, index) => names.map((name): [string, number] => [name, index + 1])),
  ...teluguNumbers.flatMap((names, index) => names.map((name): [string, number] => [name, index + 1])),
  ["दो हजार", 2000],
  ["दो हज़ार", 2000],
  ["రెండు వేల", 2000]
];

const teluguTens = [
  ["ఇరవై", 20], ["ముప్పై", 30], ["నలభై", 40], ["యాభై", 50],
  ["అరవై", 60], ["డెబ్బై", 70], ["ఎనభై", 80], ["తొంభై", 90]
] as const;
for (const [tensWord, tens] of teluguTens) {
  for (let unit = 1; unit <= 9; unit += 1) {
    const unitWord = teluguNumbers[unit - 1]?.[0];
    if (unitWord) spokenNumberPhrases.push([`${tensWord} ${unitWord}`, tens + unit]);
  }
}

for (const [phrase, value] of spokenNumberPhrases.filter(([, value]) => value > 0 && value < 100)) {
  spokenNumberPhrases.push(
    [`दो हजार ${phrase}`, 2000 + value],
    [`दो हज़ार ${phrase}`, 2000 + value],
    [`రెండు వేల ${phrase}`, 2000 + value]
  );
}

function normalizeSpokenNumbers(text: string): string {
  let normalized = text
    .replace(/[,.!?।،]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  const phrases = [...spokenNumberPhrases].sort((a, b) => b[0].length - a[0].length);
  for (const [phrase, value] of phrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&").replace(/\s+/gu, "\\s+");
    normalized = normalized.replace(
      new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "giu"),
      (_match, prefix: string) => `${prefix}${value}`
    );
  }
  return normalized;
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

function validDate(year: string, month: number, day: number): string | null {
  const result = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const parsed = new Date(`${result}T00:00:00.000Z`);
  return parsed.getUTCFullYear() === Number(year) &&
    parsed.getUTCMonth() + 1 === month &&
    parsed.getUTCDate() === day
    ? result
    : null;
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

function relativeDate(days: number): string {
  const date = new Date(`${currentIndiaDate()}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function monthNumber(name: string): number | null {
  const index = monthNames.findIndex((names) => names.includes(name.toLocaleLowerCase()));
  return index < 0 ? null : index + 1;
}

export function parseSpokenDate(text: string): string | null {
  const normalized = normalizeSpokenNumbers(normalizeDigits(text).toLocaleLowerCase());
  const iso = normalized.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return validDate(iso[1]!, Number(iso[2]), Number(iso[3]));

  const numeric = normalized.match(/\b(\d{1,2})[/. -](\d{1,2})[/. -](20\d{2}|\d{2})\b/);
  if (numeric) return validDate(numeric[3]!.length === 2 ? `20${numeric[3]}` : numeric[3]!, Number(numeric[2]), Number(numeric[1]));

  if (/\btoday\b|आज|ఈ రోజు|నేడు/u.test(normalized)) return currentIndiaDate();
  if (/\byesterday\b|कल|నిన్న/u.test(normalized)) return relativeDate(-1);
  if (/\btomorrow\b|రేపు/u.test(normalized)) return relativeDate(1);

  const months = monthNames.flat().sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const dayFirst = normalized.match(new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${months})[\\s,-]+(20\\d{2})\\b`,
    "iu"
  ));
  if (dayFirst) {
    const month = monthNumber(dayFirst[2]!);
    return month ? validDate(dayFirst[3]!, month, Number(dayFirst[1])) : null;
  }

  const monthFirst = normalized.match(new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+(20\\d{2}|\\d{2})\\b`,
    "iu"
  ));
  if (monthFirst) {
    const month = monthNumber(monthFirst[1]!);
    const year = monthFirst[3]!.length === 2 ? `20${monthFirst[3]}` : monthFirst[3]!;
    return month ? validDate(year, month, Number(monthFirst[2])) : null;
  }

  const dayAndMonth = normalized.match(new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${months})(?=$|[^\\p{L}\\p{N}])`,
    "iu"
  ));
  if (dayAndMonth) {
    const month = monthNumber(dayAndMonth[2]!);
    const year = currentIndiaDate().slice(0, 4);
    return month ? validDate(year, month, Number(dayAndMonth[1])) : null;
  }

  const monthAndDay = normalized.match(new RegExp(
    `(?:^|[^\\p{L}\\p{N}])(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?=$|[^\\p{L}\\p{N}])`,
    "iu"
  ));
  if (monthAndDay) {
    const month = monthNumber(monthAndDay[1]!);
    const year = currentIndiaDate().slice(0, 4);
    return month ? validDate(year, month, Number(monthAndDay[2])) : null;
  }

  const dayAndMonthNumeric = normalized.match(/\b(\d{1,2})[/. -](\d{1,2})\b/);
  if (dayAndMonthNumeric) {
    const year = currentIndiaDate().slice(0, 4);
    return validDate(year, Number(dayAndMonthNumeric[2]), Number(dayAndMonthNumeric[1]));
  }
  return null;
}
