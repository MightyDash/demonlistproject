import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { requestJson } from "../api.js";
import { DemonModal } from "./DemonModal.jsx";

vi.mock("../api.js", () => ({ requestJson: vi.fn() }));

const demon = { id: "4706930", name: "Supersonic", year: 2026, attempts: 1537, tier: 16.88 };
const entries = [
  { recordedAt: "2026-11-27T12:00:00Z", progressPercent: 100, attempts: 1537, attemptDelta: 267, status: "COMPLETED", event: "COMPLETED" },
  { recordedAt: "2026-11-22T12:00:00Z", progressPercent: 70, attempts: 1270, progressCategory: "PLAN TO BEAT", event: "BASELINE" }
];

beforeEach(() => {
  requestJson.mockReset();
  requestJson.mockResolvedValue({ entries });
});

it("shows recorded Tracker updates in the normal card for a previously tracked demon", async () => {
  render(<DemonModal demon={{ ...demon, wasTracked: true }} />);
  const history = await screen.findByRole("list", { name: "Recorded Progress Tracker updates" });
  const events = within(history).getAllByRole("listitem");
  expect(events).toHaveLength(2);
  expect(events[0]).toHaveTextContent("70% → 100%");
  expect(events[0]).toHaveTextContent("1.537 attempts (+267)");
  expect(events[0]).toHaveTextContent("Plan to Beat → Completed");
  expect(events[1]).toHaveTextContent("Tracking started");
  expect(requestJson).toHaveBeenCalledWith(
    expect.stringContaining("view=progress-history&levelId=4706930"), expect.any(Object)
  );
  expect(requestJson).toHaveBeenCalledTimes(1);
});

it("opens the separate history from the card when more than three updates are recorded", async () => {
  const viewProgress = vi.fn();
  requestJson.mockResolvedValue({ entries: [
    ...entries,
    { ...entries[1], recordedAt: "2026-11-21T12:00:00Z" },
    { ...entries[1], recordedAt: "2026-11-20T12:00:00Z" }
  ] });
  render(<DemonModal demon={{ ...demon, wasTracked: true }} onViewProgress={viewProgress} />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading progress history");
  fireEvent.click(await screen.findByRole("button", { name: "View Progress" }));
  expect(viewProgress).toHaveBeenCalledOnce();
  expect(screen.queryByRole("list", { name: "Recorded Progress Tracker updates" })).not.toBeInTheDocument();
});

it("shows only the new normal, practice and copy attempts in a short recorded history", async () => {
  requestJson.mockResolvedValue({ entries: [
    { ...entries[0], attempts: 1310, attemptDelta: 12, attemptBreakdown: { original: 1283, practice: 31, copies: 27 } },
    { ...entries[1], attempts: 1298, attemptBreakdown: { original: 1273, practice: 27, copies: 25 } }
  ] });
  render(<DemonModal demon={{ ...demon, wasTracked: true }} />);
  expect(await screen.findByText("Normal +6 · Practice +4 · Startpos +2")).toBeVisible();
  expect(screen.getByText("1.310 attempts (+12)")).toBeVisible();
});

it("keeps the original level history for other demons without making a detail request", () => {
  render(<DemonModal demon={{ ...demon, id: "999999999", name: "Uncatalogued demon", notes: "A previously saved note" }} />);
  expect(screen.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent.trim()))
    .toEqual(["Overview", "Level history"]);
  expect(screen.queryByText("A previously saved note")).not.toBeInTheDocument();
  expect(screen.getByText("Stats updated")).toBeInTheDocument();
  expect(screen.getByText("Added to list")).toBeInTheDocument();
  expect(screen.getByText("Current tier")).toBeInTheDocument();
  expect(screen.queryByText("Enjoyment")).not.toBeInTheDocument();
  expect(requestJson).not.toHaveBeenCalled();
});

it.each([[8.5, "8,5 / 10"], [0, "0 / 10"]])("shows a personal enjoyment score of %s just below tier", (enjoyment, label) => {
  render(<DemonModal demon={{ ...demon, enjoyment }} />);
  const tier = screen.getByText("Tier", { exact: true }).parentElement;
  expect(tier.nextElementSibling).toHaveTextContent(`Enjoyment${label}`);
});

it("lets the user retry a failed Tracker history request", async () => {
  requestJson.mockResolvedValueOnce({ success: false });
  render(<DemonModal demon={{ ...demon, wasTracked: true }} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Progress history could not be loaded.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("70% → 100%")).toBeVisible();
});

it("shows historical context beside the thumbnail without source links", () => {
  render(<DemonModal demon={{ ...demon, id: "814678", name: "ICE Carbon Diablo X" }} showLevelContext />);
  const about = within(screen.getByRole("region", { name: "About this level" }));
  expect(about.getByText(/Update 1.6/)).toBeVisible();
  expect(about.queryByRole("link")).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "About this level" }).parentElement).toHaveClass("modal-identity");
  expect(screen.getByRole("heading", { name: "Level history" })).toBeVisible();
  expect(requestJson).not.toHaveBeenCalled();
});
