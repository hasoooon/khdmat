import { cfg } from "../services/db";
import { h } from "../utils/helpers";

export async function render404(): Promise<string> {
  let siteName = "منصة الحجز";
  let logo = "";
  try {
    const s = await cfg("site_name");
    if (s.trim()) siteName = s;
    logo = await cfg("logo");
  } catch {
    // fallback if DB is temporarily unavailable
  }

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#101a35">
<title>الصفحة غير موجودة | ${h(siteName)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
:root{--brand:#3978f6;--brand2:#8057e8;--bg:#f4f7ff;--surface:#fff;--text:#17233d;--muted:#77839a;--line:#e6ebf5;--shadow:0 28px 90px rgba(31,57,110,.13)}
*{box-sizing:border-box}html{min-height:100%;background:var(--bg)}body{margin:0;min-height:100vh;font-family:Cairo,Tahoma,sans-serif;color:var(--text);background:radial-gradient(ellipse at 12% 12%,rgba(57,120,246,.14),transparent 34%),radial-gradient(ellipse at 90% 85%,rgba(128,87,232,.13),transparent 32%),var(--bg);display:flex;flex-direction:column;overflow-x:hidden}
html[data-theme=dark]{--bg:#0b1222;--surface:#121d31;--text:#edf3ff;--muted:#9aa9c2;--line:#263650;--shadow:0 28px 90px rgba(0,0,0,.32);color-scheme:dark}
a{color:inherit;text-decoration:none}.topbar{width:min(1120px,calc(100% - 40px));margin:0 auto;padding:25px 0;display:flex;align-items:center;justify-content:space-between;gap:16px}.brand{display:flex;align-items:center;gap:11px;font-size:20px;font-weight:900;color:var(--text)}.brand img{width:42px;height:42px;object-fit:contain;border-radius:12px}.brand-mark{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--brand),var(--brand2));box-shadow:0 9px 22px #3978f644}.brand-mark svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.theme{width:43px;height:43px;border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--text);display:grid;place-items:center;cursor:pointer;transition:.2s}.theme:hover{transform:translateY(-2px);border-color:var(--brand)}.theme svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
main{width:min(1000px,calc(100% - 36px));margin:auto;flex:1;display:grid;place-items:center;padding:24px 0 60px}.panel{position:relative;width:100%;max-width:900px;min-height:490px;padding:58px 54px;border:1px solid var(--line);border-radius:34px;background:color-mix(in srgb,var(--surface) 92%,transparent);box-shadow:var(--shadow);display:grid;grid-template-columns:1.05fr .95fr;align-items:center;gap:22px;overflow:hidden;isolation:isolate}.panel:before{content:"";position:absolute;width:380px;height:380px;border-radius:50%;background:linear-gradient(135deg,#3978f61c,#8057e81a);top:-220px;left:-120px;z-index:-1}.copy{position:relative;z-index:2}.eyebrow{display:inline-flex;align-items:center;gap:8px;padding:7px 13px;border:1px solid color-mix(in srgb,var(--brand) 24%,var(--line));background:color-mix(in srgb,var(--brand) 8%,var(--surface));color:var(--brand);border-radius:30px;font-size:13px;font-weight:800}.eyebrow i{width:7px;height:7px;border-radius:50%;background:var(--brand);box-shadow:0 0 0 4px color-mix(in srgb,var(--brand) 15%,transparent)}h1{font-size:clamp(34px,5vw,54px);line-height:1.3;margin:18px 0 12px;font-weight:900;letter-spacing:-1.5px}.gradient{background:linear-gradient(100deg,var(--brand),var(--brand2));-webkit-background-clip:text;background-clip:text;color:transparent}.desc{font-size:16px;color:var(--muted);line-height:2;margin:0;max-width:440px}.actions{display:flex;gap:11px;flex-wrap:wrap;margin-top:28px}.btn{min-height:49px;padding:11px 20px;border-radius:14px;display:inline-flex;align-items:center;justify-content:center;gap:9px;font:inherit;font-size:14px;font-weight:800;transition:.22s}.btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.primary{color:#fff;background:linear-gradient(110deg,var(--brand),var(--brand2));box-shadow:0 10px 24px #3978f63b}.primary:hover{transform:translateY(-3px);box-shadow:0 14px 28px #3978f64d}.secondary{border:1px solid var(--line);background:var(--surface);color:var(--text)}.secondary:hover{border-color:var(--brand);color:var(--brand);transform:translateY(-3px)}.hint{margin-top:22px;color:var(--muted);font-size:12px;display:flex;align-items:center;gap:7px}.hint svg{width:15px;height:15px;stroke:var(--brand);fill:none;stroke-width:2}
.art{position:relative;min-height:350px;display:grid;place-items:center}.orbit{position:absolute;width:300px;height:300px;border:1px dashed color-mix(in srgb,var(--brand) 30%,var(--line));border-radius:50%;animation:spin 32s linear infinite}.orbit:before,.orbit:after{content:"";position:absolute;width:12px;height:12px;border-radius:50%;background:var(--brand);box-shadow:0 0 0 7px color-mix(in srgb,var(--brand) 12%,transparent)}.orbit:before{top:34px;right:40px}.orbit:after{bottom:48px;left:16px;background:var(--brand2)}.number{position:relative;font-size:clamp(104px,17vw,178px);font-weight:900;line-height:1;letter-spacing:-12px;background:linear-gradient(145deg,var(--brand),var(--brand2));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 15px 20px #3978f62b);z-index:1}.glass-card{position:absolute;z-index:2;bottom:22px;right:50%;transform:translateX(50%);width:185px;padding:13px 16px;border:1px solid var(--line);border-radius:17px;background:color-mix(in srgb,var(--surface) 86%,transparent);backdrop-filter:blur(14px);box-shadow:0 12px 35px #17233d18;display:flex;align-items:center;gap:11px}.glass-icon{width:38px;height:38px;flex:none;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#3978f61b,#8057e81b);color:var(--brand)}.glass-icon svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.glass-card b{display:block;font-size:12px}.glass-card small{color:var(--muted);font-size:10px}.float{position:absolute;display:grid;place-items:center;width:46px;height:46px;border-radius:15px;background:var(--surface);border:1px solid var(--line);box-shadow:0 12px 30px #17233d13;color:var(--brand)}.float svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.f1{top:36px;left:30px;transform:rotate(-12deg)}.f2{bottom:66px;left:8px;color:var(--brand2);transform:rotate(10deg)}.f3{top:52px;right:20px;color:#16a36a;transform:rotate(9deg)}footer{padding:20px;text-align:center;color:var(--muted);font-size:12px}footer strong{color:var(--text)}
@keyframes spin{to{transform:rotate(360deg)}}@media(max-width:720px){.topbar{width:calc(100% - 30px);padding:17px 0}.brand{font-size:17px}.brand-mark,.brand img{width:38px;height:38px}.panel{grid-template-columns:1fr;padding:38px 24px 28px;gap:0;border-radius:26px;text-align:center}.copy{order:2}.art{order:1;min-height:245px}.orbit{width:220px;height:220px}.number{font-size:125px;letter-spacing:-8px}.glass-card{bottom:2px}.f1{top:18px;left:12%}.f2{bottom:38px;left:8%}.f3{top:18px;right:10%}.desc{margin:auto}.actions{justify-content:center}.hint{justify-content:center;margin-top:18px}h1{margin-top:15px}.panel:before{width:270px;height:270px;top:-190px;left:-100px}}@media(prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
</style>
<script>try{const t=localStorage.getItem('platform-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch(e){}</script>
</head>
<body>
<header class="topbar">
  <a class="brand" href="/">
    ${logo ? `<img src="/${h(logo)}" alt="">` : `<span class="brand-mark"><svg viewBox="0 0 24 24"><path d="M4 19V5l8 7 8-7v14M8 19v-5m8 5v-5"/></svg></span>`}
    <span>${h(siteName)}</span>
  </a>
  <button class="theme" type="button" onclick="toggleTheme()" aria-label="تغيير المظهر" title="تغيير المظهر" id="themeBtn"></button>
</header>
<main>
  <section class="panel" aria-labelledby="errorTitle">
    <div class="copy">
      <span class="eyebrow"><i></i> عذراً، حصلت لخبطة بسيطة</span>
      <h1 id="errorTitle">الصفحة <span class="gradient">مش هنا</span></h1>
      <p class="desc">يبدو إن الرابط اللي فتحته مش موجود أو اتنقل لمكان تاني. متقلقش، نقدر نرجعك للطريق الصح بسهولة.</p>
      <div class="actions">
        <a class="btn primary" href="/"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></svg>العودة للرئيسية</a>
        <button class="btn secondary" type="button" onclick="history.length>1?history.back():location.href='/'"><svg viewBox="0 0 24 24"><path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-2"/></svg>رجوع للصفحة السابقة</button>
      </div>
      <div class="hint"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>تأكد من كتابة عنوان الصفحة بشكل صحيح.</div>
    </div>
    <div class="art" aria-hidden="true">
      <div class="orbit"></div>
      <span class="float f1"><svg viewBox="0 0 24 24"><path d="M4 7h16v13H4zM8 7V4h8v3m-8 5h8"/></svg></span>
      <span class="float f2"><svg viewBox="0 0 24 24"><path d="M12 3 2.8 20h18.4L12 3Zm0 6v5m0 3h.01"/></svg></span>
      <span class="float f3"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8m0-5v5h5"/></svg></span>
      <div class="number">404</div>
      <div class="glass-card"><span class="glass-icon"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5M8 11h6m-3-3v6"/></svg></span><span><b>مش لاقيين الصفحة</b><small>خلينا نرجعك للمكان الصح</small></span></div>
    </div>
  </section>
</main>
<footer>© ${new Date().getFullYear()} <strong>${h(siteName)}</strong> — جميع الحقوق محفوظة</footer>
<script>
function paintTheme(){const dark=document.documentElement.dataset.theme==='dark',b=document.getElementById('themeBtn');b.innerHTML=dark?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.6 8.6 0 1 0 20.5 14.2Z"/></svg>';b.title=dark?'الوضع الفاتح':'الوضع الداكن'}
function toggleTheme(){const d=document.documentElement.dataset.theme==='dark',t=d?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('platform-theme',t)}catch(e){}paintTheme()}paintTheme();
</script>
</body>
</html>`;
}
