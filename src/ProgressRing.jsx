import { useEffect, useState } from "react";

export default function ProgressRing({
  value = 0,
  size = 64,
  stroke = 5,
  color = "#f5b82e",
  label = "Overall progress",
  children,
}) {
  const target = Math.max(0, Math.min(100, Number(value) || 0));
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(target);
      return;
    }
    // start at 0 first so the CSS transition has something to animate from
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);

  const r = (size - stroke) / 2;
  const c = size / 2;

  return (
    <div
      className="progress-ring"
      style={{ width: size, height: size, color }}
      role="progressbar"
      aria-valuenow={target}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="progress-ring-track" cx={c} cy={c} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className="progress-ring-bar"
          cx={c}
          cy={c}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - shown}
          transform={`rotate(-90 ${c} ${c})`}
        />
      </svg>
      <div className="progress-ring-center">{children}</div>
    </div>
  );
}