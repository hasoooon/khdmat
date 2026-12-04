import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { SessionData, User, UserRole } from "../types";
import { q } from "../services/db";

const COOKIE_NAME = "platform_sid";
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

declare global {
  namespace Express {
    interface Request {
      sessionData: SessionData;
      currentUser: User | null;
    }
  }
}

function sign(payloadB64: string): string {
  return crypto.createHmac("sha256", env.sessionSecret).update(payloadB64).digest("base64url");
}

function encodeSession(data: SessionData): string {
  const json = JSON.stringify(data);
  const b64 = Buffer.from(json, "utf8").toString("base64url");
  return `${b64}.${sign(b64)}`;
}

function decodeSession(token?: string): SessionData | null {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;
  const expected = sign(b64);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as SessionData;
    if (!parsed.expiresAt || parsed.expiresAt < Date.now() || !parsed.csrf) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSessionCookie(res: Response, data: SessionData): void {
  data.expiresAt = Date.now() + TTL_MS;
  res.cookie(COOKIE_NAME, encodeSession(data), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.nodeEnv === "production" && env.publicUrl.startsWith("https://"),
    maxAge: TTL_MS,
    path: "/"
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export async function sessionMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    let session = decodeSession(req.cookies?.[COOKIE_NAME]);
    if (!session) {
      session = {
        csrf: crypto.randomBytes(32).toString("hex"),
        expiresAt: Date.now() + TTL_MS
      };
      saveSessionCookie(res, session);
    }
    req.sessionData = session;
    req.currentUser = null;

    if (session.uid) {
      const users = await q("SELECT * FROM users WHERE id=?", [session.uid]);
      if (users.length) {
        req.currentUser = users[0] as unknown as User;
      } else {
        delete session.uid;
        saveSessionCookie(res, session);
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (req.method !== "POST") return next();
  const submitted = String(req.body?.csrf ?? req.headers["x-csrf-token"] ?? "");
  const expected = req.sessionData?.csrf || "";
  if (!submitted || submitted.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(expected))) {
    res
      .status(419)
      .send('<div dir="rtl" style="font-family:Tahoma;padding:30px">انتهت الجلسة أو الطلب غير صالح، ارجع للصفحة وحدّثها وحاول تاني.</div>');
    return;
  }
  next();
}

export function need(roles: UserRole | UserRole[]) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return (req: Request, res: Response, next: NextFunction): void => {
    const u = req.currentUser;
    if (!u || !allowed.includes(u.role)) {
      res.redirect("/login");
      return;
    }
    next();
  };
}
