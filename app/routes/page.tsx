"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import type { MapStop } from "@/components/routes/RouteMap";

const RouteMap = dynamic(() => import("@/components/routes/RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] w-full items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-sm text-slate-400">
      Đang tải bản đồ trực quan...
    </div>
  ),
});

type MealGroup = "MAIN" | "DESSERT" | "SNACK";

interface RoutePlace {
  id: number;
  title: string;
  address_detail: string | null;
  latitude: number | null;
  longitude: number | null;
  avg_rating: number | string | null;
  category_id?: number | null;
  category_name: string | null;
  province_name: string | null;
  primary_image?: string | null;
  meal_group?: MealGroup;
  distance_km?: number;
}

interface SuggestResponse {
  anchor: RoutePlace;
  radius_km: number;
  recommended_order: MealGroup[];
  suggestions: Record<MealGroup, RoutePlace[]>;
}

const GROUP_LABELS: Record<MealGroup, { label: string; badge: string }> = {
  MAIN: { label: "Món chính", badge: "bg-[#0078d1]/10 text-[#0078d1] border-[#0078d1]/25" },
  DESSERT: { label: "Tráng miệng & Cà phê", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  SNACK: { label: "Ăn vặt", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

function formatGoogleMapsStop(stop: MapStop): string {
  if (Number.isFinite(stop.latitude) && Number.isFinite(stop.longitude)) {
    return `${stop.latitude},${stop.longitude}`;
  }
  return [stop.title, stop.address_detail].filter(Boolean).join(", ");
}

function buildGoogleMapsUrl(stops: MapStop[]): string | null {
  if (stops.length < 2) return null;
  const origin = formatGoogleMapsStop(stops[0]);
  const destination = formatGoogleMapsStop(stops[stops.length - 1]);
  const waypoints = stops.slice(1, -1).map(formatGoogleMapsStop).join("|");

  const params = new URLSearchParams({
    api: "1",
    origin,
    destination,
    travelmode: "driving",
  });
  if (waypoints) params.set("waypoints", waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export default function RoutesPage() {
  const [allPlaces, setAllPlaces] = useState<RoutePlace[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [selectedFoodLabel, setSelectedFoodLabel] = useState("");
  const autoPopulateRef = useRef(false);

  const [selectedStartId, setSelectedStartId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [suggestData, setSuggestData] = useState<SuggestResponse | null>(null);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const [suggestError, setSuggestError] = useState("");
  const [activeGroup, setActiveGroup] = useState<MealGroup>("DESSERT");

  const [itineraryStops, setItineraryStops] = useState<RoutePlace[]>([]);
  const [routeInfo, setRouteInfo] = useState<{
    distanceKm: number;
    durationMin: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/places")
      .then((res) => res.json())
      .then((result) => {
        if (!active || !result.success || !Array.isArray(result.data)) return;
        const validPlaces = (result.data as RoutePlace[]).filter(
          (p) => p.latitude !== null && p.longitude !== null,
        );
        setAllPlaces(validPlaces);

        const urlParams = new URLSearchParams(window.location.search);
        const startParam = Number(urlParams.get("startId"));
        const foodParam = (urlParams.get("food") || "").trim();
        if (foodParam) {
          setSelectedFoodLabel(foodParam);
        }
        const matchedStart = validPlaces.find((p) => p.id === startParam);
        const initialPlace = matchedStart || validPlaces[0];
        if (initialPlace) {
          if (matchedStart) {
            autoPopulateRef.current = true;
          }
          setLoadingSuggest(true);
          setSelectedStartId(initialPlace.id);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingPlaces(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedStartId && !userLocation) return;
    let active = true;

    const queryUrl = userLocation
      ? `/api/routes/suggest?lat=${userLocation.latitude}&lng=${userLocation.longitude}&radiusKm=${radiusKm}`
      : `/api/routes/suggest?placeId=${selectedStartId}&radiusKm=${radiusKm}`;

    fetch(queryUrl)
      .then(async (res) => ({ ok: res.ok, result: await res.json() }))
      .then(({ ok, result }) => {
        if (!active) return;
        if (!ok || !result.success) {
          setSuggestError(result.message || "Không thể tìm quán xung quanh.");
          setSuggestData(null);
          return;
        }
        const data: SuggestResponse = result.data;
        setSuggestError("");
        setSuggestData(data);
        const preferredGroup = data.recommended_order[0] || "DESSERT";
        setActiveGroup(preferredGroup);
        setItineraryStops((prev) => {
          if (prev.length > 0 && prev[0].id === data.anchor.id) return prev;
          if (autoPopulateRef.current) {
            const firstNearby =
              data.recommended_order
                .flatMap((group) => data.suggestions[group] || [])
                .find((item) => item.id !== data.anchor.id) || null;
            return firstNearby ? [data.anchor, firstNearby] : [data.anchor];
          }
          return [data.anchor];
        });
        autoPopulateRef.current = false;
      })
      .catch(() => {
        if (active) setSuggestError("Lỗi kết nối khi tìm quán gần nhất.");
      })
      .finally(() => {
        if (active) setLoadingSuggest(false);
      });

    return () => {
      active = false;
    };
  }, [selectedStartId, userLocation, radiusKm]);

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allPlaces;
    return allPlaces.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.address_detail || "").toLowerCase().includes(q) ||
        (p.category_name || "").toLowerCase().includes(q),
    );
  }, [allPlaces, searchQuery]);

  const mapStops: MapStop[] = useMemo(
    () =>
      itineraryStops
        .filter((s) => s.latitude !== null && s.longitude !== null)
        .map((s) => ({
          id: s.id,
          title: s.title,
          address_detail: s.address_detail,
          latitude: Number(s.latitude),
          longitude: Number(s.longitude),
          meal_group: s.meal_group,
          distance_km: s.distance_km,
        })),
    [itineraryStops],
  );

  const nearbyMapPlaces: MapStop[] = useMemo(() => {
    if (!suggestData) return [];
    const all = [
      ...(suggestData.suggestions.MAIN || []),
      ...(suggestData.suggestions.DESSERT || []),
      ...(suggestData.suggestions.SNACK || []),
    ];
    return all
      .filter((s) => s.latitude !== null && s.longitude !== null)
      .map((s) => ({
        id: s.id,
        title: s.title,
        address_detail: s.address_detail,
        latitude: Number(s.latitude),
        longitude: Number(s.longitude),
        meal_group: s.meal_group,
        distance_km: s.distance_km,
      }));
  }, [suggestData]);

  const googleMapsUrl = useMemo(() => buildGoogleMapsUrl(mapStops), [mapStops]);

  function handleSelectStart(place: RoutePlace) {
    setUserLocation(null);
    setLocationError("");
    setLoadingSuggest(true);
    setSuggestError("");
    setSelectedStartId(place.id);
    setItineraryStops([place]);
    setRouteInfo(null);
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError("Trình duyệt của bạn không hỗ trợ định vị GPS.");
      return;
    }

    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocating(false);
        setSelectedStartId(null);
        setLoadingSuggest(true);
        setSuggestError("");
        setUserLocation({ latitude, longitude });
        setItineraryStops([
          {
            id: 0,
            title: "Vị trí hiện tại của bạn",
            address_detail: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
            latitude,
            longitude,
            avg_rating: null,
            category_name: "Vị trí của tôi",
            province_name: null,
          },
        ]);
        setRouteInfo(null);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError("Bạn đã từ chối quyền truy cập vị trí. Hãy cấp quyền vị trí trên trình duyệt.");
        } else {
          setLocationError("Không thể lấy vị trí hiện tại. Vui lòng thử lại.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function toggleStop(place: RoutePlace) {
    setItineraryStops((prev) => {
      const exists = prev.some((item) => item.id === place.id);
      if (exists) {
        if (prev[0]?.id === place.id) return prev;
        return prev.filter((item) => item.id !== place.id);
      }
      return [...prev, place];
    });
  }

  const anchorGroup = suggestData?.anchor.meal_group || "MAIN";
  const orderedTabs = suggestData?.recommended_order || ["DESSERT", "SNACK", "MAIN"];
  const currentSuggestions = suggestData?.suggestions[activeGroup] || [];

  return (
    <div className="min-h-screen w-full bg-[#f2f6fb] text-[#17130e] pb-16">
      <div className="bg-[#89d3ec] text-[#1c3775] py-10 px-4 sm:px-6">
        <div className="mx-auto max-w-[1150px] flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1c3775]">
              <span className="inline-block h-[1.5px] w-6 bg-[#1c3775]" />
              Workflow Gợi Ý Lộ Trình Thông Minh
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-[#1c3775] sm:text-3xl">
              Chọn Quán Gốc &amp; Khám Phá Điểm Dừng Gần Nhất
            </h1>
            <p className="mt-1.5 text-sm font-light text-[#1c3775]/80 max-w-2xl">
              Chọn quán muốn ăn trước, hệ thống tự tìm quán tráng miệng, ăn vặt hoặc món chính gần nhất xung quanh và vẽ đường đi trực quan.
            </p>
            {selectedFoodLabel && (
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-medium text-[#0078d1] shadow-xs">
                🍽️ Đang gợi ý lộ trình cho món: {selectedFoodLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold shadow-xs transition ${
                userLocation
                  ? "bg-[#1c3775] text-white"
                  : "bg-white text-[#0078d1] hover:bg-[#f2f6fb]"
              } disabled:opacity-60`}
            >
              <span>📍</span>
              <span>{locating ? "Đang định vị..." : userLocation ? "Đang dùng vị trí của bạn" : "Vị trí của tôi"}</span>
            </button>

            <div className="flex items-center gap-3 rounded-full bg-white px-4 py-2 shadow-xs">
              <label htmlFor="radius" className="text-xs font-medium text-[#1c3775]">
                Bán kính tìm:
              </label>
              <select
                id="radius"
                value={radiusKm}
                onChange={(e) => {
                  if (selectedStartId || userLocation) setLoadingSuggest(true);
                  setRadiusKm(Number(e.target.value));
                }}
                className="rounded-full bg-[#f2f6fb] px-3 py-1 text-xs font-semibold text-[#0078d1] outline-none"
              >
                <option value={2}>2 km</option>
                <option value={5}>5 km</option>
                <option value={10}>10 km</option>
                <option value={20}>20 km</option>
              </select>
            </div>
          </div>
        </div>
        {locationError && (
          <div className="mx-auto mt-3 max-w-[1150px] rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700">
            {locationError}
          </div>
        )}
      </div>

      <div className="mx-auto max-w-[1150px] px-4 pt-8 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Cột trái: Bước 1 & Bước 2 */}
          <div className="space-y-6 lg:col-span-5">
            {/* Bước 1 */}
            <section className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1c3775]">
                  1. Chọn quán muốn ăn đầu tiên
                </h2>
                <span className="text-xs text-[#0b2447]/55">
                  {filteredPlaces.length} địa điểm
                </span>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên quán, địa chỉ, danh mục..."
                className="w-full rounded-full border border-[#0b2447]/15 bg-[#f2f6fb] px-4 py-2 text-sm text-[#17130e] placeholder-[#0b2447]/45 outline-none focus:border-[#0078d1]"
              />

              {loadingPlaces ? (
                <div className="py-6 text-center text-sm text-[#0b2447]/60">
                  Đang tải danh sách quán...
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {filteredPlaces.map((place) => {
                    const isSelected = place.id === selectedStartId;
                    return (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectStart(place)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? "border-[#0078d1] bg-[#f2f6fb]"
                            : "border-[#0b2447]/10 bg-white hover:border-[#0078d1]/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-sm text-[#1c3775] line-clamp-1">
                            {place.title}
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-[#0078d1]">
                            ★ {place.avg_rating ? Number(place.avg_rating).toFixed(1) : "0.0"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#0b2447]/60 line-clamp-1">
                          {place.category_name || "Ẩm thực"} · {place.address_detail || "Chưa có địa chỉ"}
                        </p>
                      </button>
                    );
                  })}
                  {filteredPlaces.length === 0 && (
                    <p className="py-4 text-center text-xs text-[#0b2447]/55">
                      Không tìm thấy quán phù hợp.
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* Bước 2 */}
            <section className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm space-y-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#1c3775]">
                    2. Gợi ý quán gần nhất xung quanh
                  </h2>
                  {suggestData && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${GROUP_LABELS[anchorGroup].badge}`}
                    >
                      {userLocation
                        ? "Đang tìm quanh vị trí của bạn"
                        : `Quán gốc: ${GROUP_LABELS[anchorGroup].label}`}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#0b2447]/60">
                  Chọn thêm điểm dừng để nối vào lộ trình trên bản đồ.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {orderedTabs.map((group) => {
                  const count = suggestData?.suggestions[group]?.length ?? 0;
                  const active = activeGroup === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setActiveGroup(group)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-[#0078d1] text-white"
                          : "border border-[#0b2447]/15 bg-[#f2f6fb] text-[#1c3775] hover:border-[#0078d1]"
                      }`}
                    >
                      {GROUP_LABELS[group].label} ({count})
                    </button>
                  );
                })}
              </div>

              {loadingSuggest ? (
                <div className="py-8 text-center text-sm text-[#0b2447]/60">
                  Đang tìm các quán gần nhất...
                </div>
              ) : suggestError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {suggestError}
                </div>
              ) : currentSuggestions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#0b2447]/20 p-6 text-center text-xs text-[#0b2447]/60">
                  Không có quán {GROUP_LABELS[activeGroup].label.toLowerCase()} nào trong bán kính {radiusKm} km. Thử tăng bán kính lên nhé!
                </div>
              ) : (
                <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {currentSuggestions.map((place) => {
                    const added = itineraryStops.some((s) => s.id === place.id);
                    return (
                      <div
                        key={place.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#0b2447]/10 bg-[#f2f6fb]/60 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-[#1c3775]">
                              {place.title}
                            </span>
                            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {place.distance_km} km
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-[#0b2447]/60">
                            ★ {place.avg_rating ? Number(place.avg_rating).toFixed(1) : "0.0"} · {place.address_detail}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleStop(place)}
                          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                            added
                              ? "border border-[#0b2447]/20 bg-white text-[#1c3775] hover:border-red-400 hover:text-red-600"
                              : "bg-[#0078d1] text-white hover:bg-[#0063ad]"
                          }`}
                        >
                          {added ? "Bỏ chọn" : "+ Thêm"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Cột phải: Bước 3 - Bản đồ & Danh sách chặng */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#1c3775]">
                    3. Bản đồ lộ trình trực quan ({itineraryStops.length} điểm)
                  </h2>
                  {routeInfo ? (
                    <p className="mt-0.5 text-xs text-emerald-700 font-medium">
                      Tổng quãng đường thực tế: ~{routeInfo.distanceKm} km · Di chuyển khoảng {routeInfo.durationMin} phút
                    </p>
                  ) : (
                    <p className="mt-0.5 text-xs text-[#0b2447]/60">
                      Chọn thêm ít nhất 1 quán ở Bước 2 để vẽ đường đi giữa các điểm.
                    </p>
                  )}
                </div>

                {googleMapsUrl && (
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dh-btn-pill-primary px-4 py-2 text-xs"
                  >
                    Mở chỉ đường Google Maps ↗
                  </a>
                )}
              </div>

              <RouteMap
                stops={mapStops}
                userLocation={userLocation}
                nearbyPlaces={nearbyMapPlaces}
                onRouteInfo={setRouteInfo}
              />

              {/* Danh sách các chặng trong lộ trình */}
              <div className="space-y-2 pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0b2447]/55">
                  Thứ tự các chặng
                </h3>
                {itineraryStops.length === 0 ? (
                  <p className="text-xs text-[#0b2447]/50">Chưa có điểm nào trong lộ trình.</p>
                ) : (
                  <div className="space-y-2">
                    {itineraryStops.map((stop, idx) => (
                      <div
                        key={stop.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#0b2447]/10 bg-[#f2f6fb]/70 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${
                              idx === 0 ? "bg-[#0078d1]" : "bg-[#1c3775]"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            {stop.id === 0 ? (
                              <span className="block truncate text-sm font-semibold text-[#1c3775]">
                                {stop.title}
                              </span>
                            ) : (
                              <Link
                                href={`/places/${stop.id}`}
                                className="block truncate text-sm font-semibold text-[#1c3775] hover:text-[#0078d1]"
                              >
                                {stop.title}
                              </Link>
                            )}
                            <p className="truncate text-xs text-[#0b2447]/60">
                              {stop.address_detail}
                              {stop.distance_km ? ` · Cách điểm gốc ${stop.distance_km} km` : " · Điểm xuất phát"}
                            </p>
                          </div>
                        </div>

                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleStop(stop)}
                            className="shrink-0 text-xs font-medium text-[#0b2447]/55 hover:text-red-600"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
