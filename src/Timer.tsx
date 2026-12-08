import { useEffect, useState } from "react";

/** Recorded time. Stops counting while paused. */
export default function Timer({ running }: { running: boolean }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const passed = now - last;
      last = now;
      setElapsed((total) => total + passed);
    };
    const interval = setInterval(tick, 250);
    return () => {
      clearInterval(interval);
      tick();
    };
  }, [running]);

  const seconds = Math.floor(elapsed / 1000);
  const two = (value: number) => String(value).padStart(2, "0");
  return (
    <span role="timer">
      {two(Math.floor(seconds / 60))}:{two(seconds % 60)}
    </span>
  );
}
