"use client";
import { useEffect, useRef, useState } from "react";

const stats = [[2, "Years of\nExperience"], [50, "Projects\nCompleted"], [20, "Worldwide\nClients"]] as const;

function Count({ value }: { value: number }) {
  const ref = useRef<HTMLElement>(null);
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min((now - start) / 900, 1);
        setDisplay(Math.round(value * (1 - Math.pow(1 - progress, 3))));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      setDisplay(0);
      frame = requestAnimationFrame(tick);
    }, { threshold: .25 });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value]);
  return <strong ref={ref} aria-label={`${value}+`}>{display}+</strong>;
}

export function Stats() { return <div className="stats">{stats.map(([value, label]) => <div key={value}><Count value={value} /><span>{label}</span></div>)}</div>; }
