import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import bcrypt from "bcryptjs";
import { env } from "../config/env";
import { Provider } from "../types";

let pool: Pool;

export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.database,
      waitForConnections: true,
      connectionLimit: 10,
      charset: "utf8mb4",
      ssl: env.db.ssl ? { rejectUnauthorized: false } : undefined
    });
  }
  return pool;
}

export async function q<T extends RowDataPacket[] = RowDataPacket[]>(
  sql: string,
  params: unknown[] = [],
  conn?: PoolConnection
): Promise<T> {
  const executor = conn || getPool();
  const [rows] = await executor.query<T>(sql, params);
  return rows;
}

export async function execSql(
  sql: string,
  params: unknown[] = [],
  conn?: PoolConnection
): Promise<ResultSetHeader> {
  const executor = conn || getPool();
  const [result] = await executor.query<ResultSetHeader>(sql, params);
  return result;
}

export async function cfg(k: string, def = ""): Promise<string> {
  const rows = await q("SELECT v FROM settings WHERE k_=?", [k]);
  return rows.length ? String(rows[0].v ?? def) : def;
}

export async function setcfg(k: string, v: string): Promise<void> {
  await execSql("REPLACE INTO settings(k_, v) VALUES(?, ?)", [k, v]);
}

export async function providers(
  where = "1=1",
  params: unknown[] = [],
  order = "p.id DESC",
  limit = 60
): Promise<Provider[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
  const sql = `SELECT p.*, ci.name city, g.name gov, c.name cat, c.icon, c.detail_label, c.provider_label, COALESCE(sp.name,'') spec,
      (SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.provider_id=p.id) rate,
      (SELECT COUNT(*) FROM reviews r WHERE r.provider_id=p.id) rc
    FROM providers p
    JOIN cities ci ON ci.id=p.city_id
    JOIN governorates g ON g.id=ci.gov_id
    LEFT JOIN categories c ON c.id=p.category_id
    LEFT JOIN specialties sp ON sp.id=p.specialty_id
    WHERE p.approved=1 AND ${where}
    ORDER BY ${order}
    LIMIT ${safeLimit}`;
  return (await q(sql, params)) as unknown as Provider[];
}

async function ensureColumn(table: string, column: string, definition: string): Promise<void> {
  if (!/^[a-zA-Z0-9_]+$/.test(table) || !/^[a-zA-Z0-9_]+$/.test(column)) {
    throw new Error("Invalid database identifier");
  }
  const cols = await q(`SHOW COLUMNS FROM \`${table}\``);
  const exists = cols.some((c) => String(c.Field).toLowerCase() === column.toLowerCase());
  if (!exists) {
    await execSql(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function ensureIndex(table: string, name: string, columns: string): Promise<void> {
  if (!/^[a-zA-Z0-9_]+$/.test(table) || !/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error("Invalid index identifier");
  }
  const idxs = await q(`SHOW INDEX FROM \`${table}\``);
  const exists = idxs.some((i) => String(i.Key_name).toLowerCase() === name.toLowerCase());
  if (!exists) {
    await execSql(`ALTER TABLE \`${table}\` ADD INDEX \`${name}\` (${columns})`);
  }
}

async function installInitialData(): Promise<void> {
  const tables = [
    `CREATE TABLE IF NOT EXISTS users(id INT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(60) UNIQUE, password VARCHAR(255), role VARCHAR(20), name VARCHAR(120))`,
    `CREATE TABLE IF NOT EXISTS settings(k_ VARCHAR(60) PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS governorates(id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80))`,
    `CREATE TABLE IF NOT EXISTS cities(id INT AUTO_INCREMENT PRIMARY KEY, gov_id INT, name VARCHAR(80))`,
    `CREATE TABLE IF NOT EXISTS categories(id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100), icon VARCHAR(20), provider_label VARCHAR(60), detail_label VARCHAR(100))`,
    `CREATE TABLE IF NOT EXISTS specialties(id INT AUTO_INCREMENT PRIMARY KEY, category_id INT, name VARCHAR(100), INDEX(category_id))`,
    `CREATE TABLE IF NOT EXISTS providers(id INT AUTO_INCREMENT PRIMARY KEY, user_id INT, name VARCHAR(150), category_id INT, city_id INT, address VARCHAR(255), maps_url TEXT, phone VARCHAR(30), about TEXT, approved TINYINT DEFAULT 0, start_time VARCHAR(5) DEFAULT '10:00', end_time VARCHAR(5) DEFAULT '18:00', slot_min INT DEFAULT 20)`,
    `CREATE TABLE IF NOT EXISTS bookings(id INT AUTO_INCREMENT PRIMARY KEY, provider_id INT, code VARCHAR(20) UNIQUE, patient_name VARCHAR(120), phone VARCHAR(30), details TEXT, bdate VARCHAR(10), btime VARCHAR(5), status VARCHAR(12) DEFAULT 'booked', created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(provider_id, bdate))`,
    `CREATE TABLE IF NOT EXISTS reviews(id INT AUTO_INCREMENT PRIMARY KEY, provider_id INT, booking_id INT UNIQUE, patient_name VARCHAR(120), rating TINYINT, comment TEXT, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`
  ];
  for (const sql of tables) {
    await execSql(sql);
  }

  const ownerPass = await bcrypt.hash("owner123", 10);
  const devPass = await bcrypt.hash("dev123", 10);
  await execSql("INSERT IGNORE INTO users(username,password,role,name) VALUES(?,?,?,?)", [
    "01000000000",
    ownerPass,
    "owner",
    "المدير العام"
  ]);
  await execSql("INSERT IGNORE INTO users(username,password,role,name) VALUES(?,?,?,?)", [
    "01000000001",
    devPass,
    "developer",
    "المبرمج"
  ]);

  const initialSettings: Record<string, string> = {
    site_name: "منصة الحجز",
    color: "#2563eb",
    bg: "#f6f8fc",
    text: "#1e293b",
    logo: "",
    video_url: "",
    video_title: "تعرف على المنصة",
    hero_title: "احجز أي خدمة بسهولة.. وبلاش انتظار",
    hero_sub: "اختار القسم والتخصص والمدينة، واحجز ميعادك في ثواني واستلم كود QR تدخل بيه من غير ما تستنى.",
    footer: ""
  };
  for (const [k, v] of Object.entries(initialSettings)) {
    await setcfg(k, v);
  }

  const cats: Array<[string, string, string, string]> = [
    ["أطباء وعيادات", "🩺", "دكتور", "بتشتكي من إيه؟"],
    ["محامين", "⚖️", "محامي", "وصف القضية أو الاستشارة"],
    ["صيانة منزلية", "🔧", "فني", "وصف المشكلة"],
    ["حلاقين وصالونات", "💈", "حلاق", "الخدمة المطلوبة"],
    ["كهربائيين", "💡", "كهربائي", "وصف العطل"],
    ["نجارين", "🪚", "نجار", "وصف الشغل المطلوب"],
    ["جيمات ومراكز رياضية", "🏋️", "مدرب أو مركز", "نوع الاشتراك أو الحصة"],
    ["مراكز تجميل", "✨", "متخصص تجميل", "الخدمة المطلوبة"]
  ];

  let doctorCatId = 1;
  for (const [name, icon, pl, dl] of cats) {
    const res = await execSql(
      "INSERT INTO categories(name,icon,provider_label,detail_label) VALUES(?,?,?,?)",
      [name, icon, pl, dl]
    );
    if (name === "أطباء وعيادات") doctorCatId = res.insertId;
  }

  const doctorSpecs = [
    "أسنان", "عيون", "عظام", "أطفال", "جلدية", "باطنة",
    "نساء وتوليد", "أنف وأذن وحنجرة", "قلب", "مخ وأعصاب", "مسالك بولية", "نفسية"
  ];
  for (const spec of doctorSpecs) {
    await execSql("INSERT INTO specialties(category_id,name) VALUES(?,?)", [doctorCatId, spec]);
  }

  const egypt: Record<string, string[]> = {
    "القاهرة": ["مدينة نصر", "المعادي", "مصر الجديدة", "حلوان", "شبرا", "وسط البلد", "التجمع الخامس", "الشروق"],
    "الجيزة": ["الدقي", "الهرم", "فيصل", "6 أكتوبر", "الشيخ زايد", "إمبابة"],
    "الإسكندرية": ["سموحة", "سيدي جابر", "العجمي", "المنتزه", "محرم بك"],
    "القليوبية": ["بنها", "شبرا الخيمة", "قليوب", "الخانكة", "طوخ"],
    "الشرقية": ["الزقازيق", "العاشر من رمضان", "بلبيس", "منيا القمح", "أبو حماد"],
    "الدقهلية": ["المنصورة", "طلخا", "ميت غمر", "السنبلاوين", "دكرنس"],
    "الغربية": ["طنطا", "المحلة الكبرى", "كفر الزيات", "زفتى", "سمنود"],
    "المنوفية": ["شبين الكوم", "منوف", "السادات", "أشمون", "قويسنا"],
    "البحيرة": ["دمنهور", "كفر الدوار", "رشيد", "إدكو", "أبو حمص", "كوم حمادة"],
    "كفر الشيخ": ["كفر الشيخ", "دسوق", "بيلا", "فوه", "بلطيم"],
    "دمياط": ["دمياط", "رأس البر", "فارسكور", "كفر سعد"],
    "بورسعيد": ["بورسعيد", "بورفؤاد"],
    "الإسماعيلية": ["الإسماعيلية", "فايد", "القنطرة"],
    "السويس": ["السويس", "الأربعين"],
    "الفيوم": ["الفيوم", "سنورس", "إطسا"],
    "بني سويف": ["بني سويف", "الواسطى", "ناصر"],
    "المنيا": ["المنيا", "ملوي", "مغاغة", "سمالوط"],
    "أسيوط": ["أسيوط", "ديروط", "منفلوط", "أبنوب"],
    "سوهاج": ["سوهاج", "جرجا", "أخميم", "طما"],
    "قنا": ["قنا", "نجع حمادي", "دشنا", "قوص"],
    "الأقصر": ["الأقصر", "أرمنت", "إسنا"],
    "أسوان": ["أسوان", "كوم أمبو", "إدفو"],
    "البحر الأحمر": ["الغردقة", "سفاجا", "مرسى علم"],
    "الوادي الجديد": ["الخارجة", "الداخلة"],
    "مطروح": ["مرسى مطروح", "العلمين", "سيوة"],
    "شمال سيناء": ["العريش", "الشيخ زويد"],
    "جنوب سيناء": ["شرم الشيخ", "الطور", "دهب"]
  };

  for (const [govName, cities] of Object.entries(egypt)) {
    const gRes = await execSql("INSERT INTO governorates(name) VALUES(?)", [govName]);
    const gid = gRes.insertId;
    for (const city of cities) {
      await execSql("INSERT INTO cities(gov_id,name) VALUES(?,?)", [gid, city]);
    }
  }
}

async function migrate(): Promise<void> {
  await execSql(
    "CREATE TABLE IF NOT EXISTS specialties(id INT AUTO_INCREMENT PRIMARY KEY, category_id INT, name VARCHAR(100), INDEX(category_id))"
  );
  await ensureColumn("providers", "photo", "VARCHAR(255) DEFAULT ''");
  await ensureColumn("providers", "specialty_id", "INT DEFAULT 0");
  await ensureColumn("providers", "fee", "INT DEFAULT 0");
  await ensureColumn("providers", "title", "VARCHAR(120) DEFAULT ''");

  await execSql(
    "CREATE TABLE IF NOT EXISTS services(id INT AUTO_INCREMENT PRIMARY KEY, provider_id INT NOT NULL, name VARCHAR(150) NOT NULL, description TEXT, price DECIMAL(10,2) DEFAULT 0, duration INT DEFAULT 30, active TINYINT DEFAULT 1, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(provider_id, active))"
  );
  await ensureColumn("services", "provider_id", "INT NOT NULL DEFAULT 0");
  await ensureColumn("services", "name", "VARCHAR(150) NOT NULL DEFAULT 'الخدمة'");
  await ensureColumn("services", "description", "TEXT NULL");
  await ensureColumn("services", "price", "DECIMAL(10,2) DEFAULT 0");
  await ensureColumn("services", "duration", "INT DEFAULT 30");
  await ensureColumn("services", "active", "TINYINT DEFAULT 1");
  await ensureColumn("services", "created", "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP");

  await execSql(
    "CREATE TABLE IF NOT EXISTS scans(id INT AUTO_INCREMENT PRIMARY KEY, provider_id INT, booking_id INT, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(provider_id, id))"
  );

  const hadServiceId = (await q("SHOW COLUMNS FROM bookings LIKE 'service_id'")).length > 0;
  const hadAmount = (await q("SHOW COLUMNS FROM bookings LIKE 'amount'")).length > 0;
  if (!hadServiceId) await execSql("ALTER TABLE bookings ADD service_id INT DEFAULT 0");
  if (!hadAmount) await execSql("ALTER TABLE bookings ADD amount DECIMAL(10,2) DEFAULT 0");

  const moreCats: Array<[string, string, string, string]> = [
    ["حلاقين وصالونات", "💈", "حلاق", "الخدمة المطلوبة"],
    ["كهربائيين", "💡", "كهربائي", "وصف العطل"],
    ["نجارين", "🪚", "نجار", "وصف الشغل المطلوب"],
    ["جيمات ومراكز رياضية", "🏋️", "مدرب أو مركز", "نوع الاشتراك أو الحصة"],
    ["مراكز تجميل", "✨", "متخصص تجميل", "الخدمة المطلوبة"]
  ];
  for (const c of moreCats) {
    const ex = await q("SELECT id FROM categories WHERE name=?", [c[0]]);
    if (!ex.length) {
      await execSql("INSERT INTO categories(name,icon,provider_label,detail_label) VALUES(?,?,?,?)", c);
    }
  }

  await ensureIndex("providers", "idx_providers_approved_city_category", "approved, city_id, category_id");
  await ensureIndex("providers", "idx_providers_user", "user_id");
  await ensureIndex("bookings", "idx_bookings_provider_date_time", "provider_id, bdate, btime");
  await ensureIndex("bookings", "idx_bookings_phone", "phone");
  await ensureIndex("bookings", "idx_bookings_status_date", "status, bdate");
  await ensureIndex("reviews", "idx_reviews_provider_created", "provider_id, created");

  const missingServices = await q(
    "SELECT p.id, p.name, p.fee, p.slot_min FROM providers p WHERE NOT EXISTS(SELECT 1 FROM services s WHERE s.provider_id=p.id)"
  );
  for (const p of missingServices) {
    await execSql("INSERT INTO services(provider_id,name,description,price,duration) VALUES(?,?,?,?,?)", [
      p.id,
      "الخدمة الأساسية",
      "الخدمة الافتراضية للنشاط",
      p.fee || 0,
      Math.max(5, Number(p.slot_min) || 20)
    ]);
  }

  if (!hadServiceId) {
    await execSql(
      "UPDATE bookings b JOIN (SELECT provider_id, MIN(id) service_id FROM services GROUP BY provider_id) s ON s.provider_id=b.provider_id SET b.service_id=s.service_id WHERE b.service_id=0"
    );
  }
  if (!hadAmount || !hadServiceId) {
    await execSql("UPDATE bookings b JOIN services s ON s.id=b.service_id SET b.amount=s.price WHERE b.amount=0");
  }

  const defaults: Record<string, string> = {
    accent2: "#7657d5",
    palette: "blueviolet",
    show_hero: "1",
    show_stats: "1",
    show_cats: "1",
    show_top: "1",
    show_video: "1",
    show_features: "1",
    show_steps: "1",
    show_cta: "1",
    show_nav_cats: "1",
    show_nav_features: "1",
    footer_phone: "",
    footer_email: "",
    footer_address: "",
    footer_facebook: "",
    footer_instagram: "",
    footer_contact_enabled: "1",
    whatsapp_enabled: "0",
    whatsapp_number: "",
    video_file: "",
    logo: "",
    footer: ""
  };
  for (const [k, v] of Object.entries(defaults)) {
    const exists = await q("SELECT k_ FROM settings WHERE k_=?", [k]);
    if (!exists.length) {
      await setcfg(k, v);
    }
  }
}

export async function initDatabase(): Promise<void> {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ssl: env.db.ssl ? { rejectUnauthorized: false } : undefined
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();

  const usersTable = await q("SHOW TABLES LIKE 'users'");
  if (!usersTable.length) {
    await installInitialData();
  }
  if ((await cfg("schema_v")) !== "7") {
    await migrate();
    await setcfg("schema_v", "7");
  }
  await execSql(
    "CREATE TABLE IF NOT EXISTS scans(id INT AUTO_INCREMENT PRIMARY KEY, provider_id INT, booking_id INT, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(provider_id, id))"
  );
}
