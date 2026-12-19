import { describe, expect, it } from "vitest";
import { filterRandomLevels, parseGddlLevels, pickRandomLevel, searchGddlLevels, tierBounds } from "./gddlFinderUtils.js";

describe("GDDL finder utilities", () => {
  it.each([
    [1, 1, 1.5, false],
    [2, 1.5, 2.5, false],
    [3, 2.5, 3.5, false],
    [38, 37.5, 38.5, false],
    [39, 38.5, 39, true]
  ])("uses the correct boundaries for tier %i", (tier, min, max, inclusive) => {
    expect(tierBounds(tier)).toEqual({ min, max, inclusive });
  });

  it("combines a tier range and enjoyment range, and rejects levels with missing scores", () => {
    const levels = [
      { tier: 2.49, enjoyment: 7 }, { tier: 2.5, enjoyment: 6 },
      { tier: 6.49, enjoyment: 9 }, { tier: 6.5, enjoyment: 8 },
      { tier: 5, enjoyment: 0 }, { tier: 4, enjoyment: null }
    ];
    expect(filterRandomLevels(levels, {
      useTier: true, tier: 3, throughTier: 6, useEnjoyment: true, enjoymentMin: 9, enjoymentMax: 6
    })).toEqual([levels[1], levels[2]]);
    expect(filterRandomLevels(levels, { useEnjoyment: true, enjoymentMin: 0, enjoymentMax: 0 })).toEqual([levels[4]]);
    expect(filterRandomLevels(levels, {})).toEqual(levels);
  });

  it("parses Google Visualization rows and keeps unrated levels available for unfiltered discovery", () => {
    const payload = {
      status: "ok",
      table: { rows: [
        { c: [{ v: 1 }, { v: "First" }, { v: "Creator" }, { v: "Song" }, { v: "Easy" }, { v: 2.4 }, { v: 8.1 }] },
        { c: [{ v: 2 }, { v: "Second" }, null, null, null, null, null] }
      ] }
    };
    const levels = parseGddlLevels("/*O_o*/\ngoogle.visualization.Query.setResponse(" + JSON.stringify(payload) + ");");
    expect(levels[0]).toMatchObject({ id: "1", name: "First", tier: 2.4, enjoyment: 8.1 });
    expect(levels[1]).toMatchObject({ id: "2", tier: null, enjoyment: null });
    expect(pickRandomLevel(levels, "1").id).toBe("2");
  });

  it("searches on name, creator or exact ID and puts exact names first", () => {
    const levels = [
      { id: "11", name: "First Run", creator: "Test" },
      { id: "1", name: "First", creator: "Creator" },
      { id: "2", name: "Second", creator: "Creator First" }
    ];
    expect(searchGddlLevels(levels, "first")).toEqual([levels[1], levels[0], levels[2]]);
    expect(searchGddlLevels(levels, "1")).toEqual([levels[1]]);
  });
});
