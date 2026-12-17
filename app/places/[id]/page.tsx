"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";

interface PlaceDetail {
  id: number;
  title: string;
  address_detail: string;
  price_min: number;
  price_max: number;
  avg_rating: number;
  category_name: string;
  province_name: string;
  district_name?: string;
  description?: string;
  opening_hours?: string;
  phone_number?: string;
  website?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  like_count?: number;
  liked?: boolean;
  images?: { id: number; image_url: string; is_primary: boolean }[];
}

interface PlaceComment {
  id: number;
  place_id: number;
  user_id: number;
  user_name: string | null;
  rating: number;
  content: string;
  created_at: string;
}

export default function PlaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const placeId = resolvedParams.id;

  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [liking, setLiking] = useState(false);
  const [likeError, setLikeError] = useState("");
  const [comments, setComments] = useState<PlaceComment[]>([]);
  const [commentFilter, setCommentFilter] = useState<"all" | "positive" | "negative">("all");
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState("");

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const res = await fetch(`/api/places/${placeId}`);
        const data = await res.json();
        if (data.success) {
          setPlace(data.data);
          setLiked(Boolean(data.data.liked));
          setLikeCount(Number(data.data.like_count ?? 0));
          if (data.data.images && data.data.images.length > 0) {
            setSelectedImage(data.data.images[0].image_url);
          }
        }
      } catch (err) {
        console.error("Lỗi lấy thông tin chi tiết:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();

    const fetchComments = async () => {
      try {
        const res = await fetch(`/api/places/${placeId}/comments`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setComments(data.data);
        }
      } catch (err) {
        console.error("Lỗi tải bình luận:", err);
      }
    };
    fetchComments();
  }, [placeId]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingComment || !newComment.trim()) return;
    setSubmittingComment(true);
    setCommentError("");
    try {
      const res = await fetch(`/api/places/${placeId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: newRating, content: newComment }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setCommentError("Vui lòng đăng nhập để gửi bình luận.");
        return;
      }
      if (!res.ok || !data.success) {
        setCommentError(data.message || "Không thể gửi bình luận.");
        return;
      }
      setComments((prev) => [data.data, ...prev]);
      setNewComment("");
      setNewRating(5);
    } catch {
      setCommentError("Lỗi kết nối máy chủ.");
    } finally {
      setSubmittingComment(false);
    }
  };

  const filteredComments = comments.filter((c) => {
    if (commentFilter === "positive") return c.rating >= 4;
    if (commentFilter === "negative") return c.rating <= 3;
    return true;
  });

  const handleToggleLike = async () => {
    if (liking) return;
    setLiking(true);
    setLikeError("");
    try {
      const res = await fetch(`/api/places/${placeId}/like`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.status === 401) {
        setLikeError("Vui lòng đăng nhập để thích quán này.");
        return;
      }
      if (data.success) {
        setLiked(Boolean(data.data.liked));
        setLikeCount(Number(data.data.like_count ?? 0));
      } else {
        setLikeError(data.message || "Không thể cập nhật lượt thích.");
      }
    } catch {
      setLikeError("Lỗi kết nối máy chủ.");
    } finally {
      setLiking(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500">
        Đang tải thông tin địa điểm...
      </div>
    );
  }

  if (!place) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-gray-500 text-lg">
          Không tìm thấy thông tin địa điểm này.
        </p>
        <Link href="/places" className="text-orange-500 hover:underline">
          &larr; Quay lại danh sách
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      <Link
        href="/places"
        className="inline-flex items-center text-sm text-gray-600 hover:text-orange-500 font-medium"
      >
        &larr; Trở lại danh sách địa điểm
      </Link>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="bg-orange-100 text-orange-700 text-xs font-bold px-3 py-1 rounded-full">
              {place.category_name}
            </span>
            <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full">
              ⭐ {place.avg_rating || "N/A"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                liked
                  ? "border-rose-500 bg-rose-50 text-rose-600"
                  : "border-gray-300 bg-white text-gray-700 hover:border-rose-300 hover:text-rose-600"
              }`}
            >
              <span>{liked ? "❤️" : "🤍"}</span>
              <span>{liked ? "Đã thích" : "Thích quán"}</span>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                {likeCount}
              </span>
            </button>

            <a
              href={
                place.latitude && place.longitude
                  ? `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${place.title} ${place.address_detail || ""}`,
                    )}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              🗺️ Chỉ đường
            </a>
          </div>
        </div>
        {likeError && (
          <p className="text-xs font-medium text-rose-600">{likeError}</p>
        )}
        <h1 className="text-3xl font-bold text-gray-900">{place.title}</h1>
        <p className="text-gray-600">
          📍 {place.address_detail},{" "}
          {place.district_name ? `${place.district_name}, ` : ""}
          {place.province_name}
        </p>
      </div>

      <div className="space-y-4">
        <div className="relative h-96 w-full bg-gray-100 rounded-2xl overflow-hidden border">
          <img
            src={
              selectedImage ||
              "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85"
            }
            alt={place.title}
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.fallbackApplied) {
                target.dataset.fallbackApplied = "true";
                target.src =
                  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1000&q=85";
              }
            }}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={liking}
            aria-label={liked ? "Bỏ thích quán" : "Thích quán"}
            className={`absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold shadow-md backdrop-blur-sm transition-all ${
              liked
                ? "bg-rose-500 text-white"
                : "bg-white/90 text-gray-800 hover:bg-white"
            }`}
          >
            <span>{liked ? "❤️" : "🤍"}</span>
            <span>{likeCount}</span>
          </button>
        </div>

        {place.images && place.images.length > 1 && (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {place.images.map((img) => (
              <button
                key={img.id}
                onClick={() => setSelectedImage(img.image_url)}
                className={`w-24 h-20 rounded-lg overflow-hidden border-2 transition-all flex-shrink-0 ${
                  selectedImage === img.image_url
                    ? "border-orange-500 scale-105"
                    : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={img.image_url}
                  alt="sub"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4">
        <div className="md:col-span-2 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              Mô tả địa điểm
            </h2>
            <p className="text-gray-600 leading-relaxed whitespace-pre-line">
              {place.description?.trim()
                ? place.description
                : `${place.title} là địa điểm ${
                    place.category_name ? place.category_name.toLowerCase() : "ẩm thực"
                  } tọa lạc tại ${place.address_detail || "khu vực trung tâm"}${
                    place.district_name ? `, ${place.district_name}` : ""
                  }${place.province_name ? `, ${place.province_name}` : ""}.`}
            </p>
          </div>

          {/* Comments & Star Rating */}
          <div className="border-t pt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-gray-800">
                Đánh giá &amp; Bình luận ({comments.length})
              </h2>
              <div className="flex items-center gap-2">
                {(
                  [
                    { id: "all", label: "Tất cả" },
                    { id: "positive", label: "Tích cực (4-5⭐)" },
                    { id: "negative", label: "Tiêu cực (1-3⭐)" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCommentFilter(tab.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      commentFilter === tab.id
                        ? "bg-orange-500 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSubmitComment}
              className="rounded-2xl border bg-gray-50 p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700">
                  Đánh giá của bạn:
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewRating(star)}
                      className={`text-xl transition-transform hover:scale-110 ${
                        star <= newRating ? "text-amber-400" : "text-gray-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <span className="text-xs text-gray-500">({newRating} sao)</span>
              </div>

              <textarea
                rows={3}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm của bạn về món ăn, không gian, phục vụ..."
                className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 focus:border-orange-400 focus:outline-none"
              />

              {commentError && (
                <p className="text-xs font-medium text-rose-600">
                  {commentError}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingComment || !newComment.trim()}
                  className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50 transition-colors"
                >
                  {submittingComment ? "Đang gửi..." : "Gửi đánh giá"}
                </button>
              </div>
            </form>

            {filteredComments.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                Chưa có bình luận nào trong mục này.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredComments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border bg-white p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 text-sm">
                          {c.user_name || "Người dùng"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            c.rating >= 4
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {c.rating >= 4 ? "Tích cực" : "Tiêu cực"}
                        </span>
                      </div>
                      <span className="text-xs text-amber-500 font-semibold">
                        {"★".repeat(c.rating)}
                        {"☆".repeat(5 - c.rating)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 whitespace-pre-line">
                      {c.content}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {new Date(c.created_at).toLocaleString("vi-VN")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-50 p-6 rounded-2xl border space-y-4 h-fit">
          <h3 className="font-bold text-gray-800 border-b pb-2">
            Thông tin liên hệ & Giá
          </h3>

          <div>
            <span className="text-xs text-gray-400 block uppercase">
              Khoảng giá
            </span>
            <span className="text-lg font-bold text-orange-600">
              {place.price_min != null && place.price_max != null
                ? `${place.price_min.toLocaleString("vi-VN")} - ${place.price_max.toLocaleString("vi-VN")} VNĐ`
                : "Chưa cập nhật"}
            </span>
          </div>

          <div>
            <span className="text-xs text-gray-400 block uppercase">
              Giờ mở cửa
            </span>
            <span className="text-sm font-medium text-gray-700">
              {place.opening_hours || "Chưa cập nhật"}
            </span>
          </div>

          <div>
            <span className="text-xs text-gray-400 block uppercase">
              Số điện thoại
            </span>
            {place.phone_number ? (
              <a
                href={`tel:${place.phone_number.replace(/\s+/g, "")}`}
                className="text-sm font-medium text-orange-600 hover:underline"
              >
                {place.phone_number}
              </a>
            ) : (
              <span className="text-sm font-medium text-gray-700">
                Chưa cập nhật
              </span>
            )}
          </div>

          <div>
            <span className="text-xs text-gray-400 block uppercase">
              Website
            </span>
            {place.website ? (
              <a
                href={
                  /^https?:\/\//i.test(place.website)
                    ? place.website
                    : `https://${place.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-blue-600 hover:underline break-all"
              >
                {place.website}
              </a>
            ) : (
              <span className="text-sm font-medium text-gray-700">
                Chưa cập nhật
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
