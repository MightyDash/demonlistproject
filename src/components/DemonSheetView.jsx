import React, { useMemo } from "react";
import {
  difficultyClass, formatNumber, formatTier, isInProgressDemon, parseDemonDate, placementNumber, placementTrend
} from "../demonUtils.js";
import { TIMELINE_MONTH_SLUGS } from "../routeUtils.js";
import "./DemonSheetView.css";

const MILESTONES = [
  ["1st", "Slap Squad II"],
  ["10th", "Deadlocked"],
  ["50th", "Lanthanium"],
  ["150th", "CraZy"],
  ["154th", "Acu", "61079355", "gold"],
  ["200th", "Flurry"],
  ["250th", "free level"],
  ["300th", "Backstreet Boy", "114006382"],
  ["350th", "To the Grave"],
  ["400th", "cant let go copy"],
  ["413th", "Make It Drop", "75518661", "purple"],
  ["447th", "Bloodbath", "10565740", "red"],
  ["450th", "Players"],
  ["500th", "Adventure to Unknown", "125621439"]
];
const PLATFORMER_COUNT = 4;
const SHEET_FIRST_COMPLETION_IDS = { 2026: "10565740" };
const MONTHS = [...TIMELINE_MONTH_SLUGS];
const COLUMNS = ["Placement", "Demon", "Creator", "ID", "Difficulty", "Attempts", "Year", "Tier", "Tier +/-"];

function getYearEndpoints(demons, timelineEntries, year) {
  const manualMonths = new Map();
  for (const entry of timelineEntries) {
    if (Number(entry.year) !== year) continue;
    const month = MONTHS.indexOf(String(entry.month || "").trim().toLowerCase()) + 1;
    if (!month) continue;
    const id = String(entry.levelId || "").trim();
    manualMonths.set(id, manualMonths.has(id) && manualMonths.get(id) !== month ? null : month);
  }

  const candidates = [];
  for (const demon of demons) {
    if (isInProgressDemon(demon)) continue;
    const date = parseDemonDate(demon.date);
    const demonYear = Number(date?.year || demon.dateYear || demon.year || 0);
    const manualMonth = manualMonths.get(String(demon.id));
    if (demonYear !== year && (demonYear || !manualMonth)) continue;

    // A year or month without a day is a range, so it only resolves an endpoint
    // when it cannot overlap any other candidate for that endpoint.
    const month = date?.month || manualMonth;
    const start = (month || 1) * 100 + (date?.day || 1);
    const end = (month || 12) * 100 + (date?.day || 31);
    candidates.push({ demon, start, end });
  }

  const byStart = [...candidates].sort((a, b) => a.start - b.start);
  const byEnd = candidates.sort((a, b) => b.end - a.end);
  const sheetFirst = candidates.find(({ demon }) => demon.id === SHEET_FIRST_COMPLETION_IDS[year]);
  return {
    first: byStart[0] && (!byStart[1] || byStart[0].end < byStart[1].start) ? byStart[0].demon : sheetFirst?.demon,
    last: byEnd[0] && (!byEnd[1] || byEnd[0].start > byEnd[1].end) ? byEnd[0].demon : null
  };
}

function SheetSummary({ year, classicCount, allDemons, timelineEntries, onSelectDemon }) {
  const { first, last } = useMemo(() => getYearEndpoints(allDemons, timelineEntries, year), [allDemons, timelineEntries, year]);
  const milestones = useMemo(() => MILESTONES.map(([ordinal, name, id, accent]) => {
    const matches = allDemons.filter(demon => demon.id && !isInProgressDemon(demon) && (id
      ? String(demon.id) === id
      : demon.name.trim().toLowerCase() === name.toLowerCase()));
    return { ordinal, name, accent, demon: matches.length === 1 ? matches[0] : null };
  }), [allDemons]);

  function endpointLabel(demon) {
    if (!demon) return "—";
    const rank = placementNumber(demon.placement);
    return rank ? `${demon.name} (${rank})` : demon.name;
  }

  return (
    <aside className="demon-sheet-summary" aria-label={`${year} List information`}>
      <h2>{year} List</h2>
      <div>
        <p><strong>{formatNumber(classicCount)}</strong> Classic Demons</p>
        <p><strong>{PLATFORMER_COUNT}</strong> Platformer Demons</p>
      </div>
      <dl>
        <dt>First {year} Demon</dt><dd>{endpointLabel(first)}</dd>
        <dt>Last {year} Demon</dt><dd>{endpointLabel(last)}</dd>
      </dl>
      <div>
        <h3>Milestones</h3>
        <ul>
          {milestones.map(({ ordinal, name, accent, demon }) => (
            <li key={ordinal} data-accent={accent}>
              <strong>{ordinal} Demon</strong>{" "}
              {demon ? (
                <button className="demon-sheet-milestone" type="button" onClick={() => onSelectDemon(demon)}>{name}</button>
              ) : name}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

export function DemonSheetView({ demons, allDemons = demons, timelineEntries = [], classicCount, year, onSelectDemon }) {
  return (
    <div className="demon-sheet">
      <SheetSummary year={year} classicCount={classicCount} allDemons={allDemons} timelineEntries={timelineEntries} onSelectDemon={onSelectDemon} />
      <div className="demon-sheet-scroll" role="region" aria-label="Completed demons table" tabIndex={0}>
        <table className="demon-sheet-table" aria-label={`${year} List completed demons`}>
          <thead><tr>{COLUMNS.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>
            {demons.map(demon => {
              const rank = placementNumber(demon.placement);
              const trend = placementTrend(demon.placement);
              const tierChange = Number(demon.tierChange) || 0;
              return (
                <tr key={`${demon.id}-${demon.name}`} data-demon-id={demon.id} onClick={() => onSelectDemon(demon)}>
                  <td className="demon-sheet-placement">
                    {rank ? <>#{rank} <span data-trend={trend}>{trend === "up" ? "▲" : trend === "down" ? "▼" : "•"}</span></> : "Unplaced"}
                  </td>
                  <td><button className="demon-sheet-name" type="button" title={demon.name}
                    onClick={event => { event.stopPropagation(); onSelectDemon(demon); }}>{demon.name}</button></td>
                  <td title={demon.creator}>{demon.creator || "—"}</td>
                  <td>{demon.id || "—"}</td>
                  <td><span className={`demon-sheet-difficulty statistics-difficulty-${difficultyClass(demon.difficulty)}`}>{demon.difficulty || "Unknown"}</span></td>
                  <td>{formatNumber(demon.attempts)}</td>
                  <td>{demon.dateYear || demon.year || "—"}</td>
                  <td>{formatTier(demon.tier)}</td>
                  <td data-trend={tierChange > 0 ? "up" : tierChange < 0 ? "down" : ""}>{tierChange > 0 ? "+" : ""}{formatTier(tierChange)}</td>
                </tr>
              );
            })}
            {!demons.length && <tr><td className="demon-sheet-empty" colSpan={COLUMNS.length}>No demons match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
