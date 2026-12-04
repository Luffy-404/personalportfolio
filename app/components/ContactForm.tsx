"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { budgetOptions, type Currency } from "../lib/contact-options";

function Dropdown({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false), [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null);
  const id = label.toLowerCase().replace(/\s/g, "-");
  useEffect(() => { const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); }; document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close); }, []);
  const select = (index: number) => { onChange(options[index]); setOpen(false); trigger.current?.focus(); };
  const key = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") { setOpen(false); return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); if (!open) { setActive(Math.max(0, options.indexOf(value))); setOpen(true); } else setActive(current => (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length); }
    if ((event.key === "Enter" || event.key === " ") && open) { event.preventDefault(); select(active); }
  };
  return <div className="contact-select" ref={root}><span id={`${id}-label`}>{label}</span><button ref={trigger} type="button" role="combobox" className="contact-select__trigger" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open ? `${id}-option-${active}` : undefined} onKeyDown={key} onClick={() => { setActive(Math.max(0, options.indexOf(value))); setOpen(!open); }}><span id={`${id}-value`}>{value || "Select budget"}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>{open && <ul id={`${id}-list`} role="listbox" aria-labelledby={`${id}-label`} className="contact-select__list">{options.map((option, index) => <li key={option} id={`${id}-option-${index}`} role="option" aria-selected={value === option} className={index === active ? "is-active" : ""} onMouseEnter={() => setActive(index)} onClick={() => select(index)}>{option}</li>)}</ul>}</div>;
}

export function ContactForm() {
  const [currency, setCurrency] = useState<Currency>("INR"), [budget, setBudget] = useState(""), [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle"), [notice, setNotice] = useState("");
  const lock = useRef(false), attempt = useRef<{ fingerprint: string; id: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (lock.current) return;
    const form = event.currentTarget, data = new FormData(form);
    const payload = { name: String(data.get("name") || "").trim(), email: String(data.get("email") || "").trim(), currency, budget, details: String(data.get("details") || "").trim(), website: String(data.get("website") || "") };
    if (!form.reportValidity() || !budget) { setStatus("error"); setNotice("Please complete every field and select a budget."); return; }
    const fingerprint = JSON.stringify(payload);
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, id: crypto.randomUUID() };
    lock.current = true; setStatus("sending"); setNotice("");
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.id }, body: fingerprint });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "We couldn't send your message. Please try again.");
      form.reset(); setCurrency("INR"); setBudget(""); attempt.current = null; setStatus("success"); setNotice("Thanks! Your enquiry has been sent.");
    } catch (error) { setStatus("error"); setNotice(error instanceof Error ? error.message : "We couldn't send your message. Please try again."); }
    finally { lock.current = false; }
  }
  return <form className="contact-form" onSubmit={submit}>
    <label>Name<input name="name" required maxLength={100} autoComplete="name" placeholder="Your name" /></label>
    <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="you@email.com" /></label>
    <Dropdown label="Currency" value={currency} options={["INR", "USD"]} onChange={value => { setCurrency(value as Currency); setBudget(""); }} />
    <Dropdown label="Budget" value={budget} options={budgetOptions[currency]} onChange={setBudget} />
    <label>Project details<textarea name="details" required minLength={10} maxLength={5000} placeholder="Tell me about your project" rows={4} /></label>
    <div className="contact-honeypot" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    <button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Start a conversation"}</button>
    {notice && <p className="form-notice" role={status === "error" ? "alert" : "status"}>{notice}</p>}
  </form>;
}
