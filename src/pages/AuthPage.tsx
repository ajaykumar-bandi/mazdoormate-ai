import type { FormEvent } from "react";
import { useState } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { isSupabaseConfigured } from "../auth/supabase";
import { GoogleSignIn } from "../components/GoogleSignIn";
import { usePreferences } from "../hooks/usePreferences";
import { authText } from "../translations/auth";

type Props = { mode: "login" | "register" };

export function AuthPage({ mode }: Props) {
  const { preferences } = usePreferences();
  const { state, signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const text = authText[preferences.language];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (state === "account") return <Navigate to="/" replace />;
  if (!isSupabaseConfigured) return <Navigate to="/welcome" replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
        navigate("/", { replace: true });
      } else {
        const signedIn = await signUp(email.trim(), password, name);
        if (signedIn) navigate("/", { replace: true });
        else setNotice(text.confirmation);
      }
    } catch (cause) {
      console.error("Authentication request failed.", cause);
      setError(cause instanceof Error && cause.message
        ? cause.message
        : text.authError);
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="welcome-screen">
    <Link className="auth-back" to="/welcome"><ArrowLeft size={18} aria-hidden="true" />{text.back}</Link>
    <section className="welcome-card auth-card" aria-labelledby="auth-title">
      <div className="welcome-mark"><ShieldCheck size={30} aria-hidden="true" /></div>
      <p className="welcome-eyebrow">MAZDOORMATE</p>
      <h1 id="auth-title">{mode === "login" ? text.signIn : text.createAccount}</h1>
      <p className="welcome-description">{text.accountRequired}</p>
      {notice && <p className="form-notice" role="status">{notice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <GoogleSignIn />
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        {mode === "register" && <label>{text.name}<input autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>}
        <label>{text.email}<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>{text.password}<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button className="button button-primary welcome-main-action" type="submit" disabled={submitting}>
          {submitting ? text.signingIn : mode === "login" ? text.submitLogin : text.submitRegister}
        </button>
      </form>
      <p className="auth-switch">
        {mode === "login" ? text.needAccount : text.haveAccount}
        {" "}
        <Link to={mode === "login" ? "/register" : "/login"}>{mode === "login" ? text.createAccount : text.signIn}</Link>
      </p>
    </section>
  </main>;
}
