import React, { useLayoutEffect, useMemo, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  Info,
  RefreshCw,
  Search,
  X
} from "lucide-react";
import { formatNumber, formatTier, getDemonYouTubeSearchUrl, isInProgressDemon } from "../demonUtils.js";
import { levelContextById } from "../levelContext.js";
import { buildProgressTimeline, formatProgressHistoryDate, progressCategoryLabel } from "../progressHistoryUtils.js";
import { useProgressHistory } from "../useProgressHistory.js";
import { DeviceLabel } from "./DeviceLabel.jsx";

const INLINE_PROGRESS_LIMIT = 3;

function TrackedLevelHistory({ levelId, onViewProgress }) {
  const { entries, loading, error, retry } = useProgressHistory(levelId);
  const timeline = useMemo(() => buildProgressTimeline(entries), [entries]);

  if (loading) return <p className="modal-tracker-history-state" role="status">Loading progress history…</p>;
  if (error) return (
    <div className="modal-tracker-history-state">
      <p role="alert">{error}</p>
      <button className="close-button" type="button" onClick={retry}><RefreshCw size={15} /> Try again</button>
    </div>
  );
  if (!timeline.length) return <p className="modal-tracker-history-state">No progress updates recorded.</p>;
  if (timeline.length > INLINE_PROGRESS_LIMIT && onViewProgress) return (
    <div className="modal-tracker-history-state">
      <button className="close-button" type="button" onClick={onViewProgress}>View Progress <ChevronRight size={16} /></button>
    </div>
  );

  return (
    <ol className="modal-tracker-history" aria-label="Recorded Progress Tracker updates">
      {timeline.map((entry, index) => {
        const progress = entry.progressDelta
          ? `${entry.previousProgressPercent}% → ${entry.progressPercent}%`
          : `${entry.progressPercent}%`;
        const status = entry.previousProgressCategory && entry.previousProgressCategory !== entry.progressCategory
          ? `${progressCategoryLabel(entry.previousProgressCategory)} → ${entry.categoryLabel}`
          : entry.categoryLabel;
        const attemptChange = entry.attemptDelta
          ? ` (${entry.attemptDelta > 0 ? "+" : ""}${formatNumber(entry.attemptDelta)})`
          : "";

        return (
          <li key={`${entry.recordedAt}-${entry.event}-${index}`}>
            <div><time dateTime={entry.recordedAt || undefined}>{formatProgressHistoryDate(entry.recordedAt)}</time><strong>{entry.label}</strong></div>
            <div><b>{progress}</b><span>{formatNumber(entry.attempts)} attempts{attemptChange}</span></div>
            {entry.attemptBreakdownLabel && <small className="attempt-breakdown">{entry.attemptBreakdownLabel}</small>}
            {entry.event !== "COMPLETED" || status !== "Completed" ? <small>{status}</small> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function DemonModal({
  demon,
  backLabel = "Back to Demon List",
  onClose,
  onPrev,
  onNext,
  onViewProgress,
  hasPrev,
  hasNext,
  isCommunityRequested = false,
  showLevelContext = false
}) {
  const songLabel = demon.song?.name
    ? [demon.song.artist, demon.song.name].filter(Boolean).join(" — ")
    : "Unknown";
  const thumbnailSrc = demon.id
    ? `https://levelthumbs.prevter.me/thumbnail/${demon.id}`
    : "";
  const levelContext = showLevelContext && Object.hasOwn(levelContextById, demon.id) ? levelContextById[demon.id] : null;
  const youtubeSearchUrl = getDemonYouTubeSearchUrl(demon);
  const cleanPlacement = String(demon.placement || "").trim() || "Unplaced";
  const cleanDifficulty = demon.difficulty || "Unknown";
  const contextDialogRef = useRef(null);
  const titleRef = useRef(null);
  const creatorRef = useRef(null);

  useLayoutEffect(() => {
    const title = titleRef.current;
    const creator = creatorRef.current;
    let active = true;

    function fitTitle() {
      title.style.fontSize = "";
      const availableWidth = title.getBoundingClientRect().width;
      if (!availableWidth) return;

      const text = document.createRange();
      text.selectNodeContents(title);
      title.classList.add("measure-title");
      if (text.getBoundingClientRect().width > availableWidth) {
        const minimumSize = parseFloat(getComputedStyle(creator).fontSize);
        let smallest = Math.floor(minimumSize);
        let largest = Math.ceil(parseFloat(getComputedStyle(title).fontSize));

        // Find the largest whole-pixel size that fits the full title.
        while (largest - smallest > 1) {
          const candidate = Math.floor((smallest + largest) / 2);
          title.style.fontSize = candidate + "px";
          if (text.getBoundingClientRect().width <= availableWidth) smallest = candidate;
          else largest = candidate;
        }
        title.style.fontSize = Math.max(minimumSize, smallest) + "px";
      }
      title.classList.remove("measure-title");
    }

    fitTitle();
    window.addEventListener("resize", fitTitle);
    document.fonts?.ready.then(() => {
      if (active) fitTitle();
    });
    return () => {
      active = false;
      window.removeEventListener("resize", fitTitle);
    };
  }, [demon.name]);
  return (
    <div className="modal-backdrop demon-detail-backdrop" onMouseDown={onClose}>
      <article className="modal demon-detail-modal" onMouseDown={e => e.stopPropagation()}>
        <button className="close" onClick={onClose} type="button" aria-label="Close details">
          <X size={20} />
        </button>
        {levelContext && (
          <>
            <button type="button" className="level-context-trigger" aria-haspopup="dialog"
              onClick={() => contextDialogRef.current.showModal()}>
              <Info size={16} aria-hidden="true" /> About this level
            </button>
            <dialog ref={contextDialogRef} className="level-context-dialog" aria-label="About this level"
              onKeyDown={event => event.stopPropagation()}>
              <h3>About this level</h3>
              <p>{levelContext.description}</p>
              <form method="dialog"><button className="close-button" type="submit">Close</button></form>
            </dialog>
          </>
        )}
        <div className="modal-page-nav">
          <button className="modal-back-link" onClick={onClose} type="button">
            <ChevronLeft size={18} />
            {backLabel}
          </button>
        </div>

        <div className="modal-nav">
          {hasPrev && (
            <button className="nav-button left" onClick={onPrev} type="button" aria-label="Previous demon">
              <ChevronLeft size={30} />
            </button>
          )}
          {hasNext && (
            <button className="nav-button right" onClick={onNext} type="button" aria-label="Next demon">
              <ChevronRight size={30} />
            </button>
          )}
        </div>

        <div className="modal-hero-layout">
          <section className="modal-identity">
            <span className="modal-placement-pill">{cleanPlacement}</span>
            <h2 ref={titleRef}>{demon.name}</h2>
            <p ref={creatorRef} className="creator">
              by {demon.creator || "Unknown creator"}
            </p>

            <div className="modal-quick-tags">
              <span className={`difficulty ${String(cleanDifficulty).toLowerCase().includes("extreme") ? "extreme" : ""}`}>
                {cleanDifficulty}
              </span>
              <span className="modal-tier">Tier {formatTier(demon.tier)}{demon.twoPlayerMode === "solo" ? " · Solo" : demon.twoPlayerMode === "two-player" ? " · 2 players" : ""}</span>
              {isCommunityRequested && <span className="community-requested-badge">Community Requested</span>}
            </div>

            <div className="modal-action-row">
              <a
                className="external-link modal-action youtube-action"
                href={youtubeSearchUrl}
                target="_blank"
                rel="noreferrer"
              >
                <Search size={18} />
                Search up on YouTube
              </a>
            </div>

            {levelContext && (
              <section className="level-context-inline" aria-label="About this level">
                <h3><Info size={17} aria-hidden="true" /> About this level</h3>
                <p>{levelContext.description}</p>
              </section>
            )}
          </section>

          <div className="modal-cover">
            <img
              src={thumbnailSrc}
              alt={demon.name}
              onError={e => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div className="modal-cover-shade" />
          </div>
        </div>

        <div className="modal-content">
          <div className="modal-detail-layout">
            <section className="modal-info-card overview-card">
              <h3><Clock3 size={22} /> Overview</h3>
              <div className="overview-list">
                <div><span>Level ID</span><strong>{demon.id}</strong></div>
                <div><span>Creator(s)</span><strong>{demon.creator || "Unknown"}</strong></div>
                <div><span>Difficulty</span><strong className="overview-danger">{cleanDifficulty}</strong></div>
                <div><span>Tier</span><strong>{formatTier(demon.tier)}</strong></div>
                {Number.isFinite(demon.enjoyment) && (
                  <div><span>Enjoyment</span><strong>{formatNumber(demon.enjoyment)} / 10</strong></div>
                )}
                {demon.device && <div><span>Device</span><strong><DeviceLabel device={demon.device} iconSize={17} /></strong></div>}
                {demon.twoPlayerMode !== "standard" && demon.soloTier > 0 && demon.twoPlayerTier > 0 && (
                  <>
                    <div><span>Solo tier</span><strong>{formatTier(demon.soloTier)}{demon.twoPlayerMode === "solo" ? " · Your mode" : ""}</strong></div>
                    <div><span>2-player tier</span><strong>{formatTier(demon.twoPlayerTier)}{demon.twoPlayerMode === "two-player" ? " · Your mode" : ""}</strong></div>
                  </>
                )}
                <div><span>Attempts (Total)</span><strong>{formatNumber(demon.attempts)}</strong></div>
                <div><span>Date</span><strong>{demon.date || demon.year || "Unknown"}</strong></div>
                <div><span>Song</span><strong className="overview-song">{songLabel}</strong></div>
              </div>
            </section>

            {!isInProgressDemon(demon) && (
              <section className="modal-info-card history-card">
                <h3><Clock3 size={22} /> Level history</h3>
                {demon.wasTracked && demon.id ? (
                  <TrackedLevelHistory key={demon.id} levelId={demon.id} onViewProgress={onViewProgress} />
                ) : (
                  <div className="history-mini-list">
                    <span><b>Latest</b> Stats updated</span>
                    <span><b>{demon.date || demon.year || "Unknown"}</b> Added to list</span>
                    <span><b>{formatTier(demon.tier)}</b> Current tier</span>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}

