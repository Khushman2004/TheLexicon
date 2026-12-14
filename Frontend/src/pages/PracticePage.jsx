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
import { useMistakeContext } from "../ai/MistakeContext.jsx";
import { libraryApi } from "../api.js";
import { MistakeAwareTextarea } from "../components/MistakeAwareField.jsx";

const MODES = [
  { id: "quiz", label: "Quiz me" },
  { id: "vocabulary", label: "Use my vocabulary" },
  { id: "reading", label: "Discuss my reading" },
  { id: "writing", label: "Improve my writing" },
];

const INITIAL_MESSAGE = {
  role: "assistant",
  content: "Choose a mode above, then type a message below and select Send. In quiz mode, select Start quiz and I’ll ask you one question at a time.",
};

const MODE_HELP = {
  quiz: {
    description: "Start a quiz to get one question based on the library you loaded. Answer in the message box, then send it to get feedback and the next question.",
    example: "Example: Start quiz",
  },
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
    if (!text || busy || modelStatus !== "ready") return;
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

  function startQuiz() {
    if (!knowledge.length) {
      setError("Load a library with words, phrases, or notes first. The quiz needs library content to ask questions about.");
      return;
    }
    return sendMessage("Start a quiz. Ask me one question at a time using only the library entries I loaded.");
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
    setDraft("");
    setError("");
    setNotice("");
  }

  return (
    <section className="feature-page practice-page">
      <header className="feature-heading">
        <p className="eyebrow">YOUR IDEAS, IN CONVERSATION</p>
        <h1>AI practice coach</h1>
        <p>Practice expressing yourself with a small language model running on your device, grounded in your own library entries.</p>
      </header>

      <div className="practice-privacy-note">
        <Sparkles size={17} />
        <p><strong>Private by design:</strong> your library excerpts and chat are passed to the model in this browser and are not sent to an AI API. Model files download from Hugging Face the first time. Browser speech recognition may use your browser provider's service.</p>
      </div>

      {error && <div className="feature-alert" role="alert">{error}</div>}
      {notice && <div className="feature-success" role="status">{notice}</div>}

      <section className="feature-card practice-setup">
        <div className="practice-setup-grid">
          <div>
            <p className="eyebrow">1 · PERSONAL CONTEXT</p>
            <h2>Choose what to practice with</h2>
            <p className="feature-muted">Only entries from the library you explicitly load are used as context for this conversation.</p>
          </div>
          <div className="practice-library-picker">
            <label htmlFor="practice-library">Your library</label>
            <div className="feature-inline-form">
              <select id="practice-library" value={libraryId} onChange={(event) => {
                setLibraryId(event.target.value);
                setKnowledge([]);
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
            <h2>{modelStatus === "ready" ? "Coach is ready" : "Run the coach on this device"}</h2>
            <p className="feature-muted">No AI API key or paid inference service. The first download may take a few minutes and requires a modern WebGPU-capable browser.</p>
          </div>
          <div className="practice-model-controls">
            {!supported ? (
              <p className="practice-support-warning">WebGPU is not available in this browser/device. Try the latest Chrome or Edge on compatible hardware.</p>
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
            <p className="feature-muted">Choose a mode, follow its prompt, and send a message to the coach. Your conversation stays on this page.</p>
          </div>
          <button className="feature-button secondary" type="button" onClick={resetConversation} disabled={busy}>
            <RotateCcw size={14} /> Start over
          </button>
        </div>

        <div className="practice-mode-picker">
          <label htmlFor="practice-mode">What would you like to practice?</label>
          <select id="practice-mode" value={mode} onChange={(event) => setMode(event.target.value)} disabled={busy}>
            {MODES.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
          </select>
        </div>

        <div className="practice-mode-help" aria-live="polite">
          <p>{modeHelp.description}</p>
          {knowledge.length > 0 ? (
            <span className="practice-loaded-library">Using “{selectedLibraryName}” · {knowledge.length} entries loaded</span>
          ) : (
            <span className="practice-library-reminder">No library loaded yet. Load one above for library-based practice.</span>
          )}
          {mode === "quiz" && (
            <button
              className="feature-button practice-start-quiz"
              type="button"
              onClick={startQuiz}
              disabled={modelStatus !== "ready" || !knowledge.length || busy}
              title={!supported ? "This device does not support WebGPU." : modelStatus !== "ready" ? "Load the local model above first." : !knowledge.length ? "Load a library above first." : ""}
            >
              <Sparkles size={15} /> Start quiz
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
          <label className="sr-only" htmlFor="practice-message">Your message</label>
          <MistakeAwareTextarea
            id="practice-message"
            rows="2"
            maxLength="2000"
            placeholder={modelStatus === "ready" ? modeHelp.example : "Load the local model in step 2 before sending a message…"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={modelStatus !== "ready" || busy}
          />
          <div className="practice-composer-actions">
            {speechAvailable && (
              <button className={`feature-button secondary ${listening ? "practice-listening" : ""}`} type="button" onClick={listening ? () => recognitionRef.current?.stop() : startListening} disabled={modelStatus !== "ready" || busy} aria-label={listening ? "Stop voice input" : "Start voice input"}>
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
            <button className="feature-button" type="submit" disabled={!draft.trim() || modelStatus !== "ready" || busy}>
              <Send size={15} /> {busy ? "Coach is replying…" : "Send to coach"}
            </button>
          </div>
        </form>
      </section>
    </section>
  );
}
