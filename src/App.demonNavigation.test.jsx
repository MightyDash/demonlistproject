import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { requestJson } from "./api.js";

vi.mock("./api.js", () => ({ requestJson: vi.fn() }));
vi.mock("fireworks-js", () => ({
  Fireworks: vi.fn(class {
    start = vi.fn();
    stop = vi.fn();
  })
}));

const demons = [
  { id: "4706930", name: "Supersonic", placement: "#8", status: "COMPLETED", wasTracked: true, date: "22/06/2025" },
  { id: "234", name: "Flurry", placement: "#9 ▲", tierChange: "+0,01", status: "COMPLETED", date: "12/07/2025" },
  { id: "345", name: "Still tracking", status: "IN PROGRESS", progressCategory: "ON HOLD", progressPercent: 45 }
];

function getFilters() {
  return within(screen.getByRole("complementary", { name: "Filters" }));
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  })));
  localStorage.clear();
  requestJson.mockImplementation(async (url, options) => {
    if (options?.method === "POST") return { success: true, requests: [] };
    const view = new URL(url).searchParams.get("view");
    if (view === "progress-history") return { entries: [] };
    return { demons, latestDemon: "Flurry" };
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

it("keeps the completed Tracker tab mounted when opening, closing and reopening a normal demon card", async () => {
  window.history.replaceState({}, "", "/progress?status=COMPLETED");
  render(<App />);
  const card = await screen.findByRole("button", { name: /Supersonic/ });
  const completedFilter = screen.getByRole("button", { name: /^Completed\s*1$/ });
  fireEvent.click(card);

  expect(window.location.pathname).toBe("/demon/4706930");
  expect(screen.getByRole("heading", { name: "Supersonic" })).toBeInTheDocument();
  expect(card).toBeInTheDocument();
  expect(completedFilter).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByRole("button", { name: "Next demon" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Back to Progress Tracker" }));
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Supersonic" })).not.toBeInTheDocument());
  expect(window.location.pathname + window.location.search).toBe("/progress?status=COMPLETED");
  expect(card).toBeInTheDocument();

  window.history.forward();
  expect(await screen.findByRole("heading", { level: 2, name: "Supersonic" })).toBeInTheDocument();
  expect(card).toBeInTheDocument();
  expect(completedFilter).toHaveAttribute("aria-pressed", "true");
});

it("opens a shareable progress history and returns through the originating card to the filtered Tracker", async () => {
  const mockRequest = requestJson.getMockImplementation();
  requestJson.mockImplementation(async (url, options) => {
    if (new URL(url).searchParams.get("view") !== "progress-history") return mockRequest(url, options);
    return { entries: [1, 2, 3, 4].map(day => ({
      recordedAt: `2026-12-0${day}T12:00:00Z`, event: "ATTEMPTS", attempts: day * 100, status: "IN PROGRESS", progressPercent: day
    })) };
  });
  window.history.replaceState({}, "", "/progress?status=COMPLETED");
  render(<App />);
  const card = await screen.findByRole("button", { name: /Supersonic/ });
  fireEvent.click(card);
  fireEvent.click(await screen.findByRole("button", { name: "View Progress" }));
  expect(window.location.pathname).toBe("/demon/4706930/progress");
  expect(await screen.findByText("4 updates")).toBeVisible();
  expect(screen.getByText("Progress History")).toBeVisible();
  expect(card).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Back to Demon Card" }));
  await screen.findByRole("button", { name: "View Progress" });
  expect(window.location.pathname).toBe("/demon/4706930");
  fireEvent.click(screen.getByRole("button", { name: "Back to Progress Tracker" }));
  await waitFor(() => expect(window.location.pathname + window.location.search).toBe("/progress?status=COMPLETED"));
  expect(card).toBeInTheDocument();
});

it.each([true, false])("opens the tracker chart and respects the saved attempt breakdown (%s)", async hasBreakdown => {
  const savedCounts = { original: 1273, practice: 27, copies: 989 };
  const trackedDemon = { ...demons[2], name: "Broken Signal", progressPercent: 82, attempts: hasBreakdown ? 2262 : 2263 };
  const mockRequest = requestJson.getMockImplementation();
  requestJson.mockImplementation(async (url, options) => {
    const view = new URL(url).searchParams.get("view");
    if (view === "progress-history") return { entries: [
      { recordedAt: "2026-12-18T12:00:00Z", event: "PROGRESS", progressPercent: 82, attempts: 2262, progressCategory: "ON HOLD", attemptBreakdown: savedCounts },
      { recordedAt: "2026-12-17T12:00:00Z", event: "BASELINE", progressPercent: 61, attempts: 1954, progressCategory: "ON HOLD" }
    ] };
    if (view) return mockRequest(url, options);
    return { demons: [trackedDemon] };
  });
  window.history.replaceState({}, "", "/progress?status=On%20Hold");
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /Broken Signal/ }));

  const detail = screen.getByRole("dialog", { name: "Broken Signal" });
  expect(window.location.pathname).toBe("/progress/345");
  const chart = within(detail).getByRole("region", { name: "Progress over time" });
  expect(await within(chart).findByRole("img", { name: /from 61% to 82%/ })).toBeVisible();
  fireEvent.change(within(chart).getByRole("combobox", { name: "History update" }), { target: { value: "0" } });
  expect(within(chart).getByText("1.954 total")).toBeVisible();

  const attempts = within(detail).getByRole("region", { name: "Attempt Breakdown" });
  if (hasBreakdown) {
    expect(within(attempts).getByText("1.246")).toBeVisible();
    expect(within(attempts).getByText("27")).toBeVisible();
    expect(within(attempts).getByText("989")).toBeVisible();
  } else {
    expect(within(attempts).getByText("2.263")).toBeVisible();
    expect(within(attempts).getByText("Only the total was recorded.")).toBeVisible();
  }

  expect(within(detail).queryByText("Progress History")).not.toBeInTheDocument();
});

it("shows the chart on a shared history link for a demon in progress", async () => {
  window.history.replaceState({}, "", "/demon/345/progress");
  render(<App />);
  const detail = await screen.findByRole("dialog", { name: "Still tracking" });
  expect(await within(detail).findByRole("img", { name: /from 45% to 45%/ })).toBeVisible();
  expect(within(detail).queryByText("Progress History")).not.toBeInTheDocument();
  fireEvent.click(within(detail).getByRole("button", { name: "Back to Demon Card" }));
  expect(screen.queryByRole("heading", { name: "Level history" })).not.toBeInTheDocument();
});

it("keeps the Timeline month mounted and suspends month shortcuts while a card is open", async () => {
  window.history.replaceState({}, "", "/timeline/2025/june");
  render(<App />);
  const card = await screen.findByRole("button", { name: /Supersonic/ });
  const month = screen.getByRole("heading", { name: "June 2025" });
  fireEvent.click(card);

  expect(month).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Supersonic" })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(window.location.pathname).toBe("/demon/4706930");

  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(window.location.pathname).toBe("/timeline/2025/june"));
  expect(screen.queryByRole("heading", { name: "Supersonic" })).not.toBeInTheDocument();
  expect(month).toBeInTheDocument();
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(window.location.pathname).toBe("/timeline/2025/july");
});

it("keeps normal shared links opening on the Demon List", async () => {
  window.history.replaceState({}, "", "/demon/4706930");
  render(<App />);
  expect(await screen.findByRole("heading", { level: 2, name: "Supersonic" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Back to Demon List" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next demon" })).toBeInTheDocument();
});

it("checks the list revision every 15 seconds and updates the open card without resetting the search", async () => {
  vi.useFakeTimers();
  let revision = "first";
  let listRequests = 0;
  let revisionChecks = 0;
  let failVersionCheck = false;
  vi.mocked(requestJson).mockImplementation(async (url, options) => {
    if (options?.method === "POST") return { success: true, requests: [] };
    const view = new URL(url).searchParams.get("view");
    if (view === "progress-history") return { entries: [] };
    if (view === "list-version") {
      revisionChecks++;
      return failVersionCheck ? { success: false, networkError: true } : { listRevision: revision };
    }
    listRequests++;
    return {
      listRevision: revision,
      siteTheme: revision === "first" ? "Doomsday" : "Solar Eclipse",
      demons: revision === "first" ? demons : [{ ...demons[0], name: "Supersonic updated" }, ...demons.slice(1)]
    };
  });

  const { unmount } = render(<App />);
  try {
    await act(async () => {});
    expect(document.documentElement).toHaveAttribute("data-theme", "doomsday");
    fireEvent.change(getFilters().getByRole("searchbox"), { target: { value: "Supersonic" } });
    fireEvent.click(screen.getByRole("button", { name: /Supersonic/ }));

    await act(async () => { await vi.advanceTimersByTimeAsync(14_999); });
    expect(revisionChecks).toBe(0);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(revisionChecks).toBe(1);
    expect(listRequests).toBe(1);

    failVersionCheck = true;
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(screen.getByRole("heading", { level: 2, name: "Supersonic" })).toBeVisible();
    expect(listRequests).toBe(1);

    failVersionCheck = false;
    revision = "second";
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(document.documentElement).toHaveAttribute("data-theme", "solar-eclipse");
    expect(localStorage.getItem("site_theme")).toBe("Solar Eclipse");
    expect(revisionChecks).toBe(3);
    expect(listRequests).toBe(2);
    expect(screen.getByRole("heading", { level: 2, name: "Supersonic updated" })).toBeVisible();
    expect(window.history.state.returnTo).toBe("/?q=Supersonic");
    expect(window.location.pathname).toBe("/demon/4706930");
  } finally {
    unmount();
    vi.useRealTimers();
  }
});

it("keeps the mobile archive in banner view and applies filters without closing the sheet", async () => {
  window.matchMedia.mockImplementation(query => ({
    matches: query === "(max-width: 640px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  render(<App />);

  const banner = await within(screen.getByRole("main")).findByRole("button", { name: /Flurry/ });
  expect(banner).toHaveClass("banner-card");
  expect(screen.getAllByRole("searchbox")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Latest: Flurry" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Filters" }));
  const dialog = screen.getByRole("dialog", { name: "Filters" });
  expect(within(dialog).getByRole("heading", { name: "Filters" })).toHaveFocus();
  expect(document.body).toHaveStyle({ position: "fixed" });
  fireEvent.change(within(dialog).getByRole("combobox", { name: "Year" }), { target: { value: "2025" } });
  expect(window.location.search).toBe("?year=2025");
  expect(dialog).toBeVisible();
  expect(within(dialog).queryByRole("searchbox")).not.toBeInTheDocument();

  fireEvent.click(within(dialog).getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Filters (1 active)" })).toHaveFocus();
  expect(document.body.style.position).toBe("");
  expect(within(screen.getByRole("main")).getByRole("button", { name: /Flurry/ })).toHaveClass("banner-card");
});

it("hides Statistics on phones and redirects a direct link to the list", async () => {
  window.matchMedia.mockImplementation(query => ({
    matches: query === "(max-width: 640px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  window.history.replaceState({}, "", "/statistics");
  render(<App />);

  expect(await within(screen.getByRole("main")).findByRole("button", { name: /Supersonic/ })).toBeVisible();
  expect(window.location.pathname).toBe("/");
  const nav = within(screen.getByRole("navigation", { name: "Main navigation" }));
  expect(nav.queryByRole("button", { name: "Statistics" })).not.toBeInTheDocument();
});

it.each(["/recent-changes", "/demon-requests"])("removes %s from the public site", async path => {
  window.history.replaceState({}, "", path);
  render(<App />);

  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  const nav = within(screen.getByRole("navigation", { name: "Main navigation" }));
  expect(nav.queryByRole("button", { name: "Changes" })).not.toBeInTheDocument();
  expect(nav.queryByRole("button", { name: "W.I.P" })).not.toBeInTheDocument();
});

it("shares the completed archive, existing filters and details with a persistent desktop Sheet View", async () => {
  const matchMedia = window.matchMedia;
  matchMedia.mockImplementation(query => ({
    matches: query === "(min-width: 981px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  const app = render(<App />);
  await within(screen.getByRole("main")).findByRole("button", { name: /Flurry/ });
  expect(screen.queryByRole("heading", { name: "Moik's Demon List" })).not.toBeInTheDocument();

  const filters = getFilters();
  fireEvent.change(filters.getByRole("searchbox"), { target: { value: "Flurry" } });
  fireEvent.click(filters.getByRole("button", { name: "Sheet" }));
  const table = screen.getByRole("table", { name: /List completed demons/ });
  expect(within(table).getAllByRole("columnheader").map(cell => cell.textContent)).toEqual([
    "Placement", "Demon", "Creator", "ID", "Difficulty", "Attempts", "Year", "Tier", "Tier +/-"
  ]);
  expect(within(table).getByText("▲")).toHaveAttribute("data-trend", "up");
  expect(within(table).getByText("+0,01")).toHaveAttribute("data-trend", "up");
  expect(within(table).queryByText("Supersonic")).not.toBeInTheDocument();
  expect(window.location.search).toBe("?q=Flurry");
  expect(getFilters().getByText("Total Demons")).toBeInTheDocument();
  expect(getFilters().getByText("1 of 2 demons shown")).toBeInTheDocument();
  expect(screen.queryByText("Milestones")).not.toBeInTheDocument();

  const yearFilters = getFilters();
  fireEvent.change(yearFilters.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.change(yearFilters.getByRole("combobox", { name: "Year" }), { target: { value: "2025" } });
  expect(within(table).getByText("Supersonic")).toBeInTheDocument();
  expect(within(table).queryByText("Still tracking")).not.toBeInTheDocument();
  expect(screen.queryByText("First 2025 Demon")).not.toBeInTheDocument();
  expect(screen.queryByText("Last 2025 Demon")).not.toBeInTheDocument();
  fireEvent.click(within(table).getByRole("button", { name: "Flurry" }));
  expect(screen.getByRole("heading", { name: "Flurry", level: 2 })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Back to Demon List" }));
  await waitFor(() => expect(window.location.pathname).toBe("/"));
  fireEvent.change(getFilters().getByRole("searchbox"), { target: { value: "Supersonic" } });
  expect(within(table).queryByText("Flurry")).not.toBeInTheDocument();
  fireEvent.click(getFilters().getByRole("button", { name: "Latest: Flurry" }));
  expect(window.location.pathname).toBe("/demon/234");
  expect(window.history.state.returnTo).toBe("/?q=Supersonic&year=2025");
  expect(screen.getByRole("heading", { name: "Flurry", level: 2 })).toBeInTheDocument();

  app.unmount();
  window.history.replaceState({}, "", "/");
  render(<App />);
  expect(await screen.findByRole("table", { name: /List completed demons/ })).toBeInTheDocument();
  fireEvent.click(getFilters().getByRole("button", { name: "Default" }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(within(screen.getByRole("main")).getByRole("button", { name: /Flurry/ })).toBeInTheDocument();
});

it("remembers Grid View across desktop visits and opens mobile with banners", async () => {
  let desktop = true;
  window.matchMedia.mockImplementation(query => ({
    matches: desktop ? query === "(min-width: 981px)" : query === "(max-width: 640px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));

  const firstVisit = render(<App />);
  const list = within(screen.getByRole("main"));
  await list.findByRole("button", { name: /Flurry/ });
  expect(getFilters().getByRole("button", { name: "Default" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(getFilters().getByRole("button", { name: "Grid" }));
  expect(getFilters().getByRole("button", { name: "Grid" })).toHaveAttribute("aria-pressed", "true");
  expect(list.getByRole("button", { name: /Flurry/ })).toHaveClass("demon-grid-item");
  fireEvent.change(getFilters().getByRole("searchbox"), { target: { value: "Flurry" } });
  expect(list.queryByRole("button", { name: /Supersonic/ })).not.toBeInTheDocument();
  fireEvent.keyDown(list.getByRole("button", { name: /Flurry/ }), { key: "Enter" });
  expect(await screen.findByRole("heading", { name: "Flurry", level: 2 })).toBeVisible();

  firstVisit.unmount();
  window.history.replaceState({}, "", "/");
  desktop = false;
  const mobile = render(<App />);
  expect(await within(screen.getByRole("main")).findByRole("button", { name: /Flurry/ })).toHaveClass("banner-card");
  expect(screen.queryByRole("button", { name: "Grid" })).not.toBeInTheDocument();

  mobile.unmount();
  desktop = true;
  render(<App />);
  expect(await within(screen.getByRole("main")).findByRole("button", { name: /Flurry/ })).toHaveClass("demon-grid-item");
});

it.each([["desktop", true], ["phone", false]])("shows About this level on desktop only (%s)", async (_device, desktop) => {
  window.matchMedia.mockImplementation(query => ({
    matches: desktop ? query === "(min-width: 981px)" : query === "(max-width: 640px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  window.history.replaceState({}, "", "/demon/4706930");
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Supersonic", level: 2 })).toBeVisible();
  expect(Boolean(screen.queryByRole("region", { name: "About this level" }))).toBe(desktop);
  if (!desktop) {
    expect(screen.queryByRole("button", { name: "About this level" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Level history" })).toBeVisible();
  }
});

it("toggles Christmas snow and remembers the preference across visits", () => {
  const view = render(<App />);
  const snow = screen.getByRole("switch", { name: "Snow" });
  expect(snow).toBeChecked();
  expect(view.container.querySelector(".christmas-snow")).toBeInTheDocument();

  fireEvent.click(snow);
  expect(snow).not.toBeChecked();
  expect(view.container.querySelector(".christmas-snow")).not.toBeInTheDocument();
  view.unmount();

  const reopened = render(<App />);
  const savedSwitch = screen.getByRole("switch", { name: "Snow" });
  expect(savedSwitch).not.toBeChecked();
  expect(reopened.container.querySelector(".christmas-snow")).not.toBeInTheDocument();

  fireEvent.click(savedSwitch);
  expect(savedSwitch).toBeChecked();
  expect(reopened.container.querySelector(".christmas-snow")).toBeInTheDocument();
});

it("applies New Year and remembers the fireworks preference", async () => {
  requestJson.mockResolvedValue({ demons, latestDemon: "Flurry", siteTheme: "New Year" });
  try {
    const view = render(<App />);
    const effect = await screen.findByRole("switch", { name: "Fireworks" });
    expect(document.documentElement).toHaveAttribute("data-theme", "new-year");
    expect(window.localStorage.getItem("site_theme")).toBe("New Year");
    expect(effect).toBeChecked();
    expect(view.container.querySelector(".new-year-fireworks")).toBeInTheDocument();

    fireEvent.click(effect);
    expect(view.container.querySelector(".new-year-fireworks")).not.toBeInTheDocument();
    view.unmount();

    const reopened = render(<App />);
    expect(await screen.findByRole("switch", { name: "Fireworks" })).not.toBeChecked();
    expect(reopened.container.querySelector(".new-year-fireworks")).not.toBeInTheDocument();
    reopened.unmount();
  } finally {
    delete document.documentElement.dataset.theme;
  }
});

it("ignores an old mist preference when applying Gothic", async () => {
  window.localStorage.setItem("moiks_demon_list_mist", "on");
  requestJson.mockResolvedValue({ demons, latestDemon: "Flurry", siteTheme: "Gothic" });
  try {
    const view = render(<App />);
    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-theme", "gothic"));
    expect(screen.queryByRole("switch", { name: "Mist" })).not.toBeInTheDocument();
    expect(view.container.querySelector(".gothic-mist")).not.toBeInTheDocument();
    view.unmount();
  } finally {
    delete document.documentElement.dataset.theme;
  }
});
