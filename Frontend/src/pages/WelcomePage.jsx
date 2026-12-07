import { ArrowRight, BookMarked, BookOpenCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";

export default function WelcomePage({ onComplete, busy, error }) {
  return (
    <section className="feature-page welcome-page">
      <header className="feature-heading">
        <p className="eyebrow">WELCOME TO YOUR SPACE</p>
        <h1>A place to keep growing ideas.</h1>
        <p>Start with a small collection, then make it yours at your own pace.</p>
      </header>
      {error && <div className="feature-alert" role="alert">{error}</div>}
      <div className="welcome-steps">
        <Link to="/libraries"><BookMarked size={20} /><span><strong>Create a library</strong><small>Give your words, reading notes, and research a home.</small></span><ArrowRight size={16} /></Link>
        <Link to="/learning"><BookOpenCheck size={20} /><span><strong>Build your learning deck</strong><small>Turn saved words and phrases into review cards.</small></span><ArrowRight size={16} /></Link>
        <Link to="/network"><Users size={20} /><span><strong>Meet other readers</strong><small>Find people and explore public libraries.</small></span><ArrowRight size={16} /></Link>
      </div>
      <button className="feature-button welcome-complete" disabled={busy} onClick={onComplete}>
        {busy ? "Saving…" : "Let’s begin"}
      </button>
    </section>
  );
}
