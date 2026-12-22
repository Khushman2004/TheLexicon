export const COLLECTION_TEMPLATES = {
  words: [
    {
      name: "Words - Vocabulary study",
      blocks: [
        { type: "HEADING", content: "Meaning" },
        { type: "PARAGRAPH", content: "Explain the word in your own words. Add pronunciation or word family notes if useful." },
        { type: "HEADING", content: "Context" },
        { type: "QUOTE", content: "Copy the sentence or passage where you found this word." },
        { type: "CHECKLIST", content: "Write an original sentence using this word." },
      ],
    },
  ],
  phrases: [
    {
      name: "Phrases - Expression in context",
      blocks: [
        { type: "HEADING", content: "Meaning and tone" },
        { type: "PARAGRAPH", content: "Explain what this expression means and whether it is formal, informal, playful, or regional." },
        { type: "HEADING", content: "Context" },
        { type: "QUOTE", content: "Note where you heard or read it." },
        { type: "CHECKLIST", content: "Use the expression naturally in your own sentence." },
      ],
    },
  ],
  "reading-spaces": [
    {
      name: "Reading spaces - Reading reflection",
      blocks: [
        { type: "HEADING", content: "Main idea" },
        { type: "PARAGRAPH", content: "What is the author asking you to notice or understand?" },
        { type: "HEADING", content: "Passage to revisit" },
        { type: "QUOTE", content: "Save a short passage and note why it matters." },
        { type: "CHECKLIST", content: "Write one question to carry into your next reading session." },
      ],
    },
  ],
  poetry: [
    {
      name: "Poetry - Close reading",
      blocks: [
        { type: "HEADING", content: "Speaker and movement" },
        { type: "PARAGRAPH", content: "Who is speaking, and how does the poem or scene change?" },
        { type: "HEADING", content: "Language and form" },
        { type: "BULLET", content: "Notice imagery, sound, rhythm, repetition, or stage directions." },
        { type: "QUOTE", content: "Keep a line that rewards a second reading." },
        { type: "CHECKLIST", content: "Write your interpretation and what in the text supports it." },
      ],
    },
  ],
  research: [
    {
      name: "Research - Question and evidence",
      blocks: [
        { type: "HEADING", content: "Research question" },
        { type: "PARAGRAPH", content: "State the question this idea, theory, or source helps investigate." },
        { type: "HEADING", content: "Claim and evidence" },
        { type: "PARAGRAPH", content: "Record the claim, supporting evidence, and where the evidence came from." },
        { type: "HEADING", content: "Limits and next steps" },
        { type: "CALLOUT", content: "What could challenge this claim? What should you verify next?" },
      ],
    },
  ],
};
