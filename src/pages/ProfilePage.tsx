import type { FormEvent } from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Globe2, LockKeyhole, LogOut, Mic, Moon, ShieldCheck, Sun, Trash2, UserRound, Upload, CloudDownload } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { isSupabaseConfigured } from "../auth/supabase";
import { usePreferences } from "../hooks/usePreferences";
import { getActiveWorkerId } from "../services/activeWorker";
import { deleteCloudBackup, restoreCloudBackup, saveCloudBackup } from "../services/ledgerTransfer";
import { clearAllUserData, getLedgerExport, getWorkEntries, saveWorkerProfileName } from "../services/workEntries";
import { buildPassportCsv } from "../services/passportExport";
import { removePreferences } from "../services/preferences";
import { authText } from "../translations/auth";
import { pageText } from "../translations/pages";

export function ProfilePage() {
  const { preferences, update } = usePreferences();
  const { state: workspace, session, signOut } = useAuth();
  const navigate = useNavigate();
  const text = pageText[preferences.language];
  const [name, setName] = useState(preferences.name);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const accountWorkerId = getActiveWorkerId();

  const runCloudAction = async (action: "backup" | "restore") => {
    const confirmations = {
      backup: authText[preferences.language].backupConfirm,
      restore: authText[preferences.language].restoreConfirm
    };
    if (!window.confirm(confirmations[action])) return;
    setCloudBusy(true);
    setError("");
    try {
      if (action === "backup") {
        await saveCloudBackup(accountWorkerId);
        setNotice("Cloud backup saved. Your ledger remains available on this device.");
      } else {
        const imported = await restoreCloudBackup(accountWorkerId);
        setNotice(`${authText[preferences.language].backupRestored} ${imported} records.`);
        window.dispatchEvent(new Event("mazdoormate:ledger"));
      }
    } catch (cause) {
      console.error("Could not complete the requested account data action.", cause);
      setError(cause instanceof Error ? cause.message : "The account data action could not be completed.");
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/welcome", { replace: true });
    } catch (cause) {
      console.error("Could not sign out.", cause);
      setError(cause instanceof Error ? cause.message : "Sign-out could not be completed.");
    }
  };

  const saveName = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveWorkerProfileName(name.trim());
      update({ name: name.trim() });
      setNotice(name.trim() ? text.savedName : text.clearedName);
      setError("");
    } catch (cause) {
      console.error("Could not save your profile.", cause);
      setError("Your profile could not be saved. Check your browser’s local storage settings.");
    }
  };

  const exportData = async (format: "csv" | "json") => {
    try {
      let contents: string;
      let count: number;
      if (format === "csv") {
        const entries = await getWorkEntries();
        contents = buildPassportCsv(entries);
        count = entries.length;
      } else {
        const ledger = await getLedgerExport();
        contents = JSON.stringify({
          exportedAt: new Date().toISOString(),
          product: "MazdoorMate AI",
          recordType: "Self-reported; amounts are integer paise; stored in this browser",
          preferences,
          ...ledger
        }, null, 2);
        count = ledger.workRecords.length;
      }
      const mimeType = format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8";
      const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `mazdoormate-records-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`${text.exportReady} ${count} ${count === 1 ? text.record : text.records}.`);
      setError("");
    } catch (cause) {
      console.error("Could not export local data.", cause);
      setError(text.exportFailed);
    }
  };

  const deleteData = async () => {
    const confirmation = workspace === "account"
      ? `${text.deleteConfirm}\n\n${authText[preferences.language].deleteCloudWarning}`
      : text.deleteConfirm;
    if (!window.confirm(confirmation)) return;
    try {
      if (workspace === "account") await deleteCloudBackup(accountWorkerId);
      await clearAllUserData();
      removePreferences();
      setName("");
      setNotice(text.deleted);
      setError("");
    } catch (cause) {
      console.error("Could not delete local data.", cause);
      setError(text.deletedFailed);
    }
  };

  return <section className="page-section mm-profile-page">
    <div className="section-intro"><span className="section-icon" aria-hidden="true"><UserRound size={23} /></span><div><h2>{text.profileTitle}</h2><p>{text.profileIntro}</p></div></div>
    {notice && <p className="form-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></p>}
    {error && <p className="form-error" role="alert">{error}</p>}

    <div className="panel profile-card">
      <form className="profile-header" onSubmit={saveName}>
        <span className="avatar profile-avatar" aria-hidden="true">{preferences.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || <UserRound size={22} />}</span>
        <label className="profile-name-field">{text.name}<input name="name" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder={text.namePlaceholder} /></label>
        <button className="button button-primary" type="submit">{text.saveName}</button>
      </form>

      <section className="settings-section" aria-labelledby="appearance-heading">
        <div className="settings-section-title"><span className="setting-icon">{preferences.theme === "dark" ? <Moon size={19} aria-hidden="true" /> : <Sun size={19} aria-hidden="true" />}</span><div>
          <h3 id="appearance-heading">{preferences.language === "hi" ? "दिखावट" : preferences.language === "te" ? "రూపం" : "Appearance"}</h3>
          <p>{preferences.language === "hi" ? "स्पष्ट काले और सफ़ेद रंगों के बीच बदलें।" : preferences.language === "te" ? "స్పష్టమైన నలుపు-తెలుపు రూపానికి మారండి." : "Use a high-contrast black-and-white theme."}</p>
        </div></div>
        <label className="setting-toggle-row"><span><strong>{preferences.language === "hi" ? "काली थीम" : preferences.language === "te" ? "నలుపు థీమ్" : "Black-and-white theme"}</strong><small>{preferences.language === "hi" ? "इस डिवाइस पर आपकी पसंद सेव होगी।" : preferences.language === "te" ? "మీ ఎంపిక ఈ పరికరంలో సేవ్ అవుతుంది." : "Your choice is saved on this device."}</small></span><input type="checkbox" checked={preferences.theme === "dark"} onChange={(event) => update({ theme: event.target.checked ? "dark" : "light" })} /></label>
      </section>

      <section className="settings-section" aria-labelledby="account-heading">
        <div className="settings-section-title"><span className="setting-icon"><ShieldCheck size={19} aria-hidden="true" /></span><div>
          <h3 id="account-heading">{workspace === "account" ? authText[preferences.language].accountMode : authText[preferences.language].guestMode}</h3>
          <p>{workspace === "account" ? authText[preferences.language].accountSetupHint : authText[preferences.language].guestNote}</p>
        </div></div>
        {workspace === "account" && session && <div>
          <p className="account-email">{authText[preferences.language].signedInAs}: <strong>{session.user.email}</strong></p>
          <button className="button button-danger account-signout" type="button" onClick={() => void handleSignOut()}><LogOut size={18} aria-hidden="true" />{authText[preferences.language].signOut}</button>
          {isSupabaseConfigured && <div className="privacy-actions account-actions">
            <button className="button button-outline" type="button" disabled={cloudBusy} onClick={() => void runCloudAction("backup")}><Upload size={18} aria-hidden="true" />{authText[preferences.language].cloudBackup}</button>
            <button className="button button-outline" type="button" disabled={cloudBusy} onClick={() => void runCloudAction("restore")}><CloudDownload size={18} aria-hidden="true" />{authText[preferences.language].cloudRestore}</button>
          </div>}
        </div>}
      </section>

      <section className="settings-section" aria-labelledby="language-heading">
        <div className="settings-section-title"><span className="setting-icon"><Globe2 size={19} aria-hidden="true" /></span><div><h3 id="language-heading">{text.language}</h3><p>{text.languageHint}</p></div></div>
        <div className="language-options" role="group" aria-labelledby="language-heading">
          <button type="button" className={preferences.language === "te" ? "language-option selected" : "language-option"} aria-pressed={preferences.language === "te"} onClick={() => update({ language: "te" })}><span>తెలుగు</span><small>Telugu</small></button>
          <button type="button" className={preferences.language === "hi" ? "language-option selected" : "language-option"} aria-pressed={preferences.language === "hi"} onClick={() => update({ language: "hi" })}><span>हिन्दी</span><small>Hindi</small></button>
          <button type="button" className={preferences.language === "en" ? "language-option selected" : "language-option"} aria-pressed={preferences.language === "en"} onClick={() => update({ language: "en" })}><span>English</span><small>English</small></button>
        </div>
      </section>

      <section className="settings-section" aria-labelledby="voice-preference-heading">
        <div className="settings-section-title"><span className="setting-icon"><Mic size={19} aria-hidden="true" /></span><div><h3 id="voice-preference-heading">{text.voice}</h3><p>{text.voiceHint}</p></div></div>
        <label className="setting-toggle-row"><span><strong>{text.allowMicrophone}</strong><small>{text.microphoneHint}</small></span><input type="checkbox" checked={preferences.voiceInputEnabled} onChange={(event) => update({ voiceInputEnabled: event.target.checked })} /></label>
        <p className="setting-disclosure">{text.voicePrivacy}</p>
      </section>

      <section className="settings-section" aria-labelledby="privacy-heading">
        <div className="settings-section-title"><span className="setting-icon"><LockKeyhole size={19} aria-hidden="true" /></span><div><h3 id="privacy-heading">{text.privacy}</h3><p>{text.privacyHint}</p></div></div>
        <div className="privacy-actions">
          <button className="button button-outline" type="button" onClick={() => void exportData("json")}><Download size={18} aria-hidden="true" />{text.exportJson}</button>
          <button className="button button-outline" type="button" onClick={() => void exportData("csv")}><Download size={18} aria-hidden="true" />{text.exportCsv}</button>
          <button className="button button-danger" type="button" onClick={() => void deleteData()}><Trash2 size={18} aria-hidden="true" />{text.deleteAll}</button>
        </div>
      </section>
      <p className="privacy-note"><ShieldCheck size={17} aria-hidden="true" /> Your work history is self-reported. You choose what to export or share.</p>
    </div>
  </section>;
}
