"use client";

import { useEffect, useRef } from "react";
import type LType from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapStop {
  id: number;
  title: string;
  address_detail: string | null;
  latitude: number;
  longitude: number;
  meal_group?: string;
  distance_km?: number;
}

interface RouteMapProps {
  stops: MapStop[];
  userLocation?: { latitude: number; longitude: number } | null;
  nearbyPlaces?: MapStop[];
  onRouteInfo?: (info: { distanceKm: number; durationMin: number } | null) => void;
}

const MEAL_ICON_STYLE: Record<string, { bg: string; emoji: string }> = {
  MAIN: { bg: "#0078d1", emoji: "🍽️" },
  DESSERT: { bg: "#d97706", emoji: "☕" },
  SNACK: { bg: "#059669", emoji: "🍢" },
};

export default function RouteMap({
  stops,
  userLocation = null,
  nearbyPlaces = [],
  onRouteInfo,
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const layerGroupRef = useRef<LType.LayerGroup | null>(null);
  const onRouteInfoRef = useRef(onRouteInfo);

  useEffect(() => {
    onRouteInfoRef.current = onRouteInfo;
  }, [onRouteInfo]);

  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [10.7769, 106.7009],
        zoom: 13,
      });

      const esriLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri",
          maxZoom: 19,
        },
      );

      const osmDeLayer = L.tileLayer(
        "https://tile.openstreetmap.de/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 18,
        },
      );

      esriLayer.addTo(map);
      L.control
        .layers(
          {
            "Bản đồ đường phố (Esri)": esriLayer,
            "OpenStreetMap": osmDeLayer,
          },
          undefined,
          { position: "topright" },
        )
        .addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function renderStopsAndRoute() {
      const L = (await import("leaflet")).default;
      const map = mapRef.current;
      const group = layerGroupRef.current;
      if (!active || !map || !group) return;

      group.clearLayers();

      const bounds = L.latLngBounds([]);
      const stopIds = new Set(stops.map((s) => s.id));

      // Hiển thị các quán gợi ý xung quanh với icon nổi bật theo danh mục
      nearbyPlaces.forEach((place) => {
        if (stopIds.has(place.id)) return;
        const style = MEAL_ICON_STYLE[place.meal_group || "MAIN"] || MEAL_ICON_STYLE.MAIN;
        const nearbyIcon = L.divIcon({
          className: "custom-nearby-marker",
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:${style.bg};color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 0 0 3px rgba(0,120,209,0.22),0 3px 8px rgba(0,0,0,0.3);">${style.emoji}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const popupEl = document.createElement("div");
        popupEl.style.minWidth = "160px";
        popupEl.style.fontFamily = "sans-serif";
        const titleEl = document.createElement("strong");
        titleEl.style.color = "#0f172a";
        titleEl.style.fontSize = "13px";
        titleEl.textContent = place.title;
        const metaEl = document.createElement("div");
        metaEl.style.color = "#0078d1";
        metaEl.style.fontSize = "11px";
        metaEl.style.fontWeight = "600";
        metaEl.style.marginTop = "2px";
        metaEl.textContent = place.distance_km !== undefined ? `Cách ${place.distance_km} km` : "";
        const addrEl = document.createElement("div");
        addrEl.style.color = "#475569";
        addrEl.style.fontSize = "12px";
        addrEl.style.marginTop = "3px";
        addrEl.textContent = place.address_detail || "";
        popupEl.appendChild(titleEl);
        if (metaEl.textContent) popupEl.appendChild(metaEl);
        popupEl.appendChild(addrEl);

        L.marker([place.latitude, place.longitude], { icon: nearbyIcon })
          .bindPopup(popupEl)
          .addTo(group);
        bounds.extend([place.latitude, place.longitude]);
      });

      // Hiển thị vị trí hiện tại của người dùng nếu có
      if (userLocation) {
        const userIcon = L.divIcon({
          className: "custom-user-marker",
          html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;"><span style="position:absolute;width:22px;height:22px;border-radius:9999px;background:rgba(37,99,235,0.28);"></span><span style="width:12px;height:12px;border-radius:9999px;background:#2563eb;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        L.marker([userLocation.latitude, userLocation.longitude], {
          icon: userIcon,
          zIndexOffset: 1000,
        })
          .bindPopup("<strong>Vị trí hiện tại của bạn</strong>")
          .addTo(group);
        bounds.extend([userLocation.latitude, userLocation.longitude]);
      }

      if (stops.length === 0) {
        onRouteInfoRef.current?.(null);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
        }
        return;
      }

      stops.forEach((stop, index) => {
        const icon = L.divIcon({
          className: "custom-route-marker",
          html: `<div style="width:32px;height:32px;border-radius:9999px;background:${
            index === 0 ? "#ea580c" : "#0f172a"
          };color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.35);">${
            index + 1
          }</div>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });

        const popupEl = document.createElement("div");
        popupEl.style.minWidth = "160px";
        popupEl.style.fontFamily = "sans-serif";
        const titleEl = document.createElement("strong");
        titleEl.style.color = "#0f172a";
        titleEl.style.fontSize = "13px";
        titleEl.textContent = `${index + 1}. ${stop.title}`;
        const addrEl = document.createElement("div");
        addrEl.style.color = "#475569";
        addrEl.style.fontSize = "12px";
        addrEl.style.marginTop = "4px";
        addrEl.textContent = stop.address_detail || "";
        popupEl.appendChild(titleEl);
        popupEl.appendChild(addrEl);

        const marker = L.marker([stop.latitude, stop.longitude], {
          icon,
        }).bindPopup(popupEl);

        marker.addTo(group);
        bounds.extend([stop.latitude, stop.longitude]);
      });

      if (stops.length === 1) {
        if (nearbyPlaces.length > 0 && bounds.isValid()) {
          map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
        } else {
          map.setView([stops[0].latitude, stops[0].longitude], 15);
        }
        onRouteInfoRef.current?.(null);
        return;
      }

      const coordsParam = stops
        .map((s) => `${s.longitude},${s.latitude}`)
        .join(";");

      try {
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${coordsParam}?overview=full&geometries=geojson`,
        );
        const data = await res.json();
        if (!active) return;

        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const latLngs: [number, number][] = route.geometry.coordinates.map(
            ([lng, lat]: [number, number]) => [lat, lng],
          );

          L.polyline(latLngs, {
            color: "#ea580c",
            weight: 5,
            opacity: 0.9,
          }).addTo(group);

          latLngs.forEach((pt) => bounds.extend(pt));
          onRouteInfoRef.current?.({
            distanceKm: Number((route.distance / 1000).toFixed(2)),
            durationMin: Math.max(1, Math.round(route.duration / 60)),
          });
        } else {
          L.polyline(
            stops.map((s) => [s.latitude, s.longitude]),
            { color: "#ea580c", weight: 4, dashArray: "6 8" },
          ).addTo(group);
          onRouteInfoRef.current?.(null);
        }
      } catch {
        if (!active) return;
        L.polyline(
          stops.map((s) => [s.latitude, s.longitude]),
          { color: "#ea580c", weight: 4, dashArray: "6 8" },
        ).addTo(group);
        onRouteInfoRef.current?.(null);
      }

      map.fitBounds(bounds, { padding: [45, 45] });
    }

    const timer = setTimeout(renderStopsAndRoute, 50);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [stops, userLocation, nearbyPlaces]);

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
}
