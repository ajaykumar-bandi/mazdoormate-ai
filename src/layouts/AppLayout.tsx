import { Menu, X, House, BriefcaseBusiness, HeartHandshake, Fingerprint, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../auth/AuthProvider";
import { usePreferences } from "../hooks/usePreferences";
import { languageNames, type AppLanguage } from "../services/preferences";

const pageTitles: Record<AppLanguage, Record<string, string>> = {
  en: { "/": "Overview", "/work": "Work records", "/guardian": "Wage guardian", "/passport": "Work passport", "/profile": "My profile" },
  hi: { "/": "होम", "/work": "काम का रिकॉर्ड", "/guardian": "मज़दूरी सुरक्षा", "/passport": "काम का पासपोर्ट", "/profile": "प्रोफ़ाइल और गोपनीयता" },
  te: { "/": "హోమ్", "/work": "పని చరిత్ర", "/guardian": "వేతన రక్షణ", "/passport": "పని పాస్‌పోర్ట్", "/profile": "ప్రొఫైల్ & గోప్యత" }
};

const mobileIcons = [House, BriefcaseBusiness, HeartHandshake, Fingerprint, UserRound];
const mobileItems = [
  { to: "/", name: { en: "Home", hi: "होम", te: "హోమ్" } },
  { to: "/work", name: { en: "Records", hi: "काम", te: "పని" } },
  { to: "/guardian", name: { en: "Wages", hi: "वेतन", te: "వేతనం" } },
  { to: "/passport", name: { en: "Passport", hi: "पासपोर्ट", te: "పాస్‌పోర్ట్" } },
  { to: "/profile", name: { en: "Profile", hi: "प्रोफ़ाइल", te: "ప్రొఫైల్" } }
];

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { preferences, update } = usePreferences();
  const { state: workspace, session, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [signOutError, setSignOutError] = useState("");
  const title = pageTitles[preferences.language][location.pathname] ?? pageTitles.en["/"];

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleSignOut = async () => {
    setSignOutError("");
    try {
      await signOut();
      navigate("/welcome", { replace: true });
    } catch (cause) {
      console.error("Could not sign out.", cause);
      setSignOutError(cause instanceof Error ? cause.message : "Sign-out could not be completed.");
    }
  };

  return (
    <div className="app-shell" data-theme={preferences.theme}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className={`sidebar-wrap${menuOpen ? " sidebar-open" : ""}`}>
        <Sidebar
          language={preferences.language}
          workerName={preferences.name || session?.user.user_metadata?.full_name || ""}
          workerEmail={session?.user.email ?? undefined}
          theme={preferences.theme}
          isAccount={workspace === "account"}
          onNavigate={() => setMenuOpen(false)}
          onToggleTheme={() => update({ theme: preferences.theme === "dark" ? "light" : "dark" })}
          onSignOut={() => void handleSignOut()}
        />
      </div>
      <main className="main-area" id="main-content">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
          <div className="page-heading"><span className="eyebrow">MAZDOORMATE <span aria-hidden="true">/</span> {title.toLocaleUpperCase()}</span><h1>{title}</h1></div>
          <label className="language-control"><span>{preferences.language === "hi" ? "भाषा" : preferences.language === "te" ? "భాష" : "Language"}</span>
            <select aria-label="Choose language" value={preferences.language} onChange={(event) => update({ language: event.target.value as AppLanguage })}>
              {(["en", "hi", "te"] as const).map((language) => <option key={language} value={language}>{languageNames[language]}</option>)}
            </select>
          </label>
        </header>
        {signOutError && <p className="form-error" role="alert">{signOutError}</p>}
        <div className="page-content"><Outlet /></div>
      </main>
      <nav className="mobile-nav" aria-label="Main navigation">
        {mobileItems.map(({ to, name }, index) => { const Icon = mobileIcons[index]; return (
          <NavLink key={to} to={to} end={to === "/"} aria-label={pageTitles[preferences.language][to]}>
            <Icon size={21} aria-hidden="true" /><span>{name[preferences.language]}</span>
          </NavLink>
        ); })}
      </nav>
    </div>
  );
}
