const COMMON_MISSPELLINGS = new Map([
  ["accomodate", "accommodate"],
  ["alot", "a lot"],
  ["begining", "beginning"],
  ["becuase", "because"],
  ["definately", "definitely"],
  ["enviroment", "environment"],
  ["occured", "occurred"],
  ["recieve", "receive"],
  ["seperate", "separate"],
  ["teh", "the"],
  ["untill", "until"],
]);

const CONFUSED_PHRASES = [
  { pattern: /\b(your)(\s+)(welcome|right|going|doing|being)\b/giu, group: 1, message: "This may need “you're” (you are), not “your” (belonging to you)." },
  { pattern: /\b(you're)(\s+)(book|idea|words|library|notes|friend|work)\b/giu, group: 1, message: "This may need “your” (belonging to you), not “you're” (you are)." },
  { pattern: /\b(their)(\s+)(is|are|was|were|has|have)\b/giu, group: 1, message: "This may need “there” to describe where something exists; “their” shows possession." },
  { pattern: /\b(could|would|should|might|must)(\s+)of\b/giu, group: 0, message: "In this expression, use “have” rather than “of” (for example, “could have”)." },
  { pattern: /\b(a)(\s+)([aeiou][a-z]+)\b/giu, group: 1, message: "Check the article: words beginning with a vowel sound often take “an”." },
  { pattern: /\b(an)(\s+)(university|unicorn|user|useful)\b/giu, group: 1, message: "Check the article: this word begins with a “y” sound, so “a” is usually used." },
];

function levenshteinAtMostOne(first, second) {
  if (first === second || Math.abs(first.length - second.length) > 1) return false;
  let firstIndex = 0;
  let secondIndex = 0;
  let differences = 0;

  while (firstIndex < first.length && secondIndex < second.length) {
    if (first[firstIndex] === second[secondIndex]) {
      firstIndex += 1;
      secondIndex += 1;
      continue;
    }
    differences += 1;
    if (differences > 1) return false;
    if (first.length > second.length) firstIndex += 1;
    else if (second.length > first.length) secondIndex += 1;
    else {
      firstIndex += 1;
      secondIndex += 1;
    }
  }

  if (firstIndex < first.length || secondIndex < second.length) differences += 1;
  return differences === 1;
}

function collectRawIssues(text, libraryEntries) {
  const issues = [];
  const addIssue = (start, end, message, kind = "universal", libraryMatch = null) => {
    if (start < 0 || end <= start) return;
    issues.push({
      start,
      end,
      universal: kind === "universal" ? [message] : [],
      library: kind === "library" && libraryMatch ? [libraryMatch] : [],
    });
  };

  for (const [misspelling, correction] of COMMON_MISSPELLINGS) {
    const pattern = new RegExp(`\\b${misspelling}\\b`, "giu");
    for (const match of text.matchAll(pattern)) {
      addIssue(match.index, match.index + match[0].length, `Possible spelling: “${correction}”.`);
    }
  }

  for (const { pattern, group, message } of CONFUSED_PHRASES) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      const start = match.index + match[0].indexOf(match[group]);
      addIssue(start, start + match[group].length, message);
    }
  }

  for (const match of text.matchAll(/\b([\p{L}]{2,})\s+\1\b/giu)) {
    const repeatedStart = match.index + match[1].length + match[0].slice(match[1].length).search(/\S/);
    addIssue(repeatedStart, repeatedStart + match[1].length, "This word appears twice in a row.");
  }

  for (const match of text.matchAll(/ {2,}/g)) {
    addIssue(match.index + 1, match.index + match[0].length, "There is more than one space here.");
  }

  for (const match of text.matchAll(/\s+([,.;!?])/g)) {
    addIssue(match.index, match.index + match[0].length, "In standard punctuation, remove the space before this mark.");
  }

  for (const match of text.matchAll(/(^|[.!?]\s+)(i)(?=\s|['’]|$)/g)) {
    const start = match.index + match[1].length;
    addIssue(start, start + 1, "The pronoun “I” is capitalized in English.");
  }

  const libraryWords = libraryEntries
    .filter((entry) => ["WORD", "PHRASE", "IDIOM"].includes(entry.entryType))
    .map((entry) => ({
      title: entry.title.trim(),
      meaning: (entry.content ?? "").trim(),
      sourceTitle: entry.sourceTitle ?? "",
    }))
    .filter((entry) => /^[\p{L}'’-]+$/u.test(entry.title) && entry.title.length >= 5)
    .slice(0, 500);

  for (const match of text.matchAll(/[\p{L}][\p{L}'’-]*/gu)) {
    const word = match[0].toLocaleLowerCase();
    if (word.length < 5) continue;
    const candidate = libraryWords.find((entry) => (
      levenshteinAtMostOne(word, entry.title.toLocaleLowerCase())
    ));
    if (candidate) {
      const source = candidate.sourceTitle ? ` from “${candidate.sourceTitle}”` : "";
      const meaning = candidate.meaning ? ` Definition: ${candidate.meaning.slice(0, 180)}` : "";
      addIssue(
        match.index,
        match.index + match[0].length,
        "",
        "library",
        `This may be “${candidate.title}”, which is in your library${source}.${meaning}`,
      );
    }
  }

  return issues.sort((first, second) => first.start - second.start || first.end - second.end);
}

export function detectWritingIssues(text, libraryEntries = []) {
  const combined = [];
  for (const issue of collectRawIssues(text, libraryEntries)) {
    const previous = combined[combined.length - 1];
    if (previous && issue.start < previous.end) {
      previous.end = Math.max(previous.end, issue.end);
      previous.universal.push(...issue.universal.filter((message) => !previous.universal.includes(message)));
      previous.library.push(...issue.library.filter((message) => !previous.library.includes(message)));
    } else {
      combined.push(issue);
    }
  }
  return combined;
}

export function describeIssue(issue) {
  return [
    ...issue.universal.map((message) => `General writing check: ${message}`),
    ...issue.library.map((message) => `Your library: ${message}`),
  ].join("\n");
}
