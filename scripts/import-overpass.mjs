import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import mysql from "mysql2/promise";
import { buildDescriptionFromTags } from "./enrich-places.mjs";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function mapCategoryId(tags = {}) {
  const amenity = (tags.amenity || "").toLowerCase();
  const name = (tags.name || "").toLowerCase();
  const cuisine = (tags.cuisine || "").toLowerCase();
  const text = `${name} ${cuisine}`;

  if (amenity === "cafe") {
    if (/trà sữa|milk tea|boba/.test(text)) return 6; // Trà Sữa
    if (/bánh ngọt|bakery|cake|pastry/.test(text)) return 8; // Bánh Ngọt
    return 7; // Cà Phê & Chill
  }

  if (amenity === "ice_cream") {
    if (/chè|tàu hũ|tau hu/.test(text)) return 9; // Chè & Tàu Hũ
    return 10; // Kem & Sinh Tố
  }

  if (amenity === "fast_food") {
    return 5; // Đồ Ăn Vặt
  }

  // restaurant / food_court
  if (/lẩu|nướng|bbq|hotpot/.test(text)) return 1; // Lẩu & Nướng
  if (/hải sản|seafood|ốc|cua|tôm/.test(text)) return 3; // Hải Sản
  if (/hàn|nhật|korean|japanese|sushi|ramen|kimchi|tokbokki/.test(text)) return 4; // Món Hàn & Nhật
  return 2; // Cơm & Bún Phở
}

function buildAddress(tags = {}) {
  if (tags["addr:full"]) return tags["addr:full"];
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"] || tags["addr:quarter"] || tags["addr:district"],
    tags["addr:city"],
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Đang cập nhật địa chỉ";
}

function randomRating() {
  return Number((4.0 + Math.random() * 0.9).toFixed(1));
}

function makeSlug(name) {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const suffix = crypto.randomBytes(4).toString("hex");
  return `${base || "place"}-${suffix}`;
}

function extractItems(raw) {
  // GeoJSON FeatureCollection (Export -> Download as GeoJSON)
  if (raw && raw.type === "FeatureCollection" && Array.isArray(raw.features)) {
    return raw.features
      .map((f) => {
        const coords = f.geometry?.coordinates;
        const tags = f.properties?.tags || f.properties || {};
        if (!Array.isArray(coords) || coords.length < 2) return null;
        return {
          name: tags.name,
          longitude: Number(coords[0]),
          latitude: Number(coords[1]),
          tags,
        };
      })
      .filter(Boolean);
  }

  // Raw Overpass JSON (Export -> raw JSON)
  if (raw && Array.isArray(raw.elements)) {
    return raw.elements
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        if (lat == null || lon == null) return null;
        return {
          name: el.tags?.name,
          latitude: Number(lat),
          longitude: Number(lon),
          tags: el.tags || {},
        };
      })
      .filter(Boolean);
  }

  throw new Error("Định dạng JSON không hợp lệ. Hãy xuất GeoJSON hoặc raw JSON từ Overpass Turbo.");
}

async function main() {
  loadEnvLocal();

  const inputArg = process.argv[2] || "data/overpass-places.json";
  const filePath = path.resolve(process.cwd(), inputArg);

  if (!fs.existsSync(filePath)) {
    console.error(`Không tìm thấy file: ${filePath}`);
    console.error("Hãy lưu file JSON xuất từ Overpass Turbo vào data/overpass-places.json rồi chạy lại.");
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const items = extractItems(raw).filter((item) => item.name && !Number.isNaN(item.latitude) && !Number.isNaN(item.longitude));

  console.log(`Đọc được ${items.length} địa điểm hợp lệ có tên và tọa độ.`);
  if (items.length === 0) return;

  const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ttcn",
    port: Number(process.env.DB_PORT) || 3306,
  });

  let inserted = 0;
  let skipped = 0;

  try {
    const [provinces] = await pool.query("SELECT id, name FROM provinces");
    const findProvinceId = (lat, fileName) => {
      const lowerFile = fileName.toLowerCase();
      if (lowerFile.includes("hcm") || lat < 15) {
        const match = provinces.find((p) => /hồ chí minh|ho chi minh|sài gòn|hcm/i.test(p.name));
        if (match) return match.id;
      }
      if (lowerFile.includes("hn") || lowerFile.includes("hanoi") || lat > 18) {
        const match = provinces.find((p) => /hà nội|ha noi/i.test(p.name));
        if (match) return match.id;
      }
      return provinces[0]?.id || 1;
    };

    for (const item of items) {
      const [existing] = await pool.query(
        "SELECT id FROM places WHERE name = ? AND ABS(latitude - ?) < 0.0001 AND ABS(longitude - ?) < 0.0001 LIMIT 1",
        [item.name, item.latitude, item.longitude],
      );

      if (existing.length > 0) {
        skipped++;
        continue;
      }

      const categoryId = mapCategoryId(item.tags);
      const provinceId = findProvinceId(item.latitude, inputArg);
      const address = buildAddress(item.tags).slice(0, 255);
      const rating = randomRating();
      const slug = makeSlug(item.name);

      const rawPhone = item.tags.phone || item.tags["contact:phone"] || item.tags["contact:mobile"] || "";
      let phone = rawPhone ? String(rawPhone).trim() : null;
      if (phone && phone.length > 30) {
        phone = phone.split(/[;,]/)[0].trim().slice(0, 30);
      }

      const rawWebsite = item.tags.website || item.tags["contact:website"] || item.tags["contact:facebook"] || "";
      const website = rawWebsite ? String(rawWebsite).trim().slice(0, 300) : null;

      const openingHours = item.tags.opening_hours
        ? String(item.tags.opening_hours).trim().slice(0, 255)
        : null;

      const description = buildDescriptionFromTags(item.tags, {
        name: item.name,
        address,
      });

      await pool.query(
        `INSERT INTO places (name, slug, address, description, latitude, longitude, phone, website, opening_hours, category_id, province_id, rating_average)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.name, slug, address, description, item.latitude, item.longitude, phone, website, openingHours, categoryId, provinceId, rating],
      );
      inserted++;
    }

    console.log(`Hoàn tất! Đã thêm mới: ${inserted} quán, bỏ qua trùng lặp: ${skipped} quán.`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Lỗi khi import:", err);
  process.exit(1);
});
