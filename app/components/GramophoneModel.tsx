"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export type GramophoneProps = { playing: boolean; reducedMotion: boolean; onToggle: () => void };
const makeMaterials = () => ({
  walnut: new THREE.MeshPhysicalMaterial({ color: "#38170b", roughness: .3, metalness: .03, clearcoat: .55, clearcoatRoughness: .22 }),
  walnutDark: new THREE.MeshPhysicalMaterial({ color: "#160805", roughness: .42, clearcoat: .22 }),
  copper: new THREE.MeshPhysicalMaterial({ color: "#bd6727", metalness: .9, roughness: .2, clearcoat: .35, clearcoatRoughness: .2 }),
  hornInside: new THREE.MeshStandardMaterial({ color: "#4a1d09", metalness: .7, roughness: .3, side: THREE.BackSide }),
  vinyl: new THREE.MeshPhysicalMaterial({ color: "#080708", roughness: .22, metalness: .28, clearcoat: .42, clearcoatRoughness: .24 }),
  groove: new THREE.MeshStandardMaterial({ color: "#4b3a35", roughness: .52, metalness: .18 }),
  orange: new THREE.MeshStandardMaterial({ color: "#c45f26", roughness: .48 }),
  needle: new THREE.MeshPhysicalMaterial({ color: "#ded0b6", metalness: .68, roughness: .24 }),
});

function Horn({ copper, inside }: { copper: THREE.Material; inside: THREE.Material }) {
  const outer = useMemo(() => [new THREE.Vector2(.13, 0), new THREE.Vector2(.18, .1), new THREE.Vector2(.3, .27), new THREE.Vector2(.53, .52), new THREE.Vector2(.8, .78), new THREE.Vector2(1.08, .96)], []);
  const inner = useMemo(() => [new THREE.Vector2(.08, .04), new THREE.Vector2(.13, .15), new THREE.Vector2(.26, .33), new THREE.Vector2(.49, .57), new THREE.Vector2(.77, .82), new THREE.Vector2(1, .92)], []);
  return <group position={[-.7, .03, -.46]} rotation={[.67, .04, -.2]}>
    <mesh material={copper}><latheGeometry args={[outer, 48]} /></mesh><mesh material={inside}><latheGeometry args={[inner, 48]} /></mesh>
    <mesh position={[0, -.22, 0]} material={copper}><cylinderGeometry args={[.13, .2, .58, 20]} /></mesh><mesh position={[.01, -.48, -.04]} rotation={[0, 0, .35]} material={copper}><cylinderGeometry args={[.17, .17, .53, 20]} /></mesh><mesh position={[0, -.42, 0]} material={copper}><torusGeometry args={[.18, .025, 5, 24]} /></mesh>
  </group>;
}
function Model({ playing, reducedMotion, onToggle }: GramophoneProps) {
  const record = useRef<THREE.Group>(null), arm = useRef<THREE.Group>(null), rig = useRef<THREE.Group>(null), speed = useRef(0);
  const gesture = useRef<{ id: number; x: number; y: number; yaw: number; pitch: number; dragged: boolean; record: boolean } | null>(null); const target = useRef({ yaw: -.3, pitch: 0 });
  const invalidate = useThree(s => s.invalidate);
  const m = useMemo(makeMaterials, []), grooves = [.2, .29, .38, .47, .56, .65, .74];
  useEffect(() => { invalidate(); }, [playing, reducedMotion, invalidate]);
  useEffect(() => () => { Object.values(m).forEach(material => material.dispose()); }, [m]);
  useFrame((_, elapsed) => {
    const delta = Math.min(elapsed, .05), targetSpeed = playing && !reducedMotion ? 2.2 : 0, armTarget = playing ? -.46 : .48;
    speed.current = reducedMotion ? 0 : THREE.MathUtils.damp(speed.current, targetSpeed, 5, delta);
    if (record.current) record.current.rotation.y += speed.current * delta;
    if (arm.current) arm.current.rotation.y = THREE.MathUtils.damp(arm.current.rotation.y, armTarget, 5, delta);
    if (rig.current) { rig.current.rotation.y = THREE.MathUtils.damp(rig.current.rotation.y, target.current.yaw, 6, delta); rig.current.rotation.x = THREE.MathUtils.damp(rig.current.rotation.x, target.current.pitch, 6, delta); }
    const moving = Math.abs(speed.current - targetSpeed) > .001 || Math.abs(speed.current) > .001 || (arm.current && Math.abs(arm.current.rotation.y - armTarget) > .001) || (rig.current && (Math.abs(rig.current.rotation.y - target.current.yaw) > .001 || Math.abs(rig.current.rotation.x - target.current.pitch) > .001));
    if (moving) invalidate(); else { speed.current = targetSpeed; if (arm.current) arm.current.rotation.y = armTarget; if (rig.current) { rig.current.rotation.y = target.current.yaw; rig.current.rotation.x = target.current.pitch; } }
  });
  const move = (event: ThreeEvent<PointerEvent>) => {
    const active = gesture.current;
    if (active && active.id === event.pointerId) { const dx = event.clientX - active.x, dy = event.clientY - active.y; if (Math.hypot(dx, dy) >= 7) active.dragged = true; if (active.dragged) { target.current.yaw = THREE.MathUtils.clamp(active.yaw + dx * .009, -.66, .08); target.current.pitch = THREE.MathUtils.clamp(active.pitch + dy * .005, -.13, .13); invalidate(); } }
    else if (event.pointerType === "mouse") { target.current.yaw = -.3 + event.pointer.x * .075; target.current.pitch = -event.pointer.y * .035; invalidate(); }
  };
  const finish = (event: ThreeEvent<PointerEvent>, cancelled: boolean) => { const active = gesture.current; if (!active || active.id !== event.pointerId) return; gesture.current = null; const capture = event.target as Element; if (capture.hasPointerCapture(event.pointerId)) capture.releasePointerCapture(event.pointerId); if (!cancelled && !active.dragged && active.record) onToggle(); };
  return <group ref={rig} onPointerMove={move} onPointerUp={event => finish(event, false)} onPointerCancel={event => finish(event, true)} onPointerDown={event => { if (gesture.current) return; event.stopPropagation(); gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: target.current.yaw, pitch: target.current.pitch, dragged: false, record: event.object.name === "vinyl-record" }; (event.target as Element).setPointerCapture(event.pointerId); }}>
    <Horn copper={m.copper} inside={m.hornInside} />
    <mesh position={[0, -.72, 0]} material={m.walnut}><boxGeometry args={[3.18, .7, 2.04, 4, 2, 4]} /></mesh><mesh position={[0, -.72, 1.035]} material={m.walnutDark}><boxGeometry args={[2.7, .42, .035]} /></mesh><mesh position={[0, -.34, 0]} material={m.copper}><boxGeometry args={[2.9, .1, 1.77]} /></mesh><mesh position={[0, -.99, .02]} material={m.walnut}><boxGeometry args={[3.36, .15, 2.18, 3, 1, 3]} /></mesh>
    {[-1.36, 1.36].flatMap(x => [-.83, .83].map(z => <mesh key={`${x}${z}`} position={[x, -1.17, z]} material={m.walnutDark}><cylinderGeometry args={[.12, .17, .26, 12]} /></mesh>))}
    <mesh position={[0, -.255, .02]} material={m.groove}><cylinderGeometry args={[.91, .91, .115, 48]} /></mesh>
    <group ref={record} name="record-group" position={[0, -.18, .02]}><mesh name="vinyl-record" material={m.vinyl}><cylinderGeometry args={[.82, .82, .055, 64]} /></mesh>{grooves.map(radius => <mesh key={radius} name="vinyl-record" position={[0, .032, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.groove}><torusGeometry args={[radius, .006, 4, 48]} /></mesh>)}<mesh name="vinyl-record" position={[0, .04, 0]} material={m.orange}><cylinderGeometry args={[.22, .22, .062, 32]} /></mesh><mesh name="vinyl-record" position={[.075, .074, .01]} rotation={[0, .55, 0]} material={m.needle}><boxGeometry args={[.025, .012, .23]} /></mesh></group>
    <mesh position={[0, -.095, .02]} material={m.copper}><cylinderGeometry args={[.035, .035, .21, 12]} /></mesh><group ref={arm} position={[1.14, -.03, .62]}><mesh material={m.copper}><cylinderGeometry args={[.13, .13, .2, 16]} /></mesh><mesh position={[0, .1, 0]} material={m.copper}><torusGeometry args={[.14, .015, 5, 20]} /></mesh><mesh position={[-.52, .05, -.31]} rotation={[.13, 0, Math.PI / 2]} material={m.copper}><cylinderGeometry args={[.04, .045, 1.12, 14]} /></mesh><mesh position={[-1.04, -.035, -.6]} material={m.needle}><boxGeometry args={[.22, .12, .19]} /></mesh><mesh position={[-1.12, -.13, -.66]} material={m.vinyl}><cylinderGeometry args={[.012, .012, .1, 6]} /></mesh></group>
  </group>;
}

const ignoreFailure = () => {};
export function GramophoneScene(props: GramophoneProps & { onFailure?: () => void }) { const onFailure = props.onFailure ?? ignoreFailure; return <Canvas className="h-full w-full" frameloop="demand" dpr={[1, 1.5]} camera={{ position: [3.35, 1.05, 5.25], fov: 34 }} gl={{ alpha: true, antialias: true, powerPreference: "high-performance", stencil: false }} fallback={<ContextFailure onFailure={onFailure} />}><ContextMonitor onFailure={onFailure} /><ambientLight intensity={.35} color="#ffc29a" /><directionalLight position={[-3, 4, 4]} intensity={3.1} color="#ffad62" /><pointLight position={[2.4, 1.6, 1.5]} intensity={11} distance={7} color="#ffd09b" /><pointLight position={[-2, .2, -2]} intensity={3} distance={5} color="#9d4825" /><Model {...props} /></Canvas>; }
function ContextFailure({ onFailure }: { onFailure: () => void }) { useEffect(() => { onFailure(); }, [onFailure]); return null; }
function ContextMonitor({ onFailure }: { onFailure: () => void }) { const canvas = useThree(s => s.gl.domElement); useEffect(() => { const lost = (event: Event) => { event.preventDefault(); onFailure(); }; canvas.addEventListener("webglcontextlost", lost); return () => canvas.removeEventListener("webglcontextlost", lost); }, [canvas, onFailure]); return null; }
