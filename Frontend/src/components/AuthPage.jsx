import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Feather } from "lucide-react";

export default function AuthPage({ onAuthenticate }) {
  const [mode, setMode] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isRegistering = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const details = {
      email: form.get("email").trim(),
      password: form.get("password"),
    };
    if (isRegistering) {
      details.username = form.get("username").trim();
      details.fullName = form.get("fullName").trim();
    }

    try {
      await onAuthenticate(mode, details);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setError("");
    setMode(nextMode);
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-brand">
          <div className="brand-mark"><Feather size={21} strokeWidth={1.8} /></div>
          <span>Lexicon</span>
        </div>
        <div className="auth-story-copy">
          <h1>Read deeper.<br /><em>Speak freely.</em></h1>
        </div>
      </section>

      <section className="auth-form-side">
        <div className="auth-mobile-brand">
          <div className="brand-mark"><Feather size={19} /></div>
          <span>Lexicon</span>
        </div>
        <div className="auth-card">
          <h2>{isRegistering ? "Create an account" : "Welcome back"}</h2>
          <p className="auth-subtitle">
            {isRegistering
              ? "Create your account and start collecting."
              : "Sign in to your libraries and practice sessions."}
          </p>

          <div className="auth-tabs" role="tablist" aria-label="Account access">
            <button
              className={!isRegistering ? "active" : ""}
              onClick={() => changeMode("login")}
              role="tab"
              aria-selected={!isRegistering}
              type="button"
            >
              Sign in
            </button>
            <button
              className={isRegistering ? "active" : ""}
              onClick={() => changeMode("register")}
              role="tab"
              aria-selected={isRegistering}
              type="button"
            >
              Create account
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegistering && (
              <>
                <label>
                  Your name <span className="optional-label">OPTIONAL</span>
                  <input name="fullName" type="text" autoComplete="name" placeholder="Your name" maxLength={100} />
                </label>
                <label>
                  Username
                  <input
                    name="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Choose a username"
                    minLength={3}
                    maxLength={32}
                    pattern="[a-zA-Z0-9_]{3,32}"
                    title="Use 3–32 letters, numbers, or underscores."
                    required
                  />
                </label>
              </>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
                required
              />
            </label>
            <label>
              Password
              <span className="password-wrap">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegistering ? "new-password" : "current-password"}
                  placeholder={isRegistering ? "At least 8 characters" : "Your password"}
                  minLength={isRegistering ? 8 : undefined}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary auth-submit" disabled={busy} type="submit">
              {busy ? "One moment…" : isRegistering ? "Create my account" : "Sign in"}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="auth-footnote">
            {isRegistering ? "Already have an account?" : "New to The Lexicon?"}
            {" "}
            <button type="button" onClick={() => changeMode(isRegistering ? "login" : "register")}>
              {isRegistering ? "Sign in" : "Create an account"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
