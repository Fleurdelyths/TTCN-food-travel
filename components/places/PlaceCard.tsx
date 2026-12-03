import Link from "next/link";

export interface Place {
  id: number;
  title: string;
  address_detail: string;
  avg_rating: number;
  category_name: string;
  province_name: string;
  primary_image: string;
}

interface PlaceCardProps {
  place: Place;
  isFavorite: boolean;
  onToggleFavorite: (id: number, e: React.MouseEvent) => void;
}

export default function PlaceCard({
  place,
  isFavorite,
  onToggleFavorite,
}: PlaceCardProps) {
  return (
    <Link
      href={`/places/${place.id}`}
      className="group flex flex-col bg-white rounded-2xl border border-[#0b2447]/10 shadow-sm overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-[#0078d1] hover:shadow-md relative"
    >
      {/* Khung Ảnh */}
      <div className="aspect-video w-full bg-[#f2f6fb] overflow-hidden relative shrink-0">
        <img
          src={
            place.primary_image ||
            "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=75"
          }
          alt={place.title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
        />

        <span className="absolute top-3 left-3 bg-[#0078d1] text-white text-[11px] font-medium px-3 py-1 rounded-full shadow-xs">
          {place.category_name || "Địa điểm"}
        </span>

        <button
          type="button"
          onClick={(e) => onToggleFavorite(place.id, e)}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 border border-[#0b2447]/10 flex items-center justify-center text-sm shadow-xs hover:bg-[#f2f6fb] transition-colors"
          aria-label="Yêu thích địa điểm"
        >
          {isFavorite ? "❤" : "🤍"}
        </button>

        <span className="absolute bottom-2.5 left-3 text-white text-[11px] font-medium bg-[#1c3775]/90 px-2.5 py-0.5 rounded-full">
          📍 {place.province_name || "Khác"}
        </span>
      </div>

      {/* Thông tin địa điểm */}
      <div className="p-4 flex flex-col flex-grow justify-between gap-3 bg-white">
        <div className="space-y-1.5">
          <h3 className="font-semibold text-base text-[#1c3775] group-hover:text-[#0078d1] transition-colors line-clamp-1">
            {place.title}
          </h3>
          <p className="text-[#0b2447]/60 text-xs font-light line-clamp-1">
            {place.address_detail}
          </p>
        </div>

        <div className="flex justify-between items-center pt-2.5 border-t border-[#0b2447]/10">
          <div className="flex items-center bg-[#f2f6fb] text-[#0078d1] font-semibold text-xs px-2.5 py-0.5 rounded-full">
            <span className="mr-1">★</span>
            {place.avg_rating ? Number(place.avg_rating).toFixed(1) : "0.0"}
          </div>

          <span className="text-xs font-medium text-[#0078d1] flex items-center gap-0.5">
            Xem chi tiết →
          </span>
        </div>
      </div>
    </Link>
  );
}
