import Link from "next/link";
import { redirect } from "next/navigation";
import type { RowDataPacket } from "mysql2";
import { getCurrentUser } from "@/lib/auth";
import { pool } from "@/lib/db";
import AdminUsersClient from "./AdminUsersClient";

type UserRow = RowDataPacket & {
  id: number;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  created_at: string | Date;
};

type WeeklyPlaceRow = RowDataPacket & {
  id: number;
  title: string;
  category_name: string | null;
  weekly_likes: number;
  total_likes: number;
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/");

  const [rows] = await pool.execute<UserRow[]>(
    "SELECT id, name, email, role, created_at FROM users ORDER BY id ASC",
  );

  const [placeCountRows] = await pool.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS total_places FROM places",
  );
  const totalPlaces = Number(placeCountRows[0]?.total_places ?? 0);

  let weeklyLikesTotal = 0;
  let allTimeLikesTotal = 0;
  let topWeeklyPlaces: WeeklyPlaceRow[] = [];

  try {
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

    const [statsRows] = await pool.execute<RowDataPacket[]>(`
      SELECT
        COUNT(*) AS all_time_likes,
        SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS weekly_likes
      FROM place_likes
    `);
    allTimeLikesTotal = Number(statsRows[0]?.all_time_likes ?? 0);
    weeklyLikesTotal = Number(statsRows[0]?.weekly_likes ?? 0);

    const [topRows] = await pool.execute<WeeklyPlaceRow[]>(`
      SELECT
        p.id,
        p.name AS title,
        c.name AS category_name,
        SUM(CASE WHEN pl.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) AS weekly_likes,
        COUNT(pl.id) AS total_likes
      FROM place_likes pl
      INNER JOIN places p ON p.id = pl.place_id
      LEFT JOIN categories c ON p.category_id = c.id
      GROUP BY p.id, p.name, c.name
      HAVING weekly_likes > 0
      ORDER BY weekly_likes DESC, total_likes DESC
      LIMIT 10
    `);
    topWeeklyPlaces = topRows;
  } catch (err) {
    console.error("Admin stats error:", err);
  }

  const maxWeeklyLikes = Math.max(
    1,
    ...topWeeklyPlaces.map((item) => Number(item.weekly_likes || 0)),
  );

  return (
    <section className="mx-auto max-w-[1150px] px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dh-eyebrow">Quản trị hệ thống</p>
          <h1 className="mt-2 text-2xl font-semibold text-[#1c3775]">
            Dashboard thống kê &amp; Quản trị
          </h1>
          <p className="mt-1 text-sm font-light text-[#0b2447]/65">
            Xin chào quản trị viên {user.name}. Tổng quan hoạt động và lượt thích quán theo tuần.
          </p>
        </div>
        <Link
          href="/admin/blogs"
          className="rounded-xl bg-[#1c3775] px-4 py-2 text-sm font-medium text-white hover:bg-[#152a59] transition-colors"
        >
          Quản lý bài viết &rarr;
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-[#0b2447]/55">
            Tổng người dùng
          </p>
          <p className="mt-2 text-3xl font-bold text-[#1c3775]">{rows.length}</p>
        </div>
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-[#0b2447]/55">
            Tổng địa điểm
          </p>
          <p className="mt-2 text-3xl font-bold text-[#1c3775]">{totalPlaces}</p>
        </div>
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-[#0b2447]/55">
            Lượt thích tuần này
          </p>
          <p className="mt-2 text-3xl font-bold text-rose-600">{weeklyLikesTotal}</p>
        </div>
        <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-[#0b2447]/55">
            Tổng lượt thích
          </p>
          <p className="mt-2 text-3xl font-bold text-[#0078d1]">{allTimeLikesTotal}</p>
        </div>
      </div>

      {/* Weekly Top Liked Places */}
      <div className="rounded-2xl border border-[#0b2447]/10 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1c3775]">
            Top quán được thích nhiều nhất trong tuần (7 ngày qua)
          </h2>
          <p className="text-xs text-[#0b2447]/60">
            Mỗi tài khoản chỉ được thích 1 lần cho mỗi quán.
          </p>
        </div>

        {topWeeklyPlaces.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#0b2447]/55">
            Chưa có lượt thích quán nào trong 7 ngày qua.
          </p>
        ) : (
          <div className="space-y-3">
            {topWeeklyPlaces.map((place, index) => {
              const weekly = Number(place.weekly_likes || 0);
              const percent = Math.round((weekly / maxWeeklyLikes) * 100);
              return (
                <div
                  key={place.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#0b2447]/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f2f6fb] text-sm font-bold text-[#1c3775]">
                      #{index + 1}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/places/${place.id}`}
                        className="font-semibold text-[#1c3775] hover:underline truncate block"
                      >
                        {place.title}
                      </Link>
                      <span className="text-xs text-[#0b2447]/60">
                        {place.category_name || "Chưa phân loại"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:w-72">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f2f6fb]">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-rose-600">
                        {weekly} ❤️
                      </span>
                      <span className="block text-[11px] text-[#0b2447]/55">
                        Tổng: {place.total_likes}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Users Table */}
      <AdminUsersClient
        initialUsers={rows.map((item) => ({
          id: item.id,
          name: item.name,
          email: item.email,
          role: item.role,
          created_at: new Date(item.created_at).toISOString(),
        }))}
        currentAdminId={user.id}
      />
    </section>
  );
}
