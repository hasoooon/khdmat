import crypto from "crypto";
import { Provider } from "../types";

export function h(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function nl2br(s: string): string {
  return s.replace(/\r?\n/g, "<br>");
}

export function cairoToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function cairoNowMinutesSinceEpoch(): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const utcMs = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.floor(utcMs / 60000);
}

export function dateStrToMinutes(dateStr: string, timeStr = "00:00"): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d) return 0;
  return Math.floor(Date.UTC(y, m - 1, d, hh || 0, mm || 0) / 60000);
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function dayOfWeekArabic(dateStr: string): string {
  const dn = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dn[dt.getUTCDay()] ?? "";
}

export function dayNumber(dateStr: string): number {
  return Number(dateStr.split("-")[2] || 1);
}

export function formatTime12(value: string): string {
  const v = String(value || "").trim();
  const match = v.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (!match) return v;
  let hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour < 12 ? " صباحًا" : " مساءً";
  hour = hour % 12 || 12;
  return `${hour}:${minute}${suffix}`;
}

export function phone(input: unknown): string {
  const arabicDigits: Record<string, string> = {
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9"
  };
  let s = String(input ?? "").replace(/[٠-٩]/g, (ch) => arabicDigits[ch] || ch);
  s = s.replace(/\D/g, "");
  if (s.length === 12 && s.startsWith("20")) {
    s = "0" + s.slice(2);
  }
  return /^01[0125]\d{8}$/.test(s) ? s : "";
}

export function wa(phoneNum: string, text: string): string {
  let p = String(phoneNum || "").replace(/\D/g, "");
  if (p.length === 11 && p[0] === "0") p = "2" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function stars(n: unknown): string {
  const count = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
  return "★".repeat(count) + "☆".repeat(5 - count);
}

export function videoHtml(u: string): string {
  if (!u) return "";
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (yt) return `<iframe src="https://www.youtube.com/embed/${yt[1]}" allowfullscreen></iframe>`;
  const vm = u.match(/vimeo\.com\/(\d+)/);
  if (vm) return `<iframe src="https://player.vimeo.com/video/${vm[1]}" allowfullscreen></iframe>`;
  return `<video controls src="${h(u)}"></video>`;
}

export function avatar(p: Partial<Provider>, s = 64): string {
  const st = `width:${s}px;height:${s}px`;
  if (p.photo) {
    return `<img class="av" style="${st}" src="${h(p.photo)}" alt="">`;
  }
  const initial = Array.from(String(p.name || "?"))[0] || "?";
  return `<span class="av ph" style="${st};font-size:${Math.round(s / 2.2)}px">${h(initial)}</span>`;
}

export function provCard(r: Provider): string {
  let tags =
    (r.spec ? `<span class="tag">${h(r.spec)}</span> ` : "") +
    (r.title ? `<span class="tag t2">${h(r.title)}</span>` : "");
  if (!tags) tags = `<span class="tag">${h(r.cat)}</span>`;
  const rate = r.rc
    ? `<span class="star">★</span> <b>${h(r.rate)}</b> <small class="mut">(${r.rc})</small>`
    : `<small class="mut">جديد</small>`;
  const fee = r.fee ? ` <span class="fee">💵 ${Math.trunc(Number(r.fee))} ج</span>` : "";
  return `<div class="pc"><a class="pc-m" href="/provider/${r.id}">${avatar(r, 76)}<div><h3>${h(r.name)}</h3><div>${tags}</div><div class="mut">📍 ${h((r.gov || "") + " - " + (r.city || ""))}</div><div>${rate}${fee}</div></div></a>` +
    `<div class="pc-a"><a class="btn" href="/book/${r.id}">احجز الآن</a><a class="btn btn2" href="/provider/${r.id}">الملف</a></div></div>`;
}

export function randomCode(bytes = 8): string {
  return crypto.randomBytes(bytes).toString("hex").toUpperCase();
}
