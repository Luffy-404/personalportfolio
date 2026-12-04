import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { Resend } from "resend";
import { budgetOptions, type Currency } from "../../lib/contact-options";

export const runtime = "nodejs";
const MAX_BYTES = 12 * 1024;
const WINDOW_MS = 15 * 60 * 1000;
const WINDOW_LIMIT = 3;
const MAX_IPS = 10_000;
// Best-effort only: this map is local to one server instance and resets on restart.
const requestsByIp = new Map<string, number[]>();
let lastCleanup = 0;

function clientIp(request: Request): string {
  // The deployment proxy must overwrite these headers; otherwise clients can spoof them.
  const candidate = (request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return isIP(candidate) ? candidate.toLowerCase() : "unknown";
}

function retryAfter(request: Request): number {
  const now = Date.now();
  if (now - lastCleanup >= 60_000) {
    for (const [ip, timestamps] of requestsByIp) if (timestamps[timestamps.length - 1] <= now - WINDOW_MS) requestsByIp.delete(ip);
    lastCleanup = now;
  }
  const ip = clientIp(request);
  const recent = (requestsByIp.get(ip) || []).filter(time => time > now - WINDOW_MS);
  if (recent.length >= WINDOW_LIMIT) return Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
  // Refuse new buckets when full rather than evicting an active limit.
  if (!requestsByIp.has(ip) && requestsByIp.size >= MAX_IPS) return 60;
  recent.push(now);
  requestsByIp.set(ip, recent);
  return 0;
}

async function readBody(request: Request) {
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) throw new Error("size");
  if (!request.body) throw new Error("body");
  const reader = request.body.getReader(); let total = 0; const chunks: Uint8Array[] = [];
  while (true) { const { done, value } = await reader.read(); if (done) break; total += value.byteLength; if (total > MAX_BYTES) { await reader.cancel(); throw new Error("size"); } chunks.push(value); }
  const bytes = new Uint8Array(total); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const clean = (value: unknown) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
const reply = (body: object, status: number, headers?: HeadersInit) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ error: "Invalid request." }, 415);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ error: "Invalid request origin." }, 403);
  let raw: unknown;
  try { raw = await readBody(request); } catch (error) { return reply({ error: "Invalid or oversized request." }, error instanceof Error && error.message === "size" ? 413 : 400); }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return reply({ error: "Invalid request." }, 400);
  const body = raw as Record<string, unknown>;
  if (clean(body.website)) return reply({ ok: true }, 200);
  const name = clean(body.name), email = clean(body.email), details = clean(body.details), currency = clean(body.currency), budget = clean(body.budget);
  if (name.length < 2 || name.length > 100 || /[\r\n]/.test(name) || email.length > 254 || /[\r\n\s]/.test(email) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || details.length < 10 || details.length > 5000 || !Object.hasOwn(budgetOptions, currency) || !(budgetOptions[currency as Currency] as readonly string[]).includes(budget)) return reply({ error: "Please check your details and try again." }, 400);
  const id = request.headers.get("idempotency-key") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return reply({ error: "Invalid submission identifier. Please refresh and try again." }, 400);
  const wait = retryAfter(request);
  if (wait) return reply({ error: "Too many enquiries. Please try again later." }, 429, { "Retry-After": String(wait) });
  const key = process.env.RESEND_API_KEY, recipient = process.env.CONTACT_RECIPIENT_EMAIL, from = process.env.CONTACT_FROM_EMAIL || "onboarding@resend.dev";
  if (!key || !recipient) { console.error("Contact email server configuration is missing."); return reply({ error: "The contact form is temporarily unavailable. Please try again later." }, 503); }
  const hash = createHash("sha256").update(JSON.stringify({ name, email, currency, budget, details })).digest("hex").slice(0, 32);
  try {
    const resend = new Resend(key);
    const { data, error } = await resend.emails.send({ from, to: [recipient], replyTo: email, subject: `New Portfolio Enquiry — ${name}`, text: `New portfolio enquiry\n\nName: ${name}\nEmail: ${email}\nCurrency: ${currency}\nBudget: ${budget}\n\nProject details:\n${details}`, html: `<div style="font-family:Arial,sans-serif;color:#272323;line-height:1.6;max-width:640px;margin:auto"><h1 style="color:#c4542e;font-size:24px">New portfolio enquiry</h1><p>A visitor has sent a project enquiry through your portfolio.</p><table style="border-collapse:collapse;width:100%"><tr><th align="left" style="padding:8px 12px;border-bottom:1px solid #ddd">Name</th><td style="padding:8px 12px;border-bottom:1px solid #ddd">${escapeHtml(name)}</td></tr><tr><th align="left" style="padding:8px 12px;border-bottom:1px solid #ddd">Email</th><td style="padding:8px 12px;border-bottom:1px solid #ddd">${escapeHtml(email)}</td></tr><tr><th align="left" style="padding:8px 12px;border-bottom:1px solid #ddd">Budget</th><td style="padding:8px 12px;border-bottom:1px solid #ddd">${escapeHtml(currency)} · ${escapeHtml(budget)}</td></tr></table><h2 style="font-size:18px;margin-top:24px">Project details</h2><p style="white-space:pre-wrap">${escapeHtml(details)}</p></div>` }, { idempotencyKey: `portfolio/${id}/${hash}` });
    if (error || !data?.id) { console.error("Resend contact send failed:", error?.name, error?.message); return reply({ error: "We couldn't send your message. Please try again later." }, 502); }
    console.info("Contact email accepted by Resend; ID:", data.id);
    return reply({ ok: true }, 200);
  } catch (error) { console.error("Resend contact request failed:", error instanceof Error ? error.message : "unknown"); return reply({ error: "We couldn't send your message. Please try again later." }, 502); }
}
