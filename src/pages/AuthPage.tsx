import { FormEvent, useEffect, useState } from "react";
import { LoaderCircle, LockKeyhole, ShieldCheck } from "lucide-react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthProvider";

type Mode = "sign-in" | "sign-up";

export function AuthPage() {
  const { hasNhostConfig, isAuthenticated, nhost, refreshSession } = useAuth();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setNotice(null);
  }, [mode]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "sign-in") {
        const response = await nhost.auth.signInEmailPassword({
          email,
          password,
        });

        if (!response.body?.session) {
          setError("Sign in failed. Check the email and password.");
          return;
        }

        refreshSession();
        return;
      }

      const response = await nhost.auth.signUpEmailPassword({
        email,
        password,
      });

      if (response.body?.session) {
        refreshSession();
        return;
      }

      setNotice("Account created. Check your email if verification is enabled.");
      setMode("sign-in");
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Authentication request failed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="brand-row">
          <div className="brand-mark">
            <ShieldCheck aria-hidden="true" size={24} />
          </div>
          <div>
            <p className="eyebrow">Nhost protected</p>
            <h1 id="auth-title">Live Speech Console</h1>
          </div>
        </div>

        <div className="segmented-control" role="tablist" aria-label="Auth mode">
          <button
            className={mode === "sign-in" ? "active" : ""}
            onClick={() => setMode("sign-in")}
            role="tab"
            type="button"
          >
            Login
          </button>
          <button
            className={mode === "sign-up" ? "active" : ""}
            onClick={() => setMode("sign-up")}
            role="tab"
            type="button"
          >
            Sign up
          </button>
        </div>

        {!hasNhostConfig ? (
          <div className="setup-warning" role="status">
            <LockKeyhole aria-hidden="true" size={18} />
            <span>Add Nhost values to `.env` before signing in.</span>
          </div>
        ) : null}

        <form className="auth-form" onSubmit={submit}>
          <label>
            <span>Email</span>
            <input
              autoComplete="email"
              disabled={!hasNhostConfig || isSubmitting}
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>

          <label>
            <span>Password</span>
            <input
              autoComplete={
                mode === "sign-in" ? "current-password" : "new-password"
              }
              disabled={!hasNhostConfig || isSubmitting}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>

          {error ? (
            <div className="form-message error" role="alert">
              {error}
            </div>
          ) : null}

          {notice ? (
            <div className="form-message success" role="status">
              {notice}
            </div>
          ) : null}

          <button
            className="primary-button"
            disabled={!hasNhostConfig || isSubmitting}
            type="submit"
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="spin" size={18} />
            ) : (
              <LockKeyhole aria-hidden="true" size={18} />
            )}
            <span>{mode === "sign-in" ? "Login" : "Create account"}</span>
          </button>
        </form>
      </section>
    </main>
  );
}
