"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { BlogCategory, BlogListItem } from "@/lib/blogs";

interface BlogsClientProps {
  initialBlogs: BlogListItem[];
  initialCategories: BlogCategory[];
  initialTotal: number;
  initialTotalPages: number;
  initialSearch: string;
  initialCategory: string;
  initialPage: number;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: (number | "...")[] = [1];
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (current < total - 2) pages.push("...");
  pages.push(total);
  return pages;
}

export default function BlogsClient({
  initialBlogs,
  initialCategories,
  initialTotal,
  initialTotalPages,
  initialSearch,
  initialCategory,
  initialPage,
}: BlogsClientProps) {
  const [blogs, setBlogs] = useState<BlogListItem[]>(initialBlogs);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(Math.max(1, initialTotalPages));

  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [page, setPage] = useState(initialPage);

  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState("");
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [retrySeed, setRetrySeed] = useState(0);

  const lastFetchedKey = useRef(
    `${initialSearch}|${initialCategory}|${initialPage}|0`
  );
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce từ khóa tìm kiếm (350ms) để không tải lại trang khi đang nhập
  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) {
      return;
    }

    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 350);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [search, debouncedSearch]);

  // Đồng bộ URL và tải danh sách bài viết khi bộ lọc/trang thay đổi
  useEffect(() => {
    const currentKey = `${debouncedSearch}|${category}|${page}|${retrySeed}`;
    if (currentKey === lastFetchedKey.current) {
      return;
    }

    const urlParams = new URLSearchParams();
    if (debouncedSearch) urlParams.set("search", debouncedSearch);
    if (category) urlParams.set("category_id", category);
    if (page > 1) urlParams.set("page", String(page));

    const queryStr = urlParams.toString();
    window.history.replaceState(
      null,
      "",
      queryStr ? `/blogs?${queryStr}` : "/blogs"
    );

    const controller = new AbortController();

    async function loadBlogs() {
      setIsFetching(true);
      setError("");

      try {
        const apiParams = new URLSearchParams({
          page: String(page),
          limit: "9",
        });
        if (debouncedSearch) apiParams.set("search", debouncedSearch);
        if (category) apiParams.set("category_id", category);

        const res = await fetch(`/api/blogs?${apiParams.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.message || "Không thể tải bài viết.");
        }

        lastFetchedKey.current = currentKey;
        setBlogs(data.data);
        setTotal(Number(data.pagination?.total || 0));
        setTotalPages(Math.max(1, Number(data.pagination?.totalPages || 1)));
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Không thể tải bài viết."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsFetching(false);
        }
      }
    }

    loadBlogs();

    return () => {
      controller.abort();
    };
  }, [page, debouncedSearch, category, retrySeed]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setPage(1);
    setDebouncedSearch(search.trim());
  }

  function handleClearSearch() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function handleCategoryChange(categoryId: string) {
    setCategory(categoryId);
    setPage(1);
  }

  function clearFilters() {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setSearch("");
    setDebouncedSearch("");
    setCategory("");
    setPage(1);
  }

  const activeCategoryName =
    initialCategories.find((c) => String(c.id) === category)?.name || "";

  return (
    <div className="min-h-screen w-full pb-16 bg-[#f2f6fb] text-[#17130e]">
      {/* BANNER GIỚI THIỆU BLOG FOOD & TRAVEL */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#89d3ec] via-[#a6dff2] to-[#d9f1fa] text-[#1c3775] py-12 sm:py-14 px-4 sm:px-6 border-b border-[#0b2447]/10">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/30 blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-[#0078d1]/10 blur-2xl"
          aria-hidden="true"
        />

        <div className="relative max-w-[1150px] mx-auto flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3 max-w-2xl">
            <p className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1c3775]">
              <span className="inline-block h-[1.5px] w-6 bg-[#1c3775]" />
              Cộng đồng Review Ẩm Thực &amp; Du Lịch
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1c3775] leading-tight">
              Blog Review Thực Tế Food &amp; Travel
            </h1>
            <p className="text-[#1c3775]/85 text-sm sm:text-base leading-relaxed">
              Khám phá đánh giá chân thực về quán ăn ngon, không gian cà phê, món đặc sản và kinh nghiệm du lịch từ cộng đồng trải nghiệm thực tế.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium text-[#1c3775]/80">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 backdrop-blur-xs">
                ✨ Review kiểm duyệt chất lượng
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 backdrop-blur-xs">
                📍 Gắn địa điểm thực tế
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 backdrop-blur-xs">
                💬 Thảo luận cùng cộng đồng
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/my-blogs"
              className="dh-btn-pill-white px-5 py-3 text-sm"
            >
              Bài viết của tôi
            </Link>
            <Link
              href="/blogs/create"
              className="dh-btn-pill-primary px-6 py-3 text-sm"
            >
              ✍️ Viết bài đánh giá
            </Link>
          </div>
        </div>
      </section>

      {/* NỘI DUNG CHÍNH */}
      <div className="max-w-[1150px] mx-auto px-4 sm:px-6 pt-8 space-y-7">
        {/* THANH TÌM KIẾM VÀ BỘ LỌC DANH MỤC */}
        <section className="bg-white rounded-2xl shadow-sm p-5 sm:p-6 border border-[#0b2447]/10 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#1c3775]">
                Bài Viết Cộng Đồng{" "}
                <span className="text-[#0078d1] font-semibold">({total})</span>
              </h2>
              <p className="text-[#0b2447]/65 text-xs sm:text-sm mt-0.5">
                Tìm kiếm nhiều từ khóa theo tiêu đề, nội dung, tên địa điểm, danh mục hoặc tác giả
              </p>
            </div>

            <form
              onSubmit={handleSearch}
              className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto"
            >
              <div className="relative flex-1 md:w-80">
                <span
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#0078d1] pointer-events-none"
                  aria-hidden="true"
                >
                  🔍
                </span>

                <input
                  type="text"
                  aria-label="Tìm kiếm bài viết blog"
                  placeholder="VD: bún bò, cà phê quận 1..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 bg-[#f2f6fb] border border-[#0b2447]/15 rounded-full focus:outline-none focus:ring-2 focus:ring-[#0078d1] text-[#17130e] placeholder-[#0b2447]/45 text-sm transition"
                />

                {search && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0b2447]/50 hover:text-[#1c3775] transition-colors text-xs p-1"
                    title="Xóa từ khóa"
                    aria-label="Xóa từ khóa"
                  >
                    ✕
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="dh-btn-pill-primary px-6 py-2.5 text-sm shrink-0"
              >
                Tìm kiếm
              </button>
            </form>
          </div>

          {/* BỘ LỌC THEO DANH MỤC (DỮ LIỆU TỪ DATABASE) */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#0b2447]/10">
            <button
              type="button"
              onClick={() => handleCategoryChange("")}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !category
                  ? "bg-[#0078d1] text-white shadow-xs"
                  : "bg-[#f2f6fb] text-[#1c3775] border border-[#0b2447]/12 hover:border-[#0078d1] hover:text-[#0078d1]"
              }`}
            >
              Tất cả
            </button>

            {initialCategories.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => handleCategoryChange(String(c.id))}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  category === String(c.id)
                    ? "bg-[#0078d1] text-white shadow-xs"
                    : "bg-[#f2f6fb] text-[#1c3775] border border-[#0b2447]/12 hover:border-[#0078d1] hover:text-[#0078d1]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {(debouncedSearch || activeCategoryName) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#0b2447]/70">
              <div className="flex flex-wrap items-center gap-2">
                <span>Đang lọc:</span>
                {activeCategoryName && (
                  <span className="rounded-full bg-[#e6f3fc] px-3 py-1 font-medium text-[#0078d1]">
                    Danh mục: {activeCategoryName}
                  </span>
                )}
                {debouncedSearch && (
                  <span className="rounded-full bg-[#e6f3fc] px-3 py-1 font-medium text-[#0078d1]">
                    Từ khóa: &ldquo;{debouncedSearch}&rdquo;
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-[#0078d1] hover:underline cursor-pointer"
              >
                Xóa tất cả bộ lọc
              </button>
            </div>
          )}
        </section>

        {/* SKELETON LOADING */}
        {isFetching && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-live="polite">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#0b2447]/10 overflow-hidden shadow-xs animate-pulse"
              >
                <div className="aspect-video w-full bg-[#e4edf6]" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-3/4 rounded bg-[#e4edf6]" />
                  <div className="h-3 w-full rounded bg-[#eef4fa]" />
                  <div className="h-3 w-2/3 rounded bg-[#eef4fa]" />
                  <div className="pt-3 border-t border-[#0b2447]/10 flex justify-between">
                    <div className="h-4 w-24 rounded bg-[#e4edf6]" />
                    <div className="h-4 w-20 rounded bg-[#e4edf6]" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* THÔNG BÁO LỖI */}
        {error && !isFetching && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="font-semibold">Không thể tải danh sách bài viết</p>
              <p className="mt-1 text-sm text-red-600">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setRetrySeed((s) => s + 1)}
              className="rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition cursor-pointer self-start sm:self-auto"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* KHÔNG TÌM THẤY BÀI VIẾT */}
        {!error && !isFetching && blogs.length === 0 && (
          <div className="text-center py-16 px-4 bg-white rounded-2xl border border-[#0b2447]/10 shadow-sm space-y-3">
            <div className="text-4xl">🔎</div>
            <p className="text-[#1c3775] font-semibold text-base">
              Chưa tìm thấy bài viết phù hợp
            </p>
            <p className="text-[#0b2447]/65 text-sm max-w-md mx-auto">
              Hãy thử từ khóa khác, chọn danh mục khác hoặc trở thành người đầu tiên chia sẻ trải nghiệm về địa điểm này.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {(debouncedSearch || category) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="dh-btn-pill-white border border-[#0b2447]/15 px-5 py-2 text-xs cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
              <Link
                href="/blogs/create"
                className="dh-btn-pill-primary px-5 py-2 text-xs"
              >
                + Viết bài đánh giá
              </Link>
            </div>
          </div>
        )}

        {/* DANH SÁCH BÀI VIẾT */}
        {!error && !isFetching && blogs.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {blogs.map((b) => {
                const displayDate = formatDate(b.published_at || b.created_at);
                const showThumb = Boolean(b.thumbnail && !failedImages[b.id]);

                return (
                  <Link
                    key={b.id}
                    href={`/blogs/${b.slug}`}
                    className="group flex flex-col bg-white rounded-2xl border border-[#0b2447]/10 shadow-sm overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-[#0078d1] hover:shadow-md"
                  >
                    {/* ẢNH ĐẠI DIỆN BÀI VIẾT */}
                    <div className="aspect-video w-full bg-[#e8f1fa] overflow-hidden relative shrink-0">
                      {showThumb ? (
                        <img
                          src={b.thumbnail!}
                          alt={b.title}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [b.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-5xl bg-gradient-to-br from-[#e8f4fc] to-[#d5ecfa]">
                          🍜
                        </div>
                      )}

                      {b.category_name && (
                        <span className="absolute top-3 left-3 bg-[#0078d1] text-white text-[11px] font-medium px-3 py-1 rounded-full shadow-xs">
                          {b.category_name}
                        </span>
                      )}

                      <span className="absolute bottom-2.5 left-3 text-white text-[11px] font-medium bg-[#1c3775]/90 backdrop-blur-xs px-2.5 py-1 rounded-full max-w-[85%] truncate">
                        📍 {b.place_name}
                      </span>
                    </div>

                    {/* THÔNG TIN BÀI VIẾT */}
                    <div className="p-4 sm:p-5 flex flex-col flex-grow justify-between gap-3.5 bg-white">
                      <div className="space-y-2">
                        <h3 className="font-semibold text-base text-[#1c3775] group-hover:text-[#0078d1] transition-colors line-clamp-2 leading-snug">
                          {b.title}
                        </h3>

                        <p className="text-[#0b2447]/65 text-xs leading-relaxed line-clamp-2 min-h-[2.4rem]">
                          {b.excerpt || "Xem chi tiết trải nghiệm và đánh giá thực tế."}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#0b2447]/10 text-xs text-[#0b2447]/65">
                        {/* TÁC GIẢ + NGÀY ĐĂNG */}
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="h-7 w-7 rounded-full bg-[#e6f3fc] text-[#1c3775] font-semibold flex items-center justify-center overflow-hidden shrink-0 text-[11px]">
                            {b.author_avatar ? (
                              <img
                                src={b.author_avatar}
                                alt={b.author_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              b.author_name.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#1c3775] leading-tight">
                              {b.author_name}
                            </p>
                            {displayDate && (
                              <p className="text-[11px] text-[#0b2447]/50 leading-tight">
                                {displayDate}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* LƯỢT TƯƠNG TÁC */}
                        <div className="flex items-center gap-2.5 tabular-nums shrink-0 text-[11.5px]">
                          <span title="Lượt thích">♡ {b.like_count}</span>
                          <span title="Lượt xem">👁 {b.view_count}</span>
                          <span title="Bình luận">💬 {b.comment_count}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* PHÂN TRANG */}
            {totalPages > 1 && (
              <nav
                aria-label="Phân trang bài viết"
                className="flex flex-wrap items-center justify-center gap-2 pt-3"
              >
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-full border border-[#0b2447]/15 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#1c3775] transition-colors hover:border-[#0078d1] hover:text-[#0078d1] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  ← Trước
                </button>

                {getPageNumbers(page, totalPages).map((item, idx) =>
                  item === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="px-2 text-sm text-[#0b2447]/50"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      disabled={isFetching}
                      onClick={() => setPage(item)}
                      aria-current={page === item ? "page" : undefined}
                      className={`h-9 min-w-9 rounded-full px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        page === item
                          ? "bg-[#0078d1] text-white shadow-xs"
                          : "border border-[#0b2447]/15 bg-white text-[#1c3775] hover:border-[#0078d1] hover:text-[#0078d1]"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-full border border-[#0b2447]/15 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#1c3775] transition-colors hover:border-[#0078d1] hover:text-[#0078d1] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Sau →
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
