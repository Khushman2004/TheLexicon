import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Compass, Flame, Layers, Plus, Search, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { learningApi } from "../api.js";
import { PageLoading } from "./WorkspaceComponents.jsx";

export default function LibrariesPage({ libraries, loading, onCreate, firstName, token }) {
  const [query, setQuery] = useState("");
  const [today, setToday] = useState(null);
  useEffect(() => {
    let active = true;
    learningApi.dashboard(token).then(({ dashboard }) => {
      if (active) setToday(dashboard);
    }).catch(() => { if (active) setToday(null); });
    return () => { active = false; };
  }, [token]);

  const matches = libraries.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="workspace study-home">
      <section className="study-hero">
        <p className="eyebrow">YOUR DAILY PRACTICE</p>
        <h1>Hello, <em>{firstName}.</em></h1>
        <p>Choose a topic for a quiz or start a conversation.</p>
        <Link to="/practice"><Sparkles size={17}/> Start practice <ArrowRight size={16}/></Link>
      </section>
      <div className="study-columns">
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
        <aside>
          <h2>Today</h2>
          <Link className="daily-review" to="/learning">
            {today && <>
              <span><Layers size={17}/> Review goal</span>
              <strong>{today.reviewedToday} <small>/ {today.dailyTarget}</small></strong>
              <progress value={today.reviewedToday} max={today.dailyTarget} />
              <span><Flame size={17}/> {today.streak} day streak</span>
            </>}
            <b>{today?.dueCount ? "Review " + today.dueCount + (today.dueCount === 1 ? " card" : " cards") : "Open flashcards"} <ArrowRight size={16}/></b>
          </Link>
          <Link className="explore-link" to="/discover"><Compass size={18}/> Discover libraries <ArrowRight size={15}/></Link>
        </aside>
      </div>
    </div>
  );
}
