import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  RefreshCw,
  Search,
  X
} from "lucide-react";
import { formatNumber, formatTier, getDemonYouTubeSearchUrl } from "../demonUtils.js";
import { SHEET_API_URL } from "../config.js";
import { requestJson } from "../api.js";
import { buildProgressTimeline, formatProgressHistoryDate, progressCategoryLabel } from "../progressHistoryUtils.js";
import { useProgressHistory } from "../useProgressHistory.js";
import { DeviceLabel } from "./DeviceLabel.jsx";

const SKILLSET_COLORS = [
  "#1495df",
  "#7d3fe1",
  "#ff4168",
  "#ffc148",
  "#2ce5a7",
  "#ff7a1a",
  "#33d7ff",
  "#b55cff",
  "#7dd957",
  "#ff5ea8",
  "#8ea7ff",
  "#f5d76e"
];

function TrackedLevelHistory({ levelId }) {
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

  return (
    <ol className="modal-tracker-history" tabIndex={0} aria-label="Recorded Progress Tracker updates">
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
  hasPrev,
  hasNext,
  isCommunityRequested = false
}) {
  const songLabel = demon.song?.name
    ? [demon.song.artist, demon.song.name].filter(Boolean).join(" — ")
    : "Unknown";
  const thumbnailSrc = demon.id
    ? `https://levelthumbs.prevter.me/thumbnail/${demon.id}`
    : "";
  const youtubeSearchUrl = getDemonYouTubeSearchUrl(demon);
  const cleanPlacement = String(demon.placement || "").trim() || "Unplaced";
  const cleanDifficulty = demon.difficulty || "Unknown";
  const titleLength = String(demon.name || "").length;
  const titleSizeClass = titleLength > 22 ? "very-long-title" : titleLength > 10 ? "long-title" : "";
  const noteText = demon.notes || "No note added yet.";
  const [skillsetDistribution, setSkillsetDistribution] = useState(
    Array.isArray(demon.skillsetDistribution) ? demon.skillsetDistribution : []
  );
  const [distributionLoading, setDistributionLoading] = useState(false);

  const distribution = useMemo(() => {
    const topSkillsets = skillsetDistribution
      .map(item => ({
        ...item,
        count: Number(item.count || 0)
      }))
      .filter(item => item.name && item.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const visibleTotal = topSkillsets.reduce((sum, item) => sum + item.count, 0);

    return topSkillsets.map((item, index) => ({
      ...item,
      percentage: visibleTotal ? Math.round((item.count / visibleTotal) * 1000) / 10 : 0,
      color: SKILLSET_COLORS[index % SKILLSET_COLORS.length]
    }));
  }, [skillsetDistribution]);

  const donutBackground = useMemo(() => {
    if (distribution.length === 0) {
      return "conic-gradient(rgba(255,255,255,0.1) 0 100%)";
    }

    let start = 0;
    const stops = distribution.map(item => {
      const end = Math.min(100, start + item.percentage);
      const segment = `${item.color} ${start}% ${end}%`;
      start = end;
      return segment;
    });

    if (start < 100) {
      stops.push(`rgba(255,255,255,0.08) ${start}% 100%`);
    }

    return `conic-gradient(${stops.join(", ")})`;
  }, [distribution]);

  useEffect(() => {
    setSkillsetDistribution(Array.isArray(demon.skillsetDistribution) ? demon.skillsetDistribution : []);

    if (!SHEET_API_URL || !demon.id) return;

    let cancelled = false;
    async function loadSkillsetDistribution() {
      setDistributionLoading(true);

      try {
        const separator = SHEET_API_URL.includes("?") ? "&" : "?";
        const data = await requestJson(
          `${SHEET_API_URL}${separator}view=skillsets&levelId=${encodeURIComponent(demon.id)}`
        );

        if (!cancelled && Array.isArray(data.skillsetDistribution)) {
          setSkillsetDistribution(data.skillsetDistribution);
        }
      } catch {
        if (!cancelled) setSkillsetDistribution([]);
      } finally {
        if (!cancelled) setDistributionLoading(false);
      }
    }

    loadSkillsetDistribution();
    return () => {
      cancelled = true;
    };
  }, [demon.id, demon.skillsetDistribution]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <article className="modal demon-detail-modal" onMouseDown={e => e.stopPropagation()}>
        <button className="close" onClick={onClose} type="button" aria-label="Close details">
          <X size={20} />
        </button>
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
            <h2 className={titleSizeClass}>{demon.name}</h2>
            <p className="creator">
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

            <section className="modal-info-card description-card">
              <h3><FileText size={22} /> Description</h3>
              <p className="memory-text">{noteText}</p>
            </section>

            <aside className="modal-side-stack">
              <section className="modal-info-card distribution-card">
                <h3><BarChart3 size={22} /> Skillset distribution</h3>
                <div className="distribution-content">
                  <div className="distribution-donut" style={{ background: donutBackground }} aria-hidden="true" />
                  {distribution.length > 0 ? (
                    <div className="distribution-legend">
                      {distribution.map(item => (
                        <span key={item.name} className="distribution-item" title={item.description || ""}>
                          <i style={{ backgroundColor: item.color }} />
                          <strong>{item.percentage}%</strong>
                          {item.name}
                          <small>{item.count} votes</small>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="distribution-empty">
                      {distributionLoading ? "Loading GDDL skillsets..." : "No GDDL skillset votes found yet."}
                    </p>
                  )}
                </div>
              </section>

              <section className="modal-info-card history-card">
                <h3><Clock3 size={22} /> Level history</h3>
                {demon.wasTracked && demon.id ? (
                  <TrackedLevelHistory key={demon.id} levelId={demon.id} />
                ) : (
                  <div className="history-mini-list">
                    <span><b>Latest</b> Stats updated</span>
                    <span><b>{demon.date || demon.year || "Unknown"}</b> Added to list</span>
                    <span><b>{formatTier(demon.tier)}</b> Current tier</span>
                  </div>
                )}
              </section>
            </aside>

          </div>
        </div>
      </article>
    </div>
  );
}

