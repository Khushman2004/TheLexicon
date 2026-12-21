import { Link } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { learningApi } from "../api.js";

const GRADES = [
  ["AGAIN", "Again"],
  ["HARD", "Hard"],
  ["GOOD", "Good"],
  ["EASY", "Easy"],
];

export default function LearningPage({ token }) {
  const [dashboard, setDashboard] = useState(null);
  const [cards, setCards] = useState([]);
  const [entries, setEntries] = useState([]);
  const [selectedEntry, setSelectedEntry] = useState("");
  const [revealedId, setRevealedId] = useState(null);
  const [target, setTarget] = useState(10);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const [dashboardResult, cardsResult, entriesResult] = await Promise.all([
      learningApi.dashboard(token),
      learningApi.listCards(token, true),
      learningApi.listEntries(token),
    ]);
    setDashboard(dashboardResult.dashboard);
    setTarget(dashboardResult.dashboard.dailyTarget);
    setCards(cardsResult.cards);
    setEntries(entriesResult.entries);
    setSelectedEntry((current) => current || String(entriesResult.entries[0]?.id ?? ""));
  }, [token]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    refresh()
      .catch((requestError) => active && setError(requestError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [refresh]);

  const selectedCard = useMemo(
    () => cards.find((card) => card.id === revealedId) ?? null,
    [cards, revealedId],
  );

  async function runAction(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      setRevealedId(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function addCard(event) {
    event.preventDefault();
    if (!selectedEntry) return;
    runAction(() => learningApi.addCard(token, Number(selectedEntry)));
  }

  function saveGoal(event) {
    event.preventDefault();
    runAction(() => learningApi.updateGoal(token, Number(target)));
  }

  return (
    <section className="feature-page">
      <header className="feature-heading">
        <p className="eyebrow">DAILY REVIEW</p>
        <h1>Flashcards</h1>
        <p>Recall the answer, then rate how easily it came to mind.</p>
      </header>

      {error && <div className="feature-alert" role="alert">{error}</div>}
      {loading ? <p className="feature-muted">Gathering your cards…</p> : (
        <>
          <div className="feature-stats">
            <article><span>Due now</span><strong>{dashboard?.dueCount ?? 0}</strong></article>
            <article><span>Reviewed today</span><strong>{dashboard?.reviewedToday ?? 0} / {dashboard?.dailyTarget ?? 10}</strong></article>
            <article><span>Current streak</span><strong>{dashboard?.streak ?? 0} days</strong></article>
          </div>

          <section className="feature-card review-section">
            <div className="feature-section-heading">
              <div><p className="eyebrow">SPACED REPETITION</p><h2>Ready to review</h2></div>
              <span>{cards.length} due</span>
            </div>
            {cards.length === 0 ? <p className="feature-muted">All caught up. <Link to="/home">Continue your daily plan</Link></p> : (
              <div className="review-card">
                <span className="review-card-type">{selectedCard?.entryType?.toLowerCase() ?? cards[0].entryType.toLowerCase()}</span>
                <h3>{selectedCard?.prompt ?? cards[0].prompt}</h3>
                {revealedId === (selectedCard?.id ?? cards[0].id) ? (
                  <>
                    <p className="review-answer">{selectedCard?.answer ?? cards[0].answer}</p>
                    <div className="review-grades">
                      {GRADES.map(([grade, label]) => (
                        <button className="feature-button secondary" key={grade} disabled={busy} onClick={() => runAction(() => learningApi.review(token, selectedCard.id, grade))}>{label}</button>
                      ))}
                    </div>
                  </>
                ) : (
                  <button className="feature-button" onClick={() => setRevealedId(cards[0].id)}>Show answer</button>
                )}
              </div>
            )}
          </section>

          <div className="feature-grid">
            <section className="feature-card">
              <h2>Today’s goal</h2>
              <form className="feature-inline-form" onSubmit={saveGoal}>
                <label htmlFor="daily-target">Cards per day</label>
                <input id="daily-target" type="number" min="1" max="200" value={target} onChange={(event) => setTarget(event.target.value)} />
                <button className="feature-button secondary" disabled={busy}>Save goal</button>
              </form>
            </section>

            <section className="feature-card">
              <h2>Build your deck</h2>
              {entries.length ? (
                <form className="feature-inline-form" onSubmit={addCard}>
                  <label className="sr-only" htmlFor="learning-entry">Choose a word or phrase</label>
                  <select id="learning-entry" value={selectedEntry} onChange={(event) => setSelectedEntry(event.target.value)}>
                    {entries.map((entry) => (
                      <option key={entry.id} value={entry.id}>{entry.title} · {entry.entryType.toLowerCase()}</option>
                    ))}
                  </select>
                  <button className="feature-button" disabled={busy}>Add card</button>
                </form>
              ) : <p className="feature-muted">Add a word, phrase, or idiom to a library first.</p>}
            </section>
          </div>


        </>
      )}
    </section>
  );
}
