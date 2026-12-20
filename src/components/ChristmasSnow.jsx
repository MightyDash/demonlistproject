import React from "react";

const flakes = Array.from({ length: 28 }, (_, index) => {
  const fallSeconds = 16 + (index * 7) % 17;
  return {
    left: `${(index * 37 + 3) % 100}%`,
    "--snow-size": `${2 + (index % 5) * 0.5}px`,
    "--snow-opacity": 0.24 + (index % 4) * 0.06,
    "--snow-duration": `${fallSeconds}s`,
    "--snow-delay": `${-(index * 11 % fallSeconds)}s`,
    "--snow-drift": `${(index % 2 ? 1 : -1) * (12 + index % 17)}px`
  };
});

export function ChristmasSnow() {
  return (
    <div className="christmas-snow" aria-hidden="true">
      {flakes.map(flake => <span key={flake.left} style={flake} />)}
    </div>
  );
}
