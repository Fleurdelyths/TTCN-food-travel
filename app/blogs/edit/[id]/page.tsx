import Link from "next/link";
import { redirect } from "next/navigation";
import BlogEditor from "@/components/BlogEditor";
import { getCurrentUser } from "@/lib/auth";

export default async function EditBlogPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;

  return (
    <div className="min-h-screen bg-[#f2f6fb] py-8 px-4 sm:px-6 text-[#17130e]">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <Link
              href="/my-blogs"
              className="text-sm font-semibold text-[#0078d1] hover:underline"
            >
              ← Quay lại Bài viết của tôi
            </Link>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#1c3775]">
              Chỉnh sửa bài viết
            </h1>
            <p className="mt-1 text-sm text-[#0b2447]/65">
              Cập nhật nội dung, hình ảnh hoặc thông tin địa điểm cho bài review của bạn.
            </p>
          </div>
        </div>

        <BlogEditor blogId={id} />
      </div>
    </div>
  );
}
