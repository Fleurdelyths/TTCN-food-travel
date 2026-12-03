import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { pool } from "@/lib/db";

type UserRow = RowDataPacket & {
  id: number;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  created_at: string | Date;
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");

  const [rows] = await pool.execute<UserRow[]>(
    "SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC",
  );

  return (
    <section className="mx-auto max-w-[1150px] px-4 py-10 sm:px-6 space-y-6">
      <div>
        <p className="dh-eyebrow">Quản trị hệ thống</p>
        <h1 className="mt-2 text-2xl font-semibold text-[#1c3775]">Quản trị người dùng</h1>
        <p className="mt-1 text-sm font-light text-[#0b2447]/65">Xin chào quản trị viên {user.name}. Danh sách tài khoản trong hệ thống.</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-[#0b2447]/10 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#f2f6fb] text-[#1c3775]"><tr><th className="px-4 py-3 font-semibold">ID</th><th className="px-4 py-3 font-semibold">Họ tên</th><th className="px-4 py-3 font-semibold">Email</th><th className="px-4 py-3 font-semibold">Vai trò</th><th className="px-4 py-3 font-semibold">Ngày tạo</th></tr></thead>
          <tbody className="divide-y divide-[#0b2447]/10">
            {rows.map((item) => <tr key={item.id} className="hover:bg-[#f2f6fb]/50"><td className="px-4 py-3">{item.id}</td><td className="px-4 py-3 font-medium text-[#1c3775]">{item.name}</td><td className="px-4 py-3">{item.email}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${item.role === "ADMIN" ? "bg-[#0078d1]/10 text-[#0078d1]" : "bg-[#f2f6fb] text-[#1c3775]"}`}>{item.role === "ADMIN" ? "Quản trị viên" : "Người dùng"}</span></td><td className="px-4 py-3 text-[#0b2447]/65">{new Date(item.created_at).toLocaleString("vi-VN")}</td></tr>)}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-center text-[#0b2447]/55">Chưa có tài khoản.</p>}
      </div>
    </section>
  );
}
