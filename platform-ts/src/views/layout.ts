import { Request } from "express";
import { cfg, q } from "../services/db";
import { h, nl2br } from "../utils/helpers";

export async function renderHead(req: Request, title = "", full = false): Promise<string> {
  const siteName = await cfg("site_name", "منصة الحجز");
  const c = h(await cfg("color", "#2563eb"));
  const bg = h(await cfg("bg", "#f6f8fc"));
  const tx = h(await cfg("text", "#1e293b"));
  const c2 = h(await cfg("accent2", "#7657d5"));
  const logo = await cfg("logo");
  const showNavCats = (await cfg("show_nav_cats", "1")) === "1";
  const showCats = (await cfg("show_cats", "1")) === "1";
  const showNavFeatures = (await cfg("show_nav_features", "1")) === "1";
  const showFeatures = (await cfg("show_features", "1")) === "1";
  const u = req.currentUser;

  const roleDashboard: Record<string, string> = {
    owner: "/admin",
    manager: "/admin",
    developer: "/dev",
    clinic: "/doctor"
  };

  let navHtml = "";
  if (showNavCats && showCats) navHtml += `<a class="l" href="/#cats">الأقسام</a>`;
  if (showNavFeatures && showFeatures) navHtml += `<a class="l" href="/#features">المميزات</a>`;
  navHtml += `<a class="l" href="/register">انضم كمقدم خدمة</a>`;
  if (u) {
    const pg = roleDashboard[u.role] || "/";
    navHtml += `<a class="l" href="${pg}">لوحتي</a><a class="l" href="/login?out=1">خروج</a>`;
  } else {
    navHtml += `<a class="btn" href="/login">دخول</a>`;
  }

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title ? `${title} - ${siteName}` : siteName)}</title>
<script>window.CSRF=${JSON.stringify(req.sessionData.csrf)};</script>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
:root{--c:${c};--c2:${c2};--bg:${bg};--tx:${tx};--card:#fff;--bd:#e4eaf4;--mut:#71809a;--soft:color-mix(in srgb,var(--c) 10%,var(--card));--sh:0 14px 38px rgba(24,45,90,.08)}
html[data-theme=dark]{--bg:#0b1220;--tx:#e6edf7;--card:#111c2e;--bd:#29384d;--mut:#a5b4c8;--soft:color-mix(in srgb,var(--c) 18%,var(--card));--sh:0 12px 34px #0005;color-scheme:dark}
html[data-theme=light]{color-scheme:light}
*{box-sizing:border-box}html{scroll-behavior:smooth}img{max-width:100%}a{color:inherit}
body{font-family:Cairo,Tahoma,Arial,sans-serif;margin:0;background:radial-gradient(ellipse at 8% 0%,color-mix(in srgb,var(--c) 8%,transparent),transparent 34%),var(--bg);color:var(--tx);line-height:1.8;transition:background .25s,color .25s}
.nav{position:sticky;top:0;z-index:50;background:color-mix(in srgb,var(--card) 92%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--bd);box-shadow:0 5px 24px rgba(20,35,70,.045)}
.nav .in{min-height:70px;max-width:1240px;margin:auto;padding:10px 22px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:9px;font-weight:800;font-size:23px;letter-spacing:-.4px;color:var(--c);text-decoration:none}
.brand:before{content:'';width:10px;height:28px;border-radius:8px;background:linear-gradient(180deg,var(--c),var(--c2));display:inline-block}
.brand img{height:38px;border-radius:8px}
.links{display:flex;align-items:center;gap:4px;margin-inline-start:auto}
.nav a.l{padding:7px 13px;border-radius:10px;text-decoration:none;font-weight:600;color:var(--mut)}.nav a.l:hover{background:var(--soft);color:var(--c)}
main,.wrap{max-width:1240px;margin:34px auto;padding:0 22px}
button,.btn{background:linear-gradient(115deg,var(--c),var(--c2));color:#fff;border:0;padding:11px 20px;border-radius:13px;cursor:pointer;font:inherit;font-weight:700;text-decoration:none;display:inline-block;transition:.2s;box-shadow:0 8px 20px rgba(61,91,220,.19)}
button:hover,.btn:hover{filter:saturate(1.1) brightness(1.04);transform:translateY(-2px);box-shadow:0 12px 24px rgba(61,91,220,.23)}
button:disabled{opacity:.5;cursor:not-allowed;transform:none}
.btn2,.ib{background:var(--soft);color:var(--c);border:1px solid color-mix(in srgb,var(--c) 12%,var(--bd));box-shadow:none}.red{background:#dc4b58;color:white;box-shadow:none}.green{background:#159b70;color:white;box-shadow:none}
.ib{width:40px;height:40px;padding:0;border-radius:12px;font-size:18px}
.theme-toggle{width:42px;height:42px;min-width:42px;padding:0;display:inline-flex;align-items:center;justify-content:center;border-radius:14px;box-shadow:none;transition:transform .2s,background .2s,color .2s}
.theme-toggle svg{width:21px;height:21px;display:block;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.theme-toggle:hover{transform:translateY(-2px) rotate(8deg)}.burger{display:none}
.hero{text-align:center;padding:92px 20px 112px;background:radial-gradient(700px 340px at 82% 0%,color-mix(in srgb,var(--c) 18%,transparent),transparent),radial-gradient(650px 340px at 8% 100%,color-mix(in srgb,var(--c2) 14%,transparent),transparent),var(--bg)}
.hero h1{font-size:clamp(28px,5vw,50px);font-weight:800;margin:0 0 14px;line-height:1.3;letter-spacing:-1px}.hero p{font-size:18px;color:var(--mut);max-width:680px;margin:0 auto 28px;line-height:2}.hero .acts{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}.hero .btn{padding:13px 30px;font-size:17px}
section{padding:42px 0}.sec-t{text-align:center;margin-bottom:26px}.sec-t h2{font-size:28px;font-weight:800;margin:0;letter-spacing:-.4px}.sec-t p{color:var(--mut);margin:6px 0 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}.pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
.feat,.pc,.card,.step{border-radius:20px;border:1px solid var(--bd);box-shadow:0 5px 22px rgba(20,35,70,.035);background:var(--card)}
.feat{padding:25px;transition:.25s;text-decoration:none;display:block}.feat:hover,.pc:hover{transform:translateY(-3px);box-shadow:var(--sh);border-color:var(--c)}
.ico{width:58px;height:58px;border-radius:16px;background:var(--soft);display:flex;align-items:center;justify-content:center;font-size:30px;margin-bottom:12px}
.feat h3{margin:0 0 4px;font-size:19px}.feat p{margin:0;color:var(--mut);font-size:15px}.cat .go{display:inline-block;margin-top:12px;color:var(--c);font-weight:700}.cat small{display:inline-block;background:var(--soft);color:var(--c);border-radius:20px;padding:0 10px;margin:8px 4px 0 0;font-size:12px}
.stats{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:-50px;position:relative}.stat{background:var(--card);border-radius:18px;padding:17px 28px;min-width:150px;text-align:center;border:1px solid var(--bd);box-shadow:var(--sh)}.stat b{font-size:30px;color:var(--c);display:block;line-height:1.3}
.step{position:relative;padding:28px 22px}.step span{position:absolute;top:-16px;right:20px;background:var(--c);color:#fff;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800}.step h3{margin:0 0 4px}.step p{margin:0;color:var(--mut)}
.cta{background:var(--soft);border:1px solid color-mix(in srgb,var(--c) 28%,var(--card));border-radius:24px;padding:46px 24px;text-align:center}.cta h2{margin:0 0 8px}.cta p{color:var(--mut);margin:0 0 18px}
.video{aspect-ratio:16/9;max-width:860px;margin:auto;border-radius:20px;overflow:hidden;border:1px solid var(--bd);background:#000}.video iframe,.video video{width:100%;height:100%;border:0}
.card{padding:24px;margin-bottom:18px}.mut{color:var(--mut)}.empty{text-align:center;padding:40px;color:var(--mut)}
label{font-weight:600;font-size:14px;color:var(--mut);display:inline-block;margin-bottom:3px}
input,select,textarea{width:100%;padding:10px 13px;min-height:46px;margin:4px 0 12px;border:1px solid var(--bd);border-radius:12px;font:inherit;background:var(--bg);color:var(--tx)}
textarea{min-height:90px}
input:focus,select:focus,textarea:focus{outline:3px solid color-mix(in srgb,var(--c) 28%,transparent);border-color:var(--c)}
input[type=checkbox],input[type=radio]{width:auto;min-height:auto;margin:0 0 0 6px}
.row{display:flex;gap:12px;flex-wrap:wrap}.row>*{flex:1;min-width:160px}
table{width:100%;border-collapse:collapse;min-width:650px}td,th{padding:12px 13px;border-bottom:1px solid var(--bd);text-align:right}th{color:var(--mut);font-size:14px;background:var(--soft);font-weight:800}
tr:hover td{background:color-mix(in srgb,var(--soft) 48%,var(--card))}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.tabs a{display:inline-block;padding:9px 15px;background:var(--card);border-radius:12px;margin:0;text-decoration:none;font-weight:600;border:1px solid var(--bd);transition:.18s}.tabs a:hover{background:var(--soft);border-color:var(--c);color:var(--c)}
.ok,.err{border:1px solid transparent;padding:13px 16px;border-radius:12px;margin-bottom:12px;font-weight:600}.ok{background:#eaf8f1;color:#13794f;border-color:#c9eedb}.err{background:#fff0f0;color:#bd3544;border-color:#ffd6d8}
.tag{display:inline-block;background:var(--soft);color:var(--c);padding:1px 11px;border-radius:20px;font-size:13px;font-weight:700}.tag.t2{background:transparent;border:1px solid var(--bd);color:var(--mut)}.star{color:#f59e0b;letter-spacing:2px}.fee{font-weight:700;color:#16a34a;font-size:14px}
.av{border-radius:50%;object-fit:cover;display:inline-block;vertical-align:middle;flex:none;border:3px solid var(--card);box-shadow:0 2px 10px #0002}.av.ph{display:inline-flex;align-items:center;justify-content:center;background:var(--soft);color:var(--c);font-weight:800}
.pc{padding:20px;transition:.25s;display:flex;flex-direction:column;gap:14px}
.pc-m{display:flex;gap:14px;align-items:center;text-decoration:none}.pc-m h3{margin:0 0 2px;font-size:18px}.pc-a{display:flex;gap:8px}.pc-a .btn{flex:1;text-align:center;padding:9px;min-height:42px}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 16px}.chip{padding:7px 16px;border-radius:30px;background:var(--card);border:1px solid var(--bd);text-decoration:none;font-weight:600;font-size:14px}.chip:hover{border-color:var(--c);color:var(--c)}.chip.on{background:var(--c);color:#fff;border-color:var(--c)}
.prof{padding:0;overflow:hidden}.prof .cover{height:150px;background:linear-gradient(120deg,var(--c),var(--c2) 70%,color-mix(in srgb,var(--c2) 70%,white))}
.prof-in{display:flex;gap:18px;align-items:flex-end;margin:-52px 22px 0;flex-wrap:wrap}.prof-in .av{border-width:5px}.prof-in h1{margin:6px 0}.prof .acts{padding:18px 22px 22px;display:flex;gap:10px;flex-wrap:wrap}
.two{display:grid;grid-template-columns:2fr 1fr;gap:16px;align-items:start}.il{list-style:none;padding:0;margin:0}.il li{padding:9px 0;border-bottom:1px solid var(--bd)}.il li:last-child{border:0}
.days{display:flex;gap:8px;overflow:auto;padding:4px 0 10px}.day{min-width:72px;text-align:center;padding:9px 6px;border:1px solid var(--bd);border-radius:14px;text-decoration:none;background:var(--card);line-height:1.4}.day b{display:block;font-size:20px}.day.on{background:var(--c);color:#fff;border-color:var(--c)}
.slots{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 14px}.slots input{display:none}.slots label{padding:9px 16px;border:1px solid var(--bd);border-radius:12px;cursor:pointer;font-weight:700;margin:0;background:var(--card);color:var(--tx)}.slots input:checked+label{background:var(--c);color:#fff;border-color:var(--c)}
footer{margin-top:76px;padding:0;background:linear-gradient(145deg,color-mix(in srgb,var(--c) 7%,var(--card)),var(--card) 58%);border-top:1px solid var(--bd);color:var(--mut);text-align:right;overflow:hidden}
.footer-shell{max-width:1200px;margin:auto;padding:42px 22px 20px}.footer-main{display:grid;grid-template-columns:1.35fr 1fr 1.15fr;gap:34px;align-items:start}.footer-brand{display:flex;align-items:center;gap:11px;color:var(--tx);font-size:22px;font-weight:800;text-decoration:none}.footer-brand-mark{width:42px;height:42px;display:grid;place-items:center;border-radius:14px;background:linear-gradient(135deg,var(--c),var(--c2));color:#fff;box-shadow:0 8px 20px color-mix(in srgb,var(--c) 24%,transparent)}.footer-brand-mark svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.footer-note{max-width:390px;margin:13px 0 0;line-height:2;font-size:14px}.footer-heading{font-size:15px;font-weight:800;color:var(--tx);margin:5px 0 14px}.footer-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px}.footer-links a,.footer-contact-item{color:var(--mut);text-decoration:none;font-size:14px;display:flex;align-items:center;gap:9px;transition:color .18s}.footer-links a:hover,.footer-contact-item:hover{color:var(--c)}.footer-contact{display:grid;gap:12px;margin:0}.footer-contact-item svg{width:18px;height:18px;flex:none;color:var(--c);fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.footer-social{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}.footer-social a{width:42px;height:42px;margin:0;display:grid;place-items:center;border-radius:14px;background:var(--card);border:1px solid var(--bd);color:var(--mut);text-decoration:none;box-shadow:0 4px 14px #0f172a08;transition:transform .2s,color .2s,border-color .2s,background .2s}.footer-social a:hover{transform:translateY(-3px);color:#fff;background:var(--c);border-color:var(--c)}.footer-social svg{width:20px;height:20px;display:block;fill:currentColor}.footer-bottom{border-top:1px solid var(--bd);margin-top:34px;padding-top:17px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;font-size:12px}.footer-bottom span{color:var(--mut)}.wa-float{position:fixed;z-index:90;bottom:22px;left:22px;width:54px;height:54px;display:grid;place-items:center;border-radius:18px;background:#16a34a;color:#fff;text-decoration:none;box-shadow:0 10px 28px #16a34a55;transition:transform .2s}.wa-float:hover{transform:translateY(-3px) scale(1.04)}.wa-float svg{width:27px;height:27px;fill:currentColor}
.live-big{min-height:280px;display:flex;align-items:center;justify-content:center}.live-big .idle{text-align:center;color:var(--mut)}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:#ef4444;margin-right:6px}.dot.on{background:#22c55e;box-shadow:0 0 0 4px #22c55e33}.pulse{animation:pl 1.2s}@keyframes pl{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--c) 60%,transparent)}100%{box-shadow:0 0 0 34px transparent}}
@media(max-width:760px){.burger{display:inline-flex;align-items:center;justify-content:center}.links{display:none;order:10;width:100%;flex-direction:column;align-items:stretch;margin:0}.links.open{display:flex}.brand{margin-inline-end:auto}.two{grid-template-columns:1fr}.hero{padding:58px 15px 82px}.pgrid{grid-template-columns:1fr}.footer-shell{padding:32px 18px 17px}.footer-main{grid-template-columns:1fr;gap:25px}.footer-note{max-width:none}.footer-bottom{margin-top:25px}.footer-links{max-width:420px}.wa-float{bottom:16px;left:16px;width:50px;height:50px;border-radius:16px}main,.wrap{margin:20px auto;padding-inline:14px}.nav .in{padding:9px 14px}.card{padding:17px;border-radius:16px}.tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.tabs a{text-align:center;font-size:13px;padding:9px 6px}.row>*{min-width:100%}.pc{padding:15px}.pc-a{flex-wrap:wrap}.pc-a .btn{min-width:calc(50% - 5px)}.stat{flex:1;min-width:125px;padding:13px 15px}}
</style>
<script>(function(){try{var t=localStorage.getItem("platform-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}})();</script>
</head>
<body>
<div class="nav">
  <div class="in">
    <a class="brand" href="/">${logo ? `<img src="/${h(logo)}" alt="">` : ""}${h(siteName)}</a>
    <div class="links" id="lk">${navHtml}</div>
    <button type="button" class="ib theme-toggle" id="themeToggle" onclick="togglePlatformTheme()" aria-label="التبديل بين الوضع الفاتح والداكن" title="التبديل بين الوضع الفاتح والداكن"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z"/></svg></button>
    <button class="ib burger" onclick="document.getElementById('lk').classList.toggle('open')" aria-label="القائمة">☰</button>
  </div>
</div>
${full ? "" : "<main>"}`;
}

export async function renderFoot(full = false): Promise<string> {
  const site = h(await cfg("site_name", "منصة الحجز"));
  const footerNote = await cfg("footer");
  const contactEnabled = (await cfg("footer_contact_enabled", "1")) === "1";
  const rawPhone = await cfg("footer_phone");
  const phoneClean = rawPhone.replace(/[^0-9+]/g, "");
  const email = await cfg("footer_email");
  const address = await cfg("footer_address");
  const fb = await cfg("footer_facebook");
  const ig = await cfg("footer_instagram");
  const waEnabled = (await cfg("whatsapp_enabled", "0")) === "1";
  const waRaw = await cfg("whatsapp_number");

  let socialHtml = "";
  if (contactEnabled) {
    if (fb) socialHtml += `<a href="${h(fb)}" target="_blank" rel="noopener noreferrer" aria-label="فيسبوك" title="فيسبوك"><svg viewBox="0 0 24 24"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.2H7.5V13h2.7v8h3.3z"/></svg></a>`;
    if (ig) socialHtml += `<a href="${h(ig)}" target="_blank" rel="noopener noreferrer" aria-label="إنستجرام" title="إنستجرام"><svg viewBox="0 0 24 24"><path d="M7.5 2.8h9A4.7 4.7 0 0 1 21.2 7.5v9a4.7 4.7 0 0 1-4.7 4.7h-9a4.7 4.7 0 0 1-4.7-4.7v-9a4.7 4.7 0 0 1 4.7-4.7zm0 2A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7h-9z"/><path d="M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zm0 2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6zm5.1-3.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z"/></svg></a>`;
  }

  let contactHtml = "";
  if (contactEnabled) {
    contactHtml += `<div class="footer-contact">`;
    if (phoneClean) contactHtml += `<a class="footer-contact-item" href="tel:${h(phoneClean)}"><svg viewBox="0 0 24 24"><path d="M5 3h4l2 5-2.5 1.5a15 15 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z"/></svg><span>${h(rawPhone)}</span></a>`;
    if (email) contactHtml += `<a class="footer-contact-item" href="mailto:${h(email)}"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span>${h(email)}</span></a>`;
    if (address) contactHtml += `<div class="footer-contact-item"><svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><span>${h(address)}</span></div>`;
    contactHtml += `</div>`;
  } else {
    contactHtml += `<span class="mut">يمكنك التواصل معنا من خلال صفحاتنا الاجتماعية.</span>`;
  }

  let waFloatHtml = "";
  if (waEnabled && waRaw) {
    let waNumber = waRaw.replace(/\D+/g, "");
    if (waNumber.length === 11 && waNumber[0] === "0") waNumber = "2" + waNumber;
    if (waNumber) {
      waFloatHtml = `<a class="wa-float" href="https://wa.me/${h(waNumber)}" target="_blank" rel="noopener noreferrer" aria-label="تواصل عبر واتساب" title="تواصل عبر واتساب"><svg viewBox="0 0 24 24"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.1 4 4.1-1.1A10 10 0 1 0 12.04 2zm0 18.1a8.1 8.1 0 0 1-4.1-1.1l-.3-.2-2.4.7.7-2.3-.2-.3a8.1 8.1 0 1 1 6.3 3.2zm4.5-6.1c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.8.9-.3.2-.5.1a6.6 6.6 0 0 1-1.9-1.2 7.2 7.2 0 0 1-1.3-1.6c-.1-.2 0-.3.1-.4l.4-.5c.1-.1.1-.3.2-.4s0-.3 0-.4-.5-1.2-.7-1.6c-.2-.4-.4-.4-.5-.4h-.5c-.2 0-.4.1-.6.3s-.8.8-.8 1.9.8 2.2.9 2.3a9.2 9.2 0 0 0 3.5 3.1c.5.2.9.4 1.2.5.5.2 1 .2 1.4.1.4-.1 1.4-.6 1.6-1.1s.2-1 .2-1.1-.2-.2-.4-.3z"/></svg></a>`;
    }
  }

  return `${full ? "" : "</main>"}
<footer>
  <div class="footer-shell">
    <div class="footer-main">
      <div class="footer-about">
        <a class="footer-brand" href="/"><span class="footer-brand-mark"><svg viewBox="0 0 24 24"><path d="M4 19V5l8 7 8-7v14"/><path d="M8 19v-5m8 5v-5"/></svg></span><span>${site}</span></a>
        ${footerNote ? `<div class="footer-note">${nl2br(h(footerNote))}</div>` : ""}
        <div class="footer-social" aria-label="روابط التواصل الاجتماعي">${socialHtml}</div>
      </div>
      <div>
        <div class="footer-heading">روابط سريعة</div>
        <nav class="footer-links"><a href="/">الرئيسية</a><a href="/category">الأقسام</a><a href="/register">انضم إلينا</a><a href="/login">تسجيل الدخول</a></nav>
      </div>
      <div>
        <div class="footer-heading">تواصل معنا</div>
        ${contactHtml}
      </div>
    </div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} ${site} — جميع الحقوق محفوظة</span><span>صُمم لتجربة حجز أسهل</span></div>
  </div>
</footer>
${waFloatHtml}
<script>
function syncPlatformThemeButton(){var d=document.documentElement.getAttribute("data-theme")==="dark",b=document.getElementById("themeToggle");if(b){b.innerHTML=d?"<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42\"/></svg>":"<svg viewBox=\"0 0 24 24\"><path d=\"M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z\"/></svg>";b.setAttribute("aria-label",d?"التبديل إلى الوضع الفاتح":"التبديل إلى الوضع الداكن");b.setAttribute("title",d?"الوضع الفاتح":"الوضع الداكن")}}
function togglePlatformTheme(){var d=document.documentElement.getAttribute("data-theme")==="dark",t=d?"light":"dark";document.documentElement.setAttribute("data-theme",t);try{localStorage.setItem("platform-theme",t)}catch(e){}syncPlatformThemeButton()}
syncPlatformThemeButton();
document.querySelectorAll("form[method=post]").forEach(function(f){var i=document.createElement("input");i.type="hidden";i.name="csrf";i.value=window.CSRF;f.appendChild(i)});
</script>
</body>
</html>`;
}

export async function renderPage(req: Request, title: string, content: string, full = false): Promise<string> {
  return (await renderHead(req, title, full)) + content + (await renderFoot(full));
}

export async function catSelect(sel = 0, name = "id", req = true): Promise<string> {
  const cs = await q("SELECT * FROM categories ORDER BY name");
  const options = cs
    .map((c) => `<option value="${c.id}"${Number(c.id) === sel ? " selected" : ""}>${h(c.icon + " " + c.name)}</option>`)
    .join("");
  return `<select name="${name}" id="${name}"${req ? " required" : ""}><option value="">${cs.length ? "اختر القسم" : "لسه مفيش أقسام"}</option>${options}</select>`;
}

export async function specSelect(sel = 0, catId = "cat"): Promise<string> {
  const specs = await q("SELECT * FROM specialties ORDER BY id");
  const grouped: Record<number, Array<{ id: number; name: string }>> = {};
  for (const s of specs) {
    const cid = Number(s.category_id);
    if (!grouped[cid]) grouped[cid] = [];
    grouped[cid].push({ id: Number(s.id), name: String(s.name) });
  }
  return `<div id="specbox"><label>التخصص</label><select name="spec" id="spec"></select></div>
<script>(function(){const S=${JSON.stringify(grouped)},c=document.getElementById(${JSON.stringify(catId)}),s=document.getElementById("spec"),b=document.getElementById("specbox");
function f(){const l=S[c.value]||[];b.style.display=l.length?"":"none";s.innerHTML='<option value="0">—</option>'+l.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join("");s.value="${sel}";}
c.addEventListener("change",f);f();})()</script>`;
}

export async function govSelect(selGov = 0, selCity = 0, req = true): Promise<string> {
  const cities = await q("SELECT * FROM cities ORDER BY name");
  const govs = await q("SELECT * FROM governorates");
  const grouped: Record<number, Array<{ id: number; name: string }>> = {};
  for (const c of cities) {
    const gid = Number(c.gov_id);
    if (!grouped[gid]) grouped[gid] = [];
    grouped[gid].push({ id: Number(c.id), name: String(c.name) });
  }
  const r = req ? " required" : "";
  const govOpts = govs
    .map((g) => `<option value="${g.id}"${Number(g.id) === selGov ? " selected" : ""}>${h(g.name)}</option>`)
    .join("");
  return `<div class="row"><div><label>المحافظة</label><select id="gov"${r}><option value="">اختر</option>${govOpts}</select></div>
<div><label>المدينة</label><select name="city" id="city"${r}></select></div></div>
<script>(function(){const CT=${JSON.stringify(grouped)};const g=document.getElementById("gov"),c=document.getElementById("city");
function fill(){c.innerHTML='<option value="">اختر</option>'+(CT[g.value]||[]).map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join("");}
g.onchange=fill;fill();c.value="${selCity}";})()</script>`;
}
