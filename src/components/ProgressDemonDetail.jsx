import React, { useEffect, useMemo, useRef } from "react";
import { ChevronDown, History, RefreshCw, X } from "lucide-react";
import { formatNumber } from "../demonUtils.js";
import { buildProgressTimeline, formatProgressHistoryDate, progressCategoryLabel } from "../progressHistoryUtils.js";
import { useProgressHistory } from "../useProgressHistory.js";
import { ProgressHistoryChart } from "./ProgressHistoryChart.jsx";

function categoryClass(value) {
  return String(value || "IN PROGRESS").toLowerCase().replaceAll(" ", "-");
}

function matchingAttemptCounts(breakdown, total) {
  if (!breakdown) return null;
  const { original, practice, copies } = breakdown;
  if (![original, practice, copies].every(count => Number.isSafeInteger(count) && count >= 0)
    || practice > original || original + copies !== total) return null;

  return [
    { key: "normal", label: "Normal", count: original - practice },
    { key: "practice", label: "Practice", count: practice },
    { key: "copies", label: "Startpos Copy", count: copies }
  ];
}

export function ProgressDemonDetail({ demon, onClose, historyOnly = false }) {
  const { entries, loading, error, retry } = useProgressHistory(demon.id, true);
  const backButton = useRef(null);
  const category = String(demon.status === "COMPLETED" ? "COMPLETED" : demon.progressCategory || "IN PROGRESS").toUpperCase();
  const currentProgress = Math.max(0, Math.min(100, Number(demon.progressPercent) || 0));

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (historyOnly) backButton.current?.focus();
  }, [historyOnly]);

  const timeline = useMemo(() => buildProgressTimeline(entries, historyOnly ? undefined : demon), [entries, demon, historyOnly]);
  const latestRecorded = timeline.find(entry => entry.event !== "CURRENT");
  const attemptCounts = matchingAttemptCounts(demon.attemptBreakdown, demon.attempts)
    ?? matchingAttemptCounts(latestRecorded?.attemptBreakdown, demon.attempts);
  const historyStatus = loading ? (
    <div className="progress-detail-loading"><span />Loading progress history…</div>
  ) : error ? (
    <div className="progress-detail-error"><p>{error}</p><button onClick={retry} type="button"><RefreshCw size={17} />Try again</button></div>
  ) : null;
  const historyTitle = (
    <>
      <History aria-hidden="true" />
      <span>Progress History</span>
      {!historyStatus && <small>{timeline.length} {timeline.length === 1 ? "update" : "updates"}</small>}
    </>
  );
  const HistoryPanel = historyOnly ? "section" : "details";
  const HistoryHeading = historyOnly ? "div" : "summary";

  return (
    <div className="progress-detail-overlay" role="dialog" aria-modal="true" aria-labelledby="progress-detail-title" onMouseDown={event => event.target === event.currentTarget && onClose?.()}>
      <article className="progress-detail-page">
        <header className="progress-detail-header">
          <button ref={backButton} className="progress-detail-back" onClick={onClose} type="button"><X size={20} /><span>{historyOnly ? "Back to Demon Card" : "Back to Progress Tracker"}</span></button>
          <div className="progress-detail-title-row">
            <div>
              <h2 id="progress-detail-title">{demon.name}</h2>
              <p>by {demon.creator}</p>
            </div>
            <span className={`progress-detail-status ${categoryClass(category)}`}>{progressCategoryLabel(category)}</span>
          </div>
        </header>

        {!historyOnly && (
          <div className="progress-detail-overview">
            <section className="progress-detail-panel" aria-labelledby="progress-chart-title">
              <div className="progress-chart-heading">
                <h3 id="progress-chart-title">Progress over time</h3>
                {category !== "DROPPED" && <span>{currentProgress}% current</span>}
              </div>
              {historyStatus || <ProgressHistoryChart timeline={timeline} />}
            </section>
            <section className="progress-detail-panel" aria-labelledby="progress-attempt-title">
              <h3 id="progress-attempt-title">Attempt Breakdown</h3>
              <p className="progress-attempt-total"><strong>{formatNumber(demon.attempts)}</strong> total attempts</p>
              {attemptCounts ? (
                <>
                  {demon.attempts > 0 && (
                    <div className="progress-attempt-bar" aria-hidden="true">
                      {attemptCounts.map(({ key, count }) => <span key={key} data-kind={key} style={{ flexGrow: count }} />)}
                    </div>
                  )}
                  <dl className="progress-attempt-counts">
                    {attemptCounts.map(({ key, label, count }) => (
                      <div key={key}>
                        <dt><span data-kind={key} aria-hidden="true" />{label}</dt>
                        <dd>{formatNumber(count)}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="progress-attempt-note">
                  {loading ? "Loading attempt breakdown…" : error ? "Attempt breakdown unavailable." : "Only the total was recorded."}
                </p>
              )}
              {demon.difficulty && <p className="progress-attempt-note">{demon.difficulty}</p>}
            </section>
          </div>
        )}

        <HistoryPanel className="progress-detail-history">
          <HistoryHeading className="progress-detail-section-title">
            {historyTitle}
            {!historyOnly && <ChevronDown className="progress-history-chevron" aria-hidden="true" />}
          </HistoryHeading>
          {historyStatus || (
            <div className="progress-history-timeline">
              {timeline.length === 0 && <p>No progress updates recorded.</p>}
              {timeline.map((entry, index) => {
                const progressChanged = entry.previousProgressPercent !== null && entry.previousProgressPercent !== entry.progressPercent;
                const categoryChanged = entry.previousProgressCategory !== null && entry.previousProgressCategory !== entry.progressCategory;
                const attemptDeltaLabel = entry.attemptDelta > 0
                  ? `+${formatNumber(entry.attemptDelta)} attempts`
                  : entry.attemptDelta < 0
                    ? `${formatNumber(entry.attemptDelta)} attempts`
                    : `${formatNumber(entry.attempts)} attempts`;

                return (
                  <article className={`progress-history-entry ${index === 0 ? "latest" : ""}`} key={`${entry.recordedAt || "current"}-${entry.event}-${index}`}>
                    <span className="progress-history-dot" aria-hidden="true" />
                    <div className="progress-history-card">
                      <div className="progress-history-main">
                        <span>{formatProgressHistoryDate(entry.recordedAt)}</span>
                        <b>{entry.label}</b>
                        <strong>{progressChanged ? `${entry.previousProgressPercent}% → ${entry.progressPercent}%` : `${entry.progressPercent}%`}</strong>
                      </div>
                      <div className="progress-history-attempts">
                        <strong>{attemptDeltaLabel}</strong>
                        <small>{formatNumber(entry.attempts)} total</small>
                        {entry.attemptBreakdownLabel && <small className="attempt-breakdown">{entry.attemptBreakdownLabel}</small>}
                      </div>
                      {(categoryChanged || entry.event === "BASELINE") && <span className={`progress-history-status ${categoryClass(entry.progressCategory)}`}>{entry.categoryLabel}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </HistoryPanel>
      </article>
    </div>
  );
}
