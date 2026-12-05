
import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

// Lấy danh sách bài viết dành cho quản trị viên
export async function GET(request: Request) {
  try {
    const admin = await requireAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Không có quyền quản trị.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "all";
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
    const limit = Math.min(30, Math.max(1, Number(searchParams.get("limit") || 10) || 10));
    const offset = (page - 1) * limit;

    const valid = ["all", "draft", "pending", "published", "rejected"];
    const activeStatus = valid.includes(status) ? status : "all";

    const where: string[] = [];
    const params: (string | number)[] = [];

    if (activeStatus !== "all") {
      where.push("b.status = ?");
      params.push(activeStatus);
    }

    if (search) {
      const escaped = `%${search.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
      where.push("(b.title LIKE ? OR u.name LIKE ? OR p.name LIKE ?)");
      params.push(escaped, escaped, escaped);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const countSql = `
      SELECT COUNT(*) AS total
      FROM blogs b
      JOIN users u ON u.id = b.user_id
      JOIN places p ON p.id = b.place_id
      ${whereSql}
    `;

    const dataSql = `
      SELECT
        b.id,
        b.title,
        b.slug,
        b.status,
        b.created_at,
        b.updated_at,
        b.published_at,
        b.like_count,
        b.view_count,
        u.name AS author_name,
        p.name AS place_name,
        c.name AS category_name
      FROM blogs b
      JOIN users u ON u.id = b.user_id
      JOIN places p ON p.id = b.place_id
      LEFT JOIN categories c ON c.id = COALESCE(b.category_id, p.category_id)
      ${whereSql}
      ORDER BY
        CASE WHEN b.status = 'pending' THEN 0 ELSE 1 END,
        b.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const statusCountsSql = `
      SELECT status, COUNT(*) AS cnt
      FROM blogs
      GROUP BY status
    `;

    const [[countRows], [rows], [statusRows]] = await Promise.all([
      pool.execute<RowDataPacket[]>(countSql, params),
      pool.query<RowDataPacket[]>(dataSql, [...params, limit, offset]),
      pool.query<RowDataPacket[]>(statusCountsSql),
    ]);

    const total = Number(countRows[0]?.total || 0);
    const counts: Record<string, number> = {
      all: 0,
      pending: 0,
      published: 0,
      rejected: 0,
      draft: 0,
    };
    for (const row of statusRows) {
      const st = String(row.status);
      const cnt = Number(row.cnt || 0);
      if (st in counts) counts[st] = cnt;
      counts.all += cnt;
    }

    return NextResponse.json({
      success: true,
      data: rows,
      counts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Admin blogs:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Không thể tải danh sách quản trị.",
      },
      { status: 500 }
    );
  }
}

// Cập nhật trạng thái bài viết
export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin();

    if (!admin) {
      return NextResponse.json(
        {
          success: false,
          message: "Không có quyền quản trị.",
        },
        { status: 403 }
      );
    }

    // Lấy dữ liệu gửi lên từ client
    const body = await request.json();

    const id = Number(body.id);
    const status = String(body.status || "");

    // Kiểm tra dữ liệu đầu vào
    if (
      !Number.isInteger(id) ||
      !["published", "rejected", "pending", "draft"].includes(status)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Dữ liệu không hợp lệ.",
        },
        { status: 400 }
      );
    }

    // Cập nhật trạng thái bài viết trong database
    const [result] = await pool.execute<ResultSetHeader>(
      "UPDATE blogs SET status=?,published_at=IF(?='published',COALESCE(published_at,NOW()),NULL) WHERE id=?",
      [status, status, id]
    );

    // Kiểm tra bài viết có tồn tại hay không
    if (!result.affectedRows) {
      return NextResponse.json(
        {
          success: false,
          message: "Không tìm thấy bài viết.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật trạng thái bài viết.",
    });
  } catch (error) {
    console.error("Moderate blog:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Không thể cập nhật trạng thái.",
      },
      { status: 500 }
    );
  }
}
