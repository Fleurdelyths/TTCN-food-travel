import Link from "next/link";
import { redirect } from "next/navigation";
import BlogEditor from "@/components/BlogEditor";
import { getCurrentUser } from "@/lib/auth";

export default async function CreateBlogPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-[#f2f6fb] py-8 px-4 sm:px-6 text-[#17130e]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <Link
              href="/blogs"
              className="text-sm font-semibold text-[#0078d1] hover:underline"
            >
              ← Quay lại danh sách Blog
            </Link>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1c3775]">
              Viết bài review trải nghiệm
            </h1>
            <p className="mt-1 text-sm text-[#0b2447]/65">
              Chia sẻ đánh giá chân thực về món ăn, không gian và địa điểm bạn đã ghé thăm.
            </p>
          </div>
          <Link
            href="/my-blogs"
            className="dh-btn-pill-white border border-[#0b2447]/15 px-4 py-2 text-xs self-start sm:self-auto"
          >
            Bài viết của tôi
          </Link>
        </div>

        <BlogEditor />
      </div>
    </div>
  );
}
