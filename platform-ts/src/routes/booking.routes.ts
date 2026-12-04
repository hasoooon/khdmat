import { Router, Request, Response } from "express";
import { PoolConnection } from "mysql2/promise";
import { cfg, execSql, getPool, providers, q } from "../services/db";
import { renderPage } from "../views/layout";
import {
  addDays,
  avatar,
  cairoNowMinutesSinceEpoch,
  cairoToday,
  dateStrToMinutes,
  dayNumber,
  dayOfWeekArabic,
  formatTime12,
  h,
  phone,
  randomCode,
  wa
} from "../utils/helpers";
import { Provider, ServiceItem } from "../types";
import { env } from "../config/env";

export const bookingRouter = Router();

interface SlotOption {
  time: string;
  state: "available" | "past" | "booked";
}

function parseTimeToMinutes(t: string): number | null {
  const m = String(t || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function minutesToHHMM(mins: number): string {
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

async function slotOptions(
  cl: Provider,
  date: string,
  service: ServiceItem | null,
  conn?: PoolConnection
): Promise<SlotOption[]> {
  if (!service) return [];
  const out: SlotOption[] = [];
  const dur = Math.max(5, Number(service.duration) || 20);
  const startMin = parseTimeToMinutes(cl.start_time);
  const endMin = parseTimeToMinutes(cl.end_time);
  if (startMin === null || endMin === null || endMin <= startMin) return [];

  const taken = await q(
    "SELECT b.btime, COALESCE(s.duration,?) duration FROM bookings b LEFT JOIN services s ON s.id=b.service_id WHERE b.provider_id=? AND b.bdate=? AND b.status!='cancelled'",
    [cl.slot_min, cl.id, date],
    conn
  );

  const today = cairoToday();
  const nowEpochMin = cairoNowMinutesSinceEpoch();

  for (let t = startMin; t + dur <= endMin; t += dur) {
    const time = minutesToHHMM(t);
    const slotEpochMin = dateStrToMinutes(date, time);
    let state: SlotOption["state"] = "available";

    if (date < today || (date === today && slotEpochMin <= nowEpochMin)) {
      state = "past";
    } else {
      for (const b of taken) {
        const bs = parseTimeToMinutes(String(b.btime));
        if (bs === null) continue;
        const be = bs + Math.max(5, Number(b.duration) || 20);
        if (t < be && t + dur > bs) {
          state = "booked";
          break;
        }
      }
    }
    out.push({ time, state });
  }
  return out;
}

async function availableSlots(cl: Provider, date: string, service: ServiceItem | null, conn?: PoolConnection): Promise<string[]> {
  const opts = await slotOptions(cl, date, service, conn);
  return opts.filter((s) => s.state === "available").map((s) => s.time);
}

// صفحة الحجز (book.php و /book/:id)
bookingRouter.all(["/book", "/book.php", "/book/:id"], async (req: Request, res: Response) => {
  const id = Number(req.params.id ?? req.query.id ?? 0);
  const list = await providers("p.id=?", [id], "p.id", 1);
  const cl = list[0] || null;
  if (!cl) {
    res.status(404).send(await renderPage(req, "حجز", '<div class="card empty">الصفحة غير موجودة</div>'));
    return;
  }

  let services = (await q("SELECT * FROM services WHERE provider_id=? AND active=1 ORDER BY id", [cl.id])) as unknown as ServiceItem[];
  if (!services.length) {
    await execSql("INSERT INTO services(provider_id,name,price,duration) VALUES(?,?,?,?)", [
      cl.id,
      "الخدمة الأساسية",
      cl.fee || 0,
      Math.max(5, Number(cl.slot_min) || 20)
    ]);
    services = (await q("SELECT * FROM services WHERE provider_id=? AND active=1 ORDER BY id", [cl.id])) as unknown as ServiceItem[];
  }

  const sid = Number(req.body?.service_id ?? req.query.service ?? services[0]?.id ?? 0);
  const service = services.find((sv) => Number(sv.id) === sid) || services[0] || null;

  const today = cairoToday();
  const maxDate = addDays(today, 60);
  let date = String(req.body?.date ?? req.query.date ?? today);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > maxDate) {
    date = today;
  }

  let err = "";
  if (req.method === "POST") {
    const time = String(req.body?.time || "");
    const ph = phone(req.body?.phone);
    const nm = String(req.body?.name || "").trim();
    const dt = String(req.body?.details || "").trim();
    const free = await availableSlots(cl, date, service);

    if (!service) err = "الخدمة غير متاحة حاليا";
    else if (!free.includes(time)) err = "الميعاد ده اتحجز أو غير متاح، اختار ميعاد تاني";
    else if (!ph) err = "رقم الموبايل غير صحيح (لازم رقم مصري من 11 رقم)";
    else if (!nm) err = "اكتب اسمك من فضلك";
    else {
      const conn = await getPool().getConnection();
      try {
        await conn.beginTransaction();
        await q("SELECT id FROM providers WHERE id=? FOR UPDATE", [cl.id], conn);
        const recheck = await availableSlots(cl, date, service, conn);
        if (!recheck.includes(time)) {
          await conn.rollback();
          err = "الميعاد اتحجز للتو، اختار ميعاد تاني";
        } else {
          const code = randomCode(8);
          await execSql(
            "INSERT INTO bookings(provider_id,service_id,amount,code,patient_name,phone,details,bdate,btime) VALUES(?,?,?,?,?,?,?,?,?)",
            [cl.id, service.id, service.price, code, nm, ph, dt, date, time],
            conn
          );
          await conn.commit();
          res.redirect(`/ticket/${code}`);
          return;
        }
      } catch {
        await conn.rollback();
        err = "حصلت مشكلة أثناء تأكيد الحجز. جرّب مرة تانية";
      } finally {
        conn.release();
      }
    }
  }

  const slotRows = await slotOptions(cl, date, service);
  const sl = slotRows.filter((s) => s.state === "available");

  const serviceOptions = services
    .map(
      (sv) =>
        `<option value="${sv.id}"${service && Number(service.id) === Number(sv.id) ? " selected" : ""}>${h(sv.name)} — ${Number(sv.price).toFixed(2)} جنيه / ${Number(sv.duration)} دقيقة</option>`
    )
    .join("");

  let daysHtml = "";
  for (let i = 0; i < 10; i++) {
    const d = addDays(today, i);
    daysHtml += `<a class="day${d === date ? " on" : ""}" href="/book/${cl.id}?service=${service?.id ?? 0}&date=${d}">${dayOfWeekArabic(d)}<b>${dayNumber(d)}</b></a>`;
  }

  let availableIndex = 0;
  const slotsHtml = slotRows
    .map((slot, idx) => {
      const inputId = `t${idx}`;
      if (slot.state === "available") {
        const reqAttr = availableIndex === 0 ? " required" : "";
        availableIndex++;
        return `<input type="radio" name="time" id="${inputId}" value="${slot.time}"${reqAttr}><label class="slot-free" for="${inputId}">${h(formatTime12(slot.time))}</label>`;
      }
      const hint = slot.state === "past" ? "انتهى الوقت" : "محجوز";
      return `<span class="slot-unavailable ${slot.state === "past" ? "slot-past" : "slot-booked"}" title="${hint}">${h(formatTime12(slot.time))}</span>`;
    })
    .join("");

  const html = `<style>
.slot-legend{display:flex;flex-wrap:wrap;gap:10px 18px;margin:8px 0 12px;color:var(--mut);font-size:13px}
.slot-legend span{display:inline-flex;align-items:center;gap:6px}
.legend-dot{width:10px;height:10px;border-radius:50%;display:inline-block}
.legend-dot.busy{background:#dc2626}.legend-dot.free{background:#2563eb}.legend-dot.chosen{background:#16a34a}
.slots{gap:9px}
.slots .slot-free,.slots .slot-unavailable{min-width:76px;text-align:center;padding:9px 13px;border-radius:12px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;transition:transform .16s,box-shadow .16s,background .16s;border:1px solid transparent}
.slots .slot-free{background:#2563eb;color:#fff;border-color:#2563eb;cursor:pointer}
.slots .slot-free:hover{background:#1d4ed8;transform:translateY(-2px);box-shadow:0 5px 14px #2563eb33}
.slots input:checked+.slot-free{background:#16a34a;color:#fff;border-color:#16a34a;box-shadow:0 0 0 3px #16a34a2b}
.slots .slot-unavailable{background:#dc2626;color:#fff;border-color:#dc2626;cursor:not-allowed;opacity:.88}
@media(max-width:520px){.slots .slot-free,.slots .slot-unavailable{min-width:calc(25% - 7px);padding:9px 5px;font-size:13px}.slot-legend{gap:7px 12px}}
</style>
<div class="card" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${avatar(cl, 78)}<div><h2 style="margin:0">الحجز عند ${h(cl.name)}</h2><div class="mut">📍 ${h((cl.gov || "") + " - " + (cl.city || "") + " - " + cl.address)}</div></div></div>
<div class="card">
  ${err ? `<div class="err">${h(err)}</div>` : ""}
  <form method="get" action="/book/${cl.id}" style="margin-bottom:10px"><label>اختار الخدمة</label><select name="service" onchange="this.form.submit()">${serviceOptions}</select></form>
  ${service ? `<div class="tag">${h(service.name)} · ${Number(service.price).toFixed(2)} جنيه · ${Number(service.duration)} دقيقة</div>` : ""}
  <label>اختار اليوم</label><div class="days">${daysHtml}</div>
  <form method="post" action="/book/${cl.id}">
    <input type="hidden" name="date" value="${h(date)}">
    <input type="hidden" name="service_id" value="${service?.id ?? 0}">
    <label>اختار الميعاد</label>
    <div class="slot-legend"><span><i class="legend-dot busy"></i> محجوز أو عدى وقته</span><span><i class="legend-dot free"></i> متاح للحجز</span><span><i class="legend-dot chosen"></i> اختيارك</span></div>
    <div class="slots">${slotsHtml}</div>
    ${!sl.length ? '<p class="mut">مفيش مواعيد متاحة للحجز في اليوم ده، جرّب يوم تاني.</p>' : ""}
    <div class="row">
      <div><label>الاسم</label><input name="name" required value="${h(req.body?.name ?? "")}"></div>
      <div><label>رقم الموبايل</label><input name="phone" required inputmode="numeric" placeholder="01xxxxxxxxx" value="${h(req.body?.phone ?? "")}"></div>
    </div>
    <label>${h(cl.detail_label || "تفاصيل الطلب")}</label><textarea name="details" rows="3">${h(req.body?.details ?? "")}</textarea>
    <button ${sl.length ? "" : "disabled"} style="width:100%;padding:13px">تأكيد الحجز</button>
  </form>
</div>`;

  res.send(await renderPage(req, "حجز", html));
});

// تذكرة الحجز (ticket.php و /ticket/:code)
bookingRouter.all(["/ticket", "/ticket.php", "/ticket/:code"], async (req: Request, res: Response) => {
  const code = String(req.params.code ?? req.query.code ?? "").trim();
  const fetchTicket = async () =>
    (
      await q(
        "SELECT b.*, p.name cname, p.address, p.maps_url, s.name service_name FROM bookings b JOIN providers p ON p.id=b.provider_id LEFT JOIN services s ON s.id=b.service_id WHERE code=?",
        [code]
      )
    )[0] || null;

  let b = await fetchTicket();
  let msg = "";

  if (b && req.method === "POST") {
    if (req.body?.cancel) {
      await execSql("UPDATE bookings SET status='cancelled' WHERE id=? AND status='booked'", [b.id]);
    }
    if (req.body?.rate && b.status === "done") {
      try {
        const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
        const comment = String(req.body?.comment || "").trim();
        await execSql("INSERT INTO reviews(provider_id,booking_id,patient_name,rating,comment) VALUES(?,?,?,?,?)", [
          b.provider_id,
          b.id,
          b.patient_name,
          rating,
          comment
        ]);
        msg = "شكرا على تقييمك!";
      } catch {
        msg = "تم تقييم الحجز ده قبل كده";
      }
    }
    b = await fetchTicket();
  }

  if (!b) {
    res.status(404).send(await renderPage(req, "تذكرة الحجز", '<div class="card empty">تذكرة غير موجودة</div>'));
    return;
  }

  const base = (await cfg("public_url")) || env.publicUrl || `${req.protocol}://${req.get("host")}`;
  const cleanBase = base.replace(/\/+$/, "");
  const ticketUrl = `${cleanBase}/ticket/${b.code}`;
  const scanUrl = `${cleanBase}/doctor?scan=${b.code}`;
  const wm =
    `تم حجزك في ${b.cname}\n` +
    `الخدمة: ${b.service_name || "الخدمة الأساسية"}\n` +
    `التاريخ: ${b.bdate} - الساعة: ${formatTime12(String(b.btime))}\n` +
    `كود الحجز: ${b.code}\n` +
    `العنوان: ${b.address}\n` +
    (b.maps_url ? `الموقع: ${b.maps_url}\n` : "") +
    `التذكرة: ${ticketUrl}`;

  if (b.status === "cancelled") {
    res.send(
      await renderPage(
        req,
        "تذكرة الحجز",
        '<div class="card" style="text-align:center"><h2>تم إلغاء الحجز ❌</h2><a class="btn" href="/">حجز جديد</a></div>'
      )
    );
    return;
  }

  if (b.status === "done") {
    const hasReview = (await q("SELECT 1 FROM reviews WHERE booking_id=?", [b.id])).length > 0;
    let doneHtml = `${msg ? `<div class="ok">${h(msg)}</div>` : ""}<div class="card"><h2 style="margin-top:0">تمت الزيارة ✅</h2>`;
    if (hasReview) {
      doneHtml += `<p>شكرا، تم تسجيل تقييمك.</p>`;
    } else {
      doneHtml += `<p>قيّم تجربتك مع ${h(b.cname)}</p>
      <form method="post" action="/ticket/${h(b.code)}">
        <input type="hidden" name="rate" value="1">
        <label>التقييم</label>
        <select name="rating"><option value="5">★★★★★ ممتاز</option><option value="4">★★★★ جيد جدا</option><option value="3">★★★ جيد</option><option value="2">★★ مقبول</option><option value="1">★ سيء</option></select>
        <label>رأيك</label><textarea name="comment" rows="3" required></textarea>
        <button>إرسال التقييم</button>
      </form>`;
    }
    doneHtml += `</div>`;
    res.send(await renderPage(req, "تذكرة الحجز", doneHtml));
    return;
  }

  const html = `${msg ? `<div class="ok">${h(msg)}</div>` : ""}
<div class="card" style="text-align:center">
  <h2 style="margin-top:0">تم الحجز ✅</h2>
  <p>اعرض الكود ده عند وصولك للمكان</p>
  <div id="qr" style="display:inline-block;padding:10px;background:#fff;border-radius:12px"></div>
  <h3 style="letter-spacing:3px">${h(b.code)}</h3>
  <p><b>${h(b.cname)}</b><br>${h(b.service_name || "الخدمة الأساسية")} · ${Number(b.amount).toFixed(2)} جنيه<br>${h(b.address)}<br>📅 ${h(b.bdate)} - ⏰ ${h(formatTime12(String(b.btime)))}</p>
  ${b.maps_url ? `<a class="btn btn2" target="_blank" href="${h(b.maps_url)}">📍 الموقع</a> ` : ""}
  <a class="btn green" target="_blank" href="${h(wa(String(b.phone), wm))}">إرسال على واتساب</a>
  <button type="button" onclick="print()">طباعة</button>
  <form method="post" action="/ticket/${h(b.code)}" style="margin-top:16px" onsubmit="return confirm('متأكد إنك عايز تلغي الحجز؟')">
    <input type="hidden" name="cancel" value="1">
    <button class="red">إلغاء الحجز</button>
  </form>
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<script>new QRCode(document.getElementById('qr'),{text:${JSON.stringify(scanUrl)},width:200,height:200});</script>`;

  res.send(await renderPage(req, "تذكرة الحجز", html));
});
