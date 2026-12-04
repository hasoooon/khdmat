import path from "path";
import express, { Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import { sessionMiddleware, verifyCsrf } from "./middleware/session";
import { publicRouter } from "./routes/public.routes";
import { authRouter } from "./routes/auth.routes";
import { bookingRouter } from "./routes/booking.routes";
import { doctorRouter } from "./routes/doctor.routes";
import { adminRouter } from "./routes/admin.routes";
import { render404 } from "./views/notFound";

export const app = express();
app.set("trust proxy", 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// خدمة الملفات المرفوعة بأمان
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

// الجلسات + التحقق من CSRF
app.use(sessionMiddleware);
app.use(verifyCsrf);

// فحص جاهزية الخادم للاستضافة
app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

// مسارات التطبيق
app.use(publicRouter);
app.use(authRouter);
app.use(bookingRouter);
app.use(doctorRouter);
app.use(adminRouter);

// صفحة 404 المخصصة
app.use(async (_req: Request, res: Response) => {
  res.status(404).send(await render404());
});

// معالج الأخطاء العام
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled Error:", err);
  res
    .status(503)
    .send(
      '<div dir="rtl" style="font-family:Tahoma;padding:30px;max-width:650px;margin:8vh auto;background:#fff;border:1px solid #e5eaf1;border-radius:16px;color:#17233b"><h2>الخدمة غير متاحة مؤقتاً</h2><p>تعذر إتمام الطلب أو الاتصال بقاعدة البيانات. راجع إعدادات الاتصال ثم حدّث الصفحة.</p></div>'
    );
});
