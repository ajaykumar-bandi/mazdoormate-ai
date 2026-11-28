import { useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { isSupabaseConfigured } from "../auth/supabase";
import { usePreferences } from "../hooks/usePreferences";

const labels = {
  en: "Continue with Google",
  hi: "Google से जारी रखें",
  te: "Google తో కొనసాగండి"
};

export function GoogleSignIn() {
  const { signInWithGoogle } = useAuth();
  const { preferences } = usePreferences();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return <>
    <button
      type="button"
      className="button button-outline welcome-main-action google-auth"
      disabled={!isSupabaseConfigured || busy}
      onClick={() => void start()}
      aria-busy={busy}
    >
      <span aria-hidden="true" className="google-auth-mark">G</span>
      {labels[preferences.language]}
    </button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </>;
}
