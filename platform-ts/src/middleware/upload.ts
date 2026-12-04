import path from "path";
import fs from "fs";
import multer from "multer";
import { randomCode } from "../utils/helpers";

const uploadsDir = path.resolve(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const prefix = file.fieldname === "video_file" || file.fieldname === "file" ? "site_video_" : "p_";
    cb(null, `${prefix}${randomCode(8).toLowerCase()}${ext}`);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: 60 * 1024 * 1024 }
});

export function validateUploadedImage(file?: Express.Multer.File, maxBytes = 4 * 1024 * 1024): string {
  if (!file) return "";
  const ext = path.extname(file.originalname).toLowerCase();
  const allowed = [".jpg", ".jpeg", ".png", ".webp"];
  if (!allowed.includes(ext) || file.size > maxBytes) {
    fs.unlink(file.path, () => {});
    return "";
  }
  return `uploads/${file.filename}`;
}

export function validateUploadedVideo(file?: Express.Multer.File, maxBytes = 60 * 1024 * 1024): string {
  if (!file) return "";
  const ext = path.extname(file.originalname).toLowerCase();
  const allowed = [".mp4", ".webm", ".ogv", ".ogg"];
  if (!allowed.includes(ext) || file.size > maxBytes) {
    fs.unlink(file.path, () => {});
    return "";
  }
  return `uploads/${file.filename}`;
}
