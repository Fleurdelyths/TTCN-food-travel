"use client";

import { useMemo, useState } from "react";

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  created_at: string;
}

export default function AdminUsersClient({
  initialUsers,
  currentAdminId,
}: {
  initialUsers: AdminUserItem[];
  currentAdminId: number;
}) {
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [roleFilter, setRoleFilter] = useState<"ALL" | "ADMIN" | "USER">("ALL");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const filteredUsers = useMemo(() => {
    const list =
      roleFilter === "ALL"
        ? users
        : users.filter((u) => u.role === roleFilter);
    return [...list].sort((a, b) => a.id - b.id);
  }, [users, roleFilter]);

  const handleDelete = async (user: AdminUserItem) => {
    if (user.id === currentAdminId || deletingId !== null) return;
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa tài khoản "${user.name}" (${user.email})?`,
      )
    ) {
      return;
    }

    setDeletingId(user.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || "Không thể xóa tài khoản.");
        return;
      }
      setUsers((prev) => prev.filter((item) => item.id !== user.id));
    } catch {
      setError("Lỗi kết nối máy chủ khi xóa tài khoản.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#1c3775]">
          Danh sách tài khoản ({filteredUsers.length})
        </h2>

        <div className="flex items-center gap-2">
          {(
            [
              { id: "ALL", label: "Tất cả" },
              { id: "ADMIN", label: "Quản trị viên" },
              { id: "USER", label: "Người dùng" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                roleFilter === tab.id
                  ? "bg-[#1c3775] text-white"
                  : "bg-[#f2f6fb] text-[#1c3775] hover:bg-[#e4ecf7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl bg-rose-50 px-4 py-2 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[#0b2447]/10 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#f2f6fb] text-[#1c3775]">
            <tr>
              <th className="px-4 py-3 font-semibold">STT</th>
              <th className="px-4 py-3 font-semibold">Họ tên</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Vai trò</th>
              <th className="px-4 py-3 font-semibold">Ngày tạo</th>
              <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#0b2447]/10">
            {filteredUsers.map((item, index) => (
              <tr key={item.id} className="hover:bg-[#f2f6fb]/50">
                <td className="px-4 py-3 font-medium">{index + 1}</td>
                <td className="px-4 py-3 font-medium text-[#1c3775]">
                  {item.name}
                </td>
                <td className="px-4 py-3">{item.email}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.role === "ADMIN"
                        ? "bg-[#0078d1]/10 text-[#0078d1]"
                        : "bg-[#f2f6fb] text-[#1c3775]"
                    }`}
                  >
                    {item.role === "ADMIN" ? "Quản trị viên" : "Người dùng"}
                  </span>
                </td>
                <td className="px-4 py-3 text-[#0b2447]/65">
                  {new Date(item.created_at).toLocaleString("vi-VN")}
                </td>
                <td className="px-4 py-3 text-right">
                  {item.id === currentAdminId ? (
                    <span className="text-xs text-[#0b2447]/45">Đang dùng</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      disabled={deletingId === item.id}
                      className="rounded-lg bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                    >
                      {deletingId === item.id ? "Đang xóa..." : "Xóa"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredUsers.length === 0 && (
          <p className="p-6 text-center text-[#0b2447]/55">
            Không có tài khoản phù hợp.
          </p>
        )}
      </div>
    </div>
  );
}
