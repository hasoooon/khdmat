import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { need } from "../middleware/session";
import { cfg, execSql, getPool, q, setcfg } from "../services/db";
import { catSelect, renderPage } from "../views/layout";
import { avatar, cairoToday, h, phone, stars, videoHtml } from "../utils/helpers";
import { upload, validateUploadedImage, validateUploadedVideo } from "../middleware/upload";

export const adminRouter = Router();

// لوحة الإدارة (admin.php و /admin)
adminRouter.all(["/admin", "/admin.php"], need(["owner", "manager"]), upload.single("file"), async (req: Request, res: Response) => {
  const u = req.currentUser!;
  const isOwner = u.role === "owner";
  let msg = "";

  if (req.method === "POST") {
    const a = String(req.body?.a || "");
    const id = Number(req.body?.id || 0);

    if (a === "approve") {
      await execSql("UPDATE providers SET approved=? WHERE id=?", [Number(req.body?.v || 0), id]);
    } else if (a === "delprov") {
      const conn = await getPool().getConnection();
      try {
        await conn.beginTransaction();
        const p = (await q("SELECT user_id FROM providers WHERE id=? FOR UPDATE", [id], conn))[0];
        await execSql("DELETE FROM scans WHERE provider_id=?", [id], conn);
        await execSql("DELETE FROM reviews WHERE provider_id=?", [id], conn);
        await execSql("DELETE FROM bookings WHERE provider_id=?", [id], conn);
        await execSql("DELETE FROM services WHERE provider_id=?", [id], conn);
        await execSql("DELETE FROM providers WHERE id=?", [id], conn);
        if (p) await execSql("DELETE FROM users WHERE id=?", [p.user_id], conn);
        await conn.commit();
        msg = "تم حذف مقدم الخدمة وبياناته المرتبطة";
      } catch {
        await conn.rollback();
        msg = "تعذر حذف مقدم الخدمة";
      } finally {
        conn.release();
      }
    } else if (a === "addcat") {
      await execSql("INSERT INTO categories(name,icon,provider_label,detail_label) VALUES(?,?,?,?)", [
        String(req.body?.name || "").trim(),
        String(req.body?.icon || "").trim() || "📌",
        String(req.body?.pl || "").trim() || "مقدم الخدمة",
        String(req.body?.dl || "").trim() || "تفاصيل الطلب"
      ]);
      msg = "تم إضافة القسم";
    } else if (a === "editcat") {
      await execSql("UPDATE categories SET name=?,icon=?,provider_label=?,detail_label=? WHERE id=?", [
        String(req.body?.name || "").trim(),
        String(req.body?.icon || "").trim(),
        String(req.body?.pl || "").trim(),
        String(req.body?.dl || "").trim(),
        id
      ]);
    } else if (a === "delcat") {
      const cnt = Number((await q("SELECT COUNT(*) c FROM providers WHERE category_id=?", [id]))[0]?.c ?? 0);
      if (cnt === 0) await execSql("DELETE FROM categories WHERE id=?", [id]);
      else msg = "مينفعش حذف قسم فيه مقدمي خدمة";
    } else if (a === "addspec" && String(req.body?.name || "").trim()) {
      await execSql("INSERT INTO specialties(category_id,name) VALUES(?,?)", [
        Number(req.body?.cat || 0),
        String(req.body?.name || "").trim()
      ]);
    } else if (a === "delspec") {
      await execSql("DELETE FROM specialties WHERE id=?", [id]);
    } else if (a === "addcity") {
      await execSql("INSERT INTO cities(gov_id,name) VALUES(?,?)", [
        Number(req.body?.gov || 0),
        String(req.body?.name || "").trim()
      ]);
    } else if (a === "delrev") {
      await execSql("DELETE FROM reviews WHERE id=?", [id]);
    } else if (isOwner && a === "addmgr") {
      const ph = phone(req.body?.u);
      if (!ph) msg = "رقم موبايل غير صحيح";
      else {
        try {
          const hashed = await bcrypt.hash(String(req.body?.p || ""), 10);
          await execSql("INSERT INTO users(username,password,role,name) VALUES(?,?,?,?)", [
            ph,
            hashed,
            "manager",
            String(req.body?.name || "").trim()
          ]);
          msg = "تم إضافة المدير";
        } catch {
          msg = "الرقم مسجل قبل كده";
        }
      }
    } else if (isOwner && a === "delmgr") {
      await execSql("DELETE FROM users WHERE id=? AND role='manager'", [id]);
    } else if (a === "video") {
      let v = String(req.body?.url || "").trim();
      if (v && !/^(https?:\/\/|uploads\/)/.test(v)) v = "";
      const uploaded = validateUploadedVideo(req.file);
      if (uploaded) v = uploaded;
      if (req.body?.clear) v = "";
      await setcfg("video_url", v);
      await setcfg("video_title", String(req.body?.title || "").trim());
      msg = "تم حفظ الفيديو";
    } else if (a === "pass") {
      const hashed = await bcrypt.hash(String(req.body?.p || ""), 10);
      await execSql("UPDATE users SET password=? WHERE id=?", [hashed, u.id]);
      msg = "تم تغيير كلمة السر";
    }
  }

  const t = String(req.query.t || "prov");
  const btn = (a: string, id: number, label: string, extra = "", cls = "") =>
    `<form method="post" action="/admin?t=${h(t)}" style="display:inline"><input type="hidden" name="a" value="${a}"><input type="hidden" name="id" value="${id}">${extra}<button class="${cls}">${label}</button></form>`;

  let html = `<div class="tabs"><a href="?t=prov">مقدمو الخدمة</a><a href="?t=cats">الأقسام</a><a href="?t=spec">التخصصات</a><a href="?t=cities">المدن</a><a href="?t=video">الفيديو</a><a href="?t=rev">التقييمات</a><a href="?t=stats">إحصائيات</a>${isOwner ? '<a href="?t=mgr">المديرين</a>' : ""}<a href="?t=pass">كلمة السر</a></div>`;
  if (msg) html += `<div class="ok">${h(msg)}</div>`;

  if (t === "prov") {
    const provs = await q(
      "SELECT p.*, ci.name city, c.name cat FROM providers p JOIN cities ci ON ci.id=p.city_id LEFT JOIN categories c ON c.id=p.category_id ORDER BY approved, p.id DESC"
    );
    const trs = provs
      .map(
        (p) =>
          `<tr><td>${avatar(p as any, 34)} ${h(p.name)}</td><td>${h(p.cat)}</td><td>${h(p.city)}</td><td>${Number(p.approved) ? "مفعل" : "مستني"}</td><td>${btn(
            "approve",
            Number(p.id),
            Number(p.approved) ? "إيقاف" : "تفعيل",
            `<input type="hidden" name="v" value="${1 - Number(p.approved)}">`,
            Number(p.approved) ? "btn2" : "green"
          )} ${btn("delprov", Number(p.id), "حذف", "", "red")}</td></tr>`
      )
      .join("");
    html += `<div class="card"><table><tr><th>الاسم</th><th>القسم</th><th>المدينة</th><th>الحالة</th><th></th></tr>${trs}</table></div>`;
  } else if (t === "cats") {
    html += `<div class="card"><h3 style="margin-top:0">إضافة قسم جديد</h3><form method="post" action="/admin?t=cats"><input type="hidden" name="a" value="addcat"><div class="row"><input name="name" placeholder="اسم القسم (أطباء أسنان، حلاقين، سباكين...)" required><input name="icon" placeholder="أيقونة إيموجي 🦷"></div><div class="row"><input name="pl" placeholder="اسم مقدم الخدمة (دكتور، حلاق، سباك)"><input name="dl" placeholder="عنوان خانة التفاصيل (بتشتكي من إيه؟ / وصف المشكلة)"></div><button>إضافة القسم</button></form></div>`;
    const cats = await q("SELECT * FROM categories ORDER BY id");
    for (const c of cats) {
      html += `<div class="card"><form method="post" action="/admin?t=cats"><input type="hidden" name="a" value="editcat"><input type="hidden" name="id" value="${c.id}"><div class="row"><input name="name" value="${h(c.name)}"><input name="icon" value="${h(c.icon)}"><input name="pl" value="${h(c.provider_label)}"><input name="dl" value="${h(c.detail_label)}"></div><button>حفظ التعديل</button></form> ${btn("delcat", Number(c.id), "حذف القسم", "", "red")}</div>`;
    }
  } else if (t === "spec") {
    html += `<div class="card"><h3 style="margin-top:0">إضافة تخصص</h3><form method="post" action="/admin?t=spec"><input type="hidden" name="a" value="addspec"><div class="row"><div>${await catSelect(0, "cat")}</div><input name="name" placeholder="اسم التخصص (أسنان، عيون...)" required></div><button>إضافة</button></form></div>`;
    const cats = await q("SELECT * FROM categories ORDER BY id");
    for (const c of cats) {
      const specs = await q("SELECT * FROM specialties WHERE category_id=? ORDER BY id", [c.id]);
      const badges = specs
        .map((sp) => `<span style="display:inline-block;margin:3px">${h(sp.name)} ${btn("delspec", Number(sp.id), "✕", "", "red")}</span>`)
        .join("");
      html += `<div class="card"><h3 style="margin-top:0">${h(c.icon + " " + c.name)}</h3>${badges}</div>`;
    }
  } else if (t === "cities") {
    const govs = await q("SELECT * FROM governorates");
    const opts = govs.map((g) => `<option value="${g.id}">${h(g.name)}</option>`).join("");
    html += `<div class="card"><h3 style="margin-top:0">إضافة مدينة</h3><form method="post" action="/admin?t=cities"><input type="hidden" name="a" value="addcity"><select name="gov">${opts}</select><input name="name" placeholder="اسم المدينة" required><button>إضافة</button></form></div>`;
  } else if (t === "video") {
    const vUrl = await cfg("video_url");
    html += `<div class="card"><h3 style="margin-top:0">فيديو الصفحة الرئيسية</h3><form method="post" action="/admin?t=video" enctype="multipart/form-data"><input type="hidden" name="a" value="video"><label>عنوان القسم</label><input name="title" value="${h(await cfg("video_title"))}"><label>لينك يوتيوب أو فيميو أو ملف فيديو</label><input name="url" value="${h(vUrl)}" placeholder="https://www.youtube.com/watch?v=..."><label>أو ارفع فيديو (mp4 / webm)</label><input type="file" name="file" accept="video/mp4,video/webm"><label><input type="checkbox" name="clear" style="width:auto"> إزالة الفيديو</label><br><button>حفظ</button></form></div>`;
    if (vUrl) html += `<div class="video">${videoHtml(vUrl.startsWith("uploads/") ? `/${vUrl}` : vUrl)}</div>`;
  } else if (t === "rev") {
    const revs = await q("SELECT r.*, p.name pn FROM reviews r JOIN providers p ON p.id=r.provider_id ORDER BY r.id DESC LIMIT 100");
    const trs = revs
      .map(
        (r) =>
          `<tr><td>${h(r.pn)}</td><td>${h(r.patient_name)}</td><td class="star">${stars(r.rating)}</td><td>${h(r.comment)}</td><td>${btn("delrev", Number(r.id), "حذف", "", "red")}</td></tr>`
      )
      .join("");
    html += `<div class="card"><table>${trs}</table></div>`;
  } else if (t === "stats") {
    const pCnt = Number((await q("SELECT COUNT(*) c FROM providers WHERE approved=1"))[0]?.c ?? 0);
    const bCnt = Number((await q("SELECT COUNT(*) c FROM bookings"))[0]?.c ?? 0);
    const tCnt = Number((await q("SELECT COUNT(*) c FROM bookings WHERE bdate=?", [cairoToday()]))[0]?.c ?? 0);
    html += `<div class="row"><div class="card">مقدمو الخدمة المفعلين<h2>${pCnt}</h2></div><div class="card">كل الحجوزات<h2>${bCnt}</h2></div><div class="card">حجوزات النهاردة<h2>${tCnt}</h2></div></div>`;
  } else if (t === "mgr" && isOwner) {
    const mgrs = await q("SELECT * FROM users WHERE role='manager'");
    const trs = mgrs
      .map((m) => `<tr><td>${h(m.name)}</td><td>${h(m.username)}</td><td>${btn("delmgr", Number(m.id), "حذف", "", "red")}</td></tr>`)
      .join("");
    html += `<div class="card"><h3 style="margin-top:0">إضافة مدير</h3><form method="post" action="/admin?t=mgr"><input type="hidden" name="a" value="addmgr"><div class="row"><input name="name" placeholder="الاسم" required><input name="u" placeholder="رقم الموبايل (للدخول)" inputmode="numeric" required><input name="p" type="password" placeholder="كلمة السر" required></div><button>إضافة</button></form></div><div class="card"><table>${trs}</table></div>`;
  } else if (t === "pass") {
    html += `<div class="card"><form method="post" action="/admin?t=pass"><input type="hidden" name="a" value="pass"><label>كلمة سر جديدة</label><input type="password" name="p" required><button>تغيير</button></form></div>`;
  }

  res.send(await renderPage(req, "الإدارة", html));
});

// لوحة تحكم المبرمج (dev.php و /dev و /developer)
adminRouter.all(
  ["/dev", "/dev.php", "/developer"],
  need("developer"),
  upload.fields([
    { name: "logo", maxCount: 1 },
    { name: "video_file", maxCount: 1 }
  ]),
  async (req: Request, res: Response) => {
    const u = req.currentUser!;
    let msg = "";
    let err = "";

    if (req.method === "POST") {
      try {
        if (req.body?.save_design) {
          const site = String(req.body.site || "").trim();
          if (!site) throw new Error("اكتب اسم المنصة الأول.");
          await setcfg("site_name", site.slice(0, 100));
          await setcfg("hero_title", String(req.body.ht || "").trim());
          await setcfg("hero_sub", String(req.body.hs || "").trim());
          await setcfg("footer", String(req.body.ft || "").trim());
          await setcfg("video_title", String(req.body.video_title || "تعرف على المنصة").trim());

          const videoUrl = String(req.body.video_url || "").trim();
          if (videoUrl && !/^https?:\/\/.+/.test(videoUrl)) {
            throw new Error("رابط الفيديو لازم يكون رابط ويب صحيح يبدأ بـ http أو https.");
          }
          await setcfg("video_url", videoUrl);

          for (const key of ["color", "accent2", "bg", "text"]) {
            const val = String(req.body[key] || "");
            if (/^#[0-9a-fA-F]{6}$/.test(val)) await setcfg(key, val.toLowerCase());
          }
          await setcfg("palette", String(req.body.palette || "custom").trim());

          const sections = [
            "show_hero", "show_stats", "show_cats", "show_top", "show_video",
            "show_features", "show_steps", "show_cta", "show_nav_cats", "show_nav_features"
          ];
          for (const key of sections) {
            await setcfg(key, req.body[key] ? "1" : "0");
          }
          for (const key of ["footer_contact_enabled", "whatsapp_enabled"]) {
            await setcfg(key, req.body[key] ? "1" : "0");
          }
          for (const key of ["footer_phone", "footer_email", "footer_address", "footer_facebook", "footer_instagram", "whatsapp_number"]) {
            const val = String(req.body[key] || "").trim();
            if ((key === "footer_facebook" || key === "footer_instagram") && val && !/^https?:\/\/.+/.test(val)) {
              throw new Error("روابط السوشيال ميديا لازم تبدأ برابط صحيح مثل https://");
            }
            if (key === "footer_email" && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
              throw new Error("اكتب بريد إلكتروني صحيح.");
            }
            if (key === "whatsapp_number" && val) {
              const digits = val.replace(/\D+/g, "");
              if (digits.length < 8 || digits.length > 15) {
                throw new Error("رقم واتساب لازم يكون من 8 إلى 15 رقم.");
              }
            }
            await setcfg(key, val.slice(0, 500));
          }

          const filesMap = req.files as Record<string, Express.Multer.File[]> | undefined;
          const logoFile = filesMap?.logo?.[0];
          const videoFile = filesMap?.video_file?.[0];
          if (logoFile) {
            const pathSaved = validateUploadedImage(logoFile, 4 * 1024 * 1024);
            if (!pathSaved) throw new Error("اللوجو لازم يكون PNG أو JPG أو WEBP وبحجم أقل من 4 ميجا.");
            await setcfg("logo", pathSaved);
          }
          if (req.body.remove_logo) await setcfg("logo", "");

          if (videoFile) {
            const pathSaved = validateUploadedVideo(videoFile, 60 * 1024 * 1024);
            if (!pathSaved) throw new Error("الفيديو لازم يكون MP4 أو WEBM أو OGG وبحجم أقل من 60 ميجا.");
            await setcfg("video_file", pathSaved);
            await setcfg("video_url", "");
          }
          if (req.body.remove_video) {
            await setcfg("video_file", "");
            await setcfg("video_url", "");
          }
          msg = "تم حفظ إعدادات المنصة بنجاح.";
        }

        if (req.body?.change_password) {
          const pass = String(req.body.p || "");
          if (pass.length < 8) throw new Error("كلمة السر لازم تكون 8 أحرف على الأقل.");
          const hashed = await bcrypt.hash(pass, 10);
          await execSql("UPDATE users SET password=? WHERE id=?", [hashed, u.id]);
          msg = "تم تغيير كلمة السر.";
        }
      } catch (e: any) {
        err = e?.message || "حصل خطأ أثناء الحفظ.";
      }
    }

    const currentPalette = await cfg("palette", "blueviolet");
    const cColor = await cfg("color", "#2563eb");
    const cAccent2 = await cfg("accent2", "#7657d5");
    const cBg = await cfg("bg", "#f6f8fc");
    const cText = await cfg("text", "#1e293b");
    const cLogo = await cfg("logo");
    const cVideoFile = await cfg("video_file");

    const palettes: Record<string, [string, string, string, string, string]> = {
      blueviolet: ["أزرق وبنفسجي", "#2877ed", "#6748dc", "#f5f7ff", "#202b45"],
      ocean: ["أزرق بحري", "#087e8b", "#0b4f6c", "#f1fafb", "#18333b"],
      emerald: ["أخضر زمردي", "#059669", "#0f766e", "#f2fbf6", "#183b30"],
      sunset: ["مرجاني وذهبي", "#e76f51", "#d97706", "#fff8f2", "#3b2b27"],
      royal: ["ملكي بنفسجي", "#7c3aed", "#be185d", "#faf5ff", "#302044"],
      slate: ["رمادي وأزرق", "#475569", "#2563eb", "#f5f7fa", "#263244"],
      custom: ["ألوان مخصصة", cColor, cAccent2, cBg, cText]
    };

    const paletteOptions = Object.entries(palettes)
      .map(
        ([k, v]) =>
          `<label class="palette-option"><input type="radio" name="palette" value="${h(k)}" ${currentPalette === k ? "checked" : ""}><span class="swatches"><i style="background:${h(v[1])}"></i><i style="background:${h(v[2])}"></i><i style="background:${h(v[3])}"></i><i style="background:${h(v[4])}"></i></span><b>${h(v[0])}</b></label>`
      )
      .join("");

    const sectionLabels: Record<string, string> = {
      show_hero: "الواجهة الرئيسية والعنوان",
      show_stats: "إحصائيات المنصة",
      show_cats: "الأقسام والتخصصات",
      show_top: "أعلى مقدمي الخدمات تقييماً",
      show_video: "الفيديو التعريفي",
      show_features: "مميزات المنصة",
      show_steps: "خطوات الحجز",
      show_cta: "دعوة التسجيل لمقدمي الخدمات",
      show_nav_cats: "رابط الأقسام في القائمة",
      show_nav_features: "رابط المميزات في القائمة"
    };

    let checksHtml = "";
    for (const [k, label] of Object.entries(sectionLabels)) {
      const checked = (await cfg(k, "1")) === "1" ? "checked" : "";
      checksHtml += `<label class="check-item"><input type="checkbox" name="${h(k)}" ${checked}>${h(label)}</label>`;
    }

    const html = `<style>
.dev-head{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:22px}.dev-head h1{margin:0;font-size:27px}.dev-head p{margin:4px 0;color:var(--mut)}
.dev-card{background:var(--card);border:1px solid var(--bd);border-radius:20px;padding:22px;box-shadow:var(--sh);margin-bottom:18px}.dev-card h2{font-size:19px;margin:0 0 5px}.dev-help{color:var(--mut);font-size:13px;margin:0 0 17px}
.field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.field-grid>div{min-width:0}
.check-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:9px}.check-item{display:flex;align-items:center;gap:9px;padding:11px 12px;border:1px solid var(--bd);border-radius:12px;background:var(--bg);font-weight:600}.check-item input{margin:0;accent-color:var(--c)}
.palette-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:12px 0 18px}.palette-option{position:relative;border:1px solid var(--bd);border-radius:14px;padding:10px;background:var(--bg);cursor:pointer}.palette-option input{position:absolute;opacity:0}.palette-option:has(input:checked){outline:2px solid var(--c);border-color:var(--c)}.swatches{height:34px;display:flex;overflow:hidden;border-radius:9px;margin-bottom:8px}.swatches i{flex:1}.palette-option b{font-size:13px}
.preview-logo{height:58px;max-width:180px;object-fit:contain;background:var(--bg);padding:7px;border:1px solid var(--bd);border-radius:12px}.preview-video{display:block;max-width:240px;border-radius:12px;margin-top:8px}.upload-note{font-size:12px;color:var(--mut);margin-top:-7px}
.savebar{position:sticky;bottom:12px;z-index:10;display:flex;justify-content:flex-end;padding:12px;background:color-mix(in srgb,var(--card) 92%,transparent);backdrop-filter:blur(12px);border:1px solid var(--bd);border-radius:16px;box-shadow:var(--sh)}
@media(max-width:760px){.field-grid{grid-template-columns:1fr}.dev-card{padding:16px}.dev-head h1{font-size:23px}}
</style>
<div class="dev-head"><div><h1>لوحة تحكم المبرمج</h1><p>تحكم في هوية المنصة، ألوانها، أقسامها ووسائل التواصل.</p></div><a class="btn btn2" href="/" target="_blank">معاينة المنصة</a></div>
${msg ? `<div class="ok">${h(msg)}</div>` : ""}${err ? `<div class="err">${h(err)}</div>` : ""}
<form method="post" action="/dev" enctype="multipart/form-data">
  <div class="dev-card">
    <h2>هوية المنصة</h2><p class="dev-help">اسم المنصة واللوجو والعنوان الرئيسي اللي بيظهر للزوار.</p>
    <div class="field-grid">
      <div><label>اسم المنصة</label><input name="site" value="${h(await cfg("site_name"))}" required></div>
      <div><label>عنوان الصفحة الرئيسية</label><input name="ht" value="${h(await cfg("hero_title"))}"></div>
    </div>
    <label>الوصف تحت العنوان</label><textarea name="hs" rows="2">${h(await cfg("hero_sub"))}</textarea>
    <div class="field-grid">
      <div><label>اللوجو (PNG / JPG / WEBP)</label><input type="file" name="logo" accept="image/png,image/jpeg,image/webp"><div class="upload-note">الحد الأقصى 4 ميجا.</div>
      ${cLogo ? `<p><img class="preview-logo" src="/${h(cLogo)}" alt="اللوجو الحالي"><br><label><input type="checkbox" name="remove_logo"> حذف اللوجو الحالي</label></p>` : ""}</div>
      <div><label>نص إضافي في الفوتر</label><textarea name="ft" rows="3">${h(await cfg("footer"))}</textarea></div>
    </div>
  </div>

  <div class="dev-card">
    <h2>ألوان المنصة</h2><p class="dev-help">اختار باقة ألوان متناسقة، أو اختار «ألوان مخصصة» واضبط كل لون بنفسك.</p>
    <div class="palette-grid">${paletteOptions}</div>
    <div class="field-grid">
      <div><label>اللون الأساسي</label><input type="color" id="color" name="color" value="${h(cColor)}"></div>
      <div><label>اللون المساعد</label><input type="color" id="accent2" name="accent2" value="${h(cAccent2)}"></div>
      <div><label>لون الخلفية</label><input type="color" id="bg" name="bg" value="${h(cBg)}"></div>
      <div><label>لون النص</label><input type="color" id="text" name="text" value="${h(cText)}"></div>
    </div>
  </div>

  <div class="dev-card">
    <h2>الفيديو التعريفي</h2><p class="dev-help">ارفع فيديو من جهازك أو حط رابط يوتيوب أو Vimeo أو رابط فيديو مباشر.</p>
    <label>عنوان الفيديو</label><input name="video_title" value="${h(await cfg("video_title", "تعرف على المنصة"))}">
    <label>رابط الفيديو (اختياري)</label><input name="video_url" type="url" placeholder="https://..." value="${h(await cfg("video_url"))}">
    <label>أو ارفع ملف فيديو</label><input type="file" name="video_file" accept="video/mp4,video/webm,video/ogg,.mp4,.webm,.ogv,.ogg"><div class="upload-note">MP4 / WEBM / OGG — الحد الأقصى 60 ميجا.</div>
    ${cVideoFile ? `<p><video class="preview-video" controls src="/${h(cVideoFile)}"></video><br><label><input type="checkbox" name="remove_video"> حذف الفيديو الحالي</label></p>` : ""}
  </div>

  <div class="dev-card">
    <h2>التحكم في أقسام الموقع</h2><p class="dev-help">علّم على الأقسام اللي عايزها تظهر للزوار، وشيل العلامة من أي قسم عايز تخفيه.</p>
    <div class="check-grid">${checksHtml}</div>
  </div>

  <div class="dev-card">
    <h2>التواصل في الفوتر</h2><p class="dev-help">تقدر تعرض وسائل التواصل أسفل كل صفحات الموقع، أو تخفيها بالكامل.</p>
    <label class="check-item"><input type="checkbox" name="footer_contact_enabled" ${(await cfg("footer_contact_enabled", "1")) === "1" ? "checked" : ""}> إظهار بيانات التواصل في الفوتر</label>
    <div class="field-grid" style="margin-top:14px">
      <div><label>رقم التليفون</label><input name="footer_phone" value="${h(await cfg("footer_phone"))}" placeholder="01xxxxxxxxx"></div>
      <div><label>البريد الإلكتروني</label><input type="email" name="footer_email" value="${h(await cfg("footer_email"))}" placeholder="info@example.com"></div>
      <div><label>العنوان</label><input name="footer_address" value="${h(await cfg("footer_address"))}" placeholder="المدينة - المحافظة"></div>
      <div><label>رابط فيسبوك</label><input type="url" name="footer_facebook" value="${h(await cfg("footer_facebook"))}" placeholder="https://facebook.com/..."></div>
      <div><label>رابط إنستجرام</label><input type="url" name="footer_instagram" value="${h(await cfg("footer_instagram"))}" placeholder="https://instagram.com/..."></div>
    </div>
  </div>

  <div class="dev-card">
    <h2>زر واتساب العائم</h2><p class="dev-help">زر ثابت أسفل الشاشة يظهر في كل الصفحات، والزائر يقدر يضغط عليه للتواصل معاك مباشرة.</p>
    <label class="check-item"><input type="checkbox" name="whatsapp_enabled" ${(await cfg("whatsapp_enabled", "0")) === "1" ? "checked" : ""}> تفعيل زر واتساب العائم</label>
    <label style="margin-top:12px">رقم واتساب بكود الدولة أو رقم مصري عادي</label><input name="whatsapp_number" value="${h(await cfg("whatsapp_number"))}" placeholder="2010xxxxxxxx">
  </div>
  <div class="savebar"><button type="submit" name="save_design" value="1">حفظ كل التعديلات</button></div>
</form>

<div class="dev-card" style="margin-top:22px">
  <h2>تأمين حساب المبرمج</h2><p class="dev-help">استخدم كلمة سر قوية ومختلفة عن كلمة السر الافتراضية.</p>
  <form method="post" action="/dev"><label>كلمة سر جديدة</label><input type="password" name="p" minlength="8" required placeholder="8 أحرف على الأقل"><button type="submit" name="change_password" value="1">تغيير كلمة السر</button></form>
</div>
<script>
const palettes={
 blueviolet:['#2877ed','#6748dc','#f5f7ff','#202b45'],ocean:['#087e8b','#0b4f6c','#f1fafb','#18333b'],
 emerald:['#059669','#0f766e','#f2fbf6','#183b30'],sunset:['#e76f51','#d97706','#fff8f2','#3b2b27'],
 royal:['#7c3aed','#be185d','#faf5ff','#302044'],slate:['#475569','#2563eb','#f5f7fa','#263244']
};
document.querySelectorAll('input[name="palette"]').forEach(r=>r.addEventListener('change',()=>{const p=palettes[r.value];if(!p)return;['color','accent2','bg','text'].forEach((id,i)=>document.getElementById(id).value=p[i]);}));
['color','accent2','bg','text'].forEach(id=>document.getElementById(id).addEventListener('input',()=>{const custom=document.querySelector('input[name="palette"][value="custom"]');if(custom)custom.checked=true;}));
</script>`;

    res.send(await renderPage(req, "لوحة المبرمج", html));
  }
);
