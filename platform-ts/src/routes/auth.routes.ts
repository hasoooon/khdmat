import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { execSql, getPool, q } from "../services/db";
import { catSelect, govSelect, renderPage, specSelect } from "../views/layout";
import { h, phone } from "../utils/helpers";
import { clearSessionCookie, saveSessionCookie } from "../middleware/session";
import { upload, validateUploadedImage } from "../middleware/upload";

export const authRouter = Router();

// تسجيل الدخول (login.php و /login)
authRouter.get(["/login", "/login.php"], async (req: Request, res: Response) => {
  if (req.query.out) {
    clearSessionCookie(res);
    res.redirect("/");
    return;
  }
  const html = `<div class="card" style="max-width:420px;margin:40px auto;padding:32px">
    <div style="text-align:center;font-size:46px">👋</div>
    <h2 style="margin:0 0 4px;text-align:center">أهلا بيك</h2>
    <p class="mut" style="text-align:center;margin-top:0">سجّل دخولك برقم الموبايل</p>
    <form method="post" action="/login">
      <label>رقم الموبايل</label><input name="u" required inputmode="numeric" placeholder="01xxxxxxxxx" autofocus>
      <label>كلمة السر</label><input type="password" name="p" required>
      <button style="width:100%;padding:13px">دخول</button>
    </form>
    <p style="text-align:center" class="mut">مقدم خدمة جديد؟ <a href="/register" style="color:var(--c);font-weight:700">سجّل من هنا</a></p>
  </div>`;
  res.send(await renderPage(req, "دخول", html));
});

authRouter.post(["/login", "/login.php"], async (req: Request, res: Response) => {
  const input = String(req.body?.u || "").trim();
  const pass = String(req.body?.p || "");
  const lookup = phone(input) || input;
  const users = await q("SELECT * FROM users WHERE username=?", [lookup]);
  const user = users[0];

  if (user && (await bcrypt.compare(pass, String(user.password)))) {
    req.sessionData.uid = Number(user.id);
    saveSessionCookie(res, req.sessionData);
    const redirectMap: Record<string, string> = {
      owner: "/admin",
      manager: "/admin",
      developer: "/dev",
      clinic: "/doctor"
    };
    res.redirect(redirectMap[String(user.role)] || "/");
    return;
  }

  await new Promise((r) => setTimeout(r, 700));
  const html = `<div class="card" style="max-width:420px;margin:40px auto;padding:32px">
    <div style="text-align:center;font-size:46px">👋</div>
    <h2 style="margin:0 0 4px;text-align:center">أهلا بيك</h2>
    <p class="mut" style="text-align:center;margin-top:0">سجّل دخولك برقم الموبايل</p>
    <div class="err">رقم الموبايل أو كلمة السر غلط</div>
    <form method="post" action="/login">
      <label>رقم الموبايل</label><input name="u" required inputmode="numeric" placeholder="01xxxxxxxxx" autofocus>
      <label>كلمة السر</label><input type="password" name="p" required>
      <button style="width:100%;padding:13px">دخول</button>
    </form>
    <p style="text-align:center" class="mut">مقدم خدمة جديد؟ <a href="/register" style="color:var(--c);font-weight:700">سجّل من هنا</a></p>
  </div>`;
  res.send(await renderPage(req, "دخول", html));
});

// تسجيل مقدم خدمة جديد (register.php و /register)
async function renderRegisterForm(req: Request, msg = "", ok = false): Promise<string> {
  return `<div class="card" style="max-width:820px;margin:auto"><h2 style="margin-top:0">انضم كمقدم خدمة</h2>
    ${msg ? `<div class="${ok ? "ok" : "err"}">${h(msg)}</div>` : ""}
    <form method="post" action="/register" enctype="multipart/form-data">
      <div class="row"><div><label>الاسم / اسم النشاط</label><input name="name" required></div><div><label>اللقب (اختياري)</label><input name="title" placeholder="استشاري، أستاذ دكتور..."></div></div>
      <div class="row"><div><label>القسم</label>${await catSelect(0, "cat")}</div><div>${await specSelect(0, "cat")}</div></div>
      ${await govSelect()}
      <label>العنوان بالتفصيل</label><input name="address" required>
      <label>لينك الموقع على جوجل ماب</label><input name="maps" placeholder="https://maps.google.com/...">
      <div class="row"><div><label>موبايل للتواصل (اختياري)</label><input name="phone" inputmode="numeric"></div><div><label>سعر الخدمة / الكشف (جنيه)</label><input type="number" name="fee" min="0"></div></div>
      <label>صورتك أو لوجو النشاط (jpg / png / webp)</label><input type="file" name="photo" accept="image/*">
      <label>نبذة عنك / عن خدماتك</label><textarea name="about" rows="3"></textarea>
      <div class="row"><div><label>رقم الموبايل (للدخول)</label><input name="u" required inputmode="numeric" placeholder="01xxxxxxxxx"></div><div><label>كلمة السر</label><input type="password" name="p" required minlength="6"></div></div>
      <button style="width:100%;padding:13px">تسجيل</button>
    </form></div>`;
}

authRouter.get(["/register", "/register.php"], async (req: Request, res: Response) => {
  res.send(await renderPage(req, "انضم كمقدم خدمة", await renderRegisterForm(req)));
});

authRouter.post(["/register", "/register.php"], upload.single("photo"), async (req: Request, res: Response) => {
  const ph = phone(req.body?.u);
  const nm = String(req.body?.name || "").trim();
  const pw = String(req.body?.p || "");
  const cat = Number(req.body?.cat || 0);
  const city = Number(req.body?.city || 0);

  if (!ph) {
    res.send(await renderPage(req, "انضم كمقدم خدمة", await renderRegisterForm(req, "رقم الموبايل غير صحيح (لازم رقم مصري من 11 رقم)")));
    return;
  }
  if (pw.length < 6) {
    res.send(await renderPage(req, "انضم كمقدم خدمة", await renderRegisterForm(req, "كلمة السر لازم تكون 6 حروف على الأقل")));
    return;
  }
  if (!nm || !cat || !city) {
    res.send(await renderPage(req, "انضم كمقدم خدمة", await renderRegisterForm(req, "املأ كل البيانات المطلوبة")));
    return;
  }

  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const hashed = await bcrypt.hash(pw, 10);
    const uRes = await execSql(
      "INSERT INTO users(username,password,role,name) VALUES(?,?,?,?)",
      [ph, hashed, "clinic", nm],
      conn
    );
    const photoPath = validateUploadedImage(req.file, 3 * 1024 * 1024);
    const feeVal = Math.max(0, Number(req.body?.fee || 0));
    const pRes = await execSql(
      "INSERT INTO providers(user_id,name,title,category_id,specialty_id,city_id,address,maps_url,phone,about,fee,photo) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
      [
        uRes.insertId,
        nm,
        String(req.body?.title || "").trim(),
        cat,
        Number(req.body?.spec || 0),
        city,
        String(req.body?.address || "").trim(),
        String(req.body?.maps || "").trim(),
        phone(req.body?.phone) || ph,
        String(req.body?.about || "").trim(),
        Math.trunc(feeVal),
        photoPath
      ],
      conn
    );
    await execSql(
      "INSERT INTO services(provider_id,name,description,price,duration) VALUES(?,?,?,?,?)",
      [pRes.insertId, "الخدمة الأساسية", "الخدمة الافتراضية للنشاط ويمكن تعديلها من لوحة التحكم", feeVal, 20],
      conn
    );
    await conn.commit();
    res.send(
      await renderPage(
        req,
        "انضم كمقدم خدمة",
        await renderRegisterForm(req, "تم التسجيل. هيتفعل حسابك بعد موافقة الإدارة، وتقدر تدخل برقم موبايلك.", true)
      )
    );
  } catch {
    await conn.rollback();
    res.send(await renderPage(req, "انضم كمقدم خدمة", await renderRegisterForm(req, "الرقم ده مسجل قبل كده")));
  } finally {
    conn.release();
  }
});
