"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type User = {
  id: number;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
};

const NAV_LINKS = [
  { href: "/", label: "Trang chủ" },
  { href: "/places", label: "Địa điểm" },
  { href: "/routes", label: "Gợi ý lộ trình" },
  { href: "/blogs", label: "Blog" },
];

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const router = useRouter();
  const pathname = usePathname();

  // Kiểm tra trạng thái đăng nhập khi chuyển trang
  useEffect(() => {
    let active = true;

    async function checkAuth() {
      try {
        const response = await fetch("/api/auth/me");
        const result = await response.json();
        if (active) {
          setUser(result?.data?.user ?? null);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setChecked(true);
        }
      }
    }

    checkAuth();
    return () => {
      active = false;
    };
  }, [pathname]);

  // Xử lý đăng xuất
  async function handleLogout() {
    setLoggingOut(true);

    try {
      await fetch("/api/auth/logout", { method: "POST" });

      setUser(null);
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActivePath(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-[#0b2447]/10 bg-white/95 backdrop-blur shadow-xs">
      <div className="mx-auto max-w-[1150px] px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-1.5 shrink-0">
            <span className="text-xl font-bold tracking-tight text-[#1c3775]">
              Food <span className="text-[#0078d1]">&amp;</span> Travel
            </span>
          </Link>

          {/* Menu chính */}
          <div className="hidden md:flex items-center gap-7 text-sm font-medium">
            {NAV_LINKS.map((item) => {
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative py-5 transition-colors ${
                    active
                      ? "text-[#0078d1] font-semibold"
                      : "text-[#17130e] hover:text-[#0078d1]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#0078d1]" />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Khu vực tài khoản */}
          <div className="hidden md:flex items-center gap-3">
            {!checked ? (
              <span className="text-xs text-[#0b2447]/50">Đang tải...</span>
            ) : user ? (
              <>
                <span className="text-xs font-medium text-[#0b2447]/70">
                  Xin chào, <strong className="text-[#1c3775]">{user.name}</strong>
                </span>

                <Link
                  href="/my-blogs"
                  className="text-sm font-medium text-[#1c3775] hover:text-[#0078d1] transition-colors"
                >
                  Bài viết của tôi
                </Link>

                {user?.role === "ADMIN" && (
                  <>
                    <Link
                      href="/admin/blogs"
                      className="text-sm font-semibold text-[#0078d1] hover:underline"
                    >
                      Duyệt Blog
                    </Link>
                    <Link
                      href="/admin"
                      className="text-sm font-semibold text-[#0078d1] hover:underline"
                    >
                      Quản trị
                    </Link>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-full border border-[#0b2447]/20 px-4 py-1.5 text-xs font-medium text-[#1c3775] transition hover:border-[#0078d1] hover:text-[#0078d1] disabled:opacity-60"
                >
                  {loggingOut ? "Đang thoát..." : "Đăng xuất"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-3 py-2 text-sm font-medium text-[#1c3775] hover:text-[#0078d1] transition-colors"
                >
                  Đăng nhập
                </Link>

                <Link
                  href="/register"
                  className="rounded-full bg-[#0078d1] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#0063ad]"
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>

          {/* Nút menu mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-full border border-[#0b2447]/15 px-3 py-1.5 text-sm font-semibold text-[#1c3775]"
            aria-label="Mở menu điều hướng"
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>

        {/* Menu mobile */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#0b2447]/10 py-4 space-y-3">
            <div className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-[#f2f6fb] text-[#0078d1] font-semibold"
                        : "text-[#17130e] hover:bg-[#f2f6fb]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-[#0b2447]/10 pt-3 flex flex-col gap-2">
              {!checked ? (
                <span className="px-3 text-xs text-[#0b2447]/50">Đang tải...</span>
              ) : user ? (
                <>
                  <span className="px-3 text-xs text-[#0b2447]/70">
                    Xin chào, <strong className="text-[#1c3775]">{user.name}</strong>
                  </span>
                  <Link
                    href="/my-blogs"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-[#1c3775] hover:bg-[#f2f6fb]"
                  >
                    Bài viết của tôi
                  </Link>
                  {user.role === "ADMIN" && (
                    <div className="flex gap-3 px-3">
                      <Link
                        href="/admin/blogs"
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-semibold text-[#0078d1]"
                      >
                        Duyệt Blog
                      </Link>
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="text-sm font-semibold text-[#0078d1]"
                      >
                        Quản trị
                      </Link>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="mx-3 mt-1 rounded-full border border-[#0b2447]/20 px-4 py-2 text-xs font-medium text-[#1c3775]"
                  >
                    {loggingOut ? "Đang thoát..." : "Đăng xuất"}
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2 px-3">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-full border border-[#0b2447]/20 py-2 text-center text-sm font-medium text-[#1c3775]"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-full bg-[#0078d1] py-2 text-center text-sm font-medium text-white"
                  >
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
