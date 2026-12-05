"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Blog = {
  id: number;
  title: string;
  slug: string;
  status: "draft" | "pending" | "published" | "rejected";
  created_at: string;
  updated_at: string;
  like_count: number;
  view_count: number;
  author_name: string;
  place_name: string;
  category_name: string | null;
};

const TABS = [
  { id: "pending", name: "Chờ duyệt" },
  { id: "published", name: "Đã xuất bản" },
  { id: "rejected", name: "Bị từ chối" },
  { id: "draft", name: "Bản nháp" },
  { id: "all", name: "Tất cả" },
];

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  draft: { label: "Bản nháp", cls: "bg-gray-100 text-gray-700" },
  pending: { label: "Chờ duyệt", cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  published: { label: "Đã xuất bản", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  rejected: { label: "Bị từ chối", cls: "bg-red-50 text-red-700 border border-red-200" },
};

export default function AdminBlogsClient() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [tab, setTab] = useState("pending");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modal từ chối bài viết
  const [rejectTarget, setRejectTarget] = useState<Blog | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: tab,
        page: String(page),
        limit: "10",
      });
      if (searchQuery) params.set("search", searchQuery);

      const r = await fetch(`/api/admin/blogs?${params.toString()}`);
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể tải dữ liệu.");
      }

      setBlogs(d.data);
      setCounts(d.counts || {});
      setTotal(Number(d.pagination?.total || 0));
      setTotalPages(Math.max(1, Number(d.pagination?.totalPages || 1)));
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Không thể tải dữ liệu.",
      });
    } finally {
      setLoading(false);
    }
  }, [tab, page, searchQuery]);

  useEffect(() => {
    load();
  }, [load]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  async function updateStatus(id: number, status: string, reason?: string) {
    if (busyId) return;
    setBusyId(id);
    setFeedback(null);

    try {
      const r = await fetch("/api/admin/blogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, rejection_reason: reason }),
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể cập nhật trạng thái.");
      }

      setFeedback({
        type: "success",
        text:
          status === "published"
            ? "Đã duyệt và xuất bản bài viết."
            : status === "rejected"
              ? reason
                ? `Đã từ chối bài viết (Lý do: ${reason}).`
                : "Đã từ chối bài viết."
              : d.message,
      });
      setRejectTarget(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Cập nhật thất bại.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: number) {
    if (busyId) return;
    if (!confirm("Xóa vĩnh viễn bài viết này? Hành động này không thể hoàn tác.")) {
      return;
    }

    setBusyId(id);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${id}`, {
        method: "DELETE",
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể xóa bài viết.");
      }

      setFeedback({ type: "success", text: "Đã xóa bài viết." });
      await load();
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Xóa bài viết thất bại.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2f6fb] py-8 px-4 sm:px-6 text-[#17130e]">
      <div className="mx-auto max-w-[1150px] space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="text-sm font-semibold text-[#0078d1] hover:underline"
            >
              ← Bảng quản trị
            </Link>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1c3775]">
              Quản trị &amp; Duyệt Blog
            </h1>
            <p className="mt-1 text-sm text-[#0b2447]/65">
              Kiểm duyệt nội dung cộng đồng, xử lý bài chờ duyệt và quản lý bài viết đã xuất bản.
            </p>
          </div>
          <Link
            href="/blogs"
            className="dh-btn-pill-white border border-[#0b2447]/15 px-4 py-2 text-xs self-start sm:self-auto"
          >
            Xem trang Blog công khai →
          </Link>
        </div>

        {/* BỘ LỌC TRẠNG THÁI & TÌM KIẾM */}
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setPage(1);
                  }}
                  className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    tab === t.id
                      ? "bg-[#0078d1] text-white shadow-xs"
                      : "bg-[#f2f6fb] text-[#1c3775] hover:bg-[#e6f3fc]"
                  }`}
                >
                  {t.name}
                  {typeof counts[t.id] === "number" ? ` (${counts[t.id]})` : ""}
                </button>
              ))}
            </div>

            <form onSubmit={handleSearch} className="flex gap-2 w-full md:w-auto">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Tìm tiêu đề, tác giả, địa điểm..."
                className="flex-1 md:w-64 rounded-full border border-[#0b2447]/15 bg-[#f2f6fb] px-4 py-2 text-xs sm:text-sm outline-none focus:border-[#0078d1] focus:bg-white"
              />
              <button
                type="submit"
                className="dh-btn-pill-primary px-4 py-2 text-xs shrink-0 cursor-pointer"
              >
                Tìm
              </button>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                    setPage(1);
                  }}
                  className="rounded-full border border-[#0b2447]/15 px-3 py-2 text-xs text-[#1c3775] cursor-pointer"
                >
                  Xóa
                </button>
              )}
            </form>
          </div>
          <p className="text-xs text-[#0b2447]/60">
            Hiển thị {blogs.length} / {total} bài viết
          </p>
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

        {/* BẢNG DANH SÁCH BÀI VIẾT */}
        {loading ? (
          <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-8 text-center text-sm text-[#0b2447]/60 animate-pulse">
            Đang tải danh sách bài viết...
          </div>
        ) : blogs.length === 0 ? (
          <div className="rounded-2xl border border-[#0b2447]/10 bg-white py-14 text-center text-sm text-[#0b2447]/60">
            Không có bài viết nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#0b2447]/10 bg-white shadow-xs">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-[#f2f6fb] text-[#1c3775] text-xs uppercase tracking-wider">
                <tr>
                  <th className="p-4 font-semibold">Bài viết</th>
                  <th className="p-4 font-semibold">Tác giả</th>
                  <th className="p-4 font-semibold">Địa điểm &amp; Danh mục</th>
                  <th className="p-4 font-semibold">Trạng thái</th>
                  <th className="p-4 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#0b2447]/10">
                {blogs.map((b) => {
                  const badge = STATUS_BADGE[b.status] || STATUS_BADGE.draft;
                  const isBusy = busyId === b.id;

                  return (
                    <tr key={b.id} className="hover:bg-[#f9fbfd] transition-colors">
                      <td className="max-w-xs p-4">
                        <Link
                          href={`/blogs/${b.id}`}
                          className="font-semibold text-[#1c3775] hover:text-[#0078d1] line-clamp-2"
                        >
                          {b.title}
                        </Link>
                        <p className="mt-1 text-xs text-[#0b2447]/55">
                          {new Date(b.created_at).toLocaleString("vi-VN")}
                          {" · "}♥ {b.like_count}
                          {" · "}👁 {b.view_count}
                        </p>
                      </td>

                      <td className="p-4 font-medium text-[#17130e]">
                        {b.author_name}
                      </td>

                      <td className="p-4">
                        <p className="text-[#17130e] font-medium text-xs">
                          📍 {b.place_name}
                        </p>
                        {b.category_name && (
                          <span className="mt-1 inline-block rounded-full bg-[#e6f3fc] px-2.5 py-0.5 text-[11px] font-medium text-[#0078d1]">
                            {b.category_name}
                          </span>
                        )}
                      </td>

                      <td className="p-4">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Link
                            href={`/blogs/${b.id}`}
                            className="rounded-full border border-[#0b2447]/15 px-3 py-1.5 text-xs font-semibold text-[#1c3775] hover:border-[#0078d1] hover:text-[#0078d1]"
                          >
                            Xem
                          </Link>

                          {b.status !== "published" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateStatus(b.id, "published")}
                              className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              Duyệt
                            </button>
                          )}

                          {b.status !== "rejected" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRejectTarget(b);
                                setRejectReason("");
                              }}
                              className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-200 disabled:opacity-50 cursor-pointer"
                            >
                              Từ chối
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => remove(b.id)}
                            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PHÂN TRANG */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-[#0b2447]/15 bg-white px-4 py-2 text-xs font-semibold text-[#1c3775] disabled:opacity-40 cursor-pointer"
            >
              ← Trước
            </button>
            <span className="text-xs sm:text-sm font-medium text-[#1c3775]">
              Trang {page}/{totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-[#0b2447]/15 bg-white px-4 py-2 text-xs font-semibold text-[#1c3775] disabled:opacity-40 cursor-pointer"
            >
              Sau →
            </button>
          </div>
        )}
      </div>

      {/* MODAL NHẬP LÝ DO TỪ CHỐI */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-[#1c3775]">
              Từ chối bài viết
            </h2>
            <p className="text-xs text-[#0b2447]/70 line-clamp-2">
              Bài viết: <strong>{rejectTarget.title}</strong>
            </p>
            <div>
              <label
                htmlFor="reject-reason"
                className="mb-1.5 block text-xs font-semibold text-[#1c3775]"
              >
                Lý do từ chối (tùy chọn)
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="VD: Nội dung quá ngắn, hình ảnh không rõ nét hoặc sai thông tin địa điểm..."
                className="w-full rounded-xl border border-[#0b2447]/15 bg-[#f9fbfd] p-3 text-sm outline-none focus:border-[#0078d1]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-full border border-[#0b2447]/15 px-4 py-2 text-xs font-semibold text-[#1c3775] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() =>
                  updateStatus(rejectTarget.id, "rejected", rejectReason.trim())
                }
                className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {busyId === rejectTarget.id ? "Đang xử lý..." : "Xác nhận từ chối"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
