import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

async function ensurePlaceCommentsTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS place_comments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      place_id INT NOT NULL,
      user_id INT NOT NULL,
      rating TINYINT NOT NULL DEFAULT 5,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_place_created (place_id, created_at)
    )
  `);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await ensurePlaceCommentsTable();
    const { id } = await context.params;

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT c.id, c.place_id, c.user_id, c.rating, c.content, c.created_at,
              u.name AS user_name
       FROM place_comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.place_id = ?
       ORDER BY c.created_at DESC`,
      [id],
    );

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Get place comments error:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tải bình luận." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập để bình luận." },
        { status: 401 },
      );
    }

    await ensurePlaceCommentsTable();
    const { id } = await context.params;
    const body = (await request.json()) as {
      rating?: unknown;
      content?: unknown;
    };

    const rating = Number(body.rating);
    const content = typeof body.content === "string" ? body.content.trim() : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { success: false, message: "Đánh giá sao phải từ 1 đến 5." },
        { status: 400 },
      );
    }

    if (!content) {
      return NextResponse.json(
        { success: false, message: "Vui lòng nhập nội dung bình luận." },
        { status: 400 },
      );
    }

    const [result] = await pool.execute<ResultSetHeader>(
      "INSERT INTO place_comments (place_id, user_id, rating, content) VALUES (?, ?, ?, ?)",
      [id, user.id, rating, content],
    );

    return NextResponse.json({
      success: true,
      data: {
        id: result.insertId,
        place_id: Number(id),
        user_id: user.id,
        user_name: user.name,
        rating,
        content,
        created_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Create place comment error:", error);
    return NextResponse.json(
      { success: false, message: "Không thể gửi bình luận." },
      { status: 500 },
    );
  }
}
