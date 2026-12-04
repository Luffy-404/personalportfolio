"use client";

import { Canvas, useFrame, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { GramophoneProps } from "./GramophoneModel";

const aspect = 1316 / 1195;
export type SceneDebug = { renderer: string; reason: string; error: string; webgl2: string; px: number; py: number; rx: number; ry: number; angle: number; frames: number };
const vertexShader = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const fragmentShader = `
uniform sampler2D image; uniform float angle; uniform float strength; uniform float hover;
varying vec2 vUv;
void main() {
  vec2 center=vec2(604.0/1316.0,1.0-730.0/1195.0);
  vec2 radius=vec2(350.0/1316.0,123.0/1195.0);
  vec2 p=(vUv-center)/radius;
  float c=cos(angle), s=sin(angle);
  vec2 q=mat2(c,-s,s,c)*p;
  vec4 color=texture2D(image,center+q*radius);
  float edge=1.0-smoothstep(0.95,1.0,length(p));
  float sheen=pow(max(0.0,cos(atan(p.y,p.x)-angle-.8)),24.0)*smoothstep(.34,.55,length(p))*0.035;
  color.rgb += vec3(.58,.50,.43)*(sheen + hover*.018)*smoothstep(.30,.38,length(p));
  gl_FragColor=vec4(color.rgb,color.a*edge*max(strength,hover*.12));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function Artwork({ playing, onToggle, debug }: GramophoneProps & { debug: MutableRefObject<SceneDebug> }) {
  const [base, vinyl, arm, hardware] = useLoader(THREE.TextureLoader, [
    "/images/listening-room/gramophone-cinematic.png",
    "/images/listening-room/layers/gramophone-vinyl.png",
    "/images/listening-room/layers/gramophone-tonearm.png",
    "/images/listening-room/layers/gramophone-hardware.png",
  ]);
  const invalidate = useThree(s => s.invalidate), viewport = useThree(s => s.viewport), canvas = useThree(s => s.gl.domElement);
  const group = useRef<THREE.Group>(null), material = useRef<THREE.ShaderMaterial>(null);
  const state = useRef({ angle: 0, speed: 0, opacity: 0, x: 0, y: 0, vx: 0, vy: 0, hover: 0, hoverTarget: 0 });
  const pointer = useRef<{ x: number; y: number; id: number; yaw: number; pitch: number; dragged: boolean } | null>(null);
  const height = Math.min(viewport.height, viewport.width / aspect), width = height * aspect;
  const uniforms = useMemo(() => ({ image: { value: vinyl }, angle: { value: 0 }, strength: { value: 0 }, hover: { value: 0 } }), [vinyl]);
  useEffect(() => () => { canvas.style.cursor = ""; }, [canvas]);
  useEffect(() => { [base, vinyl, arm, hardware].forEach(texture => { texture.colorSpace = THREE.SRGBColorSpace; }); invalidate(); }, [base, vinyl, arm, hardware, invalidate]);
  useEffect(() => { invalidate(); }, [invalidate]);
  useEffect(() => { invalidate(); }, [playing, invalidate]);
  useFrame((_, dt) => {
    const d = Math.min(dt, .05), s = state.current, speedTarget = playing ? Math.PI * 2 * 33.333333 / 60 : 0;
    s.speed = THREE.MathUtils.damp(s.speed, speedTarget, 4, d);
    s.opacity = THREE.MathUtils.damp(s.opacity, playing ? .48 : 0, 4, d);
    s.hover = THREE.MathUtils.damp(s.hover, s.hoverTarget, 8, d);
    s.angle = (s.angle + s.speed * d) % (Math.PI * 2);
    if (material.current) { material.current.uniforms.angle.value = s.angle; material.current.uniforms.strength.value = s.opacity; material.current.uniforms.hover.value = s.hover; }
    if (group.current) {
      // A critically damped spring gives the artwork a restrained, smooth return.
      const k = 55, damping = 2 * Math.sqrt(k);
      s.vx += ((s.x - group.current.rotation.y) * k - s.vx * damping) * d;
      s.vy += ((s.y - group.current.rotation.x) * k - s.vy * damping) * d;
      group.current.rotation.y += s.vx * d; group.current.rotation.x += s.vy * d;
    }
    if (process.env.NODE_ENV === "development") { debug.current.renderer = "WebGL"; debug.current.reason = "none"; debug.current.frames++; debug.current.angle = s.angle; debug.current.rx = group.current?.rotation.x ?? 0; debug.current.ry = group.current?.rotation.y ?? 0; }
    if (playing || Math.abs(s.speed) > .001 || s.opacity > .001 || Math.abs(s.hover-s.hoverTarget) > .001 || Math.abs(s.vx)+Math.abs(s.vy) > .001 || (group.current && (Math.abs(group.current.rotation.y - s.x) > .001 || Math.abs(group.current.rotation.x - s.y) > .001))) invalidate();
  });
  const onRecord = (event: ThreeEvent<PointerEvent>) => { if (!event.uv) return false; const x = (event.uv.x*1316-604)/350, y = ((1-event.uv.y)*1195-730)/123; return x*x+y*y <= 1; };
  const move = (event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); debug.current.px = event.pointer.x; debug.current.py = event.pointer.y; const p = pointer.current; if (p && p.id === event.pointerId) { const dx = event.clientX-p.x, dy = event.clientY-p.y; if (Math.hypot(dx,dy) > 7) p.dragged = true; if (p.dragged) { state.current.x = THREE.MathUtils.clamp(p.yaw+dx*.003, -.21, .21); state.current.y = THREE.MathUtils.clamp(p.pitch+dy*.003, -.21, .21); } } else if (event.pointerType === "mouse") { state.current.x = event.pointer.x * .21; state.current.y = -event.pointer.y * .21; } const hovering = event.pointerType === "mouse" && onRecord(event); state.current.hoverTarget = hovering ? 1 : 0; canvas.style.cursor = hovering ? "pointer" : "grab"; invalidate(); };
  const down = (event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); pointer.current = { x: event.clientX, y: event.clientY, id: event.pointerId, yaw: state.current.x, pitch: state.current.y, dragged: false }; (event.target as Element).setPointerCapture(event.pointerId); };
  const up = (event: ThreeEvent<PointerEvent>, cancelled = false) => { event.stopPropagation(); const p = pointer.current; pointer.current = null; const target = event.target as Element; if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId); if (p && p.id === event.pointerId && !cancelled && !p.dragged && Math.hypot(event.clientX-p.x,event.clientY-p.y) <= 7 && onRecord(event)) onToggle(); state.current.x = 0; state.current.y = 0; invalidate(); };
  return <group ref={group} onPointerMove={move} onPointerLeave={() => { if (!pointer.current) { state.current.x = 0; state.current.y = 0; } state.current.hoverTarget = 0; canvas.style.cursor = ""; invalidate(); }} onPointerDown={down} onPointerUp={event => up(event)} onPointerCancel={event => up(event, true)}>
    <mesh><planeGeometry args={[width,height]} /><meshBasicMaterial map={base} transparent depthWrite={false} toneMapped={false} /></mesh>
    <mesh position={[0,0,.001]}><planeGeometry args={[width,height]} /><shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} transparent depthWrite={false} /></mesh>
    <mesh position={[0,0,.002]}><planeGeometry args={[width,height]} /><meshBasicMaterial map={arm} transparent depthWrite={false} toneMapped={false} /></mesh>
    <mesh position={[0,0,.003]}><planeGeometry args={[width,height]} /><meshBasicMaterial map={hardware} transparent depthWrite={false} toneMapped={false} /></mesh>
  </group>;
}
function ContextMonitor({ onFailure }: { onFailure: (error: unknown) => void }) { const canvas = useThree(s => s.gl.domElement); useEffect(() => { const lost = (e: Event) => { e.preventDefault(); onFailure(new Error(`WebGL context lost: ${(e as WebGLContextEvent).statusMessage || "no status message"}`)); }; canvas.addEventListener("webglcontextlost", lost); return () => canvas.removeEventListener("webglcontextlost", lost); }, [canvas,onFailure]); return null; }
export function GramophoneArtwork(props: GramophoneProps & { onFailure: (error: unknown) => void; debug: MutableRefObject<SceneDebug> }) {
  return <Canvas orthographic camera={{ position: [0,0,5], zoom: 100 }} frameloop="demand" dpr={[1,1.5]} gl={{ alpha: true, antialias: true, stencil: false }} onCreated={({ gl }) => { gl.debug.checkShaderErrors = true; gl.debug.onShaderError = (context, program, vertex, fragment) => { const detail = `Program: ${context.getProgramInfoLog(program)}\nVertex: ${context.getShaderInfoLog(vertex)}\nFragment: ${context.getShaderInfoLog(fragment)}`; props.onFailure(new Error(detail)); }; }} fallback={null}><ContextMonitor onFailure={props.onFailure} /><Artwork {...props} /></Canvas>;
}
