import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const resolvedParams = await params;
    const placeId = resolvedParams.id;

    const [places] = await pool.query<RowDataPacket[]>(
      `SELECT p.*, 
              p.name AS title,
              p.address AS address_detail,
              p.rating_average AS avg_rating,
              p.phone AS phone_number,
              c.name AS category_name, 
              pr.name AS province_name, 
              d.name AS district_name
       FROM places p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN provinces pr ON p.province_id = pr.id
       LEFT JOIN districts d ON p.district_id = d.id
       WHERE p.id = ?`,
      [placeId],
    );

    if (places.length === 0) {
      return NextResponse.json(
        { success: false, message: "Không tìm thấy địa điểm" },
        { status: 404 },
      );
    }

    const [images] = await pool.query(
      `SELECT * FROM place_images WHERE place_id = ? ORDER BY is_primary DESC`,
      [placeId],
    );

    let likeCount = 0;
    let liked = false;
    try {
      const [countRows] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS like_count FROM place_likes WHERE place_id = ?`,
        [placeId],
      );
      likeCount = Number(countRows[0]?.like_count ?? 0);

      const user = await getCurrentUser();
      if (user) {
        const [likedRows] = await pool.query<RowDataPacket[]>(
          `SELECT id FROM place_likes WHERE place_id = ? AND user_id = ? LIMIT 1`,
          [placeId, user.id],
        );
        liked = likedRows.length > 0;
      }
    } catch {
      // Table may not exist yet before first like
    }

    return NextResponse.json({
      success: true,
      data: {
        ...places[0],
        images,
        like_count: likeCount,
        liked,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, message: "Lỗi server", error: message },
      { status: 500 },
    );
  }
}
