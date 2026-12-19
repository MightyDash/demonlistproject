import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { loadGddlLevels } from "../gddlFinderUtils.js";
import { DemonFinderPage } from "./DemonFinderPage.jsx";

vi.mock("../gddlFinderUtils.js", async importOriginal => ({
  ...await importOriginal(),
  loadGddlLevels: vi.fn()
}));

const levels = [
  { id: "100", name: "Completed Pick", creator: "Creator", tier: 4.7, enjoyment: 8, difficulty: "Easy" },
  { id: "200", name: "Tracked Pick", creator: "Creator", tier: 4.7, enjoyment: 8, difficulty: "Easy" },
  { id: "300", name: "Available Pick", creator: "Creator", tier: 6.2, enjoyment: 8, difficulty: "Medium" }
];
const demons = [{ id: "100", status: "COMPLETED" }, { id: "200", status: "IN PROGRESS" }];

beforeEach(() => {
  loadGddlLevels.mockResolvedValue(levels);
});

it("searches the ladder and displays results without public write actions", async () => {
  render(<DemonFinderPage demons={demons} />);
  const mode = within(screen.getByRole("group", { name: "Finder mode" }));
  fireEvent.click(mode.getByRole("button", { name: "Search" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "pick" } });
  fireEvent.click(screen.getByRole("button", { name: "Search levels" }));

  expect(await screen.findByRole("heading", { name: "Available Pick" })).toBeVisible();
  expect(screen.queryByText("Completed Pick")).not.toBeInTheDocument();
  expect(screen.queryByText("Tracked Pick")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add to Progress Tracker" })).not.toBeInTheDocument();
});

it("supports a tier range and random picks with both filters turned off", async () => {
  render(<DemonFinderPage demons={demons} />);
  fireEvent.change(screen.getByRole("combobox", { name: "From tier" }), { target: { value: "3" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Through tier" }), { target: { value: "6" } });
  fireEvent.click(screen.getByRole("button", { name: "Find a random demon" }));
  expect(await screen.findByRole("heading", { name: "Available Pick" })).toBeVisible();

  fireEvent.click(screen.getByRole("checkbox", { name: "Filter by tier" }));
  const reroll = screen.getByRole("button", { name: "Find another demon" });
  expect(reroll).toBeEnabled();
  fireEvent.click(reroll);
  expect(await screen.findByRole("heading", { name: "Available Pick" })).toBeVisible();
});
