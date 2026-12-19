import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Clock3, Info, X } from "lucide-react";
import { DeviceLabel } from "./DeviceLabel.jsx";
import { DemonSheetView } from "./DemonSheetView.jsx";
import { difficultyClass, formatDemonDuration, formatNumber, formatTier, isInProgressDemon, placementTrend } from "../demonUtils.js";
import { DemonListFilters, MobileDemonListToolbar } from "./DemonListFilters.jsx";
import { parseSharedFilters } from "../sharedUrlUtils.js";

function displayPlacement(value) {
  return String(value || "").trim() || "Unplaced";
}
export function DemonListContent({
  setSelected,
  query,
  setQuery,
  device,
  setDevice,
  difficulty,
  setDifficulty,
  difficulties,
  segment,
  setSegment,
  yearView,
  setYearView,
  durationSort,
  setDurationSort,
  levelIdSort,
  setLevelIdSort,
  tierFilter = "",
  setTierFilter = () => {},
  viewMode,
  setViewMode,
  preferredViewMode = viewMode,
  showViewSelector = false,
  mobileLayout = false,
  filtered,
  totalCount = filtered.length,
  archiveTotal = totalCount,
  hasMoreDemons,
  onLoadMore,
  apiLatestDemon,
  latestLoading = false,
  onLatestDemonClick,
  demonListError,
  onRetryDemonList,
  progressTrackerView = false,
  futureListIds = [],
  communityRequestedIds = new Set()
}) {
  const [showProgressInfo, setShowProgressInfo] = useState(false);
  const progressInfoRef = useRef(null);
  const progressInfoButtonRef = useRef(null);
  const progressInfoPopoverRef = useRef(null);
  const [progressInfoPosition, setProgressInfoPosition] = useState({ top: 0, left: 0 });
  const isProgressView = progressTrackerView || yearView === "progress";
  const isFutureView = yearView === "future";
  const futureIds = new Set(futureListIds.map(id => String(id)));
  const requestedIds = communityRequestedIds instanceof Set
    ? communityRequestedIds
    : new Set(Array.from(communityRequestedIds || []).map(String));
  const progressInfoText = 'Demons I have progress on. This view will one day be made clearer with types of progresses like "Planned", "Dropped" & "On Hold"';
  useEffect(() => {
    if (!showProgressInfo) return;

    function handleOutsideClick(event) {
      const clickedTrigger = progressInfoRef.current?.contains(event.target);
      const clickedPopover = progressInfoPopoverRef.current?.contains(event.target);
      if (!clickedTrigger && !clickedPopover) {
        setShowProgressInfo(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") setShowProgressInfo(false);
    }

    function updatePosition() {
      const rect = progressInfoButtonRef.current?.getBoundingClientRect();
      if (!rect) return;

      const popoverWidth = Math.min(320, window.innerWidth - 32);
      const halfWidth = popoverWidth / 2;
      setProgressInfoPosition({
        top: rect.bottom + 10,
        left: Math.max(16 + halfWidth, Math.min(rect.left + rect.width / 2, window.innerWidth - 16 - halfWidth))
      });
    }

    updatePosition();
    document.addEventListener("pointerdown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [showProgressInfo]);

  const filterSetters = {
    query: setQuery,
    device: setDevice,
    difficulty: setDifficulty,
    segment: setSegment,
    yearView: setYearView,
    durationSort: setDurationSort,
    levelIdSort: setLevelIdSort,
    tierFilter: setTierFilter
  };

  function updateFilter(field, value) {
    filterSetters[field](value);
  }

  function resetFilters() {
    const defaults = parseSharedFilters("");
    Object.keys(filterSetters).forEach(field => updateFilter(field, defaults[field]));
  }

  function handleOpenKey(event, demon) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    setSelected(demon);
  }

  function placementTrendClass(demon) {
    if (isProgressView || isFutureView || demon.historicalPlacement) return "";

    const trend = placementTrend(demon.placement);
    return trend ? `placement-moved-${trend}` : "";
  }

  const ListFilters = mobileLayout ? MobileDemonListToolbar : DemonListFilters;

  return (
          <>
            <div className={progressTrackerView ? "desktop-list-shell progress-shell" : `demon-list-layout${viewMode === "sheet" ? " sheet-layout" : ""}`}>
            {!progressTrackerView && (
              <ListFilters
                filters={{ query, device, difficulty, segment, yearView, durationSort, levelIdSort, tierFilter }}
                viewMode={preferredViewMode}
                showViewSelector={showViewSelector && !isProgressView && !mobileLayout}
                difficulties={difficulties}
                archiveTotal={archiveTotal}
                matchingCount={totalCount}
                visibleCount={filtered.length}
                latestDemon={apiLatestDemon}
                latestLoading={latestLoading}
                onLatestDemonClick={onLatestDemonClick}
                onFilterChange={updateFilter}
                onViewChange={setViewMode}
                onReset={resetFilters}
              />
            )}

            <main className={progressTrackerView ? "panel table-panel" : "demon-list-results"}>
          {isProgressView && <div className="table-header">
            <span className="table-count">
              {filtered.length === totalCount
                ? `${totalCount} demons shown`
                : `${filtered.length} of ${totalCount} demons shown`}
              {isProgressView && (
                <span className="progress-info-wrap" ref={progressInfoRef}>
                  <button
                    ref={progressInfoButtonRef}
                    className="progress-info-button"
                    onClick={() => setShowProgressInfo(current => !current)}
                    type="button"
                    aria-label="In progress info"
                    aria-expanded={showProgressInfo}
                  >
                    <Info size={15} />
                  </button>
                  {showProgressInfo && createPortal(
                    <section
                      ref={progressInfoPopoverRef}
                      className="progress-info-popover"
                      role="status"
                      style={{ top: progressInfoPosition.top, left: progressInfoPosition.left }}
                    >
                      <button
                        className="progress-info-popover-close"
                        onClick={() => setShowProgressInfo(false)}
                        type="button"
                        aria-label="Close"
                      >
                        <X size={16} />
                      </button>
                      <p>{progressInfoText}</p>
                    </section>,
                    document.body
                  )}
                </span>
              )}
            </span>
          </div>}

          {demonListError && (
            <div className="admin-error">
              {demonListError}
              {onRetryDemonList && (
                <button className="close-button" onClick={onRetryDemonList} type="button">
                  Try again
                </button>
              )}
            </div>
          )}
    
              {viewMode === "sheet" ? (
                <DemonSheetView
                  demons={filtered}
                  year={Number(yearView) || 2026}
                  onSelectDemon={setSelected}
                />
              ) : viewMode === "list" ? (
                <div className="demon-table">
                  <div className="row heading">
                    <div>#</div>
                    <div>Demon</div>
                    <div>Creator</div>
                    <div>Tier</div>
                    <div>Difficulty</div>
                    <div>Attempts</div>
                    <div>Date</div>
                  </div>
    
                  {filtered.map(demon => {
                    const isInProgress = isInProgressDemon(demon);
                    const renderAsProgress = isInProgress && isProgressView;
                    const progressPercent = Math.max(0, Math.min(100, Number(demon.progressPercent || 0)));
                    const isFuturePick = futureIds.has(String(demon.id));
                    const isCommunityRequested = requestedIds.has(String(demon.id));
                    const placementLabel = displayPlacement(isFutureView ? (demon.futurePlacement || demon.placement) : demon.placement);
                    const trendClass = placementTrendClass(demon);

                    return (
                    <div
                      className={`row demon-row ${trendClass}`}
                      key={`${demon.id}-${demon.name}`}
                      onClick={() => setSelected(demon)}
                      onKeyDown={event => handleOpenKey(event, demon)}
                      role="button"
                      tabIndex={0}
                    >
                      <div className={`placement ${demon.historicalPlacement ? "historical-placement" : ""}`}>
                        {renderAsProgress ? `${progressPercent}%` : demon.historicalPlacement ? (
                          <>
                            <strong>{demon.historicalPlacement}</strong>
                            <small>Current Placement: {displayPlacement(demon.placement)}</small>
                          </>
                        ) : placementLabel}
                      </div>
                      <div className="name-cell">
                        <span className="demon-name">{demon.name}</span>
                        <span className="mobile-meta">{demon.creator}</span>
                        {isCommunityRequested && <span className="community-requested-badge">Community Requested</span>}
                        {isProgressView && isFuturePick && <span className="future-list-badge">Future List</span>}
                      </div>
                      <div>{demon.creator}</div>
                      <div className="tier">{formatTier(demon.tier)}</div>
                      <div>
                        <span className={`difficulty ${difficultyClass(demon.difficulty)}`}>
                          {demon.difficulty}
                        </span>
                      </div>
                      <div>{formatNumber(demon.attempts)}</div>
                      <div>{demon.date || demon.year || ""}</div>
                    </div>
                    );
                  })}
                </div>
              ) : viewMode === "banner" ? (
                <div className="demon-banner-list">
                  {filtered.map(demon => {
                    const isInProgress = isInProgressDemon(demon);
                    const renderAsProgress = isInProgress && isProgressView;
                    const progressPercent = Math.max(0, Math.min(100, Number(demon.progressPercent || 0)));
                    const isFuturePick = futureIds.has(String(demon.id));
                    const isCommunityRequested = requestedIds.has(String(demon.id));
                    const placementLabel = displayPlacement(isFutureView ? (demon.futurePlacement || demon.placement) : demon.placement);
                    const trendClass = placementTrendClass(demon);
                    const durationLabel = formatDemonDuration(demon);

                    return (
                      <article
                        className={`banner-card ${renderAsProgress ? "in-progress-banner" : ""} ${trendClass}`}
                        key={`${demon.id}-${demon.name}`}
                        data-demon-id={demon.id}
                        onClick={() => setSelected(demon)}
                        onKeyDown={event => handleOpenKey(event, demon)}
                        role="button"
                        tabIndex={0}
                      >
                        <img
                          src={demon.thumbnail}
                          alt={demon.name}
                          className="banner-thumb"
                          loading="lazy"
                          decoding="async"
                          onError={e => {
                            e.currentTarget.style.display = "none";
                          }}
                        />

                        <div className="banner-shade" />

                        <div className={`banner-placement ${demon.historicalPlacement ? "historical-placement" : ""}`}>
                          {renderAsProgress ? `${progressPercent}%` : demon.historicalPlacement ? (
                            <>
                              <strong>{demon.historicalPlacement}</strong>
                              <small>Current Placement: {displayPlacement(demon.placement)}</small>
                            </>
                          ) : placementLabel}
                        </div>

                        <div className="banner-main">
                          <h3>{demon.name}</h3>
                          <p>by {demon.creator || "Unknown creator"}</p>
                          {isCommunityRequested && <span className="community-requested-badge">Community Requested</span>}
                          {isProgressView && isFuturePick && <span className="future-list-badge">Future List</span>}
                        </div>

                        {renderAsProgress ? (
                          <div className="banner-side progress-side">
                            <span className={`difficulty ${difficultyClass(demon.difficulty)}`}>
                              {demon.difficulty || "Unknown"}
                            </span>
                            <div className="banner-progress-bar">
                              <span style={{ width: `${progressPercent}%` }} />
                            </div>
                          </div>
                        ) : (
                          <div className="banner-side">
                            <DeviceLabel device={demon.device} />
                            <span>Tier {formatTier(demon.tier)}</span>
                            {durationLabel && (
                              <span className="duration-label" title="Level duration">
                                <Clock3 size={15} aria-hidden="true" />
                                {durationLabel}
                              </span>
                            )}
                            <strong className={difficultyClass(demon.difficulty)}>{demon.difficulty || "Unknown"}</strong>
                            <span>{formatNumber(demon.attempts)} {Number(demon.attempts) === 1 ? "attempt" : "attempts"}</span>
                            <span>{demon.date || demon.year || "Unknown"}</span>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="demon-grid">
                  {filtered.map(demon => {
                    const isInProgress = isInProgressDemon(demon);
                    const renderAsProgress = isInProgress && isProgressView;
                    const progressPercent = Math.max(0, Math.min(100, Number(demon.progressPercent || 0)));
                    const isFuturePick = futureIds.has(String(demon.id));
                    const isCommunityRequested = requestedIds.has(String(demon.id));
                    const placementLabel = displayPlacement(isFutureView ? (demon.futurePlacement || demon.placement) : demon.placement);
                    const trendClass = placementTrendClass(demon);
                    const durationLabel = formatDemonDuration(demon);

                    return (
                    <article
                      className={`grid-card ${renderAsProgress ? "in-progress-card" : ""} ${trendClass}`}
                      key={`${demon.id}-${demon.name}`}
                      data-demon-id={demon.id}
                      onClick={() => setSelected(demon)}
                      onKeyDown={event => handleOpenKey(event, demon)}
                      role="button"
                      tabIndex={0}
                    >
                      <img
                        src={demon.thumbnail}
                        alt={demon.name}
                        className="grid-thumb"
                        loading="lazy"
                        decoding="async"
                        onError={e => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
    
                      <div className="grid-overlay">
                        <div>
                          <h3>{demon.name}</h3>
                          <p>by {demon.creator || "Unknown creator"}</p>
                          {isCommunityRequested && <span className="community-requested-badge">Community Requested</span>}
                          {!renderAsProgress && (
                            <span className={`grid-rank-inline ${demon.historicalPlacement ? "historical-placement" : ""}`}>
                              {demon.historicalPlacement ? (
                                <>
                                  <strong>{demon.historicalPlacement}</strong>
                                  <small>Current Placement: {displayPlacement(demon.placement)}</small>
                                </>
                              ) : placementLabel}
                            </span>
                          )}
                        </div>

                        {renderAsProgress ? (
                          <>
                            {isFuturePick && <span className="future-list-badge">Future List</span>}
                            <span className={`difficulty ${difficultyClass(demon.difficulty)}`}>
                              {demon.difficulty || "Unknown"}
                            </span>
                            <div className="progress-card-meter" aria-label={`Progress ${progressPercent}%`}>
                              <span>{progressPercent}%</span>
                              {progressPercent === 67 && <small>(shut up)</small>}
                            </div>
                            <div className="progress-bar"><span style={{ width: `${progressPercent}%` }} /></div>
                          </>
                        ) : (
                          <div className="grid-meta">
                            <span className="grid-chip tier-chip">Tier {formatTier(demon.tier)}</span>
                            {durationLabel && (
                              <span className="grid-chip duration-chip" title="Level duration">
                                <Clock3 size={15} aria-hidden="true" />
                                {durationLabel}
                              </span>
                            )}
                            <span className={`grid-chip difficulty-chip ${difficultyClass(demon.difficulty)}`}>
                              {demon.difficulty || "Unknown"}
                            </span>
                            <span className="grid-chip">{demon.date || demon.year || "Unknown"}</span>
                          </div>
                        )}
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
              {hasMoreDemons && (
                <div className="load-more-row">
                  <button className="login-button load-more-button" onClick={onLoadMore} type="button">
                    Load more demons
                  </button>
                </div>
              )}
            </main>
            </div>
          </>
  );
} 
