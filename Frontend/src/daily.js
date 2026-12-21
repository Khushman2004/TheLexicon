export const goals = {
  speaking: ["Speak confidently", "Start a conversation", "Role-play a realistic situation where I can use the word. Start with one question."],
  reading: ["Understand more of what I read", "Read a passage", "Write a short passage using the word, then ask one inference question."],
  adaptive: ["Grow my vocabulary", "Take a quiz", "Give me a new fill-in-the-blank question testing this word. Wait for my answer."],
  writing: ["Improve my writing", "Write a sentence", "Give me a short writing challenge using the word. After my attempt, explain one edit."],
};
export const levels = ["Beginner", "Intermediate", "Advanced"];
export const defaultPlan = { goal: "adaptive", level: "Intermediate", minutes: 5 };

const words = [
  ["reluctant", "Mira was ___ to speak at first, but a friendly smile helped.", "unwilling or hesitant", "eager", "certain"],
  ["brief", "With only two minutes left, we kept the meeting ___.", "short in time or length", "lengthy", "endless"],
  ["vivid", "Her ___ description made me feel as if I could smell the sea.", "clear and full of detail", "vague", "dull"],
  ["scarce", "After months without rain, fresh water became ___.", "hard to find or obtain", "plentiful", "abundant"],
  ["subtle", "The change in color was so ___ that few people noticed it.", "hard to notice at first", "obvious", "dramatic"],
  ["resilient", "The ___ seedlings recovered quickly after the storm.", "able to recover after difficulty", "lifeless", "wilted"],
  ["precise", "We needed a ___ measurement, down to the last millimeter.", "exact and accurate", "rough", "vague"],
  ["curious", "Eli kept asking how the clock worked. He was ___ about its gears.", "eager to learn more", "indifferent", "uninterested"],
  ["gradual", "The improvement was ___, happening little by little over a year.", "happening in small steps", "sudden", "instant"],
  ["fragile", "We wrapped the ___ glass bowl carefully so it would survive the move.", "easily broken", "unbreakable", "shatterproof"],
  ["generous", "She was ___ with her time and spent hours helping new students.", "willing to give or share freely", "stingy", "selfish"],
  ["cautious", "The ___ driver slowed down before the icy bend.", "careful to avoid danger", "reckless", "careless"],
  ["inevitable", "With every exit blocked, a delay was ___.", "certain to happen", "impossible", "unlikely"],
  ["concise", "His ___ summary covered the entire report in just two sentences.", "short and clear", "rambling", "long-winded"],
];

export function dailyWord(date = new Date()) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const [word, sentence, meaning, ...choices] = words[day % words.length];
  choices.splice(day % 3, 0, word);
  return { day, word, sentence, meaning, choices };
}

export function readPlan(id) {
  try {
    const plan = JSON.parse(localStorage.getItem("lexicon.plan." + id));
    if (plan && Object.hasOwn(goals, plan.goal) && levels.includes(plan.level) && [5,10,15].includes(plan.minutes)) return plan;
  } catch { /* Use the default on first visit or when storage is unavailable. */ }
  return defaultPlan;
}

export function dailyPrompt(plan, word) {
  return plan.level + " English, about " + plan.minutes + " minutes. Today's word is " + word + ". " + goals[plan.goal][2];
}
