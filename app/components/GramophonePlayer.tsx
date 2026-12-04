"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, memo, useCallback, useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import type { GramophoneProps } from "./GramophoneModel";
import type { SceneDebug } from "./GramophoneArtwork";
const Scene = dynamic(() => import("./GramophoneArtwork").then(module => module.GramophoneArtwork), { ssr: false });
class SceneBoundary extends Component<{ children: ReactNode; onFailure: (error: unknown) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { console.error("[Gramophone] React Three Fiber scene error:", error, info.componentStack); this.props.onFailure(error); }
  render() { return this.state.failed ? null : this.props.children; }
}
export const GramophonePlayer = memo(function GramophonePlayer(props: GramophoneProps) {
  const host = useRef<HTMLDivElement>(null); const [inView, setInView] = useState(false); const [lowPower, setLowPower] = useState(false); const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState("checking capabilities"); const [debugText, setDebugText] = useState(""); const [debugEnabled, setDebugEnabled] = useState(false);
  const debug = useRef<SceneDebug>({ renderer: "static fallback", reason: "initializing", error: "none", webgl2: "checking", px: 0, py: 0, rx: 0, ry: 0, angle: 0, frames: 0 });
  const fallbackImage = useRef<HTMLDivElement>(null); const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const onFailure = useCallback((error: unknown) => { const message = error instanceof Error ? error.stack || `${error.name}: ${error.message}` : String(error); console.error("[Gramophone] WebGL failure:", error); debug.current.error = message; debug.current.reason = message; setFailed(true); }, []);
  useEffect(() => { if (process.env.NODE_ENV === "development") setDebugEnabled(new URLSearchParams(window.location.search).get("gramophoneDebug") === "1"); try { const probe = document.createElement("canvas"); const gl = probe.getContext("webgl2"); debug.current.webgl2 = gl ? "available" : "unavailable (getContext returned null)"; if (!gl) { onFailure(new Error("WebGL2 context creation returned null")); return; } gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch (error) { debug.current.webgl2 = `error: ${String(error)}`; onFailure(error); } }, [onFailure]);
  useEffect(() => { const device = navigator as Navigator & { deviceMemory?: number }; const limited = (device.hardwareConcurrency ?? 8) <= 4 || (device.deviceMemory ?? 8) <= 4; setLowPower(props.reducedMotion || limited); setReason(props.reducedMotion ? "reduced motion" : limited ? "device capability threshold" : "outside viewport"); const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting)); if (host.current) observer.observe(host.current); return () => observer.disconnect(); }, [props.reducedMotion]);
  const active = inView && !lowPower && !failed;
  useEffect(() => { if (!active) { debug.current.renderer = "static fallback"; if (!failed) debug.current.reason = reason; } }, [active, failed, reason]);
  useEffect(() => { if (!debugEnabled || !inView) return; const timer = window.setInterval(() => { const d = debug.current; setDebugText(`Renderer: ${d.renderer}\nWebGL2: ${d.webgl2}\nFallback: ${d.reason}\nError: ${d.error}\nPointer: ${d.px.toFixed(2)}, ${d.py.toFixed(2)}\nRotation: ${(d.rx*180/Math.PI).toFixed(1)}°, ${(d.ry*180/Math.PI).toFixed(1)}°\nPlayback: ${props.playing ? "playing" : "paused"}\nVinyl: ${(d.angle*180/Math.PI%360).toFixed(1)}°\nFrames: ${d.frames}`); }, 250); return () => window.clearInterval(timer); }, [debugEnabled, inView, props.playing]);
  const transform = (event: PointerEvent<HTMLButtonElement>) => { if (props.reducedMotion || !fallbackImage.current) return; const rect = event.currentTarget.getBoundingClientRect(), p = drag.current; let x = (event.clientX-rect.left)/rect.width*2-1, y = (event.clientY-rect.top)/rect.height*2-1; if (p && p.id === event.pointerId && Math.hypot(event.clientX-p.x,event.clientY-p.y) > 7) p.moved = true; x = Math.max(-1,Math.min(1,x)); y = Math.max(-1,Math.min(1,y)); fallbackImage.current.style.transform = `perspective(900px) rotateX(${-y*12}deg) rotateY(${x*12}deg)`; Object.assign(debug.current,{px:x,py:-y,rx:-y*Math.PI/15,ry:x*Math.PI/15}); };
  const reset = () => { if (fallbackImage.current) fallbackImage.current.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg)"; debug.current.rx = 0; debug.current.ry = 0; };
  return <div ref={host} className={`three-player__scene${props.playing && !props.reducedMotion ? " is-playing" : ""}`}>
    {active ? <SceneBoundary onFailure={onFailure}><Scene {...props} onFailure={onFailure} debug={debug} /></SceneBoundary> : <button type="button" className="three-player__fallback-button" onPointerDown={event => { drag.current = { id:event.pointerId,x:event.clientX,y:event.clientY,moved:false }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={transform} onPointerLeave={() => { if (!drag.current) reset(); }} onPointerCancel={() => { drag.current = null; reset(); }} onPointerUp={event => { const p=drag.current; drag.current=null; if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); if (p && !p.moved && Math.hypot(event.clientX-p.x,event.clientY-p.y)<=7) props.onToggle(); reset(); }} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); props.onToggle(); } }} aria-label={props.playing ? "Pause track" : "Play track"}><div ref={fallbackImage} className="three-player__fallback-motion"><Image src="/images/listening-room/gramophone-cinematic.png" alt="Copper gramophone on a walnut cabinet" fill sizes="(max-width: 850px) 100vw, 620px" className="three-player__fallback" /></div></button>}
    {debugEnabled && <pre className="gramophone-debug" aria-hidden="true">{debugText}</pre>}
  </div>;
});
