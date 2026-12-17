"use client";

import Link from "next/link";
import {
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import BlogContentRenderer from "@/components/BlogContentRenderer";

type Comment = {
  id: number;
  user_id: number;
  parent_id: number | null;
  content: string;
  sentiment?: "positive" | "negative" | "neutral" | "mixed";
  created_at: string;
  updated_at?: string;
  user_name: string;
  user_avatar: string | null;
};

type CommentStats = {
  total: number;
  positive: number;
  negative: number;
  neutral: number;
  mixed: number;
};

type CommentSentiment = "positive" | "negative" | "neutral" | "mixed";

type RelatedBlog = {
  id: number;
  title: string;
  slug: string;
  thumbnail: string | null;
  like_count: number;
  view_count: number;
  created_at: string;
  published_at: string | null;
  author_name: string;
  place_name: string;
};

type Blog = {
  id: number;
  user_id: number;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  thumbnail: string | null;
  like_count: number;
  view_count: number;
  comment_count: number;
  status: string;
  created_at: string;
  published_at: string | null;
  author_name: string;
  author_avatar: string | null;
  place_id: number;
  place_name: string;
  place_address: string;
  place_image: string | null;
  place_rating: number | string | null;
  category_name: string | null;
  images: {
    id: number;
    image_url: string;
  }[];
  liked: boolean;
  is_owner: boolean;
  related: RelatedBlog[];
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  draft: { label: "Bản nháp", cls: "bg-gray-100 text-gray-700" },
  pending: { label: "Chờ duyệt", cls: "bg-amber-50 text-amber-700 border border-amber-200" },
  rejected: { label: "Bị từ chối", cls: "bg-red-50 text-red-700 border border-red-200" },
};

const SENTIMENT_BADGE: Record<string, { label: string; cls: string }> = {
  positive: { label: "Tích cực", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  negative: { label: "Tiêu cực", cls: "bg-red-50 text-red-700 border border-red-200" },
  neutral: { label: "Trung lập", cls: "bg-gray-100 text-gray-700 border border-gray-200" },
  mixed: { label: "Hỗn hợp", cls: "bg-orange-50 text-orange-700 border border-orange-200" },
};

export default function BlogDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const loadedBlogId = useRef<string | null>(null);
  const commentFormRef = useRef<HTMLFormElement | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [blog, setBlog] = useState<Blog | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentStats, setCommentStats] = useState<CommentStats>({
    total: 0,
    positive: 0,
    negative: 0,
    neutral: 0,
    mixed: 0,
  });
  const [commentTotal, setCommentTotal] = useState(0);
  const [commentPage, setCommentPage] = useState(1);
  const [commentPageSize] = useState(10);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [sentimentFilter, setSentimentFilter] = useState("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState("newest");
  const [searchInput, setSearchInput] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [user, setUser] = useState<{
    id: number;
    name: string;
    role: "USER" | "ADMIN";
  } | null>(null);

  const [content, setContent] = useState("");
  const [replyId, setReplyId] = useState<number | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingContent, setEditingContent] = useState("");

  const [loading, setLoading] = useState(true);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  const loadComments = useCallback(async (
    blogId: number,
    options?: { page?: number; search?: string; sentiment?: string; mine?: boolean; sort?: string },
  ) => {
    setCommentsLoading(true);
    const params = new URLSearchParams({
      page: String(options?.page || 1),
      limit: "10",
      sentiment: options?.sentiment || "all",
      sort: options?.sort || "newest",
    });
    if (options?.search) params.set("search", options.search);
    if (options?.mine) params.set("mine", "1");
    const r = await fetch(`/api/blogs/${blogId}/comments?${params.toString()}`);
    const d = await r.json();
    if (d.success) {
      setComments(d.data.comments);
      setCommentStats(d.data.stats);
      setCommentTotal(d.data.total);
      setCommentPage(d.data.page);
    }
    setCommentsLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchDebounced(searchInput), 350);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!blog) return;
    setCommentPage(1);
    void loadComments(blog.id, {
      page: 1,
      search: searchDebounced,
      sentiment: sentimentFilter,
      mine: mineOnly,
      sort: sortOrder,
    });
  }, [blog, searchDebounced, sentimentFilter, mineOnly, sortOrder, loadComments]);

  useEffect(() => {
    if (loadedBlogId.current === id) return;
    loadedBlogId.current = id;

    async function load() {
      try {
        const [r, me] = await Promise.all([
          fetch(`/api/blogs/${id}`),
          fetch("/api/auth/me"),
        ]);

        const d = await r.json();
        const m = await me.json();

        if (d.success) {
          setBlog(d.data);
          await loadComments(Number(d.data.id));
        } else {
          setFeedback({ type: "error", text: d.message || "Không tìm thấy bài viết." });
        }

        setUser(m?.data?.user || null);
      } catch {
        setFeedback({ type: "error", text: "Không thể tải bài viết." });
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, loadComments]);

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ type: "error", text: "Không thể sao chép liên kết." });
    }
  }

  async function toggleLike() {
    if (likeBusy || !blog) return;
    if (!user) {
      setFeedback({ type: "error", text: "Vui lòng đăng nhập để thích bài viết." });
      return;
    }

    setLikeBusy(true);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${blog.id}/like`, {
        method: "POST",
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể cập nhật lượt thích.");
      }

      setBlog((prev) =>
        prev
          ? {
              ...prev,
              liked: d.data.liked,
              like_count: d.data.like_count,
            }
          : prev
      );
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Không thể thích bài viết.",
      });
    } finally {
      setLikeBusy(false);
    }
  }

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (commentBusy || !blog) return;

    const trimmed = content.trim();
    if (trimmed.length < 2) return;

    if (!user) {
      setFeedback({ type: "error", text: "Vui lòng đăng nhập để bình luận." });
      return;
    }

    setCommentBusy(true);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${blog.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          parent_id: replyId,
        }),
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Gửi bình luận thất bại.");
      }

      setContent("");
      setReplyId(null);
      await loadComments(blog.id, {
        page: commentPage,
        search: searchDebounced,
        sentiment: sentimentFilter,
        mine: mineOnly,
        sort: sortOrder,
      });
      setFeedback({ type: "success", text: "Đã đăng bình luận của bạn." });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Gửi bình luận thất bại.",
      });
    } finally {
      setCommentBusy(false);
    }
  }

  async function saveEditedComment(commentId: number) {
    if (commentBusy || !blog) return;
    const trimmed = editingContent.trim();
    if (trimmed.length < 2) {
      setFeedback({ type: "error", text: "Bình luận phải có ít nhất 2 ký tự." });
      return;
    }

    setCommentBusy(true);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${blog.id}/comments/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể sửa bình luận.");
      }

      setEditingCommentId(null);
      setEditingContent("");
      await loadComments(blog.id, {
        page: commentPage,
        search: searchDebounced,
        sentiment: sentimentFilter,
        mine: mineOnly,
        sort: sortOrder,
      });
      setFeedback({ type: "success", text: "Đã cập nhật bình luận." });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Không thể sửa bình luận.",
      });
    } finally {
      setCommentBusy(false);
    }
  }

  async function removeComment(commentId: number) {
    if (!blog || commentBusy) return;
    if (!confirm("Bạn có chắc muốn xóa bình luận này?")) {
      return;
    }

    setCommentBusy(true);
    setFeedback(null);

    try {
      const r = await fetch(`/api/blogs/${blog.id}/comments/${commentId}`, {
        method: "DELETE",
      });
      const d = await r.json();

      if (!r.ok || !d.success) {
        throw new Error(d.message || "Không thể xóa bình luận.");
      }

      await loadComments(blog.id, {
        page: commentPage,
        search: searchDebounced,
        sentiment: sentimentFilter,
        mine: mineOnly,
        sort: sortOrder,
      });
      setFeedback({ type: "success", text: "Đã xóa bình luận." });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof Error ? e.message : "Không thể xóa bình luận.",
      });
    } finally {
      setCommentBusy(false);
    }
  }

  function startReply(parentId: number) {
    setReplyId(parentId);
    setEditingCommentId(null);
    commentFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => commentInputRef.current?.focus(), 250);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f2f6fb] py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6 animate-pulse">
          <div className="h-4 w-48 rounded bg-[#dce7f3]" />
          <div className="bg-white rounded-2xl p-6 sm:p-8 space-y-4 border border-[#0b2447]/10">
            <div className="h-6 w-28 rounded-full bg-[#dce7f3]" />
            <div className="h-9 w-3/4 rounded bg-[#dce7f3]" />
            <div className="h-4 w-full rounded bg-[#e8f0f8]" />
            <div className="h-72 w-full rounded-2xl bg-[#dce7f3]" />
          </div>
        </div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="min-h-screen bg-[#f2f6fb] py-20 px-4">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#0b2447]/10 bg-white p-8 text-center shadow-sm space-y-4">
          <div className="text-4xl">📄</div>
          <h1 className="text-xl font-bold text-[#1c3775]">
            {feedback?.text || "Không tìm thấy bài viết."}
          </h1>
          <Link
            href="/blogs"
            className="dh-btn-pill-primary px-6 py-2.5 text-sm inline-flex"
          >
            ← Quay lại danh sách Blog
          </Link>
        </div>
      </div>
    );
  }

  const roots = comments.filter((c) => !c.parent_id);
  const repliesOf = (parent: number) =>
    comments.filter((c) => c.parent_id === parent);

  const displayDate = new Date(blog.published_at || blog.created_at).toLocaleDateString(
    "vi-VN",
    { day: "2-digit", month: "2-digit", year: "numeric" }
  );

  const canEditBlog = blog.is_owner || user?.role === "ADMIN";
  const replyTarget = replyId ? comments.find((c) => c.id === replyId) : null;
  const filteredCommentPages = Math.max(1, Math.ceil(commentTotal / commentPageSize));

  function resetCommentFilters() {
    setSearchInput("");
    setSearchDebounced("");
    setSentimentFilter("all");
    setMineOnly(false);
    setSortOrder("newest");
    setCommentPage(1);
  }

  function changeCommentPage(page: number) {
    if (!blog || page < 1 || page > filteredCommentPages) return;
    setCommentPage(page);
    void loadComments(blog.id, {
      page,
      search: searchDebounced,
      sentiment: sentimentFilter,
      mine: mineOnly,
      sort: sortOrder,
    });
  }

  return (
    <div className="min-h-screen bg-[#f2f6fb] pb-16 pt-6 sm:pt-8 px-4 sm:px-6 text-[#17130e]">
      <article className="mx-auto max-w-4xl space-y-7">
        {/* BREADCRUMB & HÀNH ĐỘNG NHANH */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
        >
          <ol className="flex flex-wrap items-center gap-1.5 text-[#0b2447]/65 min-w-0">
            <li>
              <Link href="/" className="hover:text-[#0078d1] transition-colors">
                Trang chủ
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href="/blogs" className="font-medium text-[#0078d1] hover:underline">
                Blog
              </Link>
            </li>
            {blog.category_name && (
              <>
                <li aria-hidden="true">/</li>
                <li className="text-[#1c3775] font-medium truncate max-w-[160px]">
                  {blog.category_name}
                </li>
              </>
            )}
          </ol>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="rounded-full border border-[#0b2447]/15 bg-white px-4 py-1.5 text-xs font-medium text-[#1c3775] transition hover:border-[#0078d1] hover:text-[#0078d1] cursor-pointer"
            >
              {copied ? "✓ Đã sao chép link" : "🔗 Chia sẻ"}
            </button>

            {canEditBlog && (
              <Link
                href={`/blogs/edit/${blog.id}`}
                className="rounded-full border border-[#0078d1]/30 bg-white px-4 py-1.5 text-xs font-semibold text-[#0078d1] transition hover:bg-[#e6f3fc]"
              >
                ✏️ Chỉnh sửa
              </Link>
            )}
          </div>
        </nav>

        {/* CARD CHÍNH CỦA BÀI VIẾT */}
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 sm:p-8 shadow-sm space-y-7">
          {/* TIÊU ĐỀ & METADATA */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {blog.category_name && (
                <span className="rounded-full bg-[#e6f3fc] px-3.5 py-1 text-xs font-semibold text-[#0078d1]">
                  {blog.category_name}
                </span>
              )}

              <span className="rounded-full bg-[#f2f6fb] px-3.5 py-1 text-xs font-medium text-[#1c3775]">
                Review thực tế
              </span>

              {blog.status !== "published" && STATUS_BADGE[blog.status] && (
                <span
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold ${STATUS_BADGE[blog.status].cls}`}
                >
                  {STATUS_BADGE[blog.status].label}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold leading-tight text-[#1c3775] break-words [overflow-wrap:anywhere]">
              {blog.title}
            </h1>

            {blog.excerpt && (
              <p className="text-base sm:text-lg leading-relaxed text-[#0b2447]/75 break-words [overflow-wrap:anywhere]">
                {blog.excerpt}
              </p>
            )}

            {/* TÁC GIẢ, NGÀY ĐĂNG, LƯỢT XEM */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-y border-[#0b2447]/10 py-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#e6f3fc] font-bold text-[#1c3775] shrink-0">
                  {blog.author_avatar ? (
                    <img
                      src={blog.author_avatar}
                      alt={blog.author_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    blog.author_name.slice(0, 1).toUpperCase()
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1c3775] truncate">
                    {blog.author_name}
                  </p>
                  <p className="text-xs text-[#0b2447]/55">
                    Đăng ngày {displayDate}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs sm:text-sm text-[#0b2447]/65 tabular-nums">
                <span>👁 {blog.view_count} lượt xem</span>
                <span>💬 {commentStats.total} bình luận</span>
              </div>
            </div>
          </header>

          {/* ẢNH ĐẠI DIỆN BÀI VIẾT */}
          {blog.thumbnail && !thumbError && (
            <div className="overflow-hidden rounded-2xl bg-[#f2f6fb] border border-[#0b2447]/10">
              <img
                src={blog.thumbnail}
                alt={blog.title}
                onError={() => setThumbError(true)}
                className="max-h-[520px] w-full object-cover"
              />
            </div>
          )}

          {/* NỘI DUNG BÀI VIẾT */}
          <section className="min-w-0">
            <BlogContentRenderer content={blog.content} />
          </section>

          {/* BỘ SƯU TẬP HÌNH ẢNH */}
          {blog.images?.length > 0 && (
            <section className="space-y-3 pt-2">
              <h2 className="text-base font-bold text-[#1c3775]">
                Hình ảnh trải nghiệm ({blog.images.length})
              </h2>
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
                {blog.images.map((img, idx) => (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-xl border border-[#0b2447]/10 bg-[#f2f6fb] aspect-[4/3]"
                  >
                    <img
                      src={img.image_url}
                      alt={`${blog.title} - ảnh ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ĐỊA ĐIỂM ĐƯỢC REVIEW */}
          <section className="rounded-2xl border border-[#0078d1]/20 bg-[#f2f6fb] p-4 sm:p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0078d1] mb-3">
              Địa điểm được review
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <Link
                href={`/places/${blog.place_id}`}
                className="h-24 w-full sm:w-32 shrink-0 overflow-hidden rounded-xl bg-white border border-[#0b2447]/10 flex items-center justify-center"
              >
                {blog.place_image ? (
                  <img
                    src={blog.place_image}
                    alt={blog.place_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-3xl">📍</span>
                )}
              </Link>

              <div className="flex-1 min-w-0 space-y-1">
                <Link
                  href={`/places/${blog.place_id}`}
                  className="block text-lg font-bold text-[#1c3775] hover:text-[#0078d1] transition-colors truncate"
                >
                  {blog.place_name}
                </Link>

                <p className="text-xs sm:text-sm text-[#0b2447]/70 break-words">
                  📍 {blog.place_address}
                </p>

                {Number(blog.place_rating) > 0 && (
                  <p className="text-xs font-medium text-amber-600">
                    ★ {Number(blog.place_rating).toFixed(1)} / 5.0
                  </p>
                )}
              </div>

              <Link
                href={`/places/${blog.place_id}`}
                className="dh-btn-pill-primary px-5 py-2.5 text-xs sm:text-sm shrink-0 self-start sm:self-center"
              >
                Xem thông tin địa điểm →
              </Link>
            </div>
          </section>

          {/* THANH TƯƠNG TÁC THÍCH / BÌNH LUẬN */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#0b2447]/10 pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={likeBusy || blog.status !== "published"}
                onClick={toggleLike}
                aria-pressed={blog.liked}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  blog.liked
                    ? "bg-[#0078d1] text-white shadow-xs"
                    : "bg-[#f2f6fb] text-[#1c3775] border border-[#0b2447]/15 hover:border-[#0078d1] hover:text-[#0078d1]"
                }`}
              >
                <span>{blog.liked ? "♥" : "♡"}</span>
                <span>{blog.liked ? "Đã thích" : "Thích bài viết"}</span>
                <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs tabular-nums">
                  {blog.like_count}
                </span>
              </button>

              <span className="text-sm text-[#0b2447]/65">
                💬 {commentStats.total} bình luận
              </span>
            </div>

            <button
              type="button"
              onClick={handleShare}
              className="text-xs sm:text-sm font-medium text-[#0078d1] hover:underline cursor-pointer"
            >
              {copied ? "✓ Đã sao chép liên kết" : "Sao chép liên kết bài viết"}
            </button>
          </div>
        </div>

        {/* THÔNG BÁO PHẢN HỒI */}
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

        {/* ==================== KHU VỰC BÌNH LUẬN ==================== */}
        <section className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 sm:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#1c3775]">
              Bình luận ({commentStats.total})
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#0b2447]/65">
              Chia sẻ cảm nhận lịch sự và hữu ích cùng cộng đồng Food &amp; Travel.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { label: "Tổng", value: commentStats.total, cls: "bg-[#f2f6fb] text-[#1c3775] border-[#0b2447]/10" },
              { label: "Tích cực", value: commentStats.positive, cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
              { label: "Tiêu cực", value: commentStats.negative, cls: "bg-red-50 text-red-700 border-red-200" },
              { label: "Trung lập", value: commentStats.neutral, cls: "bg-gray-100 text-gray-700 border-gray-200" },
              { label: "Hỗn hợp", value: commentStats.mixed, cls: "bg-orange-50 text-orange-700 border-orange-200" },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl border px-3 py-3 text-center ${item.cls}`}>
                <p className="text-lg font-bold tabular-nums">{item.value}</p>
                <p className="text-[11px] font-medium">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-[#0b2447]/10 bg-[#f9fbfd] p-4">
            <div className="flex flex-col gap-3 lg:flex-row">
              <div className="relative flex-1">
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tìm theo nội dung hoặc tên người dùng..."
                  className="w-full rounded-xl border border-[#0b2447]/15 bg-white px-3 py-2.5 pr-10 text-sm outline-none focus:border-[#0078d1] focus:ring-2 focus:ring-[#0078d1]/20"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0b2447]/50 hover:text-red-600"
                  >
                    ×
                  </button>
                )}
              </div>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                aria-label="Sắp xếp bình luận"
                className="rounded-xl border border-[#0b2447]/15 bg-white px-3 py-2.5 text-sm text-[#1c3775]"
              >
                <option value="newest">Mới nhất</option>
                <option value="oldest">Cũ nhất</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                ["all", "Tất cả"],
                ["positive", "Tích cực"],
                ["negative", "Tiêu cực"],
                ["neutral", "Trung lập"],
                ["mixed", "Hỗn hợp"],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setSentimentFilter(value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    sentimentFilter === value
                      ? "bg-[#1c3775] text-white"
                      : "border border-[#0b2447]/15 bg-white text-[#1c3775] hover:border-[#0078d1]"
                  }`}
                >
                  {label} ({value === "all" ? commentStats.total : commentStats[value as CommentSentiment]})
                </button>
              ))}
              {user && (
                <button
                  type="button"
                  onClick={() => setMineOnly((current) => !current)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    mineOnly
                      ? "bg-[#0078d1] text-white"
                      : "border border-[#0b2447]/15 bg-white text-[#1c3775]"
                  }`}
                >
                  Bình luận của tôi
                </button>
              )}
              <button
                type="button"
                onClick={resetCommentFilters}
                className="ml-auto rounded-full border border-[#0b2447]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1c3775] hover:border-[#0078d1]"
              >
                Đặt lại bộ lọc
              </button>
            </div>
            <p className="text-xs text-[#0b2447]/55">
              Đang hiển thị {commentTotal} kết quả sau khi áp dụng bộ lọc.
            </p>
          </div>

          {/* FORM BÌNH LUẬN */}
          <form
            ref={commentFormRef}
            onSubmit={submitComment}
            className="space-y-3 rounded-2xl border border-[#0b2447]/10 bg-[#f2f6fb] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="blog-comment-input"
                className="text-sm font-semibold text-[#1c3775]"
              >
                {replyTarget
                  ? `Đang trả lời ${replyTarget.user_name}`
                  : "Viết bình luận"}
              </label>

              {replyId && (
                <button
                  type="button"
                  onClick={() => setReplyId(null)}
                  className="text-xs font-medium text-[#0078d1] hover:underline cursor-pointer"
                >
                  Hủy trả lời
                </button>
              )}
            </div>

            {user ? (
              <>
                <textarea
                  id="blog-comment-input"
                  ref={commentInputRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Bạn nghĩ gì về món ăn, không gian và dịch vụ tại đây?"
                  className="w-full rounded-xl border border-[#0b2447]/15 bg-white p-3 text-sm text-[#17130e] outline-none focus:border-[#0078d1] focus:ring-2 focus:ring-[#0078d1]/20"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#0b2447]/50">
                    {content.length}/2000 ký tự
                  </span>
                  <button
                    type="submit"
                    disabled={commentBusy || content.trim().length < 2}
                    className="dh-btn-pill-primary px-5 py-2 text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {commentBusy ? "Đang gửi..." : "Gửi bình luận"}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-2 text-sm text-[#0b2447]/75">
                <p>Đăng nhập để bình luận và thảo luận cùng cộng đồng.</p>
                <Link
                  href="/login"
                  className="dh-btn-pill-primary px-5 py-2 text-xs self-start sm:self-auto"
                >
                  Đăng nhập ngay
                </Link>
              </div>
            )}
          </form>

          {/* DANH SÁCH BÌNH LUẬN */}
          <div className="space-y-5">
            {commentsLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-24 rounded-2xl bg-[#eef3f8]" />
                ))}
              </div>
            ) : roots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#0b2447]/15 py-10 text-center text-sm text-[#0b2447]/60">
                {commentStats.total === 0
                  ? "Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận!"
                  : "Không tìm thấy bình luận phù hợp với bộ lọc hiện tại."}
              </div>
            ) : (
              roots.map((c) => {
                const isCommentOwner = user?.id === c.user_id;
                const canDelete = isCommentOwner || user?.role === "ADMIN";
                const isEdited =
                  c.updated_at &&
                  new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 2000;

                return (
                  <div key={c.id} className="space-y-3">
                    {/* BÌNH LUẬN GỐC */}
                    <div className="rounded-2xl border border-[#0b2447]/10 bg-[#f9fbfd] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-full bg-[#e6f3fc] text-[#1c3775] font-semibold flex items-center justify-center overflow-hidden shrink-0 text-xs">
                            {c.user_avatar ? (
                              <img
                                src={c.user_avatar}
                                alt={c.user_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              c.user_name.slice(0, 1).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1c3775] truncate">
                              {c.user_name}
                            </p>
                            <time className="text-[11px] text-[#0b2447]/50">
                              {new Date(c.created_at).toLocaleString("vi-VN")}
                              {isEdited ? " (đã chỉnh sửa)" : ""}
                            </time>
                          </div>
                          {c.sentiment && SENTIMENT_BADGE[c.sentiment] && (
                            <span className={`ml-auto rounded-full px-2.5 py-1 text-[10px] font-bold ${SENTIMENT_BADGE[c.sentiment].cls}`}>
                              {SENTIMENT_BADGE[c.sentiment].label}
                            </span>
                          )}
                        </div>
                      </div>

                      {editingCommentId === c.id ? (
                        <div className="mt-3 space-y-2">
                          <textarea
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            rows={2}
                            maxLength={2000}
                            className="w-full rounded-xl border border-[#0078d1] bg-white p-2.5 text-sm outline-none"
                          />
                          <div className="flex gap-2 justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingContent("");
                              }}
                              className="rounded-full border border-[#0b2447]/15 px-3 py-1 text-xs font-medium text-[#1c3775] cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="button"
                              disabled={commentBusy}
                              onClick={() => saveEditedComment(c.id)}
                              className="rounded-full bg-[#0078d1] px-4 py-1 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                            >
                              Lưu
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-2.5 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-6 text-[#17130e]/90">
                          {c.content}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
                        {user && (
                          <button
                            type="button"
                            onClick={() => startReply(c.id)}
                            className="font-semibold text-[#0078d1] hover:underline cursor-pointer"
                          >
                            Trả lời
                          </button>
                        )}

                        {isCommentOwner && editingCommentId !== c.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(c.id);
                              setEditingContent(c.content);
                            }}
                            className="font-semibold text-[#1c3775] hover:underline cursor-pointer"
                          >
                            Sửa
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            disabled={commentBusy}
                            onClick={() => removeComment(c.id)}
                            className="font-semibold text-red-600 hover:underline cursor-pointer disabled:opacity-50"
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    </div>

                    {/* BÌNH LUẬN TRẢ LỜI */}
                    {repliesOf(c.id).map((reply) => {
                      const isReplyOwner = user?.id === reply.user_id;
                      const canDeleteReply = isReplyOwner || user?.role === "ADMIN";
                      const isReplyEdited =
                        reply.updated_at &&
                        new Date(reply.updated_at).getTime() -
                          new Date(reply.created_at).getTime() >
                          2000;

                      return (
                        <div
                          key={reply.id}
                          className="ml-5 sm:ml-10 rounded-2xl border border-[#0078d1]/15 bg-white p-4"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-7 w-7 rounded-full bg-[#e6f3fc] text-[#1c3775] font-semibold flex items-center justify-center overflow-hidden shrink-0 text-[11px]">
                              {reply.user_avatar ? (
                                <img
                                  src={reply.user_avatar}
                                  alt={reply.user_name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                reply.user_name.slice(0, 1).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#1c3775] truncate">
                                {reply.user_name}
                              </p>
                              <time className="text-[11px] text-[#0b2447]/50">
                                {new Date(reply.created_at).toLocaleString("vi-VN")}
                                {isReplyEdited ? " (đã chỉnh sửa)" : ""}
                              </time>
                            </div>
                            {reply.sentiment && SENTIMENT_BADGE[reply.sentiment] && (
                              <span className={`ml-auto rounded-full px-2.5 py-1 text-[10px] font-bold ${SENTIMENT_BADGE[reply.sentiment].cls}`}>
                                {SENTIMENT_BADGE[reply.sentiment].label}
                              </span>
                            )}
                          </div>

                          {editingCommentId === reply.id ? (
                            <div className="mt-3 space-y-2">
                              <textarea
                                value={editingContent}
                                onChange={(e) => setEditingContent(e.target.value)}
                                rows={2}
                                maxLength={2000}
                                className="w-full rounded-xl border border-[#0078d1] bg-white p-2.5 text-sm outline-none"
                              />
                              <div className="flex gap-2 justify-end">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(null);
                                    setEditingContent("");
                                  }}
                                  className="rounded-full border border-[#0b2447]/15 px-3 py-1 text-xs font-medium text-[#1c3775] cursor-pointer"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="button"
                                  disabled={commentBusy}
                                  onClick={() => saveEditedComment(reply.id)}
                                  className="rounded-full bg-[#0078d1] px-4 py-1 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                                >
                                  Lưu
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm leading-6 text-[#17130e]/90">
                              {reply.content}
                            </p>
                          )}

                          {(isReplyOwner || canDeleteReply) && (
                            <div className="mt-2.5 flex gap-4 text-xs">
                              {isReplyOwner && editingCommentId !== reply.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCommentId(reply.id);
                                    setEditingContent(reply.content);
                                  }}
                                  className="font-semibold text-[#1c3775] hover:underline cursor-pointer"
                                >
                                  Sửa
                                </button>
                              )}
                              {canDeleteReply && (
                                <button
                                  type="button"
                                  disabled={commentBusy}
                                  onClick={() => removeComment(reply.id)}
                                  className="font-semibold text-red-600 hover:underline cursor-pointer disabled:opacity-50"
                                >
                                  Xóa
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
            {!commentsLoading && filteredCommentPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={commentPage <= 1}
                  onClick={() => changeCommentPage(commentPage - 1)}
                  className="rounded-full border border-[#0b2447]/15 px-3 py-1.5 text-xs font-semibold text-[#1c3775] disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="text-xs text-[#0b2447]/60">
                  Trang {commentPage}/{filteredCommentPages}
                </span>
                <button
                  type="button"
                  disabled={commentPage >= filteredCommentPages}
                  onClick={() => changeCommentPage(commentPage + 1)}
                  className="rounded-full border border-[#0b2447]/15 px-3 py-1.5 text-xs font-semibold text-[#1c3775] disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ==================== BÀI VIẾT LIÊN QUAN ==================== */}
        {blog.related?.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#1c3775]">
              Bài viết liên quan
            </h2>

            <div className="grid gap-5 grid-cols-1 sm:grid-cols-3">
              {blog.related.map((r) => (
                <Link
                  key={r.id}
                  href={`/blogs/${r.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#0b2447]/10 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#0078d1] hover:shadow-md"
                >
                  <div className="aspect-video w-full bg-[#e8f1fa] overflow-hidden">
                    {r.thumbnail ? (
                      <img
                        src={r.thumbnail}
                        alt={r.title}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-3xl">
                        🍜
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col flex-1 justify-between gap-2">
                    <h3 className="font-semibold text-sm text-[#1c3775] group-hover:text-[#0078d1] line-clamp-2 leading-snug">
                      {r.title}
                    </h3>
                    <div className="text-[11px] text-[#0b2447]/60 flex items-center justify-between pt-2 border-t border-[#0b2447]/10">
                      <span className="truncate max-w-[60%]">📍 {r.place_name}</span>
                      <span className="tabular-nums shrink-0">
                        ♡ {r.like_count} · 👁 {r.view_count}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
