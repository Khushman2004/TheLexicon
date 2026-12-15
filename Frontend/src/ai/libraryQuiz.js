const QUIZ_ENTRY_TYPES = new Set(["WORD", "PHRASE", "IDIOM"]);

export function getQuizEntries(entries) {
  return entries.filter((entry) => (
    QUIZ_ENTRY_TYPES.has(entry.entryType)
    && typeof entry.title === "string"
    && entry.title.trim()
    && typeof entry.content === "string"
    && entry.content.trim()
  ));
}

export function shuffleQuizEntries(entries) {
  const shuffled = [...entries];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function createQuizQuestion(entry, questionNumber, questionCount) {
  return `Question ${questionNumber} of ${questionCount}\n\nWhich word, phrase, or idiom from your library matches this note?\n\n“${entry.content.trim()}”`;
}

export function isQuizStartCommand(message) {
  return /(?:^|\b)(?:start|begin|launch)\s+(?:the\s+)?(?:my\s+)?quiz\b|(?:^|\b)quiz\s+me\b/i
    .test(message.trim());
}

export function isVocabularyStartCommand(message) {
  return /\b(?:help me use|practice|use)\s+(?:my\s+)?(?:new\s+)?(?:library\s+)?vocabulary\b|\bstart\s+vocabulary\s+practice\b/i
    .test(message.trim());
}

export function includesVocabularyEntry(answer, entryTitle) {
  const normalizedAnswer = normalizeAnswer(answer);
  const normalizedTitle = normalizeAnswer(entryTitle);
  if (!normalizedAnswer || !normalizedTitle) return false;
  return ` ${normalizedAnswer} `.includes(` ${normalizedTitle} `);
}

export function gradeQuizAnswer(answer, entry) {
  return normalizeAnswer(answer) === normalizeAnswer(entry.title);
}

function normalizeAnswer(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
