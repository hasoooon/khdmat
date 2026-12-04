import { Router, Request, Response } from "express";
import { need } from "../middleware/session";
import { execSql, q } from "../services/db";
import { catSelect, govSelect, renderPage, specSelect } from "../views/layout";
import { avatar, cairoToday, formatTime12, h, wa } from "../utils/helpers";
import { upload, validateUploadedImage } from "../middleware/upload";

export const doctorRouter = Router();

function scanCode(raw: unknown): string {
  let s = String(raw || "");
  const m = s.match(/[?&]scan=([A-Za-z0-9]+)/);
  if (m) s = m[1];
  return s.trim().toUpperCase();
}

const BK_QUERY =
  "SELECT b.*, COALESCE(s.name,'الخدمة الأساسية') service_name, s.duration service_duration, s.description service_desc FROM bookings b LEFT JOIN services s ON s.id=b.service_id";

const SCANCSS = `<style>
.sc{background:var(--card);border:1px solid var(--bd);border-radius:22px;box-shadow:var(--sh);padding:22px;width:100%;text-align:right;overflow:hidden;position:relative}
.sc:before{content:"";position:absolute;inset:0 0 auto 0;height:6px;background:linear-gradient(90deg,var(--c),var(--c2))}
.sc-warn{background:#fef3c7;color:#92400e;border:1px solid #fcd34d;border-radius:12px;padding:10px 14px;margin:6px 0 14px;font-weight:700}
html[data-theme=dark] .sc-warn{background:#422006;color:#fde68a;border-color:#a16207}
.sc-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:6px 0 18px}
.sc-av{width:58px;height:58px;border-radius:16px;background:linear-gradient(135deg,var(--c),var(--c2));color:#fff;display:grid;place-items:center;font-size:26px;font-weight:800;flex:none}
.sc-id{flex:1;min-width:150px}.sc-id h2{margin:0;font-size:26px;line-height:1.3}.sc-id a{text-decoration:none;color:var(--mut);font-weight:700;direction:ltr;unicode-bidi:plaintext}
.sc-st{padding:6px 16px;border-radius:999px;font-weight:800;font-size:14px;background:#e0e7ff;color:#3730a3}
.sc-st.st-done{background:#dcfce7;color:#166534}.sc-st.st-cancelled{background:#fee2e2;color:#991b1b}.sc-st.st-booked{background:#dbeafe;color:#1e40af}
html[data-theme=dark] .sc-st{filter:brightness(.9)}
.sc-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;margin-bottom:14px}
.sc-box{background:var(--soft);border:1px solid var(--bd);border-radius:16px;padding:14px 16px}
.sc-box h4{margin:0 0 10px;font-size:14px;color:var(--mut);font-weight:800}
.sc-svc{font-size:22px;font-weight:800;color:var(--c);margin-bottom:4px}.sc-sd{margin:0 0 8px;color:var(--mut);font-size:14px}
.sc-r{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px dashed var(--bd)}.sc-r span{color:var(--mut)}.sc-r b{font-size:16px}.sc-r em{font-style:normal;color:#16a34a;font-size:13px}
.sc-r code{background:var(--card);border:1px solid var(--bd);padding:1px 8px;border-radius:8px;letter-spacing:1px;direction:ltr}
.sc-notes{background:var(--card)}.sc-notes p{margin:0;font-size:17px;line-height:1.9;word-break:break-word}
.sc-btn{width:100%;margin-top:16px;padding:15px;font-size:18px;border-radius:14px}
.live-big{padding:14px}
</style>`;

const SCAN_JS = `
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
function formatTime12JS(v){const m=String(v||'').match(/^(\d{1,2}):(\d{2})/);if(!m)return v||'';let h=Number(m[1]),suffix=h<12?'صباحًا':'مساءً';h=h%12||12;return h+':'+m[2]+' '+suffix;}
const ST={done:'تم الحضور ✅',cancelled:'ملغي ❌',booked:'محجوز'},M={};
function card(r,today){
 const days=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
 let dn='';try{dn=days[new Date(r.bdate+'T12:00:00').getDay()]||''}catch(e){}
 const isToday=r.bdate==today,late=r.status=='booked'&&!isToday;
 const money=Number(r.amount||0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})+' جنيه';
 const dur=r.service_duration?esc(r.service_duration)+' دقيقة':'—';
 const init=esc(String(r.patient_name||'?').trim().charAt(0));
 const row=(k,v)=>\`<div class="sc-r"><span>\${k}</span><b>\${v}</b></div>\`;
 return \`<div class="sc">
  \${late?\`<div class="sc-warn">⚠️ الحجز ده لتاريخ \${esc(r.bdate)} مش النهاردة</div>\`:''}
  <div class="sc-top"><div class="sc-av">\${init}</div><div class="sc-id"><h2>\${esc(r.patient_name)}</h2><a href="tel:\${esc(r.phone)}">📞 \${esc(r.phone)}</a></div>
   <div class="sc-st st-\${esc(r.status)}">\${ST[r.status]||''}</div></div>
  <div class="sc-cols">
   <div class="sc-box"><h4>🧾 الخدمة المطلوبة</h4><div class="sc-svc">\${esc(r.service_name)}</div>
    \${r.service_desc?\`<p class="sc-sd">\${esc(r.service_desc)}</p>\`:''}
    \${row('المدة',dur)}\${row('السعر',esc(money))}</div>
   <div class="sc-box"><h4>📅 الموعد</h4>
    \${row('اليوم',esc(dn||'—')+(isToday?' <em>(النهاردة)</em>':''))}\${row('التاريخ',esc(r.bdate))}\${row('الساعة',esc(formatTime12JS(r.btime)))}\${row('كود الحجز','<code>'+esc(r.code)+'</code>')}</div>
  </div>
  <div class="sc-box sc-notes"><h4>📝 تفاصيل / ملاحظات العميل</h4><p>\${r.details&&String(r.details).trim()?esc(r.details).replace(/\n/g,'<br>'):'<span class="mut">لم يكتب العميل تفاصيل إضافية</span>'}</p></div>
  \${r.status=='booked'?\`<button class="green sc-btn" onclick="arrive('\${esc(r.code)}',this)">✔️ تسجيل الحضور</button>\`:''}
 </div>\`}
async function arrive(c,b){b.disabled=true;const f=new URLSearchParams();f.append('arrive',c);f.append('csrf',window.CSRF);await fetch('/doctor',{method:'POST',body:f});
 for(const k in M)if(M[k].code==c)M[k].status='done';b.outerHTML='<div class="ok">تم تسجيل الحضور، وهيقدر العميل يقيّمك</div>'}
`;

doctorRouter.all(["/doctor", "/doctor.php"], need("clinic"), upload.single("photo"), async (req: Request, res: Response) => {
  const u = req.currentUser!;
  let cl = (await q("SELECT * FROM providers WHERE user_id=?", [u.id]))[0];
  if (!cl) {
    res.status(404).send(await renderPage(req, "لوحة مقدم الخدمة", '<div class="card empty">بيانات النشاط غير موجودة</div>'));
    return;
  }

  let scanned: unknown = null;
  let scanTried = false;

  if (req.query.scan !== undefined) {
    scanTried = true;
    const code = scanCode(req.query.scan);
    const b = (await q(`${BK_QUERY} WHERE b.code=? AND b.provider_id=?`, [code, cl.id]))[0] || null;
    if (b) {
      await execSql("INSERT INTO scans(provider_id,booking_id) VALUES(?,?)", [cl.id, b.id]);
    }
    if (req.query.json !== undefined) {
      res.json(b || { error: "الكود ده مش تابع لعيادتك" });
      return;
    }
    scanned = b;
    req.query.t = "scan";
  }

  if (req.query.poll !== undefined) {
    res.setHeader("Cache-Control", "no-store");
    const after = Number(req.query.after ?? 0);
    const items = await q(
      "SELECT s.id sid, s.created scan_at, b.*, COALESCE(sv.name,'الخدمة الأساسية') service_name, sv.duration service_duration, sv.description service_desc FROM scans s JOIN bookings b ON b.id=s.booking_id LEFT JOIN services sv ON sv.id=b.service_id WHERE s.provider_id=? AND s.id>? ORDER BY s.id DESC LIMIT 10",
      [cl.id, after]
    );
    res.json({ items, today: cairoToday() });
    return;
  }

  if (req.query.lookup !== undefined) {
    const code = String(req.query.lookup || "").trim().toUpperCase();
    const b = (await q(`${BK_QUERY} WHERE b.code=? AND b.provider_id=?`, [code, cl.id]))[0] || null;
    res.json(b || { error: "الكود ده مش تابع لك" });
    return;
  }

  let msg = "";
  if (req.method === "POST") {
    if (req.body?.arrive) {
      await execSql("UPDATE bookings SET status='done' WHERE code=? AND provider_id=? AND status='booked'", [
        scanCode(req.body.arrive),
        cl.id
      ]);
      res.send("ok");
      return;
    }
    if (req.body?.bcancel) {
      await execSql("UPDATE bookings SET status='cancelled' WHERE id=? AND provider_id=? AND status='booked'", [
        Number(req.body.bcancel),
        cl.id
      ]);
      res.redirect("/doctor?t=bookings");
      return;
    }
    if (req.body?.service_action) {
      const a = String(req.body.service_action);
      const sid = Number(req.body.service_id || 0);
      if (a === "add" || a === "edit") {
        const nm = String(req.body.service_name || "").trim();
        const price = Math.max(0, Number(req.body.service_price || 0));
        const duration = Math.max(5, Math.min(480, Number(req.body.service_duration || 30)));
        const desc = String(req.body.service_description || "").trim();
        if (nm) {
          if (a === "add") {
            await execSql("INSERT INTO services(provider_id,name,description,price,duration) VALUES(?,?,?,?,?)", [
              cl.id,
              nm,
              desc,
              price,
              duration
            ]);
          } else {
            await execSql("UPDATE services SET name=?,description=?,price=?,duration=? WHERE id=? AND provider_id=?", [
              nm,
              desc,
              price,
              duration,
              sid,
              cl.id
            ]);
          }
          msg = "تم حفظ الخدمة";
        } else {
          msg = "اكتب اسم الخدمة";
        }
      } else if (a === "toggle") {
        await execSql("UPDATE services SET active=1-active WHERE id=? AND provider_id=?", [sid, cl.id]);
      } else if (a === "delete") {
        await execSql(
          "DELETE FROM services WHERE id=? AND provider_id=? AND NOT EXISTS(SELECT 1 FROM bookings WHERE service_id=?)",
          [sid, cl.id, sid]
        );
      }
      req.query.t = "services";
    }
    if (req.body?.save) {
      const uploadedPhoto = validateUploadedImage(req.file, 3 * 1024 * 1024);
      const ph = uploadedPhoto || String(cl.photo || "");
      await execSql(
        "UPDATE providers SET name=?,title=?,category_id=?,specialty_id=?,city_id=?,address=?,maps_url=?,phone=?,about=?,fee=?,photo=?,start_time=?,end_time=?,slot_min=? WHERE id=?",
        [
          String(req.body.name || "").trim(),
          String(req.body.title || "").trim(),
          Number(req.body.cat || 0),
          Number(req.body.spec || 0),
          Number(req.body.city || 0),
          String(req.body.address || "").trim(),
          String(req.body.maps || "").trim(),
          String(req.body.phone || "").trim(),
          String(req.body.about || "").trim(),
          Math.max(0, Math.trunc(Number(req.body.fee || 0))),
          ph,
          String(req.body.st || "10:00"),
          String(req.body.et || "18:00"),
          Math.max(5, Math.trunc(Number(req.body.sm || 20))),
          cl.id
        ]
      );
      cl = (await q("SELECT * FROM providers WHERE id=?", [cl.id]))[0];
      msg = "تم الحفظ";
      req.query.t = "profile";
    }
  }

  const t = String(req.query.t || "bookings");
  const today = cairoToday();

  let html = `<div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${avatar(cl as any, 70)}<div style="flex:1"><h2 style="margin:0">${h(cl.name)}</h2><a style="color:var(--c)" href="/provider/${cl.id}">عرض صفحتي للعملاء ←</a></div></div>`;
  html += `<div class="tabs"><a href="?t=bookings">الحجوزات</a><a href="?t=services">الخدمات والأسعار</a><a href="?t=customers">العملاء</a><a href="?t=reports">التقارير</a><a href="?t=scan">ماسح الموبايل</a><a href="?t=live">شاشة الاستقبال</a><a href="?t=profile">بيانات النشاط</a></div>`;
  if (!Number(cl.approved)) {
    html += `<div class="err">حسابك لسه مستني موافقة الإدارة، مش هتظهر للعملاء قبلها.</div>`;
  }
  if (msg) html += `<div class="ok">${h(msg)}</div>`;

  if (t === "bookings") {
    const d = String(req.query.d || today);
    const todayCnt = Number((await q("SELECT COUNT(*) c FROM bookings WHERE provider_id=? AND bdate=? AND status!='cancelled'", [cl.id, today]))[0]?.c ?? 0);
    const upcomingCnt = Number((await q("SELECT COUNT(*) c FROM bookings WHERE provider_id=? AND bdate>=? AND status='booked'", [cl.id, today]))[0]?.c ?? 0);
    const doneCnt = Number((await q("SELECT COUNT(*) c FROM bookings WHERE provider_id=? AND status='done'", [cl.id]))[0]?.c ?? 0);

    const rows = await q(
      "SELECT b.*, s.name service_name FROM bookings b LEFT JOIN services s ON s.id=b.service_id WHERE b.provider_id=? AND b.bdate=? ORDER BY b.btime",
      [cl.id, d]
    );
    const stLabels: Record<string, string> = { done: "تم", cancelled: "ملغي", booked: "محجوز" };

    const trs = rows
      .map((b) => {
        const waMsg = `أهلا ${b.patient_name}، بخصوص حجزك في ${cl.name} يوم ${b.bdate} الساعة ${formatTime12(String(b.btime))}`;
        const cancelBtn =
          b.status === "booked"
            ? ` <form method="post" action="/doctor" style="display:inline" onsubmit="return confirm('إلغاء الحجز؟')"><input type="hidden" name="bcancel" value="${b.id}"><button class="red" style="padding:3px 10px;font-size:13px">إلغاء</button></form>`
            : "";
        return `<tr><td>${h(formatTime12(String(b.btime)))}</td><td>${h(b.patient_name)}</td><td>${h(b.service_name || "الخدمة الأساسية")}<br><small>${Number(b.amount).toFixed(2)} ج</small></td><td>${h(b.phone)}</td><td>${h(b.details)}</td><td>${stLabels[String(b.status)] || ""}</td><td><a target="_blank" href="${h(wa(String(b.phone), waMsg))}">واتساب</a>${cancelBtn}</td></tr>`;
      })
      .join("");

    html += `<div class="grid" style="margin-bottom:16px"><div class="stat"><b>${todayCnt}</b>حجوزات النهاردة</div><div class="stat"><b>${upcomingCnt}</b>قادمة</div><div class="stat"><b>${doneCnt}</b>زيارات تمت</div></div>`;
    html += `<div class="card"><form method="get" action="/doctor"><input type="hidden" name="t" value="bookings"><input type="date" name="d" value="${h(d)}" onchange="this.form.submit()"></form><div style="overflow:auto"><table><tr><th>الوقت</th><th>العميل</th><th>الخدمة</th><th>الموبايل</th><th>التفاصيل</th><th>الحالة</th><th></th></tr>${trs}</table></div></div>`;
  } else if (t === "services") {
    html += `<div class="card"><h3 style="margin-top:0">إضافة خدمة جديدة</h3><form method="post" action="/doctor"><input type="hidden" name="service_action" value="add"><div class="row"><div><label>اسم الخدمة</label><input name="service_name" required placeholder="مثال: حلاقة شعر"></div><div><label>السعر بالجنيه</label><input type="number" min="0" step="0.01" name="service_price" required value="0"></div><div><label>المدة بالدقائق</label><input type="number" min="5" max="480" name="service_duration" value="30" required></div></div><label>وصف مختصر</label><textarea name="service_description" rows="2"></textarea><button>إضافة الخدمة</button></form></div>`;
    const svList = await q("SELECT * FROM services WHERE provider_id=? ORDER BY id", [cl.id]);
    for (const sv of svList) {
      html += `<div class="card"><form method="post" action="/doctor"><input type="hidden" name="service_action" value="edit"><input type="hidden" name="service_id" value="${sv.id}"><div class="row"><div><label>اسم الخدمة</label><input name="service_name" value="${h(sv.name)}" required></div><div><label>السعر</label><input type="number" min="0" step="0.01" name="service_price" value="${h(sv.price)}" required></div><div><label>المدة بالدقائق</label><input type="number" min="5" max="480" name="service_duration" value="${Number(sv.duration)}" required></div></div><textarea name="service_description" rows="2">${h(sv.description)}</textarea><button>حفظ التعديلات</button></form>
      <div style="display:flex;gap:8px;margin-top:8px"><form method="post" action="/doctor"><input type="hidden" name="service_action" value="toggle"><input type="hidden" name="service_id" value="${sv.id}"><button class="btn2">${Number(sv.active) ? "إيقاف الخدمة" : "تفعيل الخدمة"}</button></form>
      <form method="post" action="/doctor" onsubmit="return confirm('حذف الخدمة؟')"><input type="hidden" name="service_action" value="delete"><input type="hidden" name="service_id" value="${sv.id}"><button class="red">حذف</button></form><span class="tag">${Number(sv.active) ? "نشطة" : "متوقفة"}</span></div></div>`;
    }
  } else if (t === "customers") {
    const custs = await q(
      "SELECT patient_name, phone, COUNT(*) visits, MAX(bdate) last_date, SUM(CASE WHEN status='done' THEN amount ELSE 0 END) spent FROM bookings WHERE provider_id=? AND status!='cancelled' GROUP BY phone, patient_name ORDER BY last_date DESC",
      [cl.id]
    );
    const trs = custs
      .map(
        (cu) =>
          `<tr><td>${h(cu.patient_name)}</td><td><a href="${h(wa(String(cu.phone), "أهلا " + cu.patient_name))}">${h(cu.phone)}</a></td><td>${Number(cu.visits)}</td><td>${h(cu.last_date)}</td><td>${Number(cu.spent).toFixed(2)} جنيه</td></tr>`
      )
      .join("");
    html += `<div class="card"><h3 style="margin-top:0">قاعدة بيانات العملاء</h3><div style="overflow:auto"><table><tr><th>العميل</th><th>الموبايل</th><th>عدد الحجوزات</th><th>آخر زيارة/حجز</th><th>إجمالي قيمة الحجوزات المكتملة</th></tr>${trs}</table></div></div>`;
  } else if (t === "reports") {
    const todayRep = (await q("SELECT COUNT(*) n, COALESCE(SUM(amount),0) total FROM bookings WHERE provider_id=? AND bdate=? AND status='done'", [cl.id, today]))[0];
    const monthRep = (await q("SELECT COUNT(*) n, COALESCE(SUM(amount),0) total FROM bookings WHERE provider_id=? AND bdate LIKE ? AND status='done'", [cl.id, today.slice(0, 7) + "%"]))[0];
    const allRep = (await q("SELECT COUNT(*) n, COALESCE(SUM(amount),0) total FROM bookings WHERE provider_id=? AND status='done'", [cl.id]))[0];
    const topSv = await q(
      "SELECT COALESCE(s.name,'الخدمة الأساسية') service_name, COUNT(*) n, SUM(b.amount) total FROM bookings b LEFT JOIN services s ON s.id=b.service_id WHERE b.provider_id=? AND b.status='done' GROUP BY b.service_id, s.name ORDER BY n DESC",
      [cl.id]
    );
    const trs = topSv
      .map((r) => `<tr><td>${h(r.service_name)}</td><td>${Number(r.n)}</td><td>${Number(r.total).toFixed(2)} جنيه</td></tr>`)
      .join("");
    html += `<div class="grid"><div class="stat"><b>${Number(todayRep.n)}</b>زيارات مكتملة اليوم<br><strong>${Number(todayRep.total).toFixed(2)} جنيه</strong></div><div class="stat"><b>${Number(monthRep.n)}</b>زيارات مكتملة هذا الشهر<br><strong>${Number(monthRep.total).toFixed(2)} جنيه</strong></div><div class="stat"><b>${Number(allRep.n)}</b>كل الزيارات المكتملة<br><strong>${Number(allRep.total).toFixed(2)} جنيه</strong></div></div>`;
    html += `<div class="card"><h3 style="margin-top:0">أكثر الخدمات حجزاً</h3><table><tr><th>الخدمة</th><th>الحجوزات المكتملة</th><th>الإيراد المسجل</th></tr>${trs}</table><p class="mut">الإيراد هنا محسوب من الحجوزات التي تم تسجيل حضورها، وليس رصيداً بنكياً أو حساباً محاسبياً.</p></div>`;
  } else if (t === "scan") {
    if (scanTried && !scanned) html += `<div class="err">الكود ده مش تابع لعيادتك</div>`;
    html += `<div class="card"><h3 style="margin-top:0">📱 ماسح الموبايل</h3><p class="mut">وجّه كاميرا الموبايل على كود العميل، والبيانات بتظهر هنا وعلى شاشة الاستقبال فورًا. وتقدر كمان تمسح الكود بكاميرا الموبايل العادية وهتفتح البيانات مباشرة.</p>
<div id="reader" style="max-width:420px;margin:auto"></div>
<div id="camerr" class="err" style="display:none">الكاميرا جوه المتصفح بتشتغل على HTTPS أو localhost بس. استخدم زر "صوّر الكود" تحت، أو امسح الكود بكاميرا الموبايل العادية، أو افتح الموقع بـ HTTPS.</div>
<div class="row" style="margin-top:12px"><div><label>📷 صوّر الكود</label><input type="file" id="qf" accept="image/*" capture="environment"></div>
<div><label>⌨️ أو اكتب الكود</label><div style="display:flex;gap:8px"><input id="manual" style="margin:4px 0"><button type="button" onclick="reg(document.getElementById('manual').value)">بحث</button></div></div></div><div id="tmp" style="display:none"></div></div>
${SCANCSS}<div id="res"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js"></script>
<script>
const TODAY=${JSON.stringify(today)},INIT=${JSON.stringify(scanned)};
${SCAN_JS}
let last='',lt=0;const res=document.getElementById('res');
async function reg(raw){raw=String(raw||'').trim();if(!raw)return;const now=Date.now();if(raw==last&&now-lt<4000)return;last=raw;lt=now;
 try{const r=await(await fetch('/doctor?json=1&scan='+encodeURIComponent(raw))).json();res.innerHTML=r.error?'<div class="err">'+esc(r.error)+'</div>':card(r,TODAY);if(navigator.vibrate)navigator.vibrate(120)}catch(e){res.innerHTML='<div class="err">حصلت مشكلة في الاتصال</div>'}}
if(INIT)res.innerHTML=card(INIT,TODAY);
const cam=new Html5Qrcode('reader');
cam.start({facingMode:'environment'},{fps:10,qrbox:240},t=>reg(t),()=>{}).catch(()=>{document.getElementById('camerr').style.display='block'});
document.getElementById('qf').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{reg(await new Html5Qrcode('tmp').scanFile(f,false))}catch(x){res.innerHTML='<div class="err">مقدرتش أقرأ الكود من الصورة، قرّب وصوّر تاني</div>'}};
</script>`;
  } else if (t === "live") {
    html += `<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h3 style="margin:0">💻 شاشة الاستقبال <span id="dot" class="dot"></span></h3><small class="mut">بتتحدّث تلقائي كل ثانيتين</small></div>
<p class="mut" style="margin-bottom:0">سيب الصفحة دي مفتوحة على اللاب. أي كود يتمسح من الموبايل (أو من أي جهاز داخل بحساب العيادة) بياناته بتظهر هنا فورًا.</p></div>
${SCANCSS}<div class="card live-big" id="big"><div class="idle"><div style="font-size:54px">📡</div>في انتظار مسح كود...</div></div>
<script>
const TODAY=${JSON.stringify(today)};
${SCAN_JS}
let maxId=0,first=true;
function beep(){try{const a=new (window.AudioContext||window.webkitAudioContext)(),o=a.createOscillator();o.connect(a.destination);o.frequency.value=880;o.start();setTimeout(()=>{o.stop();a.close()},180)}catch(e){}}
function showItem(id){document.getElementById('big').innerHTML='<div style="width:100%">'+card(M[id],TODAY)+'</div>'}
async function poll(){const dot=document.getElementById('dot');
 try{const r=await(await fetch('/doctor?poll=1&after='+maxId,{cache:'no-store'})).json();dot.className='dot on';
  if(r.items&&r.items.length){const n=r.items[0];M[n.sid]=n;maxId=Math.max(maxId,n.sid);showItem(n.sid);
   if(!first){beep();const b=document.getElementById('big');b.classList.add('pulse');setTimeout(()=>b.classList.remove('pulse'),1300)}}
  first=false}catch(e){dot.className='dot';console.error(e)}}
poll();setInterval(poll,2000);
</script>`;
  } else {
    const gRow = (await q("SELECT gov_id FROM cities WHERE id=?", [cl.city_id]))[0];
    html += `<div class="card"><form method="post" action="/doctor" enctype="multipart/form-data"><input type="hidden" name="save" value="1">
      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${avatar(cl as any, 80)}<div style="flex:1"><label>الصورة الشخصية / اللوجو</label><input type="file" name="photo" accept="image/*"></div></div>
      <div class="row"><div><label>الاسم</label><input name="name" value="${h(cl.name)}" required></div><div><label>اللقب</label><input name="title" value="${h(cl.title)}"></div></div>
      <div class="row"><div><label>القسم</label>${await catSelect(Number(cl.category_id), "cat")}</div><div>${await specSelect(Number(cl.specialty_id), "cat")}</div></div>
      ${await govSelect(Number(gRow?.gov_id ?? 0), Number(cl.city_id))}
      <label>العنوان</label><input name="address" value="${h(cl.address)}">
      <label>لينك جوجل ماب</label><input name="maps" value="${h(cl.maps_url)}">
      <div class="row"><div><label>موبايل للتواصل</label><input name="phone" value="${h(cl.phone)}"></div><div><label>سعر الخدمة / الكشف (جنيه)</label><input type="number" name="fee" min="0" value="${Number(cl.fee)}"></div></div>
      <label>نبذة</label><textarea name="about" rows="3">${h(cl.about)}</textarea>
      <div class="row"><div><label>بداية الشغل</label><input type="time" name="st" value="${h(cl.start_time)}"></div><div><label>نهاية الشغل</label><input type="time" name="et" value="${h(cl.end_time)}"></div><div><label>مدة الموعد (دقيقة)</label><input type="number" name="sm" value="${Number(cl.slot_min)}"></div></div>
      <button>حفظ</button></form></div>`;
  }

  res.send(await renderPage(req, "لوحة مقدم الخدمة", html));
});
