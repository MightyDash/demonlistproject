import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { requestJson } from "./api.js";

vi.mock("./api.js", () => ({ requestJson: vi.fn() }));

const demons = [
  { id: "4706930", name: "Supersonic", placement: "#8", status: "COMPLETED", wasTracked: true, date: "22/06/2025" },
  { id: "234", name: "July Demon", placement: "#9", status: "COMPLETED", date: "12/07/2025" },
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
    if (view === "skillsets") return { skillsetDistribution: [] };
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
