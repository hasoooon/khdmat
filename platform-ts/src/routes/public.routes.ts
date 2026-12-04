import { Router, Request, Response } from "express";
import { cfg, providers, q } from "../services/db";
import { renderPage, govSelect } from "../views/layout";
import { avatar, h, nl2br, provCard, stars, videoHtml, wa, formatTime12 } from "../utils/helpers";
import { env } from "../config/env";

export const publicRouter = Router();

// الصفحة الرئيسية (index.php)
publicRouter.get(["/", "/index.php"], async (req: Request, res: Response) => {
  const countRows = async (sql: string) => Number((await q(sql))[0]?.c ?? 0);
  const cats = await q(
    "SELECT c.*, (SELECT COUNT(*) FROM providers p WHERE p.category_id=c.id AND p.approved=1) cnt FROM categories c ORDER BY c.id"
  );
  const specs = await q("SELECT * FROM specialties ORDER BY id");
  const spMap: Record<number, string[]> = {};
  for (const s of specs) {
    const cid = Number(s.category_id);
    if (!spMap[cid]) spMap[cid] = [];
    spMap[cid].push(String(s.name));
  }
  const top = await providers("1=1", [], "rate DESC, rc DESC, p.id DESC", 6);

  const showHero = (await cfg("show_hero", "1")) === "1";
  const showStats = (await cfg("show_stats", "1")) === "1";
  const showCats = (await cfg("show_cats", "1")) === "1";
  const showTop = (await cfg("show_top", "1")) === "1";
  const showVideo = (await cfg("show_video", "1")) === "1";
  const showFeatures = (await cfg("show_features", "1")) === "1";
  const showSteps = (await cfg("show_steps", "1")) === "1";
  const showCta = (await cfg("show_cta", "1")) === "1";

  let html = "";
  if (showHero) {
    html += `<div class="hero"><h1>${h(await cfg("hero_title"))}</h1><p>${h(await cfg("hero_sub"))}</p>
    <div class="acts">${showCats ? `<a class="btn" href="#cats">تصفح الأقسام</a>` : ""}<a class="btn btn2" href="/register">انضم كمقدم خدمة</a></div></div>`;
  }

  html += `<div class="wrap">`;
  if (showStats) {
    const provCnt = await countRows("SELECT COUNT(*) c FROM providers WHERE approved=1");
    const bookCnt = await countRows("SELECT COUNT(*) c FROM bookings");
    html += `<div class="stats"><div class="stat"><b>${provCnt}</b>مقدم خدمة</div><div class="stat"><b>${bookCnt}</b>حجز تم</div><div class="stat"><b>${cats.length}</b>قسم</div></div>`;
  }

  if (showCats) {
    html += `<section id="cats"><div class="sec-t"><h2>اختار الخدمة اللي محتاجها</h2><p>ادخل على القسم، اختار التخصص والمدينة، وشوف كل المتاحين</p></div>`;
    if (!cats.length) {
      html += `<div class="card empty">لسه مفيش أقسام. ${req.currentUser?.role === "owner" ? '<a href="/admin?t=cats">أضف أول قسم من هنا</a>' : "قريبا!"}</div>`;
    } else {
      html += `<div class="grid">`;
      for (const c of cats) {
        const tags = (spMap[Number(c.id)] || []).slice(0, 4).map((s) => `<small>${h(s)}</small>`).join("");
        html += `<a class="feat cat" href="/category/${c.id}"><div class="ico">${h(c.icon)}</div><h3>${h(c.name)}</h3><p>${c.cnt} ${h(c.provider_label)}</p><div>${tags}</div><span class="go">ادخل القسم ←</span></a>`;
      }
      html += `</div>`;
    }
    html += `</section>`;
  }

  if (showTop && top.length) {
    html += `<section><div class="sec-t"><h2>الأعلى تقييمًا</h2><p>مقدمو خدمة بتقييمات حقيقية من عملاء زاروهم</p></div><div class="pgrid">${top.map(provCard).join("")}</div></section>`;
  }

  const introVideo = (await cfg("video_file")) || (await cfg("video_url"));
  if (showVideo && introVideo) {
    const src = introVideo.startsWith("uploads/") ? `/${introVideo}` : introVideo;
    html += `<section><div class="sec-t"><h2>${h(await cfg("video_title"))}</h2></div><div class="video">${videoHtml(src)}</div></section>`;
  }

  if (showFeatures) {
    const feats = [
      ["⚡", "حجز في ثواني", "اختار الميعاد واحجز من موبايلك من غير مكالمات."],
      ["📱", "كود QR للدخول", "بتاخد كود QR، ومقدم الخدمة بيعمله سكان فتظهر بيانات حجزك فورا."],
      ["⏱️", "من غير انتظار", "تروح في ميعادك بالظبط وتوفر وقتك."],
      ["⭐", "تقييمات حقيقية", "التقييم بيتفتح بعد الزيارة بس، فكل رأي حقيقي."],
      ["🗺️", "كل المحافظات", "مقدمو خدمة في مدن مصر، ولو مفيش في مدينتك بنرتب لك الأقرب."]
    ];
    html += `<section id="features"><div class="sec-t"><h2>ليه ${h(await cfg("site_name"))}؟</h2><p>كل اللي محتاجه عشان تحجز بسهولة وتوفر وقتك</p></div><div class="grid">`;
    for (const f of feats) {
      html += `<div class="feat"><div class="ico">${f[0]}</div><h3>${f[1]}</h3><p>${f[2]}</p></div>`;
    }
    html += `</div></section>`;
  }

  if (showSteps) {
    html += `<section><div class="sec-t"><h2>إزاي بتحجز؟</h2></div><div class="grid">
      <div class="step"><span>1</span><h3>اختار القسم</h3><p>ادخل على الخدمة واختار التخصص والمدينة.</p></div>
      <div class="step"><span>2</span><h3>احجز</h3><p>افتح صفحة مقدم الخدمة واختار اليوم والميعاد.</p></div>
      <div class="step"><span>3</span><h3>ادخل بالكود</h3><p>اعرض كود QR في ميعادك وبعد الزيارة قيّم التجربة.</p></div>
    </div></section>`;
  }

  if (showCta) {
    html += `<section style="padding-top:10px"><div class="cta"><h2>عندك نشاط أو خدمة؟</h2><p>انضم للمنصة واستقبل الحجوزات أونلاين بلوحة تحكم وسكانر QR.</p><a class="btn" href="/register">سجّل مجانا</a></div></section>`;
  }

  html += `</div>`;
  res.send(await renderPage(req, "الرئيسية", html, true));
});

// الأقسام (category.php و /category/:id)
publicRouter.get(["/category", "/category.php", "/category/:id"], async (req: Request, res: Response) => {
  const id = Number(req.params.id ?? req.query.id ?? 0);
  const city = Number(req.query.city ?? 0);
  const spec = Number(req.query.spec ?? 0);
  let gov = 0;
  if (city) {
    const gRow = await q("SELECT gov_id FROM cities WHERE id=?", [city]);
    gov = Number(gRow[0]?.gov_id ?? 0);
  }
  const catRows = id ? await q("SELECT * FROM categories WHERE id=?", [id]) : [];
  const cat = catRows[0] || null;

  if (!cat) {
    const cats = await q("SELECT * FROM categories ORDER BY id");
    const grid = cats
      .map((c) => `<a class="feat cat" href="/category/${c.id}"><div class="ico">${h(c.icon)}</div><h3>${h(c.name)}</h3><span class="go">ادخل القسم ←</span></a>`)
      .join("");
    res.send(await renderPage(req, "الأقسام", `<div class="sec-t"><h2>كل الأقسام</h2></div><div class="grid">${grid}</div>`));
    return;
  }

  const specs = await q(
    "SELECT s.*, (SELECT COUNT(*) FROM providers p WHERE p.specialty_id=s.id AND p.approved=1) n FROM specialties s WHERE category_id=? ORDER BY id",
    [id]
  );
  const link = (s: number) => `/category/${id}` + (s || city ? `?${s ? `spec=${s}` : ""}${s && city ? "&" : ""}${city ? `city=${city}` : ""}` : "");

  let where = "p.category_id=?";
  const params: unknown[] = [id];
  if (spec) {
    where += " AND p.specialty_id=?";
    params.push(spec);
  }
  const rows = await providers(where, params, `(p.city_id=${city}) DESC, (ci.gov_id=${gov}) DESC, rate DESC, p.id`, 200);

  let html = `<div class="card"><h2 style="margin:0 0 14px">${h(cat.icon + " " + cat.name)} <small class="mut">(${rows.length})</small></h2>`;
  if (specs.length) {
    html += `<label>التخصص</label><div class="chips"><a class="chip${spec ? "" : " on"}" href="${link(0)}">الكل</a>`;
    for (const s of specs) {
      html += `<a class="chip${spec === Number(s.id) ? " on" : ""}" href="${link(Number(s.id))}">${h(s.name)} (${s.n})</a>`;
    }
    html += `</div>`;
  }
  html += `<form method="get" action="/category/${id}"><input type="hidden" name="spec" value="${spec}">${await govSelect(gov, city, false)}<button>🔍 عرض النتائج</button> ${city ? `<a class="btn btn2" href="${link(spec)}">مسح المدينة</a>` : ""}</form></div>`;

  if (!rows.length) {
    html += `<div class="card empty"><div style="font-size:42px">🔎</div>لسه مفيش ${h(cat.provider_label)} في الاختيار ده.</div>`;
  } else {
    const inCity = city ? rows.filter((r) => Number(r.city_id) === city) : rows;
    const rest = city ? rows.filter((r) => Number(r.city_id) !== city) : [];
    if (inCity.length) {
      html += `<div class="pgrid">${inCity.map(provCard).join("")}</div>`;
    }
    if (rest.length) {
      html += `<div class="${inCity.length ? "sec-t" : "err"}" style="margin-top:22px">${inCity.length ? '<h2 style="font-size:20px">متاح كمان في أماكن قريبة</h2>' : "مفيش نتائج في مدينتك، دي أقرب الأماكن المتاحة:"}</div><div class="pgrid">${rest.map(provCard).join("")}</div>`;
    }
  }

  res.send(await renderPage(req, String(cat.name), html));
});

// ملف مقدم الخدمة (provider.php و /provider/:id)
publicRouter.get(["/provider", "/provider.php", "/provider/:id"], async (req: Request, res: Response) => {
  const id = Number(req.params.id ?? req.query.id ?? 0);
  const list = await providers("p.id=?", [id], "p.id", 1);
  const p = list[0] || null;
  if (!p) {
    res.status(404).send(await renderPage(req, "غير موجود", '<div class="card empty">الصفحة غير موجودة</div>'));
    return;
  }

  const rv = await q("SELECT * FROM reviews WHERE provider_id=? ORDER BY id DESC LIMIT 30", [p.id]);
  const services = await q("SELECT * FROM services WHERE provider_id=? AND active=1 ORDER BY id", [p.id]);
  const baseUrl = env.publicUrl || `${req.protocol}://${req.get("host")}`;
  const shareUrl = `${baseUrl}/provider/${p.id}`;

  let html = `<div class="card prof"><div class="cover"></div><div class="prof-in">${avatar(p, 112)}<div>
    <span class="tag">${h((p.icon || "") + " " + (p.cat || ""))}</span> ${p.spec ? `<span class="tag">${h(p.spec)}</span>` : ""} ${p.title ? `<span class="tag t2">${h(p.title)}</span>` : ""}
    <h1>${h(p.name)}</h1>
    <div>${p.rc ? `<span class="star">${stars(p.rate)}</span> <b>${h(p.rate)}</b> <span class="mut">(${p.rc} تقييم)</span>` : '<span class="mut">لا توجد تقييمات بعد</span>'}</div>
  </div></div>
  <div class="acts"><a class="btn" href="/book/${p.id}">احجز الآن</a>
    ${p.maps_url ? `<a class="btn btn2" target="_blank" rel="noopener" href="${h(p.maps_url)}">📍 الموقع على الخريطة</a>` : ""}
    ${p.phone ? `<a class="btn btn2" target="_blank" rel="noopener" href="${h(wa(p.phone, "أهلا، عايز أستفسر بخصوص الحجز"))}">💬 واتساب</a>` : ""}
    <a class="btn btn2" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${p.name} - ${shareUrl}`)}">↗ مشاركة</a>
  </div></div>`;

  if (services.length) {
    const svCards = services
      .map(
        (sv) => `<div class="feat"><h3>${h(sv.name)}</h3><p>${h(sv.description)}</p><p><b>${Number(sv.price).toFixed(2)} جنيه</b> · ${Number(sv.duration)} دقيقة</p><a class="btn" href="/book/${p.id}?service=${sv.id}">احجز الخدمة</a></div>`
      )
      .join("");
    html += `<div class="card"><h3 style="margin-top:0">الخدمات والأسعار</h3><div class="grid">${svCards}</div></div>`;
  }

  html += `<div class="two"><div>`;
  if (p.about) {
    html += `<div class="card"><h3 style="margin-top:0">نبذة</h3><p style="margin:0">${nl2br(h(p.about))}</p></div>`;
  }
  html += `<div class="card"><h3 style="margin-top:0">آراء العملاء</h3>`;
  if (!rv.length) {
    html += `<p class="mut">كن أول من يقيّم بعد زيارتك.</p>`;
  } else {
    for (const r of rv) {
      html += `<div style="border-bottom:1px solid var(--bd);padding:10px 0"><b>${h(r.patient_name)}</b> <span class="star">${stars(r.rating)}</span><div>${nl2br(h(r.comment))}</div><small class="mut">${h(String(r.created).slice(0, 10))}</small></div>`;
    }
  }
  html += `</div></div>`;

  html += `<div class="card"><h3 style="margin-top:0">معلومات</h3><ul class="il">
    <li>📍 ${h((p.gov || "") + " - " + (p.city || ""))}<br><span class="mut">${h(p.address)}</span></li>
    ${p.phone ? `<li>📞 ${h(p.phone)}</li>` : ""}
    ${p.fee ? `<li>💵 سعر الخدمة: <b>${Math.trunc(Number(p.fee))} جنيه</b></li>` : ""}
    <li>🕒 ${h(formatTime12(p.start_time) + " - " + formatTime12(p.end_time))}</li>
    <li>⏱️ مدة الموعد: ${Number(p.slot_min)} دقيقة</li>
  </ul></div></div>`;

  const sim = await providers("p.id<>? AND p.category_id=?", [p.id, p.category_id], `(p.city_id=${Number(p.city_id)}) DESC, rate DESC`, 3);
  if (sim.length) {
    html += `<div class="sec-t" style="margin-top:30px"><h2 style="font-size:22px">ممكن يهمك كمان</h2></div><div class="pgrid">${sim.map(provCard).join("")}</div>`;
  }

  res.send(await renderPage(req, p.name, html));
});
