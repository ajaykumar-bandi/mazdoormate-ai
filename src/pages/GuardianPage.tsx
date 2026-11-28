import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { BellRing, CalendarClock, CheckCircle2, Copy, Plus, Share2, ShieldCheck } from "lucide-react";
import { formatPaise, groupPendingByEmployer, parseRupeesToPaise, totalPending, type ContractorBalance } from "../financial/wages";
import { confirmFinancialChange } from "../services/financialConfirmation";
import { allocateAdvance, createSubmissionId, getAdvanceBalances, getPaymentHistory, getWorkEntries, recordAdvance } from "../services/workEntries";
import { usePreferences } from "../hooks/usePreferences";
import { pageText } from "../translations/pages";
import type { AdvanceBalance, WorkEntry } from "../types/work";
import type { LedgerHistoryItem } from "../services/workEntries";
import type { AppLanguage } from "../services/preferences";
import { useLocation, useNavigate } from "react-router-dom";
import {
  clearPendingVoiceTransaction,
  readPendingVoiceTransaction,
  savePendingVoiceTransaction
} from "../services/pendingVoiceTransaction";

type AdvanceForm = { contractorName: string; amount: string; date: string };

function localDate(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function Reminder({ contractor, onCopied, language }: { contractor: ContractorBalance; onCopied: (message: string) => void; language: AppLanguage }) {
  const [copyError, setCopyError] = useState("");
  const text = pageText[language];
  const locale = language === "hi" ? "hi-IN" : language === "te" ? "te-IN" : "en-IN";
  const dateLabels = [...new Set(contractor.entries.map((entry) => entry.date))]
    .map((date) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${date}T00:00:00`)));
  const dueLabels = [...new Set(contractor.entries.flatMap((entry) => entry.dueDate ? [entry.dueDate] : []))]
    .map((date) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00`)));
  const dateSummary = dateLabels.slice(0, 4).join(", ");
  const dueSummary = dueLabels.slice(0, 3).join(", ");
  const reminder = language === "hi"
    ? `नमस्ते ${contractor.employer}, ${dateSummary ? `${dateSummary} के दर्ज काम` : "दर्ज काम"} के लिए ${formatPaise(contractor.amountPaise)} बाकी है${dueSummary ? ` (दर्ज भुगतान तारीख: ${dueSummary})` : ""}। कृपया सुविधानुसार भुगतान की तारीख बताएं। धन्यवाद।`
    : language === "te"
      ? `నమస్కారం ${contractor.employer}, ${dateSummary ? `${dateSummary} తేదీలలో నమోదు చేసిన పని` : "నమోదు చేసిన పని"} కోసం ${formatPaise(contractor.amountPaise)} రావాలి${dueSummary ? ` (నమోదు చేసిన గడువు: ${dueSummary})` : ""}. మీకు వీలైనప్పుడు చెల్లింపు తేదీ తెలియజేయండి. ధన్యవాదాలు.`
      : `Hello ${contractor.employer}, ${formatPaise(contractor.amountPaise)} is pending for recorded work${dateSummary ? ` on ${dateSummary}` : ""}${dueSummary ? ` (agreed due date${dueLabels.length > 1 ? "s" : ""}: ${dueSummary})` : ""}. Please let me know a convenient payment date. Thank you.`;
  const [editedReminder, setEditedReminder] = useState(reminder);
  const [shareError, setShareError] = useState("");

  useEffect(() => setEditedReminder(reminder), [reminder]);

  const copyReminder = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(editedReminder);
      setCopyError("");
      setShareError("");
      onCopied(text.reminderCopied.replace("{employer}", contractor.employer));
    } catch {
      setCopyError(text.copyUnavailable);
    }
  };

  const shareReminder = () => {
    if (!confirmFinancialChange(language, `${text.shareConfirm}\n\n${editedReminder}`)) return;
    try {
      const popup = window.open(`https://wa.me/?text=${encodeURIComponent(editedReminder)}`, "_blank");
      if (!popup) {
        setShareError(text.shareUnavailable);
        return;
      }
      popup.opener = null;
      setShareError("");
    } catch {
      setShareError(text.shareUnavailable);
    }
  };

  return <article className="contractor-balance">
    <div className="contractor-heading">
      <span className="contractor-avatar" aria-hidden="true">{contractor.employer.charAt(0).toUpperCase()}</span>
      <div className="contractor-name"><h4>{contractor.employer}</h4><span>{contractor.entries.length} {contractor.entries.length === 1 ? text.workDay : text.workDays}</span></div>
      <strong className="balance-amount">{formatPaise(contractor.amountPaise)}</strong>
    </div>
    <ul className="balance-records">
      {contractor.entries.map((entry) => <li key={entry.id}>
        <span>{entry.job} · {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${entry.date}T00:00:00`))}</span>
        <strong>{formatPaise(entry.outstandingPaise)}</strong>
      </li>)}
    </ul>
    <label className="reminder-editor">{text.reminderPreview}
      <textarea aria-label={`${text.reminderPreview}: ${contractor.employer}`} value={editedReminder} onChange={(event) => setEditedReminder(event.target.value)} rows={4} />
    </label>
    <div className="reminder-actions">
      <button className="button button-outline" type="button" onClick={() => void copyReminder()}><Copy size={17} aria-hidden="true" />{text.copyReminder}</button>
      <button className="button button-outline" type="button" onClick={shareReminder}><Share2 size={17} aria-hidden="true" />{text.shareWhatsApp}</button>
    </div>
    {copyError && <p className="inline-error" role="status">{copyError}</p>}
    {shareError && <p className="inline-error" role="status">{shareError}</p>}
  </article>;
}

export function GuardianPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { preferences } = usePreferences();
  const text = pageText[preferences.language];
  const locale = preferences.language === "hi" ? "hi-IN" : preferences.language === "te" ? "te-IN" : "en-IN";
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [advances, setAdvances] = useState<AdvanceBalance[]>([]);
  const [history, setHistory] = useState<LedgerHistoryItem[]>([]);
  const [advanceForm, setAdvanceForm] = useState<AdvanceForm>({ contractorName: "", amount: "", date: localDate() });
  const [advanceSubmissionId, setAdvanceSubmissionId] = useState(createSubmissionId);
  const [voiceAdvanceActive, setVoiceAdvanceActive] = useState(false);
  const [activeAdvanceId, setActiveAdvanceId] = useState<number | null>(null);
  const [allocationWorkId, setAllocationWorkId] = useState("");
  const [allocationAmount, setAllocationAmount] = useState("");
  const [allocationSubmissionId, setAllocationSubmissionId] = useState(createSubmissionId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = async () => {
    try {
      const [workItems, advanceItems, historyItems] = await Promise.all([getWorkEntries(), getAdvanceBalances(), getPaymentHistory()]);
      setEntries(workItems);
      setAdvances(advanceItems);
      setHistory(historyItems);
      setError("");
    } catch (cause) {
      console.error("Could not load wage and advance records.", cause);
      setError(cause instanceof Error ? cause.message : "Wage records could not be loaded from this device.");
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const state = location.state as { voiceAdvance?: unknown } | null;
    const voiceAdvance = state?.voiceAdvance;
    let pending = readPendingVoiceTransaction();
    if (typeof voiceAdvance === "object" && voiceAdvance !== null) {
      if ("contractorName" in voiceAdvance && typeof voiceAdvance.contractorName === "string" &&
        "amountPaise" in voiceAdvance && typeof voiceAdvance.amountPaise === "number" &&
        Number.isSafeInteger(voiceAdvance.amountPaise) && voiceAdvance.amountPaise > 0 &&
        "receivedDate" in voiceAdvance && typeof voiceAdvance.receivedDate === "string" &&
        "submissionId" in voiceAdvance && typeof voiceAdvance.submissionId === "string") {
        pending = {
          kind: "advance",
          contractorName: voiceAdvance.contractorName,
          amountPaise: voiceAdvance.amountPaise,
          date: voiceAdvance.receivedDate,
          submissionId: voiceAdvance.submissionId
        };
        try {
          savePendingVoiceTransaction(pending);
        } catch (cause) {
          console.error("Could not preserve the voice advance draft.", cause);
          setError("The advance draft could not be preserved. Keep this page open until you save or cancel it.");
        }
      }
    }
    if (!pending || pending.kind !== "advance") return;
    setAdvanceForm({
      contractorName: pending.contractorName,
      amount: (pending.amountPaise / 100).toFixed(2),
      date: pending.date
    });
    setAdvanceSubmissionId(pending.submissionId);
    setVoiceAdvanceActive(true);
    setError("");
    setNotice("");
    if (state?.voiceAdvance) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const balances = useMemo(() => groupPendingByEmployer(entries), [entries]);
  const today = localDate();
  const overdue = balances.map((balance) => ({
    ...balance,
    entries: balance.entries.filter((entry) => Boolean(entry.dueDate && entry.dueDate < today))
  })).filter((balance) => balance.entries.length > 0)
    .map((balance) => ({ ...balance, amountPaise: balance.entries.reduce((sum, entry) => sum + entry.outstandingPaise, 0) }));
  const totalOutstanding = totalPending(entries);
  const overdueTotal = overdue.reduce((sum, balance) => sum + balance.amountPaise, 0);
  const upcomingDue = entries.filter((entry) => entry.outstandingPaise > 0 && Boolean(entry.dueDate && entry.dueDate >= today))
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!) || a.date.localeCompare(b.date));

  const submitAdvance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amountPaise = parseRupeesToPaise(advanceForm.amount);
    if (!advanceForm.contractorName.trim() || !amountPaise || !advanceForm.date) {
      setError("Enter a contractor, a positive advance amount and the date received.");
      return;
    }
    if (!voiceAdvanceActive && !confirmFinancialChange(preferences.language,
      `${text.advanceAmount}: ${formatPaise(amountPaise)}\n${text.contractor}: ${advanceForm.contractorName}\n${text.advanceDate}: ${advanceForm.date}`)) return;
    setSaving(true);
    try {
      await recordAdvance({
        submissionId: advanceSubmissionId,
        contractorName: advanceForm.contractorName,
        amountPaise,
        receivedDate: advanceForm.date
      });
      setAdvanceForm({ contractorName: "", amount: "", date: localDate() });
      setAdvanceSubmissionId(createSubmissionId());
      setVoiceAdvanceActive(false);
      clearPendingVoiceTransaction();
      setNotice("Advance recorded separately from earned wages.");
      await load();
    } catch (cause) {
      console.error("Could not record advance.", cause);
      setError(cause instanceof Error ? cause.message : "The advance could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  const startAllocation = (balance: AdvanceBalance) => {
    const matchingWork = entries.find((entry) =>
      entry.contractorId === balance.advance.contractorId && entry.outstandingPaise > 0);
    setActiveAdvanceId(balance.advance.id ?? null);
    setAllocationWorkId(matchingWork ? String(matchingWork.id) : "");
    setAllocationAmount("");
    setAllocationSubmissionId(createSubmissionId());
    setError("");
  };

  const submitAllocation = async (event: FormEvent<HTMLFormElement>, balance: AdvanceBalance) => {
    event.preventDefault();
    const amountPaise = parseRupeesToPaise(allocationAmount);
    const workRecordId = Number(allocationWorkId);
    if (!amountPaise || !Number.isSafeInteger(workRecordId) || workRecordId <= 0 || balance.advance.id === undefined) {
      setError("Choose an outstanding work day and enter a positive allocation amount.");
      return;
    }
    const selectedWork = entries.find(({ id }) => id === workRecordId);
    if (!selectedWork) {
      setError("That work record could not be found. Refresh the page and try again.");
      return;
    }
    if (!confirmFinancialChange(preferences.language,
      `${text.allocateAdvance}: ${formatPaise(amountPaise)}\n${text.contractor}: ${balance.contractorName}\n${text.workDate}: ${selectedWork.date}`)) return;
    setSaving(true);
    try {
      await allocateAdvance(balance.advance.id, workRecordId, amountPaise, allocationSubmissionId);
      setActiveAdvanceId(null);
      setAllocationSubmissionId(createSubmissionId());
      setNotice("Advance applied to the selected wage. It is now counted as received, once.");
      await load();
    } catch (cause) {
      console.error("Could not allocate advance.", cause);
      setError(cause instanceof Error ? cause.message : "The advance could not be allocated.");
    } finally {
      setSaving(false);
    }
  };

  const copyNotice = (message: string) => setNotice(message);

  return <section className="page-section">
    <div className="section-intro">
      <span className="section-icon guardian-section-icon" aria-hidden="true"><ShieldCheck size={24} /></span>
      <div><h2>{text.guardianTitle}</h2><p>{text.guardianIntro}</p></div>
    </div>

    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-notice" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></p>}
    <div className="guardian-summary panel">
      <div><span className="summary-label">{text.outstanding.toLocaleUpperCase()}</span><strong>{formatPaise(totalOutstanding)}</strong><span>{balances.length} {preferences.language === "hi" ? "ठेकेदार" : preferences.language === "te" ? "కాంట్రాక్టర్లు" : balances.length === 1 ? "contractor" : "contractors"}</span></div>
      <div className="overdue-summary"><span className="summary-label">{text.overdue.toLocaleUpperCase()}</span><strong>{formatPaise(overdueTotal)}</strong><span>{overdue.length ? `${overdue.length} ${text.overdue.toLocaleLowerCase()}` : text.overdueHint}</span></div>
    </div>

    <section className="panel guardian-detail" aria-labelledby="upcoming-due-title">
      <div className="subsection-title"><div><h3 id="upcoming-due-title">{text.upcomingDue}</h3><p>{text.upcomingHint}</p></div><CalendarClock size={20} aria-hidden="true" /></div>
      {!loaded ? <p className="loading-state" role="status">{text.loading}</p> : upcomingDue.length === 0
        ? <p className="passport-empty">{text.noUpcomingDue}</p>
        : <ul className="due-date-list">{upcomingDue.map((entry) => <li key={entry.id}>
          <span><strong>{entry.employer}</strong><small>{entry.job} · {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(`${entry.date}T00:00:00`))}</small></span>
          <span className="due-date-value"><strong>{entry.dueDate === today ? text.dueToday : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${entry.dueDate}T00:00:00`))}</strong><small>{formatPaise(entry.outstandingPaise)}</small></span>
        </li>)}</ul>}
    </section>

    <section className="panel guardian-detail" aria-labelledby="payment-history-title">
      <div className="subsection-title"><div><h3 id="payment-history-title">{text.paymentHistory}</h3><p>{text.paymentHistoryHint}</p></div></div>
      {!loaded ? <p className="loading-state" role="status">{text.loading}</p> : history.length === 0
        ? <p className="passport-empty">{text.noPaymentHistory}</p>
        : <div className="ledger-history-list">{history.map((item) => {
          const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" })
            .format(new Date(`${item.date}T00:00:00`));
          return <article className="ledger-history-item" key={item.id}>
            <div className="ledger-history-heading">
              <span><strong>{item.contractorName}</strong><small>{item.kind === "payment" ? text.paymentKind : text.advanceKind} · {date}</small></span>
              <strong>{formatPaise(item.amountPaise)}</strong>
            </div>
            {item.kind === "advance" && <p className="ledger-history-meta">
              {text.amountApplied}: {formatPaise(item.appliedPaise)} · {text.unallocated}: {formatPaise(item.unallocatedPaise)}
            </p>}
            {item.workRecords.length > 0 && <ul className="ledger-history-records">{item.workRecords.map((record) =>
              <li key={`${item.id}-${record.workRecordId}`}>
                {record.workCategory} · {record.workDate} — {formatPaise(record.amountPaise)}
              </li>
            )}</ul>}
          </article>;
        })}</div>}
    </section>

    {!loaded ? <div className="panel empty-state" role="status"><p>Loading your wage records…</p></div> : balances.length === 0 ? (
      <div className="panel empty-state"><span className="empty-icon"><CheckCircle2 size={26} aria-hidden="true" /></span><h3>{text.noOutstanding}</h3><p>{text.noOutstandingHint}</p></div>
    ) : <>
      {overdue.length > 0 && <section className="panel guardian-detail" aria-labelledby="overdue-title">
        <div className="subsection-title"><div><h3 id="overdue-title">{text.overdue}</h3><p>{text.overdueHint}</p></div><span className="overdue-chip">{formatPaise(overdueTotal)}</span></div>
        <div className="contractor-list">{overdue.map((contractor) => <Reminder key={contractor.contractorId} contractor={contractor} onCopied={copyNotice} language={preferences.language} />)}</div>
      </section>}
      <section className="panel guardian-detail" aria-labelledby="outstanding-title">
        <div className="subsection-title"><div><h3 id="outstanding-title">{text.outstanding}</h3><p>{text.outstandingHint}</p></div><CalendarClock size={20} aria-hidden="true" /></div>
        <div className="contractor-list">{balances.map((contractor) => <Reminder key={contractor.contractorId} contractor={contractor} onCopied={copyNotice} language={preferences.language} />)}</div>
      </section>
    </>}

    <section className="panel guardian-detail" aria-labelledby="advances-title">
      <div className="subsection-title"><div><h3 id="advances-title">{text.advancesTitle}</h3><p>{text.advancesIntro}</p></div></div>
      <form className="advance-form form-grid" onSubmit={(event) => void submitAdvance(event)}>
        <label>{text.contractor}<input value={advanceForm.contractorName} onChange={(event) => setAdvanceForm((value) => ({ ...value, contractorName: event.target.value }))} required /></label>
        <label>{text.advanceAmount}<input type="number" inputMode="decimal" min="0.01" step="0.01" value={advanceForm.amount} onChange={(event) => setAdvanceForm((value) => ({ ...value, amount: event.target.value }))} required /></label>
        <label>{text.advanceDate}<input type="date" value={advanceForm.date} onChange={(event) => setAdvanceForm((value) => ({ ...value, date: event.target.value }))} required /></label>
        <button className="button button-primary" type="submit" disabled={saving}><Plus size={17} aria-hidden="true" />{saving ? "Saving…" : text.saveAdvance}</button>
      </form>

      {advances.length === 0 ? <p className="passport-empty">{text.noAdvances}</p> : <div className="contractor-list">
        {advances.map((balance) => {
          const eligibleWork: WorkEntry[] = entries.filter((entry) =>
            entry.contractorId === balance.advance.contractorId && entry.outstandingPaise > 0);
          return <article className="contractor-balance advance-balance" key={balance.advance.id}>
            <div className="contractor-heading"><span className="contractor-avatar" aria-hidden="true">{balance.contractorName.charAt(0).toUpperCase()}</span>
              <div className="contractor-name"><h4>{balance.contractorName}</h4><span>{text.advanceDate}: {balance.advance.receivedDate}</span></div>
              <strong className="balance-amount">{formatPaise(balance.advance.amountPaise)}</strong></div>
            <div className="history-card-meta"><span>{text.applied}: {formatPaise(balance.appliedPaise)}</span><strong>{text.unallocated}: {formatPaise(balance.unallocatedPaise)}</strong></div>
            {balance.unallocatedPaise > 0 && eligibleWork.length > 0 && <>
              <button className="button button-outline" type="button" onClick={() => startAllocation(balance)}>{text.allocateAdvance}</button>
              {activeAdvanceId === balance.advance.id && <form className="payment-form panel" onSubmit={(event) => void submitAllocation(event, balance)}>
                <label>{text.workDate}<select value={allocationWorkId} onChange={(event) => setAllocationWorkId(event.target.value)} required>
                  {eligibleWork.map((entry) => <option key={entry.id} value={entry.id}>{entry.job} · {entry.date} · {formatPaise(entry.outstandingPaise)} outstanding</option>)}
                </select></label>
                <label>{text.paymentAmount}<input type="number" inputMode="decimal" min="0.01" step="0.01" max={(balance.unallocatedPaise / 100).toFixed(2)} value={allocationAmount} onChange={(event) => setAllocationAmount(event.target.value)} required /></label>
                <div className="form-actions"><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : text.allocateAdvance}</button><button className="button button-outline" type="button" onClick={() => setActiveAdvanceId(null)}>{text.cancel}</button></div>
              </form>}
            </>}
          </article>;
        })}
      </div>}
    </section>

    <p className="privacy-note"><BellRing size={17} aria-hidden="true" /> {text.noMessages}</p>
  </section>;
}
