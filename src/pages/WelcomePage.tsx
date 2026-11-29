import { ArrowRight, ShieldCheck, Volume2, Wallet, Mic } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { isSupabaseConfigured } from "../auth/supabase";
import { GoogleSignIn } from "../components/GoogleSignIn";
import { usePreferences } from "../hooks/usePreferences";
import { languageNames } from "../services/preferences";
import { authText } from "../translations/auth";
import { useVoiceInput } from "../hooks/useVoiceInput";

export function WelcomePage() {
  const { preferences, update } = usePreferences();
  const { authError, continueWithoutAccount } = useAuth();
  const navigate = useNavigate();
  const text = authText[preferences.language];
  const voice = useVoiceInput(() => undefined, preferences.language);
  const [localAccessError, setLocalAccessError] = useState("");
  const welcomeSpeech = `${text.welcomeTitle} ${text.welcomeCopy} ${isSupabaseConfigured ? text.accountRequired : text.guestNote}`;

  const enterLocalWorkspace = () => {
    setLocalAccessError("");
    try {
      continueWithoutAccount();
      navigate("/", { replace: true });
    } catch (cause) {
      console.error("Could not enable the local workspace.", cause);
      setLocalAccessError(text.localAccessError);
    }
  };

  return <main className="welcome-screen">
    <div className="welcome-brand"><span className="welcome-brand-icon"><Wallet size={25} aria-hidden="true" /></span><span>Mazdoor<span>Mate</span></span></div>
    <div className="auth-layout"><aside className="auth-hero"><span className="brand-mark"><Mic size={30} aria-hidden="true" /></span><strong>MazdoorMate AI</strong><h2>{text.welcomeTitle}</h2><p>{text.welcomeCopy}</p></aside><section className="welcome-card" aria-labelledby="welcome-title">
      <div className="welcome-mark"><ShieldCheck size={30} aria-hidden="true" /></div>
      <p className="welcome-eyebrow">{text.welcomeEyebrow}</p>
      <h1 id="welcome-title">{text.welcomeTitle}</h1>
      <p className="welcome-description">{text.welcomeCopy}</p>
      <button className="button button-outline welcome-main-action" type="button" onClick={() => void voice.speak(welcomeSpeech)} disabled={voice.status === "Speaking"}>
        <Volume2 size={18} aria-hidden="true" />{text.hearWelcome}
      </button>
      {voice.message && <p className="welcome-cloud-note" role="status">{voice.message}</p>}
      {authError && <p className="form-error" role="alert">{authError}</p>}
      {localAccessError && <p className="form-error" role="alert">{localAccessError}</p>}
      <label className="welcome-language">{text.selectLanguage}
        <select value={preferences.language} onChange={(event) => update({ language: event.target.value as "en" | "hi" | "te" })}>
          {(["te", "hi", "en"] as const).map((language) => <option value={language} key={language}>{languageNames[language]}</option>)}
        </select>
      </label>
      <div className="welcome-actions">
        {isSupabaseConfigured ? <>
          <GoogleSignIn />
          <button className="button button-primary welcome-main-action" type="button" onClick={() => navigate("/register")}>
            {text.createAccount}<ArrowRight size={18} aria-hidden="true" />
          </button>
          <button className="button button-outline welcome-main-action" type="button" onClick={() => navigate("/login")}>
            {text.signIn}
          </button>
        </> : <>
          <button className="button button-primary welcome-main-action" type="button" onClick={enterLocalWorkspace}>
            {text.guest}<ArrowRight size={18} aria-hidden="true" />
          </button>
          <p className="welcome-cloud-note">{text.cloudUnavailable}</p>
        </>}
      </div>
      <p className="welcome-privacy">{isSupabaseConfigured ? text.accountRequired : text.guestNote}</p>
    </section></div>
  </main>;
}
