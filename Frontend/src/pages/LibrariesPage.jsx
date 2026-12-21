import { useEffect, useState } from "react";
import { dailyWord, goals, readPlan } from "../daily.js";
import { ArrowRight, BookOpen, Check, Bookmark, Flame, Layers, Plus, Search, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { learningApi, libraryApi } from "../api.js";
import { PageLoading } from "./WorkspaceComponents.jsx";

export default function LibrariesPage({ libraries, loading, onCreate }) {
  const [query, setQuery] = useState("");
  const matches = libraries.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="workspace study-home">
      <Link className="saved-shortcut" to="/saved"><Bookmark size={16}/> Saved libraries</Link>
        <section>
          <div className="shelf-heading">
            <h2>Your libraries</h2>
            <button className="feature-button" onClick={onCreate}><Plus size={16}/> New library</button>
          </div>
          {libraries.length > 1 && <label className="shelf-search"><Search size={18}/>
            <input type="search" aria-label="Search my libraries" placeholder="Find a library" value={query} onChange={event => setQuery(event.target.value)}/>
          </label>}
          {loading ? <PageLoading/> : <div className="shelf-list">
            {matches.map(item => (
              <Link to={`/libraries/${item.id}`} key={item.id}>
                <span className="book-spine"><BookOpen size={19}/></span>
                <span>{item.name}</span><ArrowRight size={18}/>
              </Link>
            ))}
            {!libraries.length ? <button onClick={onCreate}><BookOpen/> Create your first library</button> :
              !matches.length && <button onClick={() => setQuery("")}>No matches. Show all libraries</button>}
          </div>}
        </section>
    </div>
  );
}

export function HomePage({ token, userId, firstName, libraries, loading, onLibraryCreated }) {
  const [today, setToday] = useState(null);
  useEffect(() => {
    let active = true;
    learningApi.dashboard(token).then(({ dashboard }) => {
      if (active) setToday(dashboard);
    }).catch(() => { if (active) setToday(null); });
    return () => { active = false; };
  }, [token]);

  const plan = readPlan(userId);
  const { word, meaning, sentence, choices, day } = dailyWord();
  const key = "lexicon.daily." + userId + "." + day;
  const [answer, setAnswer] = useState(localStorage.getItem(key) || "");
  const done = answer === word;
  const practiced = localStorage.getItem(key + ".practice") === plan.goal;
  const [libraryId, setLibraryId] = useState("");
  const [save, setSave] = useState("");
  const [error, setError] = useState("");
  const practice = "/practice?daily=" + plan.goal;

  async function saveCard() {
    setSave("saving");
    setError("");
    try {
      let id = Number(libraryId || libraries[0]?.id);
      if (!id) {
        const { library } = await libraryApi.create(token, "Daily vocabulary");
        id = library.id;
        setLibraryId(String(id));
        onLibraryCreated(library);
      }
      const existing = await libraryApi.listEntries(token, id, "word");
      const match = existing.find(item => item.title.trim().toLowerCase() === word);
      const entry = match || (await libraryApi.createEntry(token, id, "word", {
        title: word, content: meaning + ". " + sentence.replace("___", word),
      })).entry;
      await learningApi.addCard(token, entry.id);
      setSave("saved");
      const { dashboard } = await learningApi.dashboard(token);
      setToday(dashboard);
    } catch (err) {
      setSave(current => current === "saved" ? current : "");
      setError(err.message);
    }
  }

  return <div className="workspace study-home">
    <section className="study-hero">
      <p className="eyebrow">YOUR DAILY PLAN</p>
      <h1>Hello, <em>{firstName}.</em></h1>
      <p>{goals[plan.goal][0]} / {plan.level} / {plan.minutes} min</p>
      {!done ? <a href="#warmup">Start with one word <ArrowRight size={16}/></a>
        : practiced && today?.dueCount ? <Link to="/learning">Review flashcards <ArrowRight size={16}/></Link>
        : <Link to={practice}><Sparkles size={17}/>{practiced ? "Practice again" : goals[plan.goal][1]} <ArrowRight size={16}/></Link>}
    </section>
    <div className="study-columns">
      <section id="warmup" tabIndex={-1}>
        <div className="shelf-heading"><h2>Daily warm-up</h2><Link to="/welcome">Edit plan</Link></div>
        <div className="feature-card daily-question">
          <p className="eyebrow">{done ? "CORRECT" : "CHOOSE THE MISSING WORD"}</p>
          <h3>{sentence.replace("___", done ? word : "_____")}</h3>
          {!done && choices.map(choice => <button key={choice} className="feature-button secondary" onClick={() => {
            setAnswer(choice);
            if (choice === word) localStorage.setItem(key, word);
          }}>{choice}</button>)}
          <div role="status">{answer && (done ? <p><strong>{word}</strong> means {meaning}.</p> : <p>Try again. Look for a word meaning {meaning}.</p>)}</div>
          {done && (save === "saved" ? <Link to="/learning">Saved to your deck. Review now</Link> :
            <div className="feature-inline-form">
              {libraries.length > 0 && <select aria-label="Save word to library" disabled={!!save} value={libraryId || libraries[0].id} onChange={e => setLibraryId(e.target.value)}>
                {libraries.map(lib => <option key={lib.id} value={lib.id}>{lib.name}</option>)}
              </select>}
              <button disabled={loading || !!save} className="feature-button secondary" onClick={saveCard}>
                {save ? "Saving..." : libraries.length ? "Save word & flashcard" : "Create vocabulary library & save card"}
              </button>
            </div>)}
          {error && <p role="alert">{error}</p>}
        </div>
        {practiced ? <p className="feature-success"><Check size={16}/> Daily exercise complete</p> :
          !done && <Link className="explore-link" to={practice}><Sparkles size={18}/>Skip to practice<ArrowRight size={16}/></Link>}
      </section>
        <aside>
          <h2>Flashcards</h2>
          <Link className="daily-review" to="/learning">
            {today && <>
              <span><Layers size={17}/> Review goal</span>
              <strong>{today.reviewedToday} <small>/ {today.dailyTarget}</small></strong>
              <progress value={today.reviewedToday} max={today.dailyTarget} />
              {today.streak > 0 && <span><Flame size={17}/> {today.streak} day streak</span>}
            </>}
            <b>{today?.dueCount ? "Review " + today.dueCount + (today.dueCount === 1 ? " card" : " cards") : "Open flashcards"} <ArrowRight size={16}/></b>
          </Link>
        </aside>
      </div>
    </div>;
}
