import React, { useEffect, useRef, useState } from "react";
import { formatNumber } from "../demonUtils.js";
import { formatProgressHistoryDate } from "../progressHistoryUtils.js";

const CHART_HEIGHT = 184;
const PLOT_TOP = 12;
const PLOT_BOTTOM = CHART_HEIGHT - 12;
const PLOT_LEFT = 42;
const PLOT_RIGHT = 12;
const PROGRESS_TICKS = [0, 25, 50, 75, 100];

function chartPercent(value) {
  return Math.max(0, Math.min(100, value));
}

export function ProgressHistoryChart({ timeline }) {
  const chartRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const updates = timeline.slice().reverse();
  const lastIndex = updates.length - 1;
  const index = Math.min(selectedIndex ?? lastIndex, lastIndex);
  const selected = updates[index];

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const measure = () => {
      if (chart.clientWidth > PLOT_LEFT + PLOT_RIGHT) setWidth(chart.clientWidth);
    };
    measure();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(measure);
    observer.observe(chart);
    return () => observer.disconnect();
  }, []);

  if (!selected) return <p>No progress updates recorded.</p>;

  const plotWidth = width - PLOT_LEFT - PLOT_RIGHT;
  const x = step => PLOT_LEFT + (lastIndex ? step / lastIndex : .5) * plotWidth;
  const y = percent => PLOT_BOTTOM - chartPercent(percent) / 100 * (PLOT_BOTTOM - PLOT_TOP);
  const points = updates.map((entry, step) => `${x(step)},${y(entry.progressPercent)}`).join(" ");
  const selectedX = x(index);
  const selectedY = y(selected.progressPercent);
  const progress = chartPercent(selected.progressPercent);
  const before = selected.previousProgressPercent;
  const progressLabel = before !== null && chartPercent(before) !== progress
    ? `${chartPercent(before)}% → ${progress}%`
    : `${progress}%`;

  function selectUpdate(step) {
    setSelectedIndex(step === lastIndex ? null : step);
  }

  function selectChartPoint(event) {
    if (!lastIndex) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const chartX = (event.clientX - bounds.left) * width / bounds.width;
    const step = Math.round((chartX - PLOT_LEFT) / plotWidth * lastIndex);
    selectUpdate(Math.max(0, Math.min(lastIndex, step)));
  }

  return (
    <>
      <svg
        ref={chartRef}
        className="progress-chart"
        viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
        role="img"
        aria-label={`Progress by update, from ${chartPercent(updates[0].progressPercent)}% to ${chartPercent(updates[lastIndex].progressPercent)}%`}
        onClick={selectChartPoint}
      >
        {PROGRESS_TICKS.map(tick => (
          <g key={tick}>
            <line className="progress-chart-gridline" x1={PLOT_LEFT} x2={width - PLOT_RIGHT} y1={y(tick)} y2={y(tick)} />
            <text className="progress-chart-tick" x={PLOT_LEFT - 8} y={y(tick) + 4} textAnchor="end">{tick}%</text>
          </g>
        ))}
        {lastIndex > 0 && (
          <>
            <polygon className="progress-chart-fill" points={`${x(0)},${PLOT_BOTTOM} ${points} ${x(lastIndex)},${PLOT_BOTTOM}`} />
            <polyline className="progress-chart-line" points={points} />
          </>
        )}
        {updates.map((entry, step) => (
          <circle key={step} className="progress-chart-point" cx={x(step)} cy={y(entry.progressPercent)} r="3" />
        ))}
        <line className="progress-chart-guide" x1={selectedX} x2={selectedX} y1={selectedY} y2={PLOT_BOTTOM} />
        <circle className="progress-chart-selection" cx={selectedX} cy={selectedY} r="5.5" />
      </svg>
      {lastIndex > 0 && (
        <div className="progress-chart-dates">
          <span>{formatProgressHistoryDate(updates[0].recordedAt)}</span>
          <span>{formatProgressHistoryDate(updates[lastIndex].recordedAt)}</span>
        </div>
      )}
      {lastIndex > 0 && (
        <label className="progress-chart-picker">
          <span>History update</span>
          <select value={index} onChange={event => selectUpdate(Number(event.target.value))}>
            {updates.map((entry, step) => (
              <option key={step} value={step}>
                {formatProgressHistoryDate(entry.recordedAt)} · {chartPercent(entry.progressPercent)}% · {entry.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="progress-chart-update" aria-live="polite">
        <div>
          <strong>{progressLabel}</strong>
          <small>{selected.label} · {formatProgressHistoryDate(selected.recordedAt)}</small>
        </div>
        <div>
          <strong>{formatNumber(selected.attempts)} total</strong>
          {selected.attemptDelta !== 0 && (
            <small>{selected.attemptDelta > 0 ? "+" : ""}{formatNumber(selected.attemptDelta)} attempts</small>
          )}
        </div>
        {selected.attemptBreakdownLabel && <small className="progress-chart-attempt-delta">{selected.attemptBreakdownLabel}</small>}
      </div>
    </>
  );
}
