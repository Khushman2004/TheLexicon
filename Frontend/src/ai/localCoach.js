import { libraryApi } from "../api.js";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "you", "your",
  "are", "was", "have", "what", "about",
]);
export async function loadLibraryKnowledge(token, libraryId, accessible = false) {
  let rootEntries;
  let listNestedEntries;
  if (accessible) {
    const { models } = await libraryApi.getAccessible(token, libraryId);
    rootEntries = (await Promise.all(models.map(({ modelKey }) => (
      libraryApi.listAccessibleEntries(token, libraryId, modelKey)
    )))).flat();
    listNestedEntries = (parentId) => (
      libraryApi.listAccessibleEntries(token, libraryId, "reading-spaces", parentId)
    );
  } else {
    rootEntries = await libraryApi.listEntries(token, libraryId, "all");
    listNestedEntries = (parentId) => libraryApi.listEntries(token, libraryId, "all", parentId);
  }
  const readingSpaces = rootEntries.filter((entry) => (
    ["BOOK", "PAPER", "ARTICLE"].includes(entry.entryType)
  ));
  const nestedEntries = await Promise.all(readingSpaces.map(async (readingSpace) => {
    const sections = await listNestedEntries(readingSpace.id);
    const sectionEntries = await Promise.all(sections.map(async (section) => (
      listNestedEntries(section.id)
    )));
    return sections.flatMap((section, index) => [
      { ...section, sourceTitle: readingSpace.title },
      ...sectionEntries[index].map((entry) => ({
        ...entry,
        sourceTitle: `${readingSpace.title} · ${section.title}`,
      })),
    ]);
  }));

  return [
    ...rootEntries.map((entry) => ({ ...entry, sourceTitle: "" })),
    ...nestedEntries.flat(),
  ];
}

function tokenize(value) {
  return (value.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
    .filter((word) => !STOP_WORDS.has(word));
}

function rankEntry(entry, query, mode) {
  const queryTerms = new Set(tokenize(query));
  const titleTerms = new Set(tokenize(entry.title ?? ""));
  const bodyTerms = new Set(tokenize(entry.content ?? ""));
  const sourceTerms = new Set(tokenize(entry.sourceTitle ?? ""));
  let score = 0;
  for (const term of queryTerms) {
    if (titleTerms.has(term)) score += 5;
    if (sourceTerms.has(term)) score += 3;
    if (bodyTerms.has(term)) score += 1;
  }
  if (mode === "vocabulary" && ["WORD", "PHRASE", "IDIOM"].includes(entry.entryType)) score += 2;
  if (mode === "reading" && ["BOOK", "PAPER", "ARTICLE"].includes(entry.entryType)) score += 2;
  return score;
}

export function selectRelevantKnowledge(entries, query, mode) {
  const ranked = entries
    .map((entry) => ({ entry, score: rankEntry(entry, query, mode) }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 8);
  let remainingCharacters = 4500;
  const selected = [];

  for (const { entry } of ranked) {
    if (remainingCharacters <= 0) break;
    const content = (entry.content ?? "").trim().slice(0, 500);
    const source = entry.sourceTitle ? `; from ${entry.sourceTitle}` : "";
    const snippet = `[${entry.entryType}] ${entry.title}${source}${content ? ` — ${content}` : ""}`;
    if (snippet.length > remainingCharacters) continue;
    selected.push({ title: entry.title, sourceTitle: entry.sourceTitle, snippet });
    remainingCharacters -= snippet.length;
  }
  return selected;
}
