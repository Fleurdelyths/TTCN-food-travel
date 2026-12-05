import { NextResponse } from "next/server";
import type { ResultSetHeader } from "mysql2";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json(
        { success: false, message: "ID người dùng không hợp lệ." },
        { status: 400 },
      );
    }

    if (targetId === admin.id) {
      return NextResponse.json(
        { success: false, message: "Không thể tự xóa tài khoản quản trị đang đăng nhập." },
        { status: 400 },
      );
    }

    const [result] = await pool.execute<ResultSetHeader>(
      "DELETE FROM users WHERE id = ?",
      [targetId],
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy người dùng." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Đã xóa tài khoản thành công.",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json(
      { success: false, message: "Không thể xóa người dùng." },
      { status: 500 },
    );
  }
}
