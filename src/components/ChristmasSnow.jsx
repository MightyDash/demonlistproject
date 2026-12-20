import React from "react";

const flakes = Array.from({ length: 52 }, (_, index) => {
  const fallSeconds = 16 + (index * 7) % 17;
  return {
    left: `${(index * 37 + 3) % 100}%`,
    "--snow-size": `${3 + (index % 5) * 0.75}px`,
    "--snow-opacity": 0.44 + (index % 4) * 0.09,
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
