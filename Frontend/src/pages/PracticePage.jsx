import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  createCoachSystemPrompt,
  loadLibraryKnowledge,
  loadLocalEngine,
  selectRelevantKnowledge,
  supportsLocalCoach,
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
import { libraryApi } from "../api.js";
import { MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";

const MODES = [
  { id: "quiz", label: "Quiz me on my library" },
  { id: "vocabulary", label: "Use my vocabulary" },
  { id: "reading", label: "Discuss my reading" },
  { id: "writing", label: "Improve my writing" },
];

const INITIAL_MESSAGE = {
  role: "assistant",
  content: "Choose a mode above. Load a library for vocabulary practice or a quiz. Those exercises use your saved entries directly; the optional AI coach is for open-ended conversation and writing.",
};

const MODE_HELP = {
  vocabulary: {
    description: "Write a sentence using a word or phrase from your loaded library. The coach can suggest a word and help you use it naturally.",
    example: "Example: Help me use one of my new words.",
  },
  reading: {
    description: "Ask about a book, article, or note in your loaded library. The coach will use the library context you selected.",
    example: "Example: Ask me what I thought about my reading.",
  },
  writing: {
    description: "Type a sentence or a short paragraph. Ask for feedback or a clearer way to express your idea.",
    example: "Example: Give me a writing prompt.",
  },
};

function getSpeechRecognition() {
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export default function PracticePage({ token }) {
  const { setLibraryContext } = useMistakeContext();
  const [libraries, setLibraries] = useState([]);
  const [libraryId, setLibraryId] = useState("");
  const [knowledge, setKnowledge] = useState([]);
  const [quizSession, setQuizSession] = useState(null);
  const [vocabularySession, setVocabularySession] = useState(null);
  const [mode, setMode] = useState("vocabulary");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [draft, setDraft] = useState("");
  const [modelStatus, setModelStatus] = useState("idle");
  const [modelProgress, setModelProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceRepliesEnabled, setVoiceRepliesEnabled] = useState(false);
  const [loadingLibraries, setLoadingLibraries] = useState(true);
  const [loadingKnowledge, setLoadingKnowledge] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const supported = supportsLocalCoach();
  const selectedLibraryName = libraries.find((library) => String(library.id) === libraryId)?.name ?? "";
  const modeHelp = MODE_HELP[mode] ?? MODE_HELP.vocabulary;
  const quizEntries = getQuizEntries(knowledge);
  const speechAvailable = Boolean(getSpeechRecognition());
  const speechSynthesisAvailable = "speechSynthesis" in window;

  useEffect(() => {
    let active = true;
    libraryApi.list(token)
      .then(({ libraries: userLibraries }) => {
        if (!active) return;
        setLibraries(userLibraries);
        setLibraryId(String(userLibraries[0]?.id ?? ""));
      })
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoadingLibraries(false));
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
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
      const entries = await loadLibraryKnowledge(token, Number(libraryId));
      setKnowledge(entries);
      setQuizSession(null);
      setVocabularySession(null);
      setLibraryContext(entries, libraries.find((library) => String(library.id) === libraryId)?.name ?? "");
      setNotice(entries.length
        ? `Loaded ${entries.length} entries from this library. Context stays in this browser.`
        : "This library is empty. Add words or reading notes to personalize practice.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingKnowledge(false);
    }
  }

  async function handleLoadModel() {
    setModelStatus("loading");
    setError("");
    setModelProgress("Preparing the local model…");
    try {
      await loadLocalEngine((progress) => setModelProgress(progress));
      setModelStatus("ready");
      setModelProgress("Local model is ready.");
    } catch (requestError) {
      setModelStatus("error");
      setError(requestError.message);
      setModelProgress("");
    }
  }

  async function sendMessage(messageText = draft) {
    const text = messageText.trim();
    if (!text || busy) return;
    if (isQuizStartCommand(text)) {
      startQuiz(text);
      return;
    }
    if (isVocabularyStartCommand(text)) {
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
    if (modelStatus !== "ready") return;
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
      const engine = await loadLocalEngine();
      const result = await engine.chat.completions.create({
        messages: [
          { role: "system", content: createCoachSystemPrompt(mode, references) },
          ...nextMessages.map(({ role, content }) => ({ role, content })),
        ],
        temperature: 0.65,
        max_tokens: 220,
      });
      const content = result.choices[0]?.message?.content?.trim();
      if (!content) throw new Error("The local model returned an empty response. Please try again.");
      setMessages((current) => [...current, {
        role: "assistant",
        content,
        sources: references.map(({ title, sourceTitle }) => (
          sourceTitle ? `${title} · ${sourceTitle}` : title
        )),
      }]);
      if (voiceRepliesEnabled) speakMessage(content);
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message !== userMessage));
      setDraft(text);
      setError(requestError.message);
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
    setMode(nextMode);
    setQuizSession(null);
    setVocabularySession(null);
    setMessages([INITIAL_MESSAGE]);
    setDraft("");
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
        <p className="eyebrow">YOUR IDEAS, IN CONVERSATION</p>
        <h1>AI practice coach</h1>
        <p>Quiz yourself on saved vocabulary or load the free local coach for conversation and writing practice.</p>
      </header>

      <div className="practice-privacy-note">
        <Sparkles size={17} />
        <p><strong>Private by design:</strong> quizzes and vocabulary exercises run in this browser and do not use an AI model. For open-ended conversation or writing practice, library excerpts and chat go only to the local model in this browser, not an AI API. Model files download from Hugging Face the first time. Browser speech recognition may use your browser provider's service.</p>
      </div>

      {error && <div className="feature-alert" role="alert">{error}</div>}
      {notice && <div className="feature-success" role="status">{notice}</div>}

      <section className="feature-card practice-setup">
        <div className="practice-setup-grid">
          <div>
            <p className="eyebrow">1 · PERSONAL CONTEXT</p>
            <h2>Choose what to practice with</h2>
            <p className="feature-muted">Load one library to use its saved entries in the quiz or as context for AI coaching.</p>
          </div>
          <div className="practice-library-picker">
            <label htmlFor="practice-library">Your library</label>
            <div className="feature-inline-form">
              <select id="practice-library" value={libraryId} onChange={(event) => {
                setLibraryId(event.target.value);
                setKnowledge([]);
                setQuizSession(null);
                setVocabularySession(null);
                setMessages([INITIAL_MESSAGE]);
                setLibraryContext([], "");
              }} disabled={loadingLibraries || loadingKnowledge || !libraries.length}>
                {libraries.length
                  ? libraries.map((library) => <option value={library.id} key={library.id}>{library.name}</option>)
                  : <option value="">No libraries found</option>}
              </select>
              <button className="feature-button secondary" type="button" onClick={handleLoadLibrary} disabled={!libraryId || loadingKnowledge}>
                <BookOpen size={15} /> {loadingKnowledge ? "Loading…" : knowledge.length ? "Reload context" : "Load context"}
              </button>
            </div>
            {knowledge.length > 0 && <span className="practice-context-count">{knowledge.length} entries available for local retrieval</span>}
          </div>
        </div>
      </section>

      <section className="feature-card practice-setup">
        <div className="practice-setup-grid">
          <div>
            <p className="eyebrow">2 · LOCAL AI MODEL</p>
            <h2>{modelStatus === "ready" ? "Conversation coach is ready" : "Optional: load the AI conversation coach"}</h2>
            <p className="feature-muted">Library quizzes and vocabulary exercises work without this model. Load it for open-ended conversation, reading, and writing practice. It runs on this device, needs WebGPU, and downloads model files the first time.</p>
          </div>
          <div className="practice-model-controls">
            {!supported ? (
              <p className="practice-support-warning">This device cannot run the AI conversation coach because WebGPU is unavailable. The library quiz still works without it.</p>
            ) : modelStatus === "ready" ? (
              <span className="practice-ready-status">Local model loaded and cached by your browser.</span>
            ) : (
              <button className="feature-button" type="button" onClick={handleLoadModel} disabled={modelStatus === "loading"}>
                <Sparkles size={15} /> {modelStatus === "loading" ? "Loading model…" : modelStatus === "error" ? "Retry model download" : "Load free local model"}
              </button>
            )}
            {modelProgress && <span className="practice-model-progress" role="status">{modelProgress}</span>}
          </div>
        </div>
      </section>

      <section className="feature-card practice-chat-card">
        <div className="practice-chat-heading">
          <div>
            <p className="eyebrow">3 · PRACTICE</p>
              <h2>Start a practice session</h2>
              <p className="feature-muted">Choose a mode below. For a library quiz, start the quiz and answer each question. For AI coaching, type a message and send it to the coach.</p>
          </div>
          <button className="feature-button secondary" type="button" onClick={resetConversation} disabled={busy}>
            <RotateCcw size={14} /> Start over
          </button>
        </div>

        <div className="practice-mode-picker">
          <label htmlFor="practice-mode">What would you like to practice?</label>
          <select id="practice-mode" value={mode} onChange={(event) => handleModeChange(event.target.value)} disabled={busy}>
            {MODES.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select>
        </div>

        <div className="practice-mode-help" aria-live="polite">
          <p>{mode === "quiz"
            ? "Answer each question with the word, phrase, or idiom that matches your library note. Answers are checked against the saved entry title."
            : mode === "vocabulary"
              ? "Use the word or phrase shown below in your own sentence. The exercise checks that you included it and shows your saved note so you can compare meaning; it does not pretend to judge your sentence."
            : modeHelp.description}</p>
          {knowledge.length > 0 ? (
            <span className="practice-loaded-library">Using “{selectedLibraryName}” · {mode === "quiz" ? `${quizEntries.length} quiz-ready words or phrases` : `${knowledge.length} entries loaded`}</span>
          ) : (
            <span className="practice-library-reminder">No library loaded yet. Load one above for library-based practice.</span>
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

        <div className="practice-transcript" aria-live="polite">
          {messages.map((message, index) => (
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
          {busy && <div className="practice-thinking" role="status">Thinking on your device…</div>}
          <div ref={messagesEndRef} />
        </div>

        <form className="practice-composer" onSubmit={handleSend}>
          <label className="sr-only" htmlFor="practice-message">Your answer or message</label>
          <MistakeAwareTextarea
            id="practice-message"
            rows="2"
            maxLength="2000"
            placeholder={mode === "quiz"
              ? quizSession ? "Type the matching word or phrase…" : "Select Start quiz above first…"
              : mode === "vocabulary"
                ? vocabularySession ? "Write a sentence using the word above…" : "Select Start vocabulary practice above first…"
              : modelStatus === "ready" ? modeHelp.example : "Load the local model in step 2 before sending a message…"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : modelStatus !== "ready")}
          />
          <div className="practice-composer-actions">
            {speechAvailable && (
              <button className={`feature-button secondary ${listening ? "practice-listening" : ""}`} type="button" onClick={listening ? () => recognitionRef.current?.stop() : startListening} disabled={busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : modelStatus !== "ready")} aria-label={listening ? "Stop voice input" : "Start voice input"}>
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
            <button className="feature-button" type="submit" disabled={!draft.trim() || busy || (mode === "quiz" ? !quizSession : mode === "vocabulary" ? !vocabularySession : modelStatus !== "ready")}>
              <Send size={15} /> {mode === "quiz" ? "Check answer" : mode === "vocabulary" ? "Check my sentence" : busy ? "Coach is replying…" : "Send to coach"}
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}
