"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import BlogContentRenderer from "@/components/BlogContentRenderer";

type Option = {
  id: number;
  name: string;
};

type BlogData = {
  title: string;
  excerpt: string;
  content: string;
  place_id: number;
  category_id: number | null;
  thumbnail: string | null;
  status: string;
  images: {
    image_url: string;
  }[];
};

export default function BlogEditor({ blogId }: { blogId?: string }) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [placeId, setPlaceId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [images, setImages] = useState<string[]>([]);

  const [places, setPlaces] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [placeRes, categoryRes] = await Promise.all([
          fetch("/api/places"),
          fetch("/api/blog-categories"),
        ]);

        const placeData = await placeRes.json();
        const categoryData = await categoryRes.json();

        if (!active) return;

        if (placeData.success) {
          setPlaces(
            placeData.data.map((p: { id: number | string; title: string }) => ({
              id: Number(p.id),
              name: p.title,
            }))
          );
        }

        if (categoryData.success) {
          setCategories(categoryData.data);
        }

        if (blogId) {
          const res = await fetch(`/api/blogs/${blogId}?skip_view=1`);
          const data = await res.json();

          if (!active) return;

          if (!res.ok || !data.success) {
            setLoadError(data.message || "Không tải được bài viết hoặc bạn không có quyền chỉnh sửa.");
            return;
          }

          const b: BlogData = data.data;
          setTitle(b.title || "");
          setExcerpt(b.excerpt || "");
          setContent(b.content || "");
          setPlaceId(String(b.place_id || ""));
          setCategoryId(b.category_id ? String(b.category_id) : "");
          setThumbnail(b.thumbnail || "");
          setImages((b.images || []).map((x) => x.image_url));
        }
      } catch {
        if (active) {
          setLoadError("Không thể tải dữ liệu biểu mẫu. Vui lòng thử lại.");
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
  }, [blogId]);

  async function upload(file: File) {
    const form = new FormData();
    form.append("file", file);

    const res = await fetch("/api/blogs/upload", {
      method: "POST",
      body: form,
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Tải ảnh thất bại.");
    }

    return data.data.url as string;
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const remaining = 10 - images.length;
    if (remaining <= 0) {
      setFeedback({ type: "error", text: "Bạn chỉ có thể tải tối đa 10 ảnh cho mỗi bài viết." });
      event.target.value = "";
      return;
    }

    try {
      setUploading(true);
      setFeedback({ type: "info", text: "Đang tải ảnh lên máy chủ..." });

      const urls: string[] = [];
      for (const file of files.slice(0, remaining)) {
        urls.push(await upload(file));
      }

      setImages((old) => [...old, ...urls]);
      if (!thumbnail && urls[0]) {
        setThumbnail(urls[0]);
      }

      setFeedback({ type: "success", text: `Đã tải lên ${urls.length} ảnh thành công.` });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Tải ảnh thất bại.",
      });
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function validateForm(): string | null {
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const numericPlace = Number(placeId);

    if (trimmedTitle.length < 5 || trimmedTitle.length > 200) {
      return "Tiêu đề bài viết phải từ 5 đến 200 ký tự.";
    }
    if (!Number.isInteger(numericPlace) || numericPlace <= 0) {
      return "Vui lòng chọn địa điểm được review.";
    }
    if (trimmedContent.length < 30) {
      return "Nội dung bài viết cần ít nhất 30 ký tự để đảm bảo chất lượng review.";
    }
    return null;
  }

  async function submitAction(action: "draft" | "submit") {
    if (saving || uploading) return;

    const validationError = validateForm();
    if (validationError) {
      setFeedback({ type: "error", text: validationError });
      setMode("edit");
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const body = {
        title: title.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        place_id: Number(placeId),
        category_id: categoryId ? Number(categoryId) : null,
        thumbnail: thumbnail || null,
        images,
        action,
      };

      const res = await fetch(blogId ? `/api/blogs/${blogId}` : "/api/blogs", {
        method: blogId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({
          type: "error",
          text: data.message || "Lưu bài viết thất bại.",
        });
        return;
      }

      setFeedback({ type: "success", text: data.message });
      router.push("/my-blogs");
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Không thể kết nối máy chủ." });
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitAction("submit");
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-8 shadow-sm space-y-4 animate-pulse">
        <div className="h-6 w-48 rounded bg-[#dce7f3]" />
        <div className="h-11 w-full rounded-xl bg-[#e8f0f8]" />
        <div className="h-24 w-full rounded-xl bg-[#e8f0f8]" />
        <div className="h-56 w-full rounded-xl bg-[#e8f0f8]" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700 space-y-3">
        <p className="font-semibold">{loadError}</p>
        <button
          type="button"
          onClick={() => router.push("/my-blogs")}
          className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Quay lại Bài viết của tôi
        </button>
      </div>
    );
  }

  const field =
    "w-full rounded-xl border border-[#0b2447]/15 bg-[#f9fbfd] px-4 py-3 text-sm text-[#17130e] outline-none focus:border-[#0078d1] focus:bg-white focus:ring-2 focus:ring-[#0078d1]/20 transition";

  const selectedPlaceName =
    places.find((p) => String(p.id) === placeId)?.name || "Chưa chọn địa điểm";
  const selectedCategoryName =
    categories.find((c) => String(c.id) === categoryId)?.name || "";

  return (
    <div className="space-y-5">
      {/* THANH CHUYỂN CHẾ ĐỘ SOẠN THẢO / XEM TRƯỚC */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#0b2447]/10 bg-white p-2 shadow-xs">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              mode === "edit"
                ? "bg-[#0078d1] text-white shadow-xs"
                : "text-[#1c3775] hover:bg-[#f2f6fb]"
            }`}
          >
            ✍️ Soạn thảo
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              mode === "preview"
                ? "bg-[#0078d1] text-white shadow-xs"
                : "text-[#1c3775] hover:bg-[#f2f6fb]"
            }`}
          >
            👁 Xem trước bài viết
          </button>
        </div>
        <span className="hidden sm:inline text-xs text-[#0b2447]/55 pr-3">
          Hỗ trợ tiêu đề phụ (##), danh sách (- / 1.) và trích dẫn (&gt;)
        </span>
      </div>

      {mode === "preview" ? (
        /* CHẾ ĐỘ XEM TRƯỚC */
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {selectedCategoryName && (
              <span className="rounded-full bg-[#e6f3fc] px-3.5 py-1 text-xs font-semibold text-[#0078d1]">
                {selectedCategoryName}
              </span>
            )}
            <span className="rounded-full bg-[#f2f6fb] px-3.5 py-1 text-xs font-medium text-[#1c3775]">
              📍 {selectedPlaceName}
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-[#1c3775] break-words">
            {title.trim() || "Tiêu đề bài viết sẽ hiển thị ở đây"}
          </h2>

          {excerpt.trim() && (
            <p className="text-base text-[#0b2447]/75 leading-relaxed break-words">
              {excerpt.trim()}
            </p>
          )}

          {thumbnail && (
            <img
              src={thumbnail}
              alt="Ảnh đại diện xem trước"
              className="max-h-[420px] w-full rounded-2xl object-cover border border-[#0b2447]/10"
            />
          )}

          <div className="border-t border-[#0b2447]/10 pt-4">
            {content.trim() ? (
              <BlogContentRenderer content={content} />
            ) : (
              <p className="text-sm italic text-[#0b2447]/50">
                Chưa có nội dung bài viết...
              </p>
            )}
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
              {images.map((url, idx) => (
                <img
                  key={url}
                  src={url}
                  alt={`Ảnh xem trước ${idx + 1}`}
                  className="aspect-[4/3] w-full rounded-xl object-cover border border-[#0b2447]/10"
                />
              ))}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#0b2447]/10 pt-5">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className="rounded-full border border-[#0b2447]/15 px-5 py-2.5 text-sm font-semibold text-[#1c3775] hover:bg-[#f2f6fb] cursor-pointer"
            >
              ← Quay lại chỉnh sửa
            </button>
            <button
              type="button"
              disabled={saving || uploading}
              onClick={() => submitAction("draft")}
              className="rounded-full border border-[#0078d1]/30 px-5 py-2.5 text-sm font-semibold text-[#0078d1] hover:bg-[#e6f3fc] disabled:opacity-50 cursor-pointer"
            >
              Lưu bản nháp
            </button>
            <button
              type="button"
              disabled={saving || uploading}
              onClick={() => submitAction("submit")}
              className="dh-btn-pill-primary px-6 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Đang gửi..." : "Gửi duyệt bài viết"}
            </button>
          </div>
        </div>
      ) : (
        /* CHẾ ĐỘ SOẠN THẢO */
        <form
          className="space-y-6 rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm sm:p-8"
          onSubmit={handleFormSubmit}
          noValidate
        >
          {/* Tiêu đề bài viết */}
          <div>
            <label
              htmlFor="blog-title"
              className="mb-2 block text-sm font-semibold text-[#1c3775]"
            >
              Tiêu đề bài viết <span className="text-red-500">*</span>
            </label>
            <input
              id="blog-title"
              className={field}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Review quán Phở Hòa Pasteur — Hương vị truyền thống hơn 50 năm"
            />
            <p className="mt-1 text-right text-xs text-[#0b2447]/50">
              {title.trim().length}/200 ký tự (tối thiểu 5)
            </p>
          </div>

          {/* Chọn địa điểm và danh mục */}
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="blog-place"
                className="mb-2 block text-sm font-semibold text-[#1c3775]"
              >
                Địa điểm được review <span className="text-red-500">*</span>
              </label>
              <select
                id="blog-place"
                className={field}
                value={placeId}
                onChange={(e) => setPlaceId(e.target.value)}
              >
                <option value="">-- Chọn địa điểm --</option>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="blog-category"
                className="mb-2 block text-sm font-semibold text-[#1c3775]"
              >
                Danh mục
              </label>
              <select
                id="blog-category"
                className={field}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">-- Theo danh mục của địa điểm --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mô tả ngắn */}
          <div>
            <label
              htmlFor="blog-excerpt"
              className="mb-2 block text-sm font-semibold text-[#1c3775]"
            >
              Mô tả ngắn (tóm tắt)
            </label>
            <textarea
              id="blog-excerpt"
              className={field}
              rows={2}
              maxLength={500}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Tóm tắt ngắn gọn ấn tượng nổi bật của bạn để hiển thị trên thẻ bài viết..."
            />
          </div>

          {/* Nội dung bài viết */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label
                htmlFor="blog-content"
                className="block text-sm font-semibold text-[#1c3775]"
              >
                Nội dung chi tiết <span className="text-red-500">*</span>
              </label>
              <span className="text-xs text-[#0b2447]/55">
                Mẹo: Dùng <code className="bg-[#f2f6fb] px-1 rounded">## Tiêu đề</code> cho các phần review
              </span>
            </div>

            <textarea
              id="blog-content"
              className={`${field} min-h-72 leading-7`}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`## Không gian & Vị trí\nChia sẻ cảm nhận về chỗ ngồi, bãi giữ xe...\n\n## Món ăn & Giá cả\n- Món đặc sắc nên thử...\n- Mức giá trung bình...\n\n## Đánh giá chung\nLời khuyên cho người mới ghé...`}
            />

            <p className="mt-1 text-right text-xs text-[#0b2447]/50">
              {content.trim().length} ký tự (tối thiểu 30)
            </p>
          </div>

          {/* Tải ảnh bài viết */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-[#1c3775]">
              Hình ảnh trải nghiệm ({images.length}/10 ảnh, tối đa 5MB/ảnh)
            </label>

            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0078d1]/30 bg-[#f2f6fb]/70 p-6 text-center transition hover:border-[#0078d1] hover:bg-[#e6f3fc]/40 cursor-pointer">
              <span className="text-2xl mb-1">📸</span>
              <span className="text-sm font-semibold text-[#1c3775]">
                {uploading ? "Đang tải ảnh lên..." : "Nhấn để chọn ảnh từ thiết bị"}
              </span>
              <span className="text-xs text-[#0b2447]/60 mt-0.5">
                Hỗ trợ JPG, PNG, WEBP, GIF
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={uploading || images.length >= 10}
                onChange={handleFiles}
                className="hidden"
              />
            </label>

            {/* Danh sách ảnh đã tải lên */}
            {images.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
                {images.map((url, i) => {
                  const isThumb = thumbnail === url;
                  return (
                    <div
                      key={url}
                      className={`relative rounded-xl border p-1.5 transition ${
                        isThumb
                          ? "border-[#0078d1] bg-[#e6f3fc]/40"
                          : "border-[#0b2447]/10 bg-white"
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Ảnh ${i + 1}`}
                        className="h-28 w-full rounded-lg object-cover"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          setImages((old) => old.filter((x) => x !== url));
                          if (thumbnail === url) {
                            setThumbnail("");
                          }
                        }}
                        className="absolute right-2.5 top-2.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-red-600 transition cursor-pointer"
                      >
                        Xóa
                      </button>

                      <button
                        type="button"
                        onClick={() => setThumbnail(url)}
                        className={`mt-1.5 w-full rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          isThumb
                            ? "bg-[#0078d1] text-white"
                            : "bg-[#f2f6fb] text-[#1c3775] hover:bg-[#e6f3fc]"
                        }`}
                      >
                        {isThumb ? "★ Ảnh đại diện" : "Đặt làm ảnh đại diện"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Thông báo */}
          {feedback && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-medium border ${
                feedback.type === "error"
                  ? "bg-red-50 border-red-200 text-red-700"
                  : feedback.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-[#e6f3fc] border-[#0078d1]/20 text-[#1c3775]"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Các nút thao tác */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#0b2447]/10 pt-5">
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="rounded-full border border-[#0b2447]/15 px-5 py-2.5 text-sm font-semibold text-[#1c3775] hover:bg-[#f2f6fb] cursor-pointer"
            >
              👁 Xem trước
            </button>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => submitAction("draft")}
                className="rounded-full border border-[#0078d1]/30 px-5 py-2.5 text-sm font-semibold text-[#0078d1] hover:bg-[#e6f3fc] disabled:opacity-50 cursor-pointer"
              >
                Lưu bản nháp
              </button>

              <button
                type="submit"
                disabled={saving || uploading}
                className="dh-btn-pill-primary px-6 py-2.5 text-sm disabled:opacity-50 cursor-pointer"
              >
                {saving ? "Đang lưu..." : "Gửi duyệt bài viết"}
              </button>
            </div>
          </div>

          <p className="text-xs leading-5 text-[#0b2447]/60">
            Bài viết gửi duyệt sẽ chuyển sang trạng thái chờ quản trị viên xét duyệt trước khi hiển thị công khai trên cộng đồng.
          </p>
        </form>
      )}
    </div>
  );
}
