import { BriefcaseBusiness, Fingerprint, HeartHandshake, House, LogOut, Mic, Sun, UserRound } from "lucide-react";
import { NavLink } from "react-router-dom";
import { languageNames, type AppLanguage, type WorkerPreferences } from "../services/preferences";

const navigation: Record<AppLanguage, Array<{ to: string; label: string; icon: typeof House; end?: boolean }>> = {
  en: [
    { to: "/", label: "Home", icon: House, end: true },
    { to: "/work", label: "Work history", icon: BriefcaseBusiness },
    { to: "/guardian", label: "Wage guardian", icon: HeartHandshake },
    { to: "/passport", label: "Work passport", icon: Fingerprint },
    { to: "/profile", label: "Profile & privacy", icon: UserRound }
  ],
  hi: [
    { to: "/", label: "होम", icon: House, end: true },
    { to: "/work", label: "काम का रिकॉर्ड", icon: BriefcaseBusiness },
    { to: "/guardian", label: "मज़दूरी सुरक्षा", icon: HeartHandshake },
    { to: "/passport", label: "काम का पासपोर्ट", icon: Fingerprint },
    { to: "/profile", label: "प्रोफ़ाइल", icon: UserRound }
  ],
  te: [
    { to: "/", label: "హోమ్", icon: House, end: true },
    { to: "/work", label: "పని చరిత్ర", icon: BriefcaseBusiness },
    { to: "/guardian", label: "వేతన రక్షణ", icon: HeartHandshake },
    { to: "/passport", label: "పని పాస్‌పోర్ట్", icon: Fingerprint },
    { to: "/profile", label: "ప్రొఫైల్", icon: UserRound }
  ]
};

type Props = {
  language: AppLanguage;
  workerName: string;
  workerEmail?: string;
  theme: WorkerPreferences["theme"];
  isAccount?: boolean;
  onNavigate?: () => void;
  onToggleTheme: () => void;
  onSignOut?: () => void;
};

export function Sidebar({ language, workerName, workerEmail, theme, isAccount = false, onNavigate, onToggleTheme, onSignOut }: Props) {
  const links = navigation[language];
  const initials = workerName.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("");
  const fallbackName = language === "hi" ? "आपकी प्रोफ़ाइल" : language === "te" ? "మీ ప్రొఫైల్" : "Your profile";
  const themeLabel = theme === "dark"
    ? language === "hi" ? "सफ़ेद थीम पर जाएं" : language === "te" ? "తెలుపు థీమ్‌కు మారండి" : "Switch to light theme"
    : language === "hi" ? "काली थीम पर जाएं" : language === "te" ? "నలుపు థీమ్‌కు మారండి" : "Switch to black-and-white theme";
  const signOutLabel = language === "hi" ? "साइन आउट करें" : language === "te" ? "సైన్ అవుట్ చేయండి" : "Sign out";

  return (
    <aside className="sidebar">
      <NavLink className="brand" to="/" aria-label="MazdoorMate home" onClick={onNavigate}>
        <span className="brand-mark" aria-hidden="true"><Mic size={22} strokeWidth={2.2} /></span>
        <span className="brand-name">Mazdoor<span>Mate</span><small>Your work. Your wages. Your voice.</small></span>
      </NavLink>
      <p className="nav-caption">{language === "en" ? "YOUR WORKSPACE" : language === "hi" ? "आपका कार्यक्षेत्र" : "మీ పని ప్రదేశం"}</p>
      <nav className="nav-list" aria-label="Main navigation">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
            <Icon size={20} strokeWidth={1.9} aria-hidden="true" /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-promise"><span className="promise-shield" aria-hidden="true">✓</span><p><strong>{language === "en" ? "Your records stay yours" : language === "hi" ? "आपका रिकॉर्ड, आपका अधिकार" : "మీ రికార్డులు మీవే"}</strong><span>{languageNames[language]}</span></p></div>
        <div className="side-profile">
          <span className="avatar" aria-hidden="true">{initials || <UserRound size={17} />}</span>
          <div className="side-user"><strong>{workerName || fallbackName}</strong><span>{workerEmail || (language === "en" ? "This device" : language === "hi" ? "यह डिवाइस" : "ఈ పరికరం")}</span></div>
          <div className="side-actions">
            <button className="side-action" type="button" aria-label={themeLabel} title={themeLabel} onClick={onToggleTheme}><Sun size={18} aria-hidden="true" /></button>
            {isAccount && onSignOut && <button className="side-action" type="button" aria-label={signOutLabel} title={signOutLabel} onClick={onSignOut}><LogOut size={18} aria-hidden="true" /></button>}
          </div>
        </div>
      </div>
    </aside>
  );
}
