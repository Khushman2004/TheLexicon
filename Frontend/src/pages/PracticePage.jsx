import { Link, useSearchParams } from "react-router-dom";
import { dailyPrompt, dailyWord, readPlan } from "../daily.js";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen, Headphones, PenLine, ListChecks, WholeWord,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  loadLibraryKnowledge, selectRelevantKnowledge,
} from "../ai/localCoach.js";
import {
  createQuizQuestion,
  getQuizEntries,
  gradeQuizAnswer,
  includesVocabularyEntry,
  isQuizStartCommand,
  isVocabularyStartCommand,
  shuffleQuizEntries,
} from "../ai/libraryQuiz.js";
import { useMistakeContext } from "../ai/MistakeContext.jsx";
import { learningApi, libraryApi, networkApi } from "../api.js";
import { MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";

const MODES = [
  { id: "adaptive", icon: Sparkles, label: "AI quiz" },
  { id: "speaking", icon: Headphones, label: "Speaking" },
  { id: "reading", icon: BookOpen, label: "Reading" },
  { id: "writing", icon: PenLine, label: "Writing" },
  { id: "quiz", icon: ListChecks, label: "Library quiz" },
  { id: "vocabulary", icon: WholeWord, label: "Word drills" },
];

const INITIAL_MESSAGE = {
  role: "assistant",
  content: "What would you like to work on today?",
};

const MODE_HELP = {
  adaptive: {
    description: "Choose a topic. Get one question at a time, hints and feedback.",
    example: "Quiz me on confusing English words. Start at intermediate level.",
  },
  speaking: {
    description: "Use the mic or type your reply. Review the transcript before sending. Turn on voice replies to hear the coach.",
    example: "Play a barista and help me order breakfast in English.",
  },
  reading: {
    description: "Paste a passage or try a short story with comprehension questions.",
    example: "Write a short mystery and test my understanding.",
  },
  writing: {
    description: "Share a draft for feedback or try a writing challenge.",
    example: "Give me a writing prompt.",
  },
};

function getSpeechRecognition() {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export default function PracticePage({ token, userId }) {
  const [params] = useSearchParams();
  const plan = readPlan(userId);
  const guided = params.get("daily") === plan.goal;
  const { day, word } = dailyWord();
  const completedKey = "lexicon.daily." + userId + "." + day + ".practice";
  const { setLibraryContext } = useMistakeContext();
  const [libraries, setLibraries] = useState([]);
  const [libraryId, setLibraryId] = useState("");
  const [knowledge, setKnowledge] = useState([]);
  const [quizSession, setQuizSession] = useState(null);
  const [vocabularySession, setVocabularySession] = useState(null);
  const [mode, setMode] = useState(guided ? plan.goal : "adaptive");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [draft, setDraft] = useState("");

  const [busy, setBusy] = useState(false);
  const [voiceRepliesEnabled, setVoiceRepliesEnabled] = useState(false);
  const [loadingLibraries, setLoadingLibraries] = useState(true);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const daily = guided && mode === plan.goal;
  const drill = mode === "quiz" || mode === "vocabulary";
  const selectedLibrary = libraries.find((library) => String(library.id) === libraryId);
  const selectedLibraryName = selectedLibrary?.name ?? "";
  const modeHelp = MODE_HELP[mode] ?? MODE_HELP.vocabulary;
  const quizEntries = getQuizEntries(knowledge);
  const speechAvailable = Boolean(getSpeechRecognition());
  const speechSynthesisAvailable = "speechSynthesis" in window;

  useEffect(() => {
    let active = true;
    Promise.all([
      libraryApi.list(token),
      networkApi.savedLibraries(token),
      networkApi.sharedLibraries(token),
    ])
      .then(([{ libraries: userLibraries }, savedLibraries, sharedLibraries]) => {
        if (!active) return;
        const availableLibraries = [
          ...userLibraries.map((library) => ({ ...library, accessType: "owned" })),
          ...savedLibraries.map((library) => ({ ...library, accessType: "saved" })),
          ...sharedLibraries.map((library) => ({ ...library, accessType: "shared" })),
        ].filter((library, index, list) => (
          list.findIndex((candidate) => String(candidate.id) === String(library.id)) === index
        ));
        setLibraries(availableLibraries);
        setLibraryId(String(availableLibraries[0]?.id ?? ""));
      })
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoadingLibraries(false));
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    if (messages.length > 1) messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  async function handleLoadLibrary() {
    if (!libraryId) return;
    setLoadingKnowledge(true);
    setError("");
    setNotice("");
    try {
      const entries = await loadLibraryKnowledge(
        token,
        Number(libraryId),
        selectedLibrary?.accessType !== "owned",
      );
      setKnowledge(entries);
      setQuizSession(null);
      setVocabularySession(null);
      setLibraryContext(entries, selectedLibraryName);
      setNotice(entries.length
        ? `Loaded ${entries.length} entries from this library. `
        : "This library is empty. Add words or reading notes to personalize practice.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingKnowledge(false);
    }
  }


  async function sendMessage(messageText = draft) {
    const text = messageText.trim();
    if (!text || busy) return;
    if (drill && isQuizStartCommand(text)) {
      startQuiz(text);
      return;
    }
    if (drill && isVocabularyStartCommand(text)) {
      startVocabularyPractice(text);
      return;
    }
    if (mode === "quiz") {
      submitQuizAnswer(text);
      return;
    }
    if (mode === "vocabulary") {
      submitVocabularySentence(text);
      return;
    }

    setDraft("");
    setError("");
    setNotice("");
    recognitionRef.current?.stop();
    setListening(false);

    const userMessage = { role: "user", content: text };
    const previousMessages = messages.filter((message) => message.role !== "system").slice(-8);
    const nextMessages = [...previousMessages, userMessage];
    setMessages((current) => [...current, userMessage]);
    setBusy(true);

    try {
      const references = selectRelevantKnowledge(knowledge, text, mode);
      const { content } = await learningApi.coach(token, {
        mode,
        notes: references.map(entry => entry.snippet).join("\n").slice(0, 4500),
        messages: nextMessages.filter(m => m !== INITIAL_MESSAGE)
          .map(({ role, content }) => ({ role, content: content.slice(0, 3000) })),
      });
      setMessages((current) => [...current, {
        role: "assistant",
        content,
        sources: references.map(({ title, sourceTitle }) => (
          sourceTitle ? `${title} · ${sourceTitle}` : title
        )),
      }]);
      if (daily && nextMessages.filter(m => m.role === "user").length >= 2) {
        localStorage.setItem(completedKey, mode);
      }
      if (voiceRepliesEnabled) speakMessage(content);
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message !== userMessage));
      setDraft(text);
      setError(requestError.status === 404
        ? "The coach endpoint is missing. Restart LearningService with the latest code and check the learning API address."
        : requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function handleSend(event) {
    event.preventDefault();
    return sendMessage();
  }

  function startQuiz(startCommand = "") {
    if (!quizEntries.length) {
      setError("This library has no quiz-ready words or phrases yet. Add a word, phrase, or idiom with its meaning or a note, then reload the library.");
      return;
    }
    const userCommand = typeof startCommand === "string" ? startCommand : "";
    const entries = shuffleQuizEntries(quizEntries);
    const firstQuestion = createQuizQuestion(entries[0], 1, entries.length);
    setMode("quiz");
    setQuizSession({ entries, index: 0, correct: 0 });
    setVocabularySession(null);
    setDraft("");
    setError("");
    setNotice("");
    setMessages([
      INITIAL_MESSAGE,
      ...(userCommand ? [{ role: "user", content: userCommand }] : []),
      { role: "assistant", content: firstQuestion },
    ]);
    if (voiceRepliesEnabled) speakMessage(firstQuestion);
  }

  function startVocabularyPractice(startCommand = "") {
    if (!quizEntries.length) {
      setError("This library has no practice-ready words or phrases yet. Add a word, phrase, or idiom with its meaning or a note, then reload the library.");
      return;
    }
    const userCommand = typeof startCommand === "string" ? startCommand : "";
    const entries = shuffleQuizEntries(quizEntries);
    const firstEntry = entries[0];
    const firstPrompt = `Try using “${firstEntry.title}” in your own sentence.\n\nYour library note: ${firstEntry.content.trim()}`;
    setMode("vocabulary");
    setQuizSession(null);
    setVocabularySession({ entries, index: 0, completed: 0 });
    setDraft("");
    setError("");
    setNotice("");
    setMessages([
      INITIAL_MESSAGE,
      ...(userCommand ? [{ role: "user", content: userCommand }] : []),
      { role: "assistant", content: firstPrompt },
    ]);
    if (voiceRepliesEnabled) speakMessage(firstPrompt);
  }

  function submitVocabularySentence(sentence) {
    if (!vocabularySession) {
      setError("Select Start vocabulary practice to get a word from your loaded library.");
      return;
    }

    const entry = vocabularySession.entries[vocabularySession.index];
    const usedWord = includesVocabularyEntry(sentence, entry.title);
    const completed = vocabularySession.completed + Number(usedWord);
    const nextIndex = usedWord ? vocabularySession.index + 1 : vocabularySession.index;
    const replies = [
      { role: "user", content: sentence },
      {
        role: "assistant",
        content: usedWord
          ? `You included “${entry.title}”. Compare how you used it with your saved note: ${entry.content.trim()}`
          : `I didn’t find “${entry.title}” in your sentence. Try again and include it. Your saved note: ${entry.content.trim()}`,
        sources: [entry.sourceTitle ? `${entry.title} · ${entry.sourceTitle}` : entry.title],
      },
    ];

    if (usedWord && nextIndex < vocabularySession.entries.length) {
      const nextEntry = vocabularySession.entries[nextIndex];
      replies.push({
        role: "assistant",
        content: `Next word: “${nextEntry.title}”. Try using it in a sentence.\n\nYour library note: ${nextEntry.content.trim()}`,
      });
      setVocabularySession({ ...vocabularySession, index: nextIndex, completed });
    } else if (usedWord) {
      replies.push({
        role: "assistant",
        content: `Practice complete — you used ${completed} ${completed === 1 ? "word or phrase" : "words or phrases"} from your library. Select Start vocabulary practice to try again.`,
      });
      setVocabularySession(null);
    }

    setDraft("");
    setError("");
    setMessages((current) => [...current, ...replies]);
    if (voiceRepliesEnabled) speakMessage(replies.slice(1).map((reply) => reply.content).join("\n"));
  }

  function submitQuizAnswer(answer) {
    if (!quizSession) {
      setError("Select Start quiz to begin a quiz before sending an answer.");
      return;
    }

    const currentEntry = quizSession.entries[quizSession.index];
    const isCorrect = gradeQuizAnswer(answer, currentEntry);
    const correctCount = quizSession.correct + Number(isCorrect);
    const nextIndex = quizSession.index + 1;
    const messagesToAdd = [
      { role: "user", content: answer },
      {
        role: "assistant",
        content: isCorrect
          ? `Correct — “${currentEntry.title}” matches that note.`
          : `Not quite. The answer is “${currentEntry.title}”. Your library note says: ${currentEntry.content.trim()}`,
        sources: [currentEntry.sourceTitle ? `${currentEntry.title} · ${currentEntry.sourceTitle}` : currentEntry.title],
      },
    ];

    if (nextIndex < quizSession.entries.length) {
      messagesToAdd.push({
        role: "assistant",
        content: createQuizQuestion(quizSession.entries[nextIndex], nextIndex + 1, quizSession.entries.length),
      });
      setQuizSession({ ...quizSession, index: nextIndex, correct: correctCount });
    } else {
      messagesToAdd.push({
        role: "assistant",
        content: `Quiz complete — you got ${correctCount} of ${quizSession.entries.length} correct. Select Start quiz to try again.`,
      });
      setQuizSession(null);
    }

    setDraft("");
    setError("");
    setMessages((current) => [...current, ...messagesToAdd]);
    if (voiceRepliesEnabled) {
      speakMessage(messagesToAdd.slice(1).map((message) => message.content).join("\n"));
    }
  }

  function handleModeChange(nextMode) {
    resetConversation();
    setMode(nextMode);
  }

  function startListening() {
    const Recognition = getSpeechRecognition();
    if (!Recognition || listening) return;
    setError("");
    setNotice("Voice transcription is handled by the browser and may use its speech service.");
    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join("");
      setDraft(transcript);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "aborted") {
        setError(`Voice input could not start (${event.error}). You can type your message instead.`);
      }
    };
    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch (requestError) {
      recognitionRef.current = null;
      setListening(false);
      setError(`Voice input could not start: ${requestError.message}`);
    }
  }

  function speakMessage(content) {
    if (!speechSynthesisAvailable) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.lang = navigator.language || "en-US";
    window.speechSynthesis.speak(utterance);
  }

  function resetConversation() {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
    setMessages([INITIAL_MESSAGE]);
    setQuizSession(null);
    setVocabularySession(null);
    setDraft("");
    setError("");
    setNotice("");
  }

  return (
    <section className="feature-page practice-page">
      <header className="feature-heading">
        <p className="eyebrow">{daily ? "DAILY EXERCISE" : "CHOOSE AN ACTIVITY"}</p>
        <h1>{daily ? "Practice with " + word : "Practice studio"}</h1>
        {daily && <p>{plan.level} / {plan.minutes} min. Reply once to finish this exercise.</p>}
      </header>
      {!guided && <div className="studio-tabs" role="group" aria-label="Practice mode">
        {MODES.map(item => <button key={item.id} type="button" aria-pressed={mode === item.id}
          className={"feature-button" + (mode === item.id ? "" : " secondary")}
          disabled={busy || loadingKnowledge || listening} onClick={() => handleModeChange(item.id)}><item.icon size={22} />{item.label}</button>)}
      </div>}
      <p className="feature-muted">{drill ? "Library drills are scored in this browser." : "AI sessions send recent messages and relevant loaded notes to Groq. Your browser may process voice input online."}</p>

      {error && <div className="feature-alert" role="alert">{error}</div>}
      {notice && <div className="feature-success" role="status">{notice}</div>}

      {!guided && <details className="feature-card" key={mode} open={drill}>
        <summary>{knowledge.length ? selectedLibraryName : drill ? "Choose your library" : "Add library notes (optional)"}</summary>
          <div className="practice-library-picker">
            <label htmlFor="practice-library">Your shelves</label>
            <div className="feature-inline-form">
              <select id="practice-library" value={libraryId} onChange={(event) => {
                setLibraryId(event.target.value);
                setKnowledge([]);
                setQuizSession(null);
                setVocabularySession(null);
                setMessages([INITIAL_MESSAGE]);
                setLibraryContext([], "");
              }} disabled={busy || loadingLibraries || loadingKnowledge || !libraries.length}>
                {libraries.length
                  ? libraries.map((library) => (
                    <option value={library.id} key={library.id}>
                      {library.name}{library.accessType === "saved" ? " · Saved shelf" : library.accessType === "shared" ? " · Shared with you" : ""}
                    </option>
                  ))
                  : <option value="">No shelves found</option>}
              </select>
              <button className="feature-button secondary" type="button" onClick={handleLoadLibrary} disabled={busy || !libraryId || loadingKnowledge}>
                <BookOpen size={15} /> {loadingKnowledge ? "Loading…" : knowledge.length ? "Reload context" : "Load context"}
              </button>
            </div>
          </div>
      </details>}
      <section className="feature-card practice-chat-card">
        <div className="practice-chat-heading">
          <h2>{MODES.find(item => item.id === mode).label}</h2>
          {messages.length > 1 && <button className="feature-button secondary" type="button" onClick={resetConversation} disabled={busy}>
            <RotateCcw size={14} /> Start over
          </button>}
        </div>

        {!drill && messages.length === 1 && <button className="feature-button" type="button"
          disabled={busy || loadingKnowledge || listening} onClick={() => sendMessage(daily ? dailyPrompt(plan, word) : modeHelp.example)}>
          <Sparkles size={16} />{daily ? "Start my exercise" : modeHelp.example}
        </button>}
        <div className="practice-mode-help" aria-live="polite">
          <p>{mode === "quiz"
            ? "Answer each question with the word, phrase, or idiom that matches your library note. Answers are checked against the saved entry title."
            : mode === "vocabulary"
              ? "Use the word or phrase shown below in your own sentence. The exercise checks that you included it and shows your saved note so you can compare meaning; it does not pretend to judge your sentence."
            : modeHelp.description}</p>
          {knowledge.length > 0 ? (
            <span className="practice-loaded-library">Using “{selectedLibraryName}” · {mode === "quiz" ? `${quizEntries.length} quiz-ready words or phrases` : `${knowledge.length} entries loaded`}</span>
          ) : (
            <span className="practice-library-reminder">{drill ? "Load a library above to begin." : "No library required."}</span>
          )}
          {mode === "quiz" && knowledge.length > 0 && !quizEntries.length && (
            <span className="practice-library-reminder">Add a word, phrase, or idiom with a meaning or note to create quiz questions.</span>
          )}
          {mode === "vocabulary" && knowledge.length > 0 && (
            <span className="practice-loaded-library">{quizEntries.length} words or phrases available for vocabulary practice</span>
          )}
          {mode === "vocabulary" && knowledge.length > 0 && !quizEntries.length && (
            <span className="practice-library-reminder">Add a word, phrase, or idiom with a meaning or note to start an exercise.</span>
          )}
          {mode === "quiz" && (
            <button
              className="feature-button practice-start-quiz"
              type="button"
              onClick={() => startQuiz()}
              disabled={!quizEntries.length || busy}
              title={!knowledge.length ? "Load a library above first." : !quizEntries.length ? "Add a word, phrase, or idiom with a note first." : ""}
            >
              <Sparkles size={15} /> {quizSession ? "Restart quiz" : "Start quiz"}
            </button>
          )}
          {mode === "vocabulary" && (
            <button
              className="feature-button practice-start-quiz"
              type="button"
              onClick={() => startVocabularyPractice()}
              disabled={!quizEntries.length || busy}
              title={!knowledge.length ? "Load a library above first." : !quizEntries.length ? "Add a word, phrase, or idiom with a note first." : ""}
            >
              <BookOpen size={15} /> {vocabularySession ? "Restart practice" : "Start vocabulary practice"}
            </button>
          )}
        </div>

        <div className="practice-transcript" hidden={messages.length === 1 && !busy} aria-live="polite">
          {messages.filter(message => message !== INITIAL_MESSAGE).map((message, index) => (
            <article className={`practice-message practice-message-${message.role}`} key={`${index}-${message.role}`}>
              <span className="practice-message-author">{message.role === "assistant" ? "Lexicon coach" : "You"}</span>
              <p>{message.content}</p>
              {message.sources?.length > 0 && (
                <span className="practice-message-sources">Library context: {message.sources.join(", ")}</span>
              )}
              {message.role === "assistant" && speechSynthesisAvailable && (
                <button className="practice-speak-button" type="button" onClick={() => speakMessage(message.content)} aria-label="Read coach response aloud">
                  <Volume2 size={14} /> Read aloud
                </button>
              )}
            </article>
          ))}
          {busy && <div className="practice-thinking" role="status">Preparing feedback…</div>}
          <div ref={messagesEndRef} />
        </div>

        {daily && messages.length >= 5 && !busy && <Link className="feature-success" to="/home">Daily practice complete. Return home</Link>}
        {(!daily || messages.length > 1 || error) && <form className="practice-composer" onSubmit={handleSend}>
          <label className="sr-only" htmlFor="practice-message">Your answer or message</label>
          <MistakeAwareTextarea
            id="practice-message"
            rows="2"
            maxLength="2000"
            placeholder={mode === "quiz"
              ? quizSession ? "Type the matching word or phrase…" : "Select Start quiz above first…"
              : mode === "vocabulary"
                ? vocabularySession ? "Write a sentence using the word above…" : "Select Start vocabulary practice above first…"
              : "Type a topic, passage or reply..." }
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : loadingKnowledge)}
          />
          <div className="practice-composer-actions">
            {speechAvailable && (
              <button className={`feature-button secondary ${listening ? "practice-listening" : ""}`} type="button" onClick={listening ? () => recognitionRef.current?.stop() : startListening} disabled={busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : loadingKnowledge)} aria-label={listening ? "Stop voice input" : "Start voice input"}>
                {listening ? <MicOff size={16} /> : <Mic size={16} />}
                {listening ? "Stop listening" : "Speak"}
              </button>
            )}
            <span className="practice-voice-note">
              {speechAvailable ? "Voice input ready" : "Voice input is not supported in this browser"}
            </span>
            {speechSynthesisAvailable && (
              <label className="practice-voice-toggle">
                <input type="checkbox" checked={voiceRepliesEnabled} onChange={(event) => setVoiceRepliesEnabled(event.target.checked)} />
                Read replies aloud
              </label>
            )}
            <button className="feature-button" type="submit" disabled={!draft.trim() || busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : loadingKnowledge)}>
              <Send size={15} /> {mode === "quiz" ? "Check answer" : mode === "vocabulary" ? "Check my sentence" : busy ? "Coach is replying…" : "Send to coach"}
            </button>
          </div>
        </form>}
      </section>
    </section>
  );
}
