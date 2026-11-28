import { useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, CalendarDays, Download, Fingerprint, IndianRupee, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { countWorkDays, formatPaise, totalEarned } from "../financial/wages";
import { usePreferences } from "../hooks/usePreferences";
import { getWorkEntries } from "../services/workEntries";
import { buildPassportCsv, buildPassportJson, filterPassportEntries } from "../services/passportExport";
import { pageText } from "../translations/pages";
import type { WorkEntry } from "../types/work";

type EmployerTimeline = { employer: string; firstDate: string; lastDate: string; days: number; earningsPaise: number; workTypes: string[] };

export function PassportPage() {
  const { preferences } = usePreferences();
  const text = pageText[preferences.language];
  const locale = preferences.language === "hi" ? "hi-IN" : preferences.language === "te" ? "te-IN" : "en-IN";
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [error, setError] = useState("");
  const [exportNotice, setExportNotice] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getWorkEntries().then((items) => {
      if (active) setEntries(items);
    }).catch((cause: unknown) => {
      console.error("Could not load work passport data.", cause);
      if (active) setError("Your work records could not be loaded from this device. Refresh to try again.");
    }).finally(() => {
      if (active) setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  const validRange = !fromDate || !toDate || fromDate <= toDate;
  const filteredEntries = useMemo(
    () => filterPassportEntries(entries, fromDate, toDate),
    [entries, fromDate, toDate]
  );

  const timeline = useMemo(() => {
    const grouped = new Map<string, WorkEntry[]>();
    for (const entry of filteredEntries) {
      const employerEntries = grouped.get(entry.employer) ?? [];
      employerEntries.push(entry);
      grouped.set(entry.employer, employerEntries);
    }
    return Array.from(grouped, ([employer, records]): EmployerTimeline => {
      const dates = records.map((entry) => entry.date).sort();
      return {
        employer,
        firstDate: dates[0],
        lastDate: dates[dates.length - 1],
        days: new Set(dates).size,
        earningsPaise: records.reduce((sum, entry) => sum + entry.dailyWagePaise, 0),
        workTypes: Array.from(new Set(records.map((entry) => entry.job)))
      };
    }).sort((a, b) => b.lastDate.localeCompare(a.lastDate));
  }, [filteredEntries]);

  const skills = useMemo(() => Array.from(new Set(filteredEntries.flatMap((entry) => entry.skills ?? []).filter(Boolean))), [filteredEntries]);
  const initials = preferences.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("");

  const exportPassport = (format: "csv" | "json") => {
    if (!validRange) {
      setError(text.invalidRange);
      return;
    }
    try {
      const contents = format === "csv" ? buildPassportCsv(filteredEntries) : buildPassportJson(filteredEntries);
      const blob = new Blob([contents], { type: format === "csv" ? "text/csv;charset=utf-8" : "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `mazdoormate-work-passport-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice(`${text.exportComplete} ${filteredEntries.length} ${text.records}.`);
      setError("");
    } catch (cause) {
      console.error("Could not export Digital Work Passport records.", cause);
      setError(text.exportFailedPassport);
      setExportNotice("");
    }
  };

  const clearDateRange = () => {
    setFromDate("");
    setToDate("");
    setError("");
    setExportNotice("");
  };

  return <section className="page-section">
    <div className="section-intro"><span className="section-icon" aria-hidden="true"><Fingerprint size={24} /></span><div><h2>{text.passportTitle}</h2><p>{text.passportIntro}</p></div></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {exportNotice && <p className="form-notice" role="status">{exportNotice}</p>}
    <section className="panel passport-filter-panel" aria-label={text.passportRangeHint}>
      <p>{text.passportRangeHint}</p>
      <div className="passport-filter-controls">
        <label htmlFor="passport-from">{text.passportFrom}<input id="passport-from" type="date" value={fromDate} max={toDate || undefined} onChange={(event) => { setFromDate(event.target.value); setError(""); setExportNotice(""); }} /></label>
        <label htmlFor="passport-to">{text.passportTo}<input id="passport-to" type="date" value={toDate} min={fromDate || undefined} onChange={(event) => { setToDate(event.target.value); setError(""); setExportNotice(""); }} /></label>
        <button className="button button-outline" type="button" onClick={clearDateRange} disabled={!fromDate && !toDate}>{text.clearRange}</button>
      </div>
      {!validRange && <p className="form-error" role="alert">{text.invalidRange}</p>}
      <div className="passport-export-actions">
        <button className="button button-outline" type="button" onClick={() => exportPassport("csv")} disabled={!loaded || !validRange}>
          <Download size={17} aria-hidden="true" />{text.exportCsv}
        </button>
        <button className="button button-outline" type="button" onClick={() => exportPassport("json")} disabled={!loaded || !validRange}>
          <Download size={17} aria-hidden="true" />{text.exportJson}
        </button>
      </div>
    </section>
    <article className="passport-card">
      <div className="passport-top">
        <span className="avatar passport-avatar" aria-hidden="true">{initials || <Fingerprint size={22} />}</span>
        <div><span className="self-reported-label"><ShieldCheck size={16} aria-hidden="true" />{text.selfReported}</span><h3>{preferences.name || text.passportTitle}</h3><span className="passport-place">{text.privateDevice}</span></div>
      </div>
      <div className="passport-stats">
        <div><CalendarDays size={19} aria-hidden="true" /><strong>{loaded ? countWorkDays(filteredEntries) : "—"}</strong><span>{text.daysRecorded}</span></div>
        <div><BriefcaseBusiness size={19} aria-hidden="true" /><strong>{loaded ? timeline.length : "—"}</strong><span>{text.contractorsRecorded}</span></div>
        <div><Fingerprint size={19} aria-hidden="true" /><strong>{loaded ? skills.length : "—"}</strong><span>{text.skillsRecorded}</span></div>
        <div><IndianRupee size={19} aria-hidden="true" /><strong>{loaded ? formatPaise(totalEarned(filteredEntries)) : "—"}</strong><span>{text.totalEarnings}</span></div>
      </div>
      <div className="skill-block"><span>{text.skillHeading}</span>{skills.length ? <div className="skill-tags">{skills.map((skill) => <span key={skill}>{skill}</span>)}</div> : <p className="passport-empty">{text.noSkills}</p>}</div>
      <p className="passport-foot"><ShieldCheck size={15} aria-hidden="true" /> {text.privateNotice}</p>
    </article>

    <section className="panel timeline-panel" aria-labelledby="timeline-heading">
      <div className="subsection-title"><div><h3 id="timeline-heading">{text.timeline}</h3><p>{text.timelineIntro}</p></div></div>
      {!loaded ? <p className="loading-state" role="status">{text.loading}</p> : timeline.length === 0 ? <div className="empty-state compact-empty"><span className="empty-icon"><BriefcaseBusiness size={23} aria-hidden="true" /></span><h3>{entries.length && (fromDate || toDate) ? text.noFilteredRecords : text.timelineEmpty}</h3><p>{entries.length && (fromDate || toDate) ? text.filterHint : text.timelineEmptyHint}</p><Link className="button button-outline" to="/work">{text.addHistory}</Link></div> : <ol className="employment-timeline">
        {timeline.map((item) => <li key={item.employer}>
          <span className="timeline-marker" aria-hidden="true" />
          <div className="timeline-entry"><strong>{item.employer}</strong><span>{item.workTypes.join(" · ")}</span><small>{new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${item.firstDate}T00:00:00`))} – {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${item.lastDate}T00:00:00`))}</small><b>{item.days} {item.days === 1 ? text.workDay : text.workDays} · {formatPaise(item.earningsPaise)}</b></div>
        </li>)}
      </ol>}
    </section>
  </section>;
}
