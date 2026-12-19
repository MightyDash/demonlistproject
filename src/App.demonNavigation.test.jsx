import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { requestJson } from "./api.js";

vi.mock("./api.js", () => ({ requestJson: vi.fn() }));

const demons = [
  { id: "4706930", name: "Supersonic", placement: "#8", status: "COMPLETED", wasTracked: true, date: "22/06/2025" },
  { id: "234", name: "Flurry", placement: "#9 ▲", tierChange: "+0,01", status: "COMPLETED", date: "12/07/2025" },
  { id: "345", name: "Still tracking", status: "IN PROGRESS", progressCategory: "ON HOLD", progressPercent: 45 }
];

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
    return { demons };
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
  expect(card).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Back to Demon Card" }));
  await screen.findByRole("button", { name: "View Progress" });
  expect(window.location.pathname).toBe("/demon/4706930");
  fireEvent.click(screen.getByRole("button", { name: "Back to Progress Tracker" }));
  await waitFor(() => expect(window.location.pathname + window.location.search).toBe("/progress?status=COMPLETED"));
  expect(card).toBeInTheDocument();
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
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "Supersonic" } });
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
    expect(search).toHaveValue("Supersonic");
    expect(window.location.pathname).toBe("/demon/4706930");
  } finally {
    unmount();
    vi.useRealTimers();
  }
});

it("shares the completed archive, existing filters and details with a persistent desktop Sheet View", async () => {
  const matchMedia = window.matchMedia;
  matchMedia.mockImplementation(query => ({
    matches: query === "(min-width: 981px)",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }));
  const app = render(<App />);
  const search = screen.getByRole("searchbox");
  await screen.findByText("2 demons shown");
  expect(screen.getByRole("button", { name: /Flurry/ })).toBeInTheDocument();

  fireEvent.change(search, { target: { value: "Flurry" } });
  fireEvent.click(screen.getByRole("button", { name: "Sheet View" }));
  const table = screen.getByRole("table", { name: /List completed demons/ });
  expect(within(table).getAllByRole("columnheader").map(cell => cell.textContent)).toEqual([
    "Placement", "Demon", "Creator", "ID", "Difficulty", "Attempts", "Year", "Tier", "Tier +/-"
  ]);
  expect(within(table).getByText("▲")).toHaveAttribute("data-trend", "up");
  expect(within(table).getByText("+0,01")).toHaveAttribute("data-trend", "up");
  expect(within(table).queryByText("Supersonic")).not.toBeInTheDocument();
  expect(search).toHaveValue("Flurry");
  expect(screen.getByText("Classic Demons")).toHaveTextContent("2 Classic Demons");

  fireEvent.change(search, { target: { value: "" } });
  expect(within(table).getByText("Supersonic")).toBeInTheDocument();
  expect(within(table).queryByText("Still tracking")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Year: 2026/ }));
  fireEvent.click(screen.getByRole("button", { name: "2025" }));
  expect(screen.getByText("First 2025 Demon").nextElementSibling).toHaveTextContent("Supersonic (8)");
  expect(screen.getByText("Last 2025 Demon").nextElementSibling).toHaveTextContent("Flurry (9)");
  fireEvent.click(within(table).getByRole("button", { name: "Flurry" }));
  expect(screen.getByRole("heading", { name: "Flurry", level: 2 })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Back to Demon List" }));
  await waitFor(() => expect(window.location.pathname).toBe("/"));
  fireEvent.change(search, { target: { value: "Supersonic" } });
  expect(within(table).queryByText("Flurry")).not.toBeInTheDocument();
  const summary = screen.getByRole("complementary", { name: "2025 List information" });
  const milestone = within(summary).getByRole("button", { name: "Flurry" });
  expect(milestone.closest("li")).toHaveTextContent(/^200th Demon Flurry$/);
  fireEvent.click(milestone);
  expect(window.location.pathname).toBe("/demon/234");
  expect(screen.getByRole("heading", { name: "Flurry", level: 2 })).toBeInTheDocument();

  app.unmount();
  window.history.replaceState({}, "", "/");
  render(<App />);
  expect(await screen.findByRole("table", { name: /List completed demons/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Banner View" }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Flurry/ })).toBeInTheDocument();
});
