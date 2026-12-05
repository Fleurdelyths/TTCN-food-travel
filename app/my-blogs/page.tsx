"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type BlogStatus = "draft" | "pending" | "published" | "rejected";

type Blog = {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  thumbnail: string | null;
  status: BlogStatus;
  place_name: string;
  category_name: string | null;
  like_count: number;
  view_count: number;
  comment_count: number;
  updated_at: string;
  published_at: string | null;
};

const STATUS_META: Record<
  BlogStatus,
  { label: string; badgeClass: string; note?: string }
> = {
  draft: {
    label: "Bản nháp",
    badgeClass: "bg-gray-100 text-gray-700 border border-gray-200",
  },
  pending: {
    label: "Chờ duyệt",
    badgeClass: "bg-amber-50 text-amber-700 border border-amber-200",
    note: "Bài viết đang chờ quản trị viên xét duyệt trước khi hiển thị công khai.",
  },
  published: {
    label: "Đã xuất bản",
    badgeClass: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  rejected: {
    label: "Bị từ chối",
    badgeClass: "bg-red-50 text-red-700 border border-red-200",
    note: "Lý do: Bài viết chưa đáp ứng tiêu chuẩn nội dung/hình ảnh hoặc thông tin địa điểm chưa chính xác. Bạn có thể chỉnh sửa và gửi duyệt lại.",
  },
};

const TABS: { id: "all" | BlogStatus; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "draft", label: "Bản nháp" },
  { id: "pending", label: "Chờ duyệt" },
  { id: "published", label: "Đã xuất bản" },
  { id: "rejected", label: "Bị từ chối" },
];

export default function MyBlogsPage() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | BlogStatus>("all");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const r = await fetch("/api/my-blogs");
        const d = await r.json();

        if (!r.ok || !d.success) {
          throw new Error(d.message || "Không thể tải danh sách bài viết.");
        }

        if (active) {
          setBlogs(d.data);
        }
      } catch (e) {
        if (active) {
          setFeedback({
            type: "error",
            text: e instanceof Error ? e.message : "Không thể tải dữ liệu.",
          });
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const map: Record<"all" | BlogStatus, number> = {
      all: blogs.length,
      draft: 0,
      pending: 0,
      published: 0,
      rejected: 0,
    };
    for (const b of blogs) {
      if (b.status in map) map[b.status]++;
    }
    return map;
  }, [blogs]);

  const filteredBlogs = useMemo(() => {
    if (activeTab === "all") return blogs;
    return blogs.filter((b) => b.status === activeTab);
  }, [blogs, activeTab]);

  async function remove(id: number) {
    if (deletingId) return;
    if (!confirm("Bạn có chắc chắn muốn xóa bài viết này? Hành động này không thể hoàn tác.")) {
      return;
    }

    setDeletingId(id);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${id}`, {
        method: "DELETE",
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể xóa bài viết.");
      }

      setBlogs((old) => old.filter((b) => b.id !== id));
      setFeedback({ type: "success", text: "Đã xóa bài viết thành công." });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Không thể xóa bài viết.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2f6fb] py-8 px-4 sm:px-6 text-[#17130e]">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* TIÊU ĐỀ VÀ NÚT VIẾT BÀI */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Link
              href="/blogs"
              className="text-sm font-semibold text-[#0078d1] hover:underline"
            >
              ← Quay lại cộng đồng Blog
            </Link>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1c3775]">
              Bài viết của tôi
            </h1>
            <p className="mt-1 text-sm text-[#0b2447]/65">
              Theo dõi trạng thái xét duyệt và quản lý các bài review bạn đã chia sẻ.
            </p>
          </div>

          <Link
            href="/blogs/create"
            className="dh-btn-pill-primary px-5 py-2.5 text-sm self-start sm:self-auto"
          >
            ✍️ Viết bài mới
          </Link>
        </div>

        {/* TAB PHÂN LOẠI TRẠNG THÁI */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-[#0b2447]/10 bg-white p-3 shadow-xs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                activeTab === t.id
                  ? "bg-[#0078d1] text-white shadow-xs"
                  : "bg-[#f2f6fb] text-[#1c3775] hover:bg-[#e6f3fc]"
              }`}
            >
              {t.label} ({counts[t.id]})
            </button>
          ))}
        </div>

        {/* THÔNG BÁO */}
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium border ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* DANH SÁCH BÀI VIẾT */}
        {loading ? (
          <div className="space-y-3 animate-pulse">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-2xl border border-[#0b2447]/10 bg-white p-5"
              />
            ))}
          </div>
        ) : filteredBlogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#0b2447]/20 bg-white py-16 px-4 text-center space-y-3">
            <div className="text-4xl">📝</div>
            <p className="font-semibold text-[#1c3775]">
              {activeTab === "all"
                ? "Bạn chưa có bài viết nào."
                : "Không có bài viết nào trong mục này."}
            </p>
            <Link
              href="/blogs/create"
              className="dh-btn-pill-primary px-5 py-2 text-xs inline-flex"
            >
              Bắt đầu viết bài review →
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBlogs.map((b) => {
              const meta = STATUS_META[b.status] || STATUS_META.draft;
              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-4 rounded-2xl border border-[#0b2447]/10 bg-white p-4 sm:p-5 shadow-xs transition hover:border-[#0078d1]/40 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col sm:flex-row gap-4 min-w-0 flex-1">
                    {/* ẢNH THUMBNAIL */}
                    <div className="h-24 w-full sm:w-32 shrink-0 overflow-hidden rounded-xl bg-[#f2f6fb] border border-[#0b2447]/10 flex items-center justify-center">
                      {b.thumbnail ? (
                        <img
                          src={b.thumbnail}
                          alt={b.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-2xl">🍜</span>
                      )}
                    </div>

                    {/* THÔNG TIN */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        {b.category_name && (
                          <span className="rounded-full bg-[#e6f3fc] px-2.5 py-0.5 text-[11px] font-medium text-[#0078d1]">
                            {b.category_name}
                          </span>
                        )}
                      </div>

                      <h2 className="font-bold text-base text-[#1c3775] line-clamp-1">
                        {b.title}
                      </h2>

                      <p className="text-xs text-[#0b2447]/70 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>📍 {b.place_name}</span>
                        <span>♥ {b.like_count}</span>
                        <span>👁 {b.view_count}</span>
                        <span>💬 {b.comment_count} bình luận</span>
                      </p>

                      <p className="text-[11px] text-[#0b2447]/50">
                        Cập nhật: {new Date(b.updated_at).toLocaleString("vi-VN")}
                      </p>

                      {meta.note && (
                        <p
                          className={`mt-1.5 rounded-lg px-3 py-1.5 text-xs ${
                            b.status === "rejected"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {meta.note}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* NÚT THAO TÁC */}
                  <div className="flex flex-wrap shrink-0 gap-2 self-start sm:self-center">
                    <Link
                      href={`/blogs/${b.status === "published" ? b.slug : b.id}`}
                      className="rounded-full border border-[#0b2447]/15 px-3.5 py-1.5 text-xs font-semibold text-[#1c3775] hover:border-[#0078d1] hover:text-[#0078d1] transition"
                    >
                      {b.status === "published" ? "Xem bài" : "Xem trước"}
                    </Link>

                    <Link
                      href={`/blogs/edit/${b.id}`}
                      className="rounded-full border border-[#0078d1]/30 bg-[#f2f6fb] px-3.5 py-1.5 text-xs font-semibold text-[#0078d1] hover:bg-[#e6f3fc] transition"
                    >
                      Chỉnh sửa
                    </Link>

                    <button
                      type="button"
                      disabled={deletingId === b.id}
                      onClick={() => remove(b.id)}
                      className="rounded-full border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer transition"
                    >
                      {deletingId === b.id ? "Đang xóa..." : "Xóa"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
