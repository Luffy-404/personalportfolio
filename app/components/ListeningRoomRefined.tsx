"use client";

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { GramophonePlayer } from "./GramophonePlayer";

const track = {
  title: "Makhmali",
  artist: "Rito Riba",
  album: "Dilfek EP",
  src: "/audio/makhmali-rito-riba.mp3",
};

const formatTime = (seconds: number) => !Number.isFinite(seconds)
  ? "0:00"
  : `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;

export function ListeningRoomRefined() {
  const prefersReducedMotion = useReducedMotion();
  const audioRef = useRef<HTMLAudioElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(177);
  const [currentTime, setCurrentTime] = useState(17);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [error, setError] = useState("");
  const reduceMotion = reducedMotion || Boolean(prefersReducedMotion);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduceMotion || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { section.classList.add("motion-revealed"); observer.disconnect(); } }, { threshold: .1 });
    observer.observe(section);
    return () => observer.disconnect();
  }, [reduceMotion]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        setError("");
        await audio.play();
      } catch {
        setError("Playback was blocked by this browser. Please try again.");
      }
    } else audio.pause();
  }, []);
  const toggleFromScene = useCallback(() => { void toggle(); }, [toggle]);

  const progress = duration ? `${(currentTime / duration) * 100}%` : "0%";
  const setProgress = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    if (audioRef.current) audioRef.current.currentTime = next;
    setCurrentTime(next);
  };
  const setVolumeFromRange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    if (audioRef.current) {
      audioRef.current.volume = next;
      audioRef.current.muted = false;
    }
    setMuted(false);
    setVolume(next);
  };

  return <motion.section ref={sectionRef} id="listening-room" className="listening-room--three" aria-labelledby="listening-room-title">
    <div className="three-player__intro">
      <motion.p className="three-player__eyebrow">Personal selection <span>·</span> Side A <i /></motion.p>
      <motion.h2 id="listening-room-title">
        {["The", "Listening", "Room"].map(line => <motion.span key={line}>{line}</motion.span>)}
      </motion.h2>
      <motion.p>A little music break. A collection of sounds that mean something to me.</motion.p>
    </div>

    <motion.div className={`three-player__gramophone ${isPlaying ? "is-playing" : ""}`}>
      <div className="three-player__canvas">
        <GramophonePlayer playing={isPlaying} reducedMotion={reduceMotion} onToggle={toggleFromScene} />
      </div>
      <span>Tap the record to {isPlaying ? "pause" : "play"}</span>
    </motion.div>

    <motion.div className="three-player__card">
      <div className="three-player__card-top"><span>Now playing</span><span aria-label="More options">•••</span></div>
      <div className="three-player__track">
        <div><h3>{track.title}</h3><p>{track.artist}</p><small>{track.album}</small></div>
      </div>
      <div className={`three-player__meter ${isPlaying && !reducedMotion ? "is-playing" : ""}`} aria-hidden="true">
        {Array.from({ length: 29 }, (_, index) => <i key={index} style={{ height: `${6 + ((index * 7) % 19)}px`, ["--i" as string]: index }} />)}
      </div>
      <label className="sr-only" htmlFor="listening-progress">Track progress</label>
      <input id="listening-progress" className="three-player__range" type="range" min="0" max={duration} value={currentTime} onChange={setProgress} style={{ ["--progress" as string]: progress }} />
      <div className="three-player__times"><time>{formatTime(currentTime)}</time><time>{formatTime(duration)}</time></div>
      <div className="three-player__controls">
        <button type="button" className={repeat ? "is-active" : ""} onClick={() => { const next = !repeat; setRepeat(next); if (audioRef.current) audioRef.current.loop = next; }} aria-label="Toggle repeat"><Repeat2 /></button>
        <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = 0; setCurrentTime(0); }} aria-label="Previous track"><SkipBack /></button>
        <motion.button type="button" className="three-player__play" onClick={() => void toggle()} aria-label={isPlaying ? "Pause track" : "Play track"} whileHover={reduceMotion ? undefined : { scale: 1.05 }} whileTap={reduceMotion ? undefined : { scale: 0.94 }}>{isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</motion.button>
        <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = 0; setCurrentTime(0); }} aria-label="Next track"><SkipForward /></button>
        <button type="button" aria-label="Shuffle playlist"><Shuffle /></button>
      </div>
      <div className="three-player__volume">
        <button type="button" onClick={() => { const next = !muted; if (audioRef.current) audioRef.current.muted = next; setMuted(next); }} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX /> : <Volume2 />}</button>
        <label className="sr-only" htmlFor="listening-volume">Volume</label>
        <input id="listening-volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={setVolumeFromRange} />
      </div>
      <p className="three-player__status" role="status">{error}</p>
      <audio ref={audioRef} src={track.src} preload="metadata" onLoadedMetadata={event => { setDuration(event.currentTarget.duration); event.currentTarget.volume = volume; }} onTimeUpdate={event => setCurrentTime(event.currentTarget.currentTime)} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onError={() => setError("The local Makhmali audio file could not be loaded.")} />
    </motion.div>
  </motion.section>;
}
