import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TimelinePage } from "./TimelineModal.jsx";

const timelineDemons = [
  {
    id: "1",
    name: "Year Only Demon",
    placement: "#1",
    date: "2024",
    dateYear: 2024,
    status: "COMPLETED",
    thumbnail: "https://example.test/year.jpg"
  },
  {
    id: "2",
    name: "Exact Month Demon",
    placement: "#2",
    tier: 18.5,
    difficulty: "Insane Demon",
    date: "15/06/2025",
    dateYear: 2025,
    status: "COMPLETED",
    thumbnail: "https://example.test/exact.jpg"
  },
  {
    id: "3",
    name: "Invalid Date Demon",
    placement: "#3",
    date: "31/04/2025",
    dateYear: 0,
    status: "COMPLETED",
    thumbnail: "https://example.test/invalid.jpg"
  },
  {
    id: "4",
    name: "Progress Demon",
    placement: "",
    date: "15/06/2025",
    dateYear: 2025,
    status: "IN PROGRESS",
    thumbnail: "https://example.test/progress.jpg"
  }
];

function renderTimeline(overrides = {}) {
  return render(
    <TimelinePage
      demons={timelineDemons}
      timelineEntries={[]}
      routeYear={null}
      routeMonth={null}
      routeOverview={false}
      isAdmin={false}
      onSelectDemon={vi.fn()}
      onOpenMonth={vi.fn()}
      onOpenYearOverview={vi.fn()}
      onBackToTimeline={vi.fn()}
      onAddTimelineEntry={vi.fn()}
      onRemoveTimelineEntry={vi.fn()}
      {...overrides}
    />
  );
}

describe("TimelinePage", () => {
  it("keeps year-only demon dates out of month buckets", () => {
    renderTimeline({ routeYear: 2024 });

    expect(screen.getByRole("heading", { name: "2024" })).toBeInTheDocument();
    expect(screen.getByText("1 demon completed, 0 demons placed in months")).toBeInTheDocument();
  });

  it("shows exact dates on the matching month route only", () => {
    renderTimeline({ routeYear: 2025, routeMonth: "june" });

    expect(screen.getByRole("heading", { name: "June 2025" })).toBeInTheDocument();
    expect(screen.getByText("Exact Month Demon")).toBeInTheDocument();
    expect(screen.queryByText("Invalid Date Demon")).not.toBeInTheDocument();
    expect(screen.queryByText("Progress Demon")).not.toBeInTheDocument();
  });

  it("shows the hardest demon on non-empty month cards", () => {
    const { container } = renderTimeline({ routeYear: 2025 });
    const mobileHighlights = within(container.querySelector(".timeline-mobile-months"));

    expect(mobileHighlights.getByLabelText("Hardest demon: Exact Month Demon")).toBeInTheDocument();
    expect(mobileHighlights.getByLabelText("Hardest difficulty: Insane Demon")).toBeInTheDocument();
    expect(mobileHighlights.getAllByText("Exact Month Demon")).toHaveLength(1);
  });

  it("uses the desktop bars to navigate months and keeps the existing year actions", () => {
    const onOpenMonth = vi.fn();
    const onOpenYearOverview = vi.fn();
    const onOpenYearComparison = vi.fn();
    const onSelectYear = vi.fn();
    const demons = [
      ...timelineDemons,
      { ...timelineDemons[1], id: "5", name: "Harder June Demon", tier: 20, difficulty: "Extreme Demon" },
      { ...timelineDemons[1], id: "6", name: "July Demon", date: "02/07/2025" }
    ];
    renderTimeline({ demons, routeYear: 2025, onOpenMonth, onOpenYearComparison, onOpenYearOverview, onSelectYear });

    const region = screen.getByRole("region", { name: "2025 desktop activity by month" });
    const chart = within(region);
    const june = chart.getByRole("button", { name: "June: 2 demons · Harder June Demon" });
    const july = chart.getByRole("button", { name: "July: 1 demon · July Demon" });
    const january = chart.getByText("Jan");
    const december = chart.getByText("Dec");
    expect(january).toBeInTheDocument();
    expect(december).toBeInTheDocument();
    expect(region.querySelectorAll(".timeline-desktop-month")).toHaveLength(12);
    expect(chart.getAllByRole("button")).toHaveLength(2);
    expect(parseFloat(june.style.height)).toBeCloseTo(2 * parseFloat(july.style.height));
    expect(june.querySelector("img")).toHaveAttribute("src", "/difficulties/extreme_demon.png");
    expect(chart.queryByText("Extreme Demon")).not.toBeInTheDocument();
    expect(region.querySelector(".lucide-crown")).not.toBeInTheDocument();
    fireEvent.click(june);
    expect(onOpenMonth).toHaveBeenCalledWith(2025, "june");

    const compare = screen.getByRole("button", { name: "Compare Years" });
    expect(compare.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(compare);
    fireEvent.click(screen.getByRole("button", { name: "Year Overview" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
    expect(onOpenYearComparison).toHaveBeenCalledOnce();
    expect(onOpenYearOverview).toHaveBeenCalledWith(2025);
    expect(onSelectYear).toHaveBeenCalledWith(2024);
  });

  it("shows all month demons in the year overview without year-only entries", () => {
    const demons = [
      ...timelineDemons,
      {
        id: "5",
        name: "January Demon",
        placement: "#5",
        tier: 20,
        date: "08/01/2025",
        dateYear: 2025,
        status: "COMPLETED"
      }
    ];

    renderTimeline({ demons, routeYear: 2025, routeOverview: true });

    expect(screen.getByRole("heading", { name: "2025 Year Overview" })).toBeInTheDocument();
    const januaryDemon = screen.getByText("January Demon");
    const juneDemon = screen.getByText("Exact Month Demon");
    expect(januaryDemon.compareDocumentPosition(juneDemon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Exact Month Demon")).toBeInTheDocument();
    expect(screen.queryByText("Year Only Demon")).not.toBeInTheDocument();
  });
});
