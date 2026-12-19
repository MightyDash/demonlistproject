import React from "react";
import { difficultyClass, formatNumber, formatTier, placementNumber, placementTrend } from "../demonUtils.js";
import "./DemonSheetView.css";

const COLUMNS = ["Placement", "Demon", "Creator", "ID", "Difficulty", "Attempts", "Year", "Tier", "Tier +/-"];

export function DemonSheetView({ demons, year, onSelectDemon }) {
  return (
    <div className="demon-sheet" role="region" aria-label="Completed demons table" tabIndex={0}>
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
  );
}
