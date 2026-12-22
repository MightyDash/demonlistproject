
import React, { useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Dices,
  Home,
  Layers,
  ListChecks,
  Menu,
  Radio,
  X
} from "lucide-react";

const DEFAULT_SITE_VERSION = "v0.62";
const DEFAULT_VERSION_CHANGES = [
  "Switched the site to a cleaner fixed grayscale style.",
  "Added safer admin tools with previews before heavy actions.",
  "Improved the desktop demon list, request page and list changes layout."
];

export function AppHeader({
  source,
  snowEnabled,
  onSnowChange,
  showFireworksControl,
  fireworksEnabled,
  onFireworksChange,
  progressView,
  collectionsView,
  statisticsView,
  finderView,
  timelineView,
  onOpenList,
  onOpenProgress,
  onOpenCollections,
  onOpenStatistics,
  onOpenFinder,
  onOpenTimeline,
  siteVersion,
  siteChangelog
}) {
  const [showVersionInfo, setShowVersionInfo] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const resolvedVersion = String(
    siteVersion || DEFAULT_SITE_VERSION
  ).trim();

  const resolvedChangelog =
    Array.isArray(siteChangelog) && siteChangelog.length > 0
      ? siteChangelog
      : DEFAULT_VERSION_CHANGES;

  function openVersionInfo() {
    setShowVersionInfo(true);
  }

  function closeVersionInfo() {
    setShowVersionInfo(false);
  }

  function navigate(action) {
    setMobileNavOpen(false);
    action?.();
  }

  const listActive =
    !progressView &&
    !collectionsView &&
    !statisticsView &&
    !finderView &&
    !timelineView;

  const sourceLabel =
    source === "live"
      ? "Live Sheet Data"
      : source === "cache"
        ? "Cached Data"
        : source === "mock"
          ? "Mock Data"
          : "Loading";

  return (
    <>
      <aside
        id="site-navigation"
        className={`observatory-sidebar ${
          mobileNavOpen ? "mobile-open" : ""
        }`}
      >
        <button
          className="observatory-brand"
          onClick={() => navigate(onOpenList)}
          type="button"
          aria-label="Open demon list"
        >
          <span className="observatory-brand-mark">M</span>
          <span>
            Moik's
            <br />
            Demonlist
          </span>
        </button>

        <nav
          className="observatory-nav"
          aria-label="Main navigation"
        >
          <button
            className={listActive ? "active" : ""}
            onClick={() => navigate(onOpenList)}
            type="button"
          >
            <Home size={21} />
            <span>Demon List</span>
          </button>

          {onOpenStatistics && (
            <button
              className={statisticsView ? "active" : ""}
              onClick={() => navigate(onOpenStatistics)}
              type="button"
            >
              <BarChart3 size={21} />
              <span>Statistics</span>
            </button>
          )}

          <button
            className={timelineView ? "active" : ""}
            onClick={() => navigate(onOpenTimeline)}
            type="button"
          >
            <CalendarDays size={21} />
            <span>Timeline</span>
          </button>

          <button
            className={progressView ? "active" : ""}
            onClick={() => navigate(onOpenProgress)}
            type="button"
          >
            <ListChecks size={21} />
            <span>Progress Tracker</span>
          </button>

          <button
            className={finderView ? "active" : ""}
            onClick={() => navigate(onOpenFinder)}
            type="button"
          >
            <Dices size={21} />
            <span>Demon Finder</span>
          </button>

          <button
            className={collectionsView ? "active" : ""}
            onClick={() => navigate(onOpenCollections)}
            type="button"
          >
            <Layers size={21} />
            <span>Collections</span>
          </button>

        </nav>

        <label className="observatory-effect-control observatory-snow-control">
          <span>Snow</span>
          <input type="checkbox" role="switch" checked={snowEnabled}
            onChange={event => onSnowChange(event.target.checked)} />
        </label>

        {showFireworksControl && (
          <label className="observatory-effect-control">
            <span>Fireworks</span>
            <input type="checkbox" role="switch" checked={fireworksEnabled}
              onChange={event => onFireworksChange(event.target.checked)} />
          </label>
        )}

        <div className="observatory-sidebar-footer">
          <div
            className={`observatory-source ${source}`}
            title={sourceLabel}
          >
            <Radio size={17} />
            <span>{sourceLabel}</span>
          </div>

          <button
            className="observatory-version"
            onClick={openVersionInfo}
            type="button"
          >
            {resolvedVersion}
          </button>
        </div>
      </aside>

      {mobileNavOpen && (
        <button
          className="observatory-nav-backdrop"
          onClick={() => setMobileNavOpen(false)}
          type="button"
          aria-label="Close navigation"
        />
      )}

      <button
        className={`compact-page-menu-button${listActive ? " archive-menu-button" : ""}`}
        onClick={() =>
          setMobileNavOpen(open => !open)
        }
        type="button"
        aria-label="Open navigation"
        aria-expanded={mobileNavOpen}
        aria-controls="site-navigation"
      >
        <Menu size={23} />
      </button>

      {showVersionInfo && (
        <div
          className="progress-info-backdrop"
          onClick={closeVersionInfo}
        >
          <section
            className="progress-info-modal version-info-modal"
            onClick={event =>
              event.stopPropagation()
            }
          >
            <button
              className="progress-info-close"
              onClick={closeVersionInfo}
              type="button"
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <div className="version-info-header">
              <h2>
                Changes in {resolvedVersion}
              </h2>
            </div>

            <ul>
              {resolvedChangelog.map(change => (
                <li key={change}>
                  {change}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
