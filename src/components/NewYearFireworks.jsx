import React, { useEffect, useRef } from "react";
import { Fireworks } from "fireworks-js";

/** @type {import("fireworks-js").FireworksOptions} */
const fireworksOptions = {
  hue: { min: 0, max: 345 },
  acceleration: 1,
  brightness: { min: 12, max: 100 },
  decay: { min: 0.015, max: 0.023 },
  delay: { min: 30, max: 60 },
  explosion: 2,
  flickering: 11.96,
  intensity: 60,
  friction: 0.93,
  gravity: 0.11,
  opacity: 0.2,
  particles: 29,
  traceLength: 3.35,
  traceSpeed: 5,
  rocketsPoint: { min: 0, max: 100 },
  lineWidth: {
    explosion: { min: 5, max: 5 },
    trace: { min: 5.76, max: 5.76 }
  },
  lineStyle: "square",
  sound: { enabled: false }
};

export function NewYearFireworks() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let fireworks;

    function stopFireworks() {
      fireworks?.stop(true);
      fireworks = undefined;
    }

    function updateFireworks() {
      if (reducedMotion.matches || document.hidden) {
        stopFireworks();
      } else if (!fireworks) {
        fireworks = new Fireworks(container, fireworksOptions);
        fireworks.start();
      }
    }

    updateFireworks();
    reducedMotion.addEventListener("change", updateFireworks);
    document.addEventListener("visibilitychange", updateFireworks);
    return () => {
      stopFireworks();
      reducedMotion.removeEventListener("change", updateFireworks);
      document.removeEventListener("visibilitychange", updateFireworks);
    };
  }, []);

  return <div ref={containerRef} className="new-year-fireworks" aria-hidden="true" />;
}
