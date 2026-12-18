import { useEffect, useRef, useState } from "react";

export default function AnimatedNumber({ value, suffix = "", duration }) {
  const target = Math.max(0, Number(value) || 0);
  const [shown, setShown] = useState(0);
  const prev = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = prev.current;

    if (reduce || from === target) {
      setShown(target);
      prev.current = target;
      return;
    }

    // ~120ms per step so every number is visible, clamped between 0.7s and 1.8s
    const steps = Math.abs(target - from);
    const total = duration ?? Math.min(1800, Math.max(700, steps * 120));

    const start = performance.now();
    let raf;
    const tick = (now) => {
      const t = Math.min((now - start) / total, 1);
      const eased = 1 - Math.pow(1 - t, 2); // gentle ease-out, keeps steps visible
      setShown(Math.round(from + (target - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else prev.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return (
    <>
      {shown}
      {suffix}
    </>
  );
}