import React, { useLayoutEffect, useRef, useState } from "react";
import { LoaderCircle, Search, SlidersHorizontal, Smartphone } from "lucide-react";
import { DEVICE_OPTIONS } from "../deviceUtils.js";
import { formatNumber } from "../demonUtils.js";
import "./DemonListFilters.css";

const YEARS = ["2025", "2024", "2023", "2022", "2021", "2020", "2019", "2018"];
const SEGMENTS = [["all", "All"], ["main", "Main"], ["extended", "Extended"], ["legacy", "Legacy"]];
const ADVANCED = [["future", "Future List"], ["duration", "Length"], ["level-id", "Level ID"], ["tier", "Tier"]];

function LatestDemonSpinner() {
  return (
    <span className="demon-filter-latest-loading" role="status" aria-label="Loading latest demon">
      <LoaderCircle size={16} aria-hidden="true" />
    </span>
  );
}

function DemonFilterSearch({ query, onChange, compact = false }) {
  return (
    <label className={compact ? "demon-mobile-search-label" : undefined}>
      {!compact && "Search"}
      <span className="demon-filter-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label={compact ? "Search" : undefined}
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
          value={query} onChange={event => onChange(event.target.value)}
          placeholder="Search demon, creator or ID..." />
      </span>
    </label>
  );
}

function MobileFilterSheet({ onClose, triggerRef, ...props }) {
  const dialogRef = useRef(null);
  const headingRef = useRef(null);
  const gestureStart = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const heading = headingRef.current;
    const trigger = triggerRef.current;
    const { scrollX, scrollY } = window;
    const body = document.body.style;
    const previous = { position: body.position, top: body.top, left: body.left, right: body.right };

    // Keep the list visually in place while Safari moves focus to the dialog.
    Object.assign(body, { position: "fixed", top: `-${scrollY}px`, left: "0", right: "0" });
    heading.setAttribute("autofocus", "");
    dialog.showModal();
    heading.focus({ preventScroll: true });

    return () => {
      dialog.close();
      Object.assign(body, previous);
      if (window.scrollX !== scrollX || window.scrollY !== scrollY) {
        window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
      }
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [triggerRef]);

  function dismiss() {
    dialogRef.current.close();
    onClose();
  }

  return (
    <dialog
      id="demon-mobile-filters"
      ref={dialogRef}
      className="demon-mobile-filter-sheet"
      aria-labelledby="demon-filter-heading"
      onCancel={event => {
        event.preventDefault();
        dismiss();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div className="demon-mobile-filter-handle" aria-hidden="true"
        onTouchStart={event => { gestureStart.current = event.touches[0]?.clientY ?? null; }}
        onTouchEnd={event => {
          const start = gestureStart.current;
          gestureStart.current = null;
          if (start !== null && event.changedTouches[0]?.clientY - start >= 55) dismiss();
        }}
        onTouchCancel={() => { gestureStart.current = null; }}
      />
      <DemonListFilters {...props} onDone={dismiss} headingRef={headingRef} />
    </dialog>
  );
}

export function MobileDemonListToolbar(props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const triggerRef = useRef(null);
  const { filters, archiveTotal, matchingCount, latestDemon, latestLoading, onLatestDemonClick, onFilterChange } = props;
  const activeFilters = [filters.yearView, filters.device, filters.difficulty, filters.segment]
    .filter(value => value && value !== "all").length;
  const resultCount = matchingCount < archiveTotal && filters.yearView !== "future"
    ? `${formatNumber(matchingCount)} of ${formatNumber(archiveTotal)} demons`
    : `${formatNumber(matchingCount)} demons`;

  return (
    <>
      <div className="demon-mobile-toolbar">
        <div className="demon-mobile-toolbar-controls">
          <DemonFilterSearch query={filters.query} onChange={value => onFilterChange("query", value)} compact />
          <button ref={triggerRef} type="button" className="demon-mobile-filter-trigger"
            aria-label={activeFilters ? `Filters (${activeFilters} active)` : "Filters"}
            aria-haspopup="dialog" aria-expanded={filtersOpen}
            aria-controls={filtersOpen ? "demon-mobile-filters" : undefined}
            onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal size={20} aria-hidden="true" />
            {activeFilters > 0 && <span aria-hidden="true">{activeFilters}</span>}
          </button>
        </div>
        <div className="demon-mobile-toolbar-status">
          <span>{resultCount}</span>
          {latestDemon ? (
            <button className="demon-filter-latest" type="button" onClick={onLatestDemonClick}>Latest: <strong>{latestDemon}</strong></button>
          ) : latestLoading && <LatestDemonSpinner />}
        </div>
      </div>
      {filtersOpen && <MobileFilterSheet {...props} triggerRef={triggerRef} onClose={() => setFiltersOpen(false)} />}
    </>
  );
}

function MobilePreview() {
  const dialogRef = useRef(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  function showPreview() {
    dialogRef.current.showModal();
    setPreviewOpen(true);
  }

  return (
    <>
      <button type="button" className="demon-mobile-preview-button" aria-haspopup="dialog" onClick={showPreview}>
        <Smartphone size={16} aria-hidden="true" />
        Mobile preview
      </button>
      <dialog ref={dialogRef} className="demon-mobile-preview-dialog"
        aria-labelledby="demon-mobile-preview-title" onClose={() => setPreviewOpen(false)}>
        <div className="demon-mobile-preview-heading">
          <strong id="demon-mobile-preview-title">Mobile preview · 393 px</strong>
          <button type="button" onClick={() => dialogRef.current.close()}>Close</button>
        </div>
        {previewOpen && <iframe title="Mobile Demon List" src="/" />}
      </dialog>
    </>
  );
}

export function DemonListFilters({
  filters, viewMode, showViewSelector, difficulties, archiveTotal, matchingCount, visibleCount,
  latestDemon, latestLoading, onLatestDemonClick, onFilterChange, onViewChange, onReset, onDone, headingRef
}) {
  const advancedActive = ADVANCED.some(([value]) => value === filters.yearView);
  const numberOfResults = visibleCount < matchingCount
    ? `${formatNumber(visibleCount)} of ${formatNumber(matchingCount)} demons shown`
    : matchingCount < archiveTotal && filters.yearView !== "future"
      ? `${formatNumber(matchingCount)} of ${formatNumber(archiveTotal)} demons shown`
      : `${formatNumber(matchingCount)} demons shown`;

  return (
    <aside className="demon-filter-panel" aria-labelledby="demon-filter-heading">
      <div className="demon-filter-heading">
        <h2 id="demon-filter-heading" ref={headingRef} tabIndex={onDone ? -1 : undefined}>Filters</h2>
        {!onDone && <dl className="demon-filter-summary">
          <div><dt>Total Demons</dt><dd>{formatNumber(archiveTotal)}</dd></div>
          <div>
            <dt>Latest</dt>
            <dd>{latestDemon ? (
              <button type="button" className="demon-filter-latest" onClick={onLatestDemonClick}
                aria-label={`Latest: ${latestDemon}`}>{latestDemon}</button>
            ) : latestLoading ? <LatestDemonSpinner /> : "Unavailable"}</dd>
          </div>
        </dl>}
        {!onDone && (matchingCount !== archiveTotal || visibleCount !== matchingCount || filters.yearView === "future") && (
          <p className="demon-filter-result-count">{numberOfResults}</p>
        )}
      </div>

      <div className="demon-filter-fields">
        {!onDone && <DemonFilterSearch query={filters.query} onChange={value => onFilterChange("query", value)} />}

        {showViewSelector && (
          <fieldset className="demon-appearance">
            <legend>Appearance</legend>
            <div className="demon-filter-choices demon-view-choices">
              <button type="button" aria-pressed={viewMode === "banner"} onClick={() => onViewChange("banner")}>Default</button>
              <button type="button" aria-pressed={viewMode === "grid"} onClick={() => onViewChange("grid")}>Grid</button>
              <button type="button" aria-pressed={viewMode === "sheet"} disabled={filters.yearView === "future"}
                title={filters.yearView === "future" ? "Sheet is available for completed demons." : undefined}
                onClick={() => onViewChange("sheet")}>Sheet</button>
            </div>
          </fieldset>
        )}

        <label>
          Year
          <select value={advancedActive ? "" : filters.yearView} onChange={event => onFilterChange("yearView", event.target.value)}>
            {advancedActive && <option value="" disabled>Advanced filter active</option>}
            <option value="all">2026 List</option>
            {filters.yearView !== "all" && !advancedActive && !YEARS.includes(filters.yearView) && (
              <option value={filters.yearView}>{filters.yearView}</option>
            )}
            {YEARS.map(year => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label>
          Device
          <select value={filters.device} onChange={event => onFilterChange("device", event.target.value)}>
            <option value="all">All devices</option>
            {DEVICE_OPTIONS.map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
        <label>
          Difficulty
          <select value={filters.difficulty} onChange={event => onFilterChange("difficulty", event.target.value)}>
            {difficulties.map(option => <option key={option} value={option}>{option === "all" ? "All difficulties" : option}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>List section</legend>
          <div className="demon-filter-choices">
            {SEGMENTS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filters.segment === value}
                onClick={() => onFilterChange("segment", value)}>{label}</button>
            ))}
          </div>
        </fieldset>

        <details className="demon-filter-advanced" open={advancedActive || undefined}>
          <summary>Advanced filters</summary>
          <div className="demon-filter-choices">
            {ADVANCED.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filters.yearView === value}
                onClick={() => onFilterChange("yearView", filters.yearView === value ? "all" : value)}>{label}</button>
            ))}
          </div>
          {filters.yearView === "duration" && (
            <label>Sort by length
              <select value={filters.durationSort} onChange={event => onFilterChange("durationSort", event.target.value)}>
                <option value="longest">Longest to shortest</option>
                <option value="shortest">Shortest to longest</option>
              </select>
            </label>
          )}
          {filters.yearView === "level-id" && (
            <label>Sort by Level ID
              <select value={filters.levelIdSort} onChange={event => onFilterChange("levelIdSort", event.target.value)}>
                <option value="newest">Newest to oldest</option>
                <option value="oldest">Oldest to newest</option>
              </select>
            </label>
          )}
          {filters.yearView === "tier" && (
            <label>Find a tier
              <input type="text" value={filters.tierFilter} onChange={event => onFilterChange("tierFilter", event.target.value)}
                placeholder="3,21  •  2 > 16  •  5" autoComplete="off" />
              <small>Use an exact tier, a range, or a whole tier.</small>
            </label>
          )}
        </details>
      </div>

      <div className="demon-filter-footer">
        <button type="button" onClick={onReset}>Reset all</button>
        {showViewSelector && !onDone && <MobilePreview />}
        {onDone && <button className="demon-mobile-filter-done" type="button" onClick={onDone}>Done</button>}
      </div>
    </aside>
  );
}
