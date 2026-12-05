"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import HeroSkyline from "@/components/HeroSkyline";

type Place = {
  id: number;
  title: string;
  address_detail?: string | null;
  address?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  avg_rating?: number | string | null;
  category_name?: string | null;
  province_name?: string | null;
  primary_image?: string | null;
};

type GpsStatus = "idle" | "requesting" | "granted" | "denied" | "unsupported";

type FoodPreset = {
  id: string;
  label: string;
  icon: string;
  keywords: string[];
};

const FOOD_PRESETS: FoodPreset[] = [
  { id: "all", label: "Gợi ý tất cả", icon: "✨", keywords: [] },
  { id: "pho", label: "Phở", icon: "🍜", keywords: ["phở"] },
  { id: "bun", label: "Bún", icon: "🥣", keywords: ["bún"] },
  { id: "com", label: "Cơm", icon: "🍚", keywords: ["cơm"] },
  { id: "banh-mi", label: "Bánh mì", icon: "🥖", keywords: ["bánh mì"] },
  { id: "banh-ngot", label: "Bánh ngọt", icon: "🍰", keywords: ["bánh ngọt", "tiệm bánh"] },
  { id: "lau", label: "Lẩu", icon: "🍲", keywords: ["lẩu"] },
  { id: "nuong", label: "Nướng", icon: "🔥", keywords: ["nướng"] },
  { id: "hai-san", label: "Hải sản", icon: "🦐", keywords: ["hải sản"] },
  { id: "ca-phe", label: "Cà phê", icon: "☕", keywords: ["cà phê", "coffee"] },
  { id: "tra-sua", label: "Trà sữa", icon: "🧋", keywords: ["trà sữa"] },
  { id: "che", label: "Chè", icon: "🍧", keywords: ["chè"] },
  { id: "kem", label: "Kem", icon: "🍨", keywords: ["kem"] },
  { id: "sinh-to", label: "Sinh tố", icon: "🥤", keywords: ["sinh tố"] },
  { id: "mon-han", label: "Món Hàn", icon: "🥘", keywords: ["hàn", "tokbokki"] },
  { id: "mon-nhat", label: "Món Nhật", icon: "🍱", keywords: ["nhật", "sushi", "ramen"] },
];

const MARQUEE_ITEMS = [
  "Khám phá ẩm thực địa phương",
  "Định vị GPS quán ngon gần bạn",
  "Gợi ý lộ trình ăn uống thông minh",
  "Review chân thực từ cộng đồng",
  "Kết nối điểm ăn chính & cà phê chill",
];

function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeVietnamese(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

type Itinerary = {
  id: string;
  title: string;
  main_food: Place;
  dessert: Place;
};

const fallbackImages = [
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1000&q=85",
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=85",
];

function imageFor(place: Place, index: number) {
  return place.primary_image || fallbackImages[index % fallbackImages.length];
}

function ratingFor(place: Place) {
  const rating = Number(place.avg_rating);
  return Number.isFinite(rating) && rating > 0 ? rating.toFixed(1) : null;
}

export default function HomePage() {
  const [places, setPlaces] = useState<Place[]>([]);
  const [itineraries, setItineraries] = useState<Itinerary[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(true);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // GPS & "Hôm nay bạn muốn ăn gì?" state
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("requesting");
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("all");
  const [selectedPlaceId, setSelectedPlaceId] = useState<number | null>(null);

  const requestGps = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGpsStatus("unsupported");
      return;
    }

    setGpsStatus("requesting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGpsStatus("granted");
      },
      () => {
        setGpsStatus("denied");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      queueMicrotask(() => setGpsStatus("unsupported"));
      return;
    }

    let active = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!active) return;
        setUserCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGpsStatus("granted");
      },
      () => {
        if (active) setGpsStatus("denied");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/places")
      .then((response) => {
        if (!response.ok) throw new Error("Không thể tải địa điểm");
        return response.json();
      })
      .then((result) => {
        if (!active) return;
        if (result.success && Array.isArray(result.data)) {
          setPlaces(result.data);
        } else {
          setError("Dữ liệu địa điểm hiện chưa sẵn sàng.");
        }
      })
      .catch(() => {
        if (active) setError("Không thể kết nối dữ liệu địa điểm. Vui lòng thử lại sau.");
      })
      .finally(() => {
        if (active) setLoadingPlaces(false);
      });

    fetch("/api/routes?province_id=1")
      .then((response) => response.json())
      .then((result) => {
        if (active && result.success && Array.isArray(result.data)) {
          setItineraries(result.data.slice(0, 2));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingRoutes(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const placesWithDistance = useMemo(() => {
    return places.map((place) => {
      if (!userCoords) {
        return { ...place, distanceKm: null as number | null };
      }
      const lat = Number(place.latitude);
      const lng = Number(place.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
        return { ...place, distanceKm: null as number | null };
      }
      return {
        ...place,
        distanceKm: calculateDistanceKm(userCoords.lat, userCoords.lng, lat, lng),
      };
    });
  }, [places, userCoords]);

  const nearestProvince = useMemo(() => {
    if (!userCoords) return null;
    let best: { province: string; distance: number } | null = null;
    for (const p of placesWithDistance) {
      if (p.distanceKm !== null && p.province_name) {
        if (!best || p.distanceKm < best.distance) {
          best = { province: p.province_name, distance: p.distanceKm };
        }
      }
    }
    return best && best.distance <= 60 ? best.province : null;
  }, [placesWithDistance, userCoords]);

  const activePreset = useMemo(
    () => FOOD_PRESETS.find((item) => item.id === selectedPresetId) || FOOD_PRESETS[0],
    [selectedPresetId]
  );

  const suggestedPlaces = useMemo(() => {
    const keywords = activePreset.keywords.map(normalizeVietnamese);
    const filtered =
      keywords.length === 0
        ? placesWithDistance
        : placesWithDistance.filter((place) => {
            const titleText = normalizeVietnamese(place.title || "");
            return keywords.some((kw) => titleText.includes(kw));
          });

    const sorted = [...filtered].sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      return Number(b.avg_rating || 0) - Number(a.avg_rating || 0);
    });

    return sorted.slice(0, 6);
  }, [placesWithDistance, activePreset]);

  const selectedPlace = useMemo(
    () => placesWithDistance.find((p) => p.id === selectedPlaceId) || null,
    [placesWithDistance, selectedPlaceId]
  );

  const routeAnchorPlace = useMemo(() => {
    if (selectedPlace) return selectedPlace;
    if (selectedPresetId !== "all" && suggestedPlaces.length > 0) {
      return suggestedPlaces[0];
    }
    return null;
  }, [selectedPlace, selectedPresetId, suggestedPlaces]);

  const [dynamicItineraries, setDynamicItineraries] = useState<
    {
      id: string;
      stop1: { title: string; category?: string | null };
      stop2: { title: string; category?: string | null; distanceKm?: number };
    }[]
  >([]);
  const [loadingDynamicRoutes, setLoadingDynamicRoutes] = useState(false);

  useEffect(() => {
    if (!routeAnchorPlace) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) setLoadingDynamicRoutes(true);
    });

    fetch(`/api/routes/suggest?placeId=${routeAnchorPlace.id}&radiusKm=15`)
      .then((res) => res.json())
      .then((result) => {
        if (!active || !result.success || !result.data) return;
        const { anchor, recommended_order, suggestions } = result.data as {
          anchor: { id: number; title: string; category_name?: string | null };
          recommended_order: ("MAIN" | "DESSERT" | "SNACK")[];
          suggestions: Record<
            "MAIN" | "DESSERT" | "SNACK",
            {
              id: number;
              title: string;
              category_name?: string | null;
              distance_km?: number;
            }[]
          >;
        };

        const nearbyStops = recommended_order
          .flatMap((group) => suggestions[group] || [])
          .filter((item) => item.id !== anchor.id)
          .slice(0, 2);

        setDynamicItineraries(
          nearbyStops.map((stop) => ({
            id: `${anchor.id}-${stop.id}`,
            stop1: {
              title: anchor.title,
              category: anchor.category_name,
            },
            stop2: {
              title: stop.title,
              category: stop.category_name,
              distanceKm: stop.distance_km,
            },
          }))
        );
      })
      .catch(() => {
        if (active) setDynamicItineraries([]);
      })
      .finally(() => {
        if (active) setLoadingDynamicRoutes(false);
      });

    return () => {
      active = false;
    };
  }, [routeAnchorPlace]);

  const routesPageHref = useMemo(() => {
    if (!routeAnchorPlace) return "/routes";
    const params = new URLSearchParams({
      startId: String(routeAnchorPlace.id),
    });
    if (selectedPresetId !== "all") {
      params.set("food", activePreset.label);
    }
    return `/routes?${params.toString()}`;
  }, [routeAnchorPlace, selectedPresetId, activePreset.label]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    places.forEach((place) => {
      const name = place.category_name?.trim();
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    });
    return Array.from(counts.entries()).slice(0, 6);
  }, [places]);

  const featuredPlaces = places.slice(0, 6);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    window.location.href = query
      ? `/places?search=${encodeURIComponent(query)}`
      : "/places";
  }

  return (
    <div className="w-full bg-white text-[#17130e]">
      {/* 1. HERO SECTION (SKY BLUE #89d3ec) GIỐNG PHONG CÁCH DISCOVER HCMC */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#9ae0f6] via-[#89d3ec] to-[#89d3ec]">
        <div className="relative z-10 mx-auto max-w-[1150px] px-4 pt-12 pb-6 sm:px-6 lg:pt-16 lg:pb-8">
          <div className="max-w-3xl">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1c3775]">
                <span className="inline-block h-[1.5px] w-6 bg-[#1c3775]" />
                FOOD &amp; TRAVEL · KHÁM PHÁ THEO CÁCH CỦA BẠN
              </span>

              {gpsStatus === "granted" && userCoords && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1 text-xs font-medium text-[#1c3775] shadow-xs">
                  📍 {nearestProvince ? `Gần ${nearestProvince}` : `Vị trí (${userCoords.lat.toFixed(2)}, ${userCoords.lng.toFixed(2)})`}
                </span>
              )}
              {gpsStatus === "requesting" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3.5 py-1 text-xs font-medium text-[#1c3775]">
                  📡 Đang xác định vị trí GPS...
                </span>
              )}
              {gpsStatus === "denied" && (
                <button
                  type="button"
                  onClick={requestGps}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-medium text-[#0078d1] shadow-xs transition hover:bg-[#f2f6fb]"
                >
                  📍 Bật GPS để tìm quán gần bạn
                </button>
              )}
            </div>

            <h1 className="text-3xl font-medium leading-[1.18] tracking-tight text-[#1c3775] sm:text-5xl">
              Mỗi món ngon,{" "}
              <span className="font-semibold text-[#0078d1]">một hành trình</span>{" "}
              đáng nhớ.
            </h1>

            <p className="mt-4 max-w-xl text-base font-light leading-7 text-[#1c3775]/85">
              Tìm những địa điểm đáng thử, khám phá hương vị quanh bạn và kết nối
              thành chuyến đi ẩm thực tiếp theo.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-6 flex max-w-2xl flex-col gap-2 rounded-full bg-white p-1.5 shadow-lg shadow-[#1c3775]/10 sm:flex-row"
            >
              <label className="flex min-w-0 flex-1 items-center gap-3 px-4">
                <span className="text-lg text-[#0078d1]" aria-hidden="true">
                  ⌕
                </span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Bạn muốn tìm món ngon hay địa điểm nào?"
                  aria-label="Tìm món ngon hoặc địa điểm"
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm text-[#17130e] outline-none placeholder:text-[#0b2447]/45"
                />
              </label>
              <button
                type="submit"
                className="dh-btn-pill-primary h-10 px-6 text-sm shrink-0"
              >
                Khám phá ngay →
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/places"
                className="dh-btn-pill-primary px-6 py-2.5 text-sm"
              >
                Khám phá địa điểm →
              </Link>
              <Link
                href="/routes"
                className="dh-btn-pill-white px-6 py-2.5 text-sm"
              >
                Tìm lộ trình ăn uống →
              </Link>
            </div>
          </div>
        </div>

        {/* Hình minh họa skyline các công trình nổi bật trải dài ngang chân Hero */}
        <div className="-mt-4 sm:-mt-8 lg:-mt-14">
          <HeroSkyline />
        </div>

        {/* Dải thống kê 3 cột căn giữa nằm ngay dưới đường chân trời */}
        <div className="bg-[#93d2e8] py-7 border-t border-[#1c3775]/10">
          <div className="mx-auto max-w-[1150px] px-4 sm:px-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="text-center">
              <p className="text-2xl font-bold text-[#1c3775] sm:text-3xl">
                {places.length > 0 ? `${places.length}+` : "10+"}
              </p>
              <p className="mt-1 text-xs font-medium text-[#1c3775]/80">
                Địa điểm ẩm thực được tuyển chọn
              </p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-[#1c3775] sm:text-3xl">
                {categories.length > 0 ? categories.length : "10"}
              </p>
              <p className="mt-1 text-xs font-medium text-[#1c3775]/80">
                Nhóm món ăn &amp; không gian trải nghiệm
              </p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-[#1c3775] sm:text-3xl">
                GPS
              </p>
              <p className="mt-1 text-xs font-medium text-[#1c3775]/80">
                Định vị tức thì &amp; gợi ý quán gần bạn
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DẢI MARQUEE NAVY (#1c3775) */}
      <div className="overflow-hidden bg-[#1c3775] py-3.5 text-white">
        <div className="dh-marquee-track items-center gap-8 text-xs font-medium uppercase tracking-[0.18em] text-[#7ec8f0]">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-8 whitespace-nowrap">
              <span>{item}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#0078d1]" />
            </span>
          ))}
        </div>
      </div>

      {/* 3. SECTION: HÔM NAY BẠN MUỐN ĂN GÌ? (NỀN #f2f6fb) */}
      <section className="bg-[#f2f6fb] py-14 lg:py-16">
        <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="dh-eyebrow">GỢI Ý THEO VỊ TRÍ &amp; SỞ THÍCH</p>
              <h2 className="dh-section-title">
                Hôm nay bạn{" "}
                <span className="text-[#0078d1]">muốn ăn gì?</span>
              </h2>
            </div>
            <div className="flex flex-col items-start gap-3 lg:col-span-5 lg:items-end lg:text-right">
              <p className="text-sm font-light leading-6 text-[#0b2447]/65">
                Chọn món ngon hoặc loại quán bạn đang thèm để xem các gợi ý phù hợp
                nhất{gpsStatus === "granted" ? " ở gần vị trí hiện tại của bạn." : "."}
              </p>
              {gpsStatus === "granted" && userCoords ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#1c3775] shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Đã bật GPS {nearestProvince ? `· ${nearestProvince}` : ""}
                </span>
              ) : gpsStatus === "requesting" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-[#0078d1] shadow-xs">
                  📡 Đang lấy vị trí GPS...
                </span>
              ) : (
                <button
                  type="button"
                  onClick={requestGps}
                  className="rounded-full border border-[#0078d1]/30 bg-white px-4 py-1.5 text-xs font-medium text-[#0078d1] shadow-xs transition hover:bg-[#0078d1] hover:text-white"
                >
                  📍 Cho phép truy cập GPS
                </button>
              )}
            </div>
          </div>

          {/* CÁC MỤC GỢI Ý MÓN ĂN PHỔ BIẾN */}
          <div className="mt-8 flex flex-wrap gap-2.5">
            {FOOD_PRESETS.map((preset) => {
              const isActive = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedPresetId(preset.id);
                    setSelectedPlaceId(null);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition duration-200 ${
                    isActive
                      ? "bg-[#0078d1] text-white shadow-md shadow-[#0078d1]/20"
                      : "border border-[#0b2447]/12 bg-white text-[#1c3775] hover:border-[#0078d1] hover:text-[#0078d1]"
                  }`}
                >
                  <span aria-hidden="true">{preset.icon}</span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          {/* THANH HIỂN THỊ QUÁN NGƯỜI DÙNG ĐÃ CHỌN */}
          {selectedPlace && (
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-[#0b2447]/10 border-l-4 border-l-[#0078d1] bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0078d1]">
                  ✓ Quán bạn đã chọn
                </p>
                <p className="mt-1 truncate text-lg font-semibold text-[#1c3775]">
                  {selectedPlace.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-[#0b2447]/60">
                  {selectedPlace.distanceKm !== null
                    ? `Cách bạn ~${selectedPlace.distanceKm.toFixed(1)} km · `
                    : ""}
                  {[selectedPlace.address_detail || selectedPlace.address, selectedPlace.province_name]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5 shrink-0">
                <Link
                  href={`/places/${selectedPlace.id}`}
                  className="dh-btn-pill-primary px-5 py-2 text-xs"
                >
                  Xem chi tiết quán →
                </Link>
                <Link
                  href={routesPageHref}
                  className="rounded-full border border-[#0b2447]/15 bg-[#f2f6fb] px-5 py-2 text-xs font-medium text-[#1c3775] transition hover:border-[#0078d1] hover:text-[#0078d1]"
                >
                  Lên lộ trình đi ăn →
                </Link>
              </div>
            </div>
          )}

          {!selectedPlace && selectedPresetId !== "all" && routeAnchorPlace && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0b2447]/10 bg-white px-5 py-3 text-xs">
              <span className="font-medium text-[#1c3775]">
                Đang gợi ý lộ trình theo món:{" "}
                <strong className="text-[#0078d1]">{activePreset.label}</strong>
              </span>
              <Link
                href={routesPageHref}
                className="font-semibold text-[#0078d1] hover:underline"
              >
                Lên lịch trình với món này →
              </Link>
            </div>
          )}

          {/* LƯỚI QUÁN GỢI Ý */}
          <div className="mt-8">
            {loadingPlaces ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="h-72 animate-pulse rounded-2xl bg-white" />
                ))}
              </div>
            ) : suggestedPlaces.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {suggestedPlaces.map((place, index) => {
                  const rating = ratingFor(place);
                  const isSelected = selectedPlaceId === place.id;
                  return (
                    <div
                      key={place.id}
                      className={`group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md ${
                        isSelected
                          ? "ring-2 ring-[#0078d1]"
                          : "border border-[#0b2447]/10"
                      }`}
                    >
                      <div className="relative aspect-video overflow-hidden bg-[#f2f6fb]">
                        <img
                          src={imageFor(place, index)}
                          alt={place.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-[#0078d1] px-3 py-1 text-[11px] font-medium text-white shadow-xs">
                          {place.category_name || "Quán ăn"}
                        </span>
                        {place.distanceKm !== null && (
                          <span className="absolute right-3 top-3 rounded-full bg-[#1c3775]/90 px-2.5 py-1 text-[11px] font-medium text-[#7ec8f0]">
                            📍{" "}
                            {place.distanceKm < 1
                              ? `${Math.round(place.distanceKm * 1000)} m`
                              : `${place.distanceKm.toFixed(1)} km`}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-1 text-base font-semibold text-[#1c3775]">
                              {place.title}
                            </h3>
                            {rating && (
                              <span className="shrink-0 rounded-full bg-[#f2f6fb] px-2.5 py-0.5 text-xs font-semibold text-[#0078d1]">
                                ★ {rating}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs font-light leading-5 text-[#0b2447]/65">
                            {[place.address_detail || place.address, place.province_name]
                              .filter(Boolean)
                              .join(", ") || "Đang cập nhật địa chỉ"}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center gap-2 border-t border-[#0b2447]/10 pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPlaceId(isSelected ? null : place.id)
                            }
                            className={`flex-1 rounded-full px-4 py-2 text-xs font-medium transition ${
                              isSelected
                                ? "bg-[#0078d1] text-white"
                                : "bg-[#f2f6fb] text-[#1c3775] hover:bg-[#0078d1] hover:text-white"
                            }`}
                          >
                            {isSelected ? "✓ Đã chọn quán này" : "Chọn quán này"}
                          </button>
                          <Link
                            href={`/places/${place.id}`}
                            className="rounded-full border border-[#0b2447]/15 px-3.5 py-2 text-xs font-medium text-[#1c3775] transition hover:border-[#0078d1] hover:text-[#0078d1]"
                          >
                            Chi tiết →
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#0b2447]/20 bg-white p-8 text-center">
                <p className="font-semibold text-[#1c3775]">
                  Hiện chưa có quán nào khớp với &ldquo;{activePreset.label}&rdquo;
                </p>
                <p className="mt-1 text-sm font-light text-[#0b2447]/60">
                  Bạn có thể tìm thêm trên trang Địa điểm hoặc chọn món gợi ý khác.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <Link
                    href={`/places?search=${encodeURIComponent(activePreset.keywords[0] || activePreset.label)}`}
                    className="dh-btn-pill-primary px-5 py-2 text-xs"
                  >
                    Tìm trên trang Địa điểm →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedPresetId("all")}
                    className="rounded-full border border-[#0b2447]/15 bg-white px-5 py-2 text-xs font-medium text-[#1c3775] transition hover:border-[#0078d1]"
                  >
                    Xem tất cả gợi ý
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. SECTION: KHÁM PHÁ THEO KHẨU VỊ (NỀN TRẮNG #ffffff) */}
      <section className="bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
          <div className="mb-8 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="dh-eyebrow">BẮT ĐẦU TỪ SỞ THÍCH</p>
              <h2 className="dh-section-title">
                Khám phá theo{" "}
                <span className="text-[#0078d1]">khẩu vị</span>
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <p className="text-sm font-light text-[#0b2447]/65">
                Chọn một danh mục và tìm điểm dừng chân tiếp theo.
              </p>
            </div>
          </div>

          {loadingPlaces ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="h-28 animate-pulse rounded-2xl bg-[#f2f6fb]" />
              ))}
            </div>
          ) : categories.length ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {categories.map(([name], index) => (
                <Link
                  key={name}
                  href={`/places?search=${encodeURIComponent(name)}`}
                  className="group rounded-2xl border border-[#0b2447]/10 bg-white p-5 transition duration-200 hover:-translate-y-1 hover:border-[#0078d1] hover:shadow-md"
                >
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2f6fb] text-2xl transition group-hover:bg-[#89d3ec]/40">
                    {["🍜", "🍲", "☕", "🥐", "🍰", "🥗"][index % 6]}
                  </span>
                  <span className="block text-sm font-semibold text-[#1c3775] group-hover:text-[#0078d1]">
                    {name}
                  </span>
                  <span className="mt-1 block text-xs text-[#0b2447]/55">
                    Xem địa điểm →
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#0b2447]/20 bg-[#f2f6fb] p-7 text-center text-sm text-[#0b2447]/60">
              Danh mục sẽ hiển thị khi cơ sở dữ liệu có địa điểm.
            </div>
          )}

          <div className="mt-8 text-center">
            <Link href="/places" className="dh-btn-pill-white border border-[#0b2447]/10 px-6 py-2.5 text-sm">
              Tất cả địa điểm →
            </Link>
          </div>
        </div>
      </section>

      {/* 5. SECTION: ĐIỂM ĐẾN ĐÁNG KHÁM PHÁ (NỀN NAVY TỐI #1c3775) */}
      <section className="bg-[#1c3775] py-16 text-white">
        <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
          <div className="mb-9 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="dh-eyebrow dh-eyebrow-light">ĐƯỢC LẤY TỪ DỮ LIỆU THỰC</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Điểm đến{" "}
                <span className="text-[#7ec8f0]">đáng khám phá</span>
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <p className="text-sm font-light text-white/75">
                Những địa điểm đang có trong hệ thống Food &amp; Travel.
              </p>
            </div>
          </div>

          {loadingPlaces ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-80 animate-pulse rounded-2xl bg-white/10" />
              ))}
            </div>
          ) : featuredPlaces.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredPlaces.map((place, index) => {
                const rating = ratingFor(place);
                return (
                  <Link
                    href={`/places/${place.id}`}
                    key={place.id}
                    className="group overflow-hidden rounded-2xl bg-white text-[#17130e] shadow-lg transition duration-300 hover:-translate-y-1"
                  >
                    <div className="relative aspect-video overflow-hidden bg-[#f2f6fb]">
                      <img
                        src={imageFor(place, index)}
                        alt={place.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-3.5 top-3.5 rounded-full bg-[#0078d1] px-3 py-1 text-[11px] font-medium text-white shadow-xs">
                        {place.category_name || "Địa điểm ẩm thực"}
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="line-clamp-1 text-base font-semibold text-[#1c3775] transition group-hover:text-[#0078d1]">
                          {place.title}
                        </h3>
                        {rating && (
                          <span className="shrink-0 rounded-full bg-[#f2f6fb] px-2.5 py-0.5 text-xs font-semibold text-[#0078d1]">
                            ★ {rating}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 min-h-10 text-xs font-light leading-5 text-[#0b2447]/65">
                        {[place.address_detail || place.address, place.province_name]
                          .filter(Boolean)
                          .join(", ") || "Thông tin địa chỉ đang được cập nhật"}
                      </p>
                      <div className="mt-4 flex items-center justify-between border-t border-[#0b2447]/10 pt-3.5 text-xs">
                        <span className="font-medium text-[#0b2447]/65">
                          Xem thông tin địa điểm
                        </span>
                        <span className="font-semibold text-[#0078d1] transition group-hover:translate-x-1">
                          →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/25 bg-white/5 p-8 text-center">
              <p className="font-semibold text-white">Chưa có địa điểm để hiển thị</p>
              <p className="mt-1 text-sm text-white/70">
                {error || "Khi có dữ liệu trong MySQL, các địa điểm sẽ tự động xuất hiện tại đây."}
              </p>
              <Link href="/places" className="mt-4 inline-flex font-semibold text-[#7ec8f0] hover:underline">
                Mở danh sách địa điểm →
              </Link>
            </div>
          )}
          {error && featuredPlaces.length > 0 && (
            <p className="mt-3 text-sm text-amber-200">{error}</p>
          )}

          <div className="mt-9 text-center">
            <Link href="/places" className="dh-btn-pill-white px-7 py-2.5 text-sm">
              Khám phá tất cả →
            </Link>
          </div>
        </div>
      </section>

      {/* 6. SECTION: ĐI ĂN CÓ KẾ HOẠCH / GỢI Ý LỘ TRÌNH (NỀN #f2f6fb) */}
      <section className="bg-[#f2f6fb] py-16">
        <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
          <div className="mb-8 grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="dh-eyebrow">ĐI ĂN CÓ KẾ HOẠCH</p>
              <h2 className="dh-section-title">
                {routeAnchorPlace ? (
                  <>
                    Lộ trình từ{" "}
                    <span className="text-[#0078d1]">{routeAnchorPlace.title}</span>
                  </>
                ) : (
                  <>
                    Một buổi đi chơi,{" "}
                    <span className="text-[#0078d1]">nhiều điểm ngon.</span>
                  </>
                )}
              </h2>
            </div>
            <div className="lg:col-span-5 lg:text-right">
              <p className="text-sm font-light text-[#0b2447]/65">
                {routeAnchorPlace
                  ? `Các chặng được gợi ý tự động theo món bạn chọn và những quán ngon gần ${routeAnchorPlace.title} nhất.`
                  : "Khám phá gợi ý kết hợp địa điểm ăn chính và điểm cà phê hoặc tráng miệng từ dữ liệu địa điểm của hệ thống."}
              </p>
            </div>
          </div>

          {loadingRoutes || (routeAnchorPlace && loadingDynamicRoutes) ? (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="h-36 animate-pulse rounded-2xl bg-white" />
              <div className="h-36 animate-pulse rounded-2xl bg-white" />
            </div>
          ) : routeAnchorPlace && dynamicItineraries.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2">
              {dynamicItineraries.map((route, index) => (
                <Link
                  key={route.id}
                  href={routesPageHref}
                  className={`group block rounded-2xl border border-[#0b2447]/10 border-l-4 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md ${
                    index % 2 === 0 ? "border-l-[#0078d1]" : "border-l-amber-500"
                  }`}
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0078d1]">
                      Chặng gợi ý {index + 1}
                    </span>
                    <span className="rounded-full bg-[#f2f6fb] px-3 py-1 text-xs font-medium text-[#1c3775]">
                      {route.stop2.distanceKm !== undefined
                        ? `Cách nhau ~${route.stop2.distanceKm} km`
                        : "Quán gần đó"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-[#0b2447]/50">
                        ĐIỂM DỪNG 01
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#1c3775]">
                        {route.stop1.title}
                      </p>
                    </div>
                    <span className="text-lg font-bold text-[#0078d1]">→</span>
                    <div className="min-w-0 text-right">
                      <p className="text-[11px] uppercase tracking-wider text-[#0b2447]/50">
                        ĐIỂM DỪNG 02 · {route.stop2.category || "Gần đó"}
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#1c3775]">
                        {route.stop2.title}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : itineraries.length ? (
            <div className="grid gap-5 md:grid-cols-2">
              {itineraries.map((route, index) => (
                <Link
                  key={route.id}
                  href={routesPageHref}
                  className={`group block rounded-2xl border border-[#0b2447]/10 border-l-4 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md ${
                    index % 2 === 0 ? "border-l-[#0078d1]" : "border-l-emerald-500"
                  }`}
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#0078d1]">
                      Gợi ý {index + 1}
                    </span>
                    <span className="text-xs text-[#0b2447]/50">Lộ trình ăn uống</span>
                  </div>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-[#0b2447]/50">
                        ĐIỂM DỪNG 01
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#1c3775]">
                        {route.main_food.title}
                      </p>
                    </div>
                    <span className="text-lg font-bold text-[#0078d1]">→</span>
                    <div className="min-w-0 text-right">
                      <p className="text-[11px] uppercase tracking-wider text-[#0b2447]/50">
                        ĐIỂM DỪNG 02
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#1c3775]">
                        {route.dessert.title}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#0b2447]/20 bg-white p-8 text-center">
              <span className="text-4xl">🥢</span>
              <p className="mt-3 font-semibold text-[#1c3775]">
                Lộ trình tiếp theo đang chờ bạn
              </p>
              <p className="mt-1 text-sm font-light text-[#0b2447]/60">
                Mở trang lộ trình để xem các gợi ý hiện có theo khu vực.
              </p>
            </div>
          )}

          <div className="mt-8 text-center">
            <Link
              href={routesPageHref}
              className="dh-btn-pill-primary px-7 py-2.5 text-sm"
            >
              {routeAnchorPlace ? "Mở chi tiết lộ trình này →" : "Xem gợi ý lộ trình →"}
            </Link>
          </div>
        </div>
      </section>

      {/* 7. PRE-FOOTER CTA BANNER (#0078d1) */}
      <section className="bg-[#0078d1] py-12 text-white">
        <div className="mx-auto max-w-[1150px] px-4 text-center sm:px-6">
          <h2 className="text-2xl font-semibold sm:text-3xl">
            Chia sẻ trải nghiệm ẩm thực của riêng bạn
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm font-light text-white/85">
            Đọc review từ cộng đồng hoặc viết bài chia sẻ những quán ăn ngon bạn vừa khám phá.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/blogs" className="dh-btn-pill-white px-6 py-2.5 text-sm">
              Khám phá Blog →
            </Link>
            <Link
              href="/blogs/create"
              className="rounded-full border border-white/40 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              + Viết bài chia sẻ
            </Link>
          </div>
        </div>
      </section>

      {/* 8. FOOTER NAVY (#1c3775) */}
      <footer className="bg-[#1c3775] py-10 text-white">
        <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xl font-bold tracking-tight text-white">
                Food <span className="text-[#7ec8f0]">&amp;</span> Travel
              </span>
              <p className="mt-3 max-w-sm text-xs font-light leading-6 text-white/75">
                Khám phá ẩm thực · Kết nối hành trình. Tìm kiếm quán ăn ngon theo
                vị trí GPS và lên lộ trình trải nghiệm dễ dàng.
              </p>
            </div>

            <div className="lg:col-span-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7ec8f0]">
                Khám phá
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-white/80">
                <li>
                  <Link href="/places" className="hover:text-white">
                    Địa điểm ăn uống
                  </Link>
                </li>
                <li>
                  <Link href="/routes" className="hover:text-white">
                    Gợi ý lộ trình
                  </Link>
                </li>
                <li>
                  <Link href="/blogs" className="hover:text-white">
                    Blog cộng đồng
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7ec8f0]">
                Tài khoản
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-white/80">
                <li>
                  <Link href="/login" className="hover:text-white">
                    Đăng nhập
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-white">
                    Đăng ký
                  </Link>
                </li>
                <li>
                  <Link href="/my-blogs" className="hover:text-white">
                    Bài viết của tôi
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/15 pt-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
            <span>© Food &amp; Travel Recommendation</span>
            <span>Khám phá ẩm thực · Kết nối hành trình</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
