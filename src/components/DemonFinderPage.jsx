import React, { useState } from "react";
import { Check, Copy, Database, Dices, Music2, RefreshCw, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { filterRandomLevels, loadGddlLevels, MAX_TIER, pickRandomLevel, searchGddlLevels, tierBounds } from "../gddlFinderUtils.js";
import { getDemonYouTubeSearchUrl } from "../demonUtils.js";
import "./DemonFinderPage.css";

const TIER_OPTIONS = Array.from({ length: MAX_TIER }, (_, index) => index + 1);
const RANGE_FORMAT = new Intl.NumberFormat("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SCORE_FORMAT = new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 2 });

function formatScore(value) {
  return Number.isFinite(value) ? SCORE_FORMAT.format(value) : "Unrated";
}

export function DemonFinderPage({ demons, listReady = true }) {
  const [mode, setMode] = useState("random");
  const [useTier, setUseTier] = useState(true);
  const [tier, setTier] = useState(5);
  const [lastTier, setLastTier] = useState("");
  const [useEnjoyment, setUseEnjoyment] = useState(false);
  const [enjoymentMin, setEnjoymentMin] = useState(7);
  const [enjoymentMax, setEnjoymentMax] = useState(10);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [matchLimit, setMatchLimit] = useState(20);
  const [result, setResult] = useState(null);
  const [matchingCount, setMatchingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  const canSearch = listReady && (mode === "random" || Boolean(query.trim()));
  const throughTier = lastTier === "" ? tier : Number(lastTier);
  const bounds = tierBounds(tier, throughTier);
  const displayedMax = bounds.inclusive ? bounds.max : bounds.max - 0.01;
  const youtubeUrl = result && getDemonYouTubeSearchUrl(result);

  function selectLevel(level) {
    setResult(level);
    setCopyMessage("");
  }

  function switchMode(nextMode) {
    if (mode === nextMode || loading) return;
    setMode(nextMode);
    setError("");
    setMatches([]);
    selectLevel(null);
  }

  async function findLevels(event) {
    event?.preventDefault();
    if (!canSearch || loading) return;
    setLoading(true);
    setError("");
    const previousId = result?.id;

    try {
      const levels = await loadGddlLevels();
      const excludedIds = new Set(demons.map(demon => String(demon.id).trim()));
      const availableLevels = levels.filter(level => !excludedIds.has(level.id));
      if (mode === "search") {
        const found = searchGddlLevels(availableLevels, query);
        setMatches(found);
        setMatchLimit(20);
        selectLevel(found[0] || null);
        if (!found.length) setError("No new demons match that name, creator or ID.");
      } else {
        const pool = filterRandomLevels(availableLevels, { useTier, tier, throughTier, useEnjoyment, enjoymentMin, enjoymentMax });
        setMatchingCount(pool.length);
        selectLevel(pickRandomLevel(pool, previousId));
        if (!pool.length) {
          setError(useTier || useEnjoyment
            ? "No new GDDL demons match these filters. Try a wider range."
            : "No new demons are available in the GDDL spreadsheet.");
        }
      }
    } catch {
      setMatches([]);
      selectLevel(null);
      setError("The GDDL spreadsheet could not be loaded. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(result.id);
      setCopyMessage("Copied!");
    } catch {
      setCopyMessage(`Level ID: ${result.id}`);
    }
  }

  return (
    <main className="demon-finder-page">
      <header className="demon-finder-heading">
        <span><Dices size={25} /></span>
        <div>
          <p>GDDL discovery tool</p>
          <h1>Random Demon Finder</h1>
          <small>Completed and tracked demons are excluded from results.</small>
        </div>
      </header>

      <div className="demon-finder-workspace">
        <form id="website-finder-search" className="demon-finder-controls" onSubmit={findLevels}>
          <div className="website-finder-mode" role="group" aria-label="Finder mode">
            <button type="button" aria-pressed={mode === "random"} disabled={loading} onClick={() => switchMode("random")}><Dices size={17} /> Random</button>
            <button type="button" aria-pressed={mode === "search"} disabled={loading} onClick={() => switchMode("search")}><Search size={17} /> Search</button>
          </div>
          {mode === "random" ? (
            <>
              <div className="demon-finder-controls-title">
                <span><SlidersHorizontal size={19} /></span>
                <div><h2>Search filters</h2><p>Turn both filters off to pick from all available levels.</p></div>
              </div>
              <fieldset disabled={loading} className={`finder-tier-filter ${useTier ? "active" : ""}`}>
                <label className="finder-filter-toggle">
                  <input type="checkbox" checked={useTier} onChange={event => setUseTier(event.target.checked)} />
                  <span aria-hidden="true" />
                  <strong>Filter by tier</strong>
                </label>
                <div className="finder-field-pair">
                  <label className="finder-field">
                    <span>From tier</span>
                    <select disabled={!useTier} value={tier} onChange={event => {
                      const nextTier = Number(event.target.value);
                      setTier(nextTier);
                      if (lastTier !== "" && Number(lastTier) < nextTier) setLastTier("");
                    }}>
                      {TIER_OPTIONS.map(value => <option value={value} key={value}>Tier {value}</option>)}
                    </select>
                  </label>
                  <label className="finder-field">
                    <span>Through tier</span>
                    <select disabled={!useTier} value={lastTier} onChange={event => setLastTier(event.target.value)}>
                      <option value="">Single tier</option>
                      {TIER_OPTIONS.slice(tier).map(value => <option value={value} key={value}>Tier {value}</option>)}
                    </select>
                  </label>
                </div>
                <small>GDDL rating range: {RANGE_FORMAT.format(bounds.min)} – {RANGE_FORMAT.format(displayedMax)}.</small>
              </fieldset>
              <fieldset disabled={loading} className={`finder-enjoyment-filter ${useEnjoyment ? "active" : ""}`}>
                <label className="finder-filter-toggle">
                  <input type="checkbox" checked={useEnjoyment} onChange={event => setUseEnjoyment(event.target.checked)} />
                  <span aria-hidden="true" />
                  <strong>Filter by enjoyment</strong>
                </label>
                <div className="finder-field-pair">
                  <label className="finder-field">
                    <span>Minimum</span>
                    <input disabled={!useEnjoyment} type="number" min="0" max="10" step="0.5" value={enjoymentMin} onChange={event => setEnjoymentMin(event.target.value)} />
                  </label>
                  <label className="finder-field">
                    <span>Maximum</span>
                    <input disabled={!useEnjoyment} type="number" min="0" max="10" step="0.5" value={enjoymentMax} onChange={event => setEnjoymentMax(event.target.value)} />
                  </label>
                </div>
                <small>Enjoyment is the community average from 0 to 10.</small>
              </fieldset>
            </>
          ) : (
            <label className="finder-field">
              <span>Level name, creator or ID</span>
              <input type="search" value={query} disabled={loading} onChange={event => setQuery(event.target.value)} />
            </label>
          )}
          <button className="demon-finder-submit" type="submit" disabled={!canSearch || loading}>
            {loading ? <RefreshCw className="finder-spin" size={20} /> : <Search size={20} />}
            {loading ? "Searching the GDDL…" : mode === "search" ? "Search levels" : result ? "Find another demon" : "Find a random demon"}
          </button>
          {!listReady && <p className="demon-finder-hint">The Demon List must load before you can look for new levels.</p>}
          <p className="demon-finder-source"><Database size={15} /> Uses the public GD Demon Ladder spreadsheet.</p>
          {mode === "search" && matches.length > 0 && (
            <div className="website-finder-matches">
              <p>{matches.length.toLocaleString("nl-NL")} matching levels</p>
              <ul>
                {matches.slice(0, matchLimit).map(level => (
                  <li key={level.id}>
                    <button type="button" aria-pressed={result?.id === level.id} disabled={loading} onClick={() => selectLevel(level)}>
                      <strong>{level.name}</strong><small>{level.creator} · {level.id}</small>
                    </button>
                  </li>
                ))}
              </ul>
              {matchLimit < matches.length && <button className="close-button" type="button" onClick={() => setMatchLimit(count => count + 20)}>Show more</button>}
            </div>
          )}
        </form>

        <section className={`demon-finder-result${result ? " has-result" : ""}`} aria-live="polite">
          {loading ? (
            <div className="demon-finder-loading"><RefreshCw className="finder-spin" /><strong>Searching the ladder</strong></div>
          ) : error ? (
            <div className="demon-finder-empty error"><Sparkles /><strong>No result</strong><span>{error}</span></div>
          ) : result ? (
            <article>
              <img src={`https://levelthumbs.prevter.me/thumbnail/${result.id}`} alt="" />
              <div className="demon-finder-result-shade" />
              <div className="demon-finder-result-content">
                <p><Sparkles size={17} /> {mode === "random" ? "Random pick" : "Search result"}</p>
                <h2>{result.name}</h2>
                <span className="demon-finder-creator">by {result.creator}</span>
                <div className="demon-finder-result-stats">
                  <span><small>Tier</small><strong>{formatScore(result.tier)}</strong></span>
                  <span><small>Enjoyment</small><strong>{formatScore(result.enjoyment)}</strong></span>
                  <span><small>Difficulty</small><strong>{result.difficulty}</strong></span>
                </div>
                <p className="demon-finder-song"><Music2 size={16} /> {result.song}</p>
                <div className="demon-finder-result-actions">
                  <button type="button" onClick={copyId}>{copyMessage === "Copied!" ? <Check size={18} /> : <Copy size={18} />}{copyMessage === "Copied!" ? "Copied!" : "Copy ID"}</button>
                  {mode === "random" && <button type="submit" form="website-finder-search" className="demon-finder-reroll"><Dices size={18} /> Try another</button>}
                  <a href={youtubeUrl} target="_blank" rel="noreferrer"><Search size={18} /> Search up on YouTube</a>
                </div>
                {copyMessage && copyMessage !== "Copied!" && <small>{copyMessage}</small>}
                {mode === "random" && <small className="demon-finder-match-count">Chosen from {matchingCount.toLocaleString("nl-NL")} matching {matchingCount === 1 ? "demon" : "demons"}.</small>}
              </div>
            </article>
          ) : (
            <div className="demon-finder-empty"><Dices /><strong>{mode === "random" ? "Your random demon appears here" : "Find a level in the GDDL"}</strong></div>
          )}
        </section>
      </div>
    </main>
  );
}
