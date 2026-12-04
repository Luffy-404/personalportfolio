"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

type Props = { children: ReactNode; className?: string; delay?: number; distance?: number; amount?: number; variant?: "rise" | "mask" | "project" | "scale" | "line" | "group" };

// Content remains visible without JavaScript: the observer only adds a one-shot
// entrance class when the element is actually near the viewport.
export function ScrollReveal({ children, className = "", delay = 0, distance = 24, amount = .18, variant = "rise" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { element.classList.add("motion-revealed"); observer.disconnect(); } }, { threshold: amount });
    observer.observe(element);
    return () => observer.disconnect();
  }, [amount]);
  return <div ref={ref} className={`motion-reveal motion-reveal--${variant} ${className}`} style={{ "--reveal-delay": `${delay}s`, "--reveal-distance": `${distance}px` } as CSSProperties}>{children}</div>;
}
