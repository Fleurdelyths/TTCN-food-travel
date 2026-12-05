import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

async function ensurePlaceLikesTable() {
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS place_likes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      place_id INT NOT NULL,
      user_id INT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_place_user (place_id, user_id),
      INDEX idx_place_created (place_id, created_at)
    )
  `);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await ensurePlaceLikesTable();
    const { id } = await context.params;
    const user = await getCurrentUser();

    const [countRows] = await pool.execute<RowDataPacket[]>(
      "SELECT COUNT(*) AS like_count FROM place_likes WHERE place_id = ?",
      [id],
    );
    const likeCount = Number(countRows[0]?.like_count ?? 0);

    let liked = false;
    if (user) {
      const [userRows] = await pool.execute<RowDataPacket[]>(
        "SELECT id FROM place_likes WHERE place_id = ? AND user_id = ? LIMIT 1",
        [id, user.id],
      );
      liked = userRows.length > 0;
    }

    return NextResponse.json({
      success: true,
      data: { liked, like_count: likeCount },
    });
  } catch (error) {
    console.error("Get place likes:", error);
    return NextResponse.json(
      { success: false, message: "Không thể tải lượt thích." },
      { status: 500 },
    );
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Vui lòng đăng nhập để thích quán." },
        { status: 401 },
      );
    }

    await ensurePlaceLikesTable();
    const { id } = await context.params;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [places] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM places WHERE id = ? LIMIT 1",
        [id],
      );
      if (places.length === 0) {
        await connection.rollback();
        return NextResponse.json(
          { success: false, message: "Không tìm thấy địa điểm." },
          { status: 404 },
        );
      }

      const [existing] = await connection.execute<RowDataPacket[]>(
        "SELECT id FROM place_likes WHERE place_id = ? AND user_id = ? LIMIT 1",
        [id, user.id],
      );

      let liked = false;
      if (existing.length > 0) {
        await connection.execute(
          "DELETE FROM place_likes WHERE place_id = ? AND user_id = ?",
          [id, user.id],
        );
      } else {
        await connection.execute(
          "INSERT INTO place_likes (place_id, user_id) VALUES (?, ?)",
          [id, user.id],
        );
        liked = true;
      }

      const [countRows] = await connection.execute<RowDataPacket[]>(
        "SELECT COUNT(*) AS like_count FROM place_likes WHERE place_id = ?",
        [id],
      );
      const likeCount = Number(countRows[0]?.like_count ?? 0);

      await connection.commit();
      return NextResponse.json({
        success: true,
        data: { liked, like_count: likeCount },
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Toggle place like:", error);
    return NextResponse.json(
      { success: false, message: "Không thể cập nhật lượt thích." },
      { status: 500 },
    );
  }
}
