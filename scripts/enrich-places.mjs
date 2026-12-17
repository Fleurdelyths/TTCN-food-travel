import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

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

const AMENITY_LABELS = {
  restaurant: "Nhà hàng",
  cafe: "Quán cà phê",
  fast_food: "Quán ăn nhanh",
  ice_cream: "Quán kem & giải khát",
  food_court: "Khu ẩm thực",
  bar: "Quán bar",
  pub: "Quán pub",
  biergarten: "Quán bia ngoài trời",
};

const CUISINE_LABELS = {
  vietnamese: "Ẩm thực Việt Nam",
  coffee_shop: "Cà phê",
  coffee: "Cà phê",
  tea: "Trà",
  bubble_tea: "Trà sữa",
  noodles: "Mì / Bún / Phở",
  pho: "Phở",
  seafood: "Hải sản",
  korean: "Món Hàn",
  japanese: "Món Nhật",
  sushi: "Sushi",
  ramen: "Ramen",
  chinese: "Món Hoa",
  thai: "Món Thái",
  italian: "Món Ý",
  pizza: "Pizza",
  burger: "Burger",
  chicken: "Gà rán / Món gà",
  bakery: "Bánh ngọt & Bánh mì",
  pastry: "Bánh ngọt",
  cake: "Bánh kem",
  ice_cream: "Kem",
  dessert: "Tráng miệng",
  vegetarian: "Món chay",
  vegan: "Thuần chay",
  bbq: "Đồ nướng BBQ",
  grill: "Đồ nướng",
  hotpot: "Lẩu",
  asian: "Ẩm thực châu Á",
  international: "Ẩm thực quốc tế",
  local: "Đặc sản địa phương",
  regional: "Đặc sản vùng miền",
  street_food: "Ẩm thực đường phố",
  sandwich: "Bánh mì / Sandwich",
  breakfast: "Điểm tâm sáng",
  juice: "Nước ép & Sinh tố",
  smoothie: "Sinh tố",
};

function formatCuisine(rawCuisine) {
  if (!rawCuisine || typeof rawCuisine !== "string") return "";
  const parts = rawCuisine
    .split(/[;,]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (parts.length === 0) return "";
  const translated = parts.map((p) => CUISINE_LABELS[p] || p.replace(/_/g, " "));
  return [...new Set(translated)].join(", ");
}

function buildAddress(tags = {}) {
  if (tags["addr:full"]) return String(tags["addr:full"]).trim();
  const streetPart = [tags["addr:housenumber"], tags["addr:street"]]
    .filter(Boolean)
    .join(" ")
    .trim();
  const parts = [
    streetPart,
    tags["addr:subdistrict"] || tags["addr:suburb"] || tags["addr:quarter"],
    tags["addr:district"],
    tags["addr:city"] || tags["addr:province"],
  ]
    .map((s) => (s ? String(s).trim() : ""))
    .filter(Boolean);
  return parts.length > 0 ? [...new Set(parts)].join(", ") : "";
}

export function buildDescriptionFromTags(tags = {}, fallback = {}) {
  const customDesc = tags["description:vi"] || tags.description;
  const paragraphs = [];

  if (customDesc && String(customDesc).trim()) {
    paragraphs.push(String(customDesc).trim());
  } else {
    const amenity = (tags.amenity || "").toLowerCase();
    const typeLabel =
      AMENITY_LABELS[amenity] ||
      (fallback.categoryName ? fallback.categoryName : "Địa điểm ẩm thực");
    const brand = tags.brand ? ` (thuộc thương hiệu ${tags.brand})` : "";
    const addressPart = fallback.address && fallback.address !== "Đang cập nhật địa chỉ"
      ? ` tại ${fallback.address}`
      : "";

    let intro = `${fallback.name || tags.name} là ${typeLabel.toLowerCase()}${brand}${addressPart}.`;
    const cuisineText = formatCuisine(tags.cuisine);
    if (cuisineText) {
      intro += ` Phục vụ các món ${cuisineText}.`;
    }
    paragraphs.push(intro);
  }

  const features = [];
  if (tags.internet_access === "wlan" || tags.internet_access === "yes") {
    features.push(
      tags["internet_access:fee"] === "no" ? "Wi-Fi miễn phí" : "Có Wi-Fi",
    );
  }
  if (tags.air_conditioning === "yes") features.push("Có máy lạnh");
  if (tags.outdoor_seating === "yes") features.push("Có chỗ ngồi ngoài trời");
  if (tags.indoor_seating === "yes") features.push("Có không gian trong nhà");
  if (tags.takeaway === "yes") features.push("Hỗ trợ mang đi");
  if (tags.delivery === "yes") features.push("Có giao hàng");
  if (tags.wheelchair === "yes") features.push("Có lối đi cho xe lăn");
  if (tags["diet:vegetarian"] === "yes" || tags["diet:vegetarian"] === "only") {
    features.push(
      tags["diet:vegetarian"] === "only" ? "Chuyên đồ chay" : "Có món chay",
    );
  }
  if (tags["diet:vegan"] === "yes" || tags["diet:vegan"] === "only") {
    features.push("Có lựa chọn thuần chay");
  }
  if (tags["diet:halal"] === "yes") features.push("Có món Halal");

  if (features.length > 0) {
    paragraphs.push(`Tiện ích & đặc điểm: ${features.join(", ")}.`);
  }

  return paragraphs.join("\n\n");
}

function loadGeoJsonFeatures(filePaths) {
  const features = [];
  for (const relPath of filePaths) {
    const absPath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(absPath)) continue;
    const raw = JSON.parse(fs.readFileSync(absPath, "utf8"));
    for (const f of raw.features || []) {
      const coords = f.geometry?.coordinates;
      const tags = f.properties?.tags || f.properties || {};
      if (!Array.isArray(coords) || coords.length < 2 || !tags.name) continue;
      features.push({
        name: String(tags.name).trim(),
        longitude: Number(coords[0]),
        latitude: Number(coords[1]),
        tags,
      });
    }
  }
  return features;
}

async function main() {
  loadEnvLocal();

  const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ttcn",
    port: Number(process.env.DB_PORT) || 3306,
  });

  try {
    const features = loadGeoJsonFeatures(["data/HCM.geojson", "data/HN.geojson"]);
    console.log(`Loaded ${features.length} GeoJSON features.`);

    const byName = new Map();
    for (const feat of features) {
      const key = feat.name.toLowerCase();
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(feat);
    }

    const [places] = await pool.query(
      `SELECT p.id, p.name, p.address, p.description, p.latitude, p.longitude,
              p.phone, p.website, p.opening_hours, c.name AS category_name
       FROM places p
       LEFT JOIN categories c ON p.category_id = c.id`,
    );

    let matched = 0;
    let updated = 0;
    let fallbackDescUpdated = 0;

    for (const place of places) {
      const candidates = byName.get(String(place.name || "").trim().toLowerCase()) || [];
      const lat = Number(place.latitude);
      const lon = Number(place.longitude);

      let match = candidates.find(
        (f) => Math.abs(f.latitude - lat) < 0.0005 && Math.abs(f.longitude - lon) < 0.0005,
      );
      if (!match && candidates.length === 1) {
        match = candidates[0];
      }

      const updates = {};
      if (match) {
        matched++;
        const tags = match.tags;

        const rawPhone = tags.phone || tags["contact:phone"] || tags["contact:mobile"];
        if ((!place.phone || !String(place.phone).trim()) && rawPhone) {
          let cleanPhone = String(rawPhone).trim();
          if (cleanPhone.length > 30) {
            cleanPhone = cleanPhone.split(/[;,]/)[0].trim().slice(0, 30);
          }
          if (cleanPhone) updates.phone = cleanPhone;
        }

        const website = tags.website || tags["contact:website"] || tags["contact:facebook"];
        if ((!place.website || !String(place.website).trim()) && website) {
          updates.website = String(website).trim().slice(0, 300);
        }

        if ((!place.opening_hours || !String(place.opening_hours).trim()) && tags.opening_hours) {
          updates.opening_hours = String(tags.opening_hours).trim().slice(0, 255);
        }

        if (!place.address || place.address === "Đang cập nhật địa chỉ") {
          const builtAddr = buildAddress(tags);
          if (builtAddr) updates.address = builtAddr.slice(0, 255);
        }

        const effectiveAddress = updates.address || place.address;
        if (!place.description || !String(place.description).trim()) {
          updates.description = buildDescriptionFromTags(tags, {
            name: place.name,
            address: effectiveAddress,
            categoryName: place.category_name,
          });
        }
      } else if (!place.description || !String(place.description).trim()) {
        const addrPart =
          place.address && place.address !== "Đang cập nhật địa chỉ"
            ? ` tại ${place.address}`
            : "";
        const catPart = place.category_name
          ? place.category_name.toLowerCase()
          : "ẩm thực";
        updates.description = `${place.name} là địa điểm ${catPart}${addrPart}.`;
        fallbackDescUpdated++;
      }

      const fields = Object.keys(updates);
      if (fields.length > 0) {
        const setClause = fields.map((f) => `${f} = ?`).join(", ");
        const values = fields.map((f) => updates[f]);
        values.push(place.id);
        await pool.query(`UPDATE places SET ${setClause} WHERE id = ?`, values);
        updated++;
      }
    }

    console.log(
      `Done! Total places: ${places.length}, Matched GeoJSON: ${matched}, Updated rows: ${updated}, Non-GeoJSON fallback descriptions: ${fallbackDescUpdated}`,
    );
  } finally {
    await pool.end();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isMain) {
  main().catch((err) => {
    console.error("Enrich error:", err);
    process.exit(1);
  });
}
