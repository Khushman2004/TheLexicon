import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { goals, levels, readPlan } from "../daily.js";

export default function WelcomePage({ userId, onComplete, busy }) {
  const [plan, setPlan] = useState(() => readPlan(userId));
  return (
    <section className="feature-page welcome-page">
      <header className="feature-heading">
        <p className="eyebrow">YOUR DAILY PLAN</p>
        <h1>What brings you here?</h1>
        <p>Choose a focus. You can change it from Home anytime.</p>
      </header>
      <form className="plan-picker" onSubmit={e => { e.preventDefault(); onComplete(plan); }}>
        {[
          ["goal", "I want to", Object.keys(goals)],
          ["level", "My English level", levels],
          ["minutes", "Time per session", [5,10,15]],
        ].map(([key, label, options]) => (
          <fieldset key={key} disabled={busy}>
            <legend>{label}</legend>
            {options.map(value => <button type="button" key={value} aria-pressed={plan[key] === value}
              onClick={() => setPlan({ ...plan, [key]: value })}>
              {plan[key] === value && <Check size={16}/>}
              {key === "goal" ? goals[value][0] : key === "minutes" ? value + " min" : value}
            </button>)}
          </fieldset>
        ))}
        <p className="feature-muted">Your plan and daily activity are saved in this browser.</p>
        <button className="feature-button" disabled={busy}>{busy ? "Saving..." : "Save my plan"} <ArrowRight size={16}/></button>
        <button type="button" disabled={busy} className="feature-button secondary" onClick={() => onComplete()}>Skip for now</button>
      </form>
    </section>
  );
}
