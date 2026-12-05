interface HeaderBannerProps {
  eyebrow?: string;
  title?: string;
  description?: string;
}

export default function HeaderBanner({
  eyebrow = "Khám phá ẩm thực",
  title = "Khám Phá Địa Điểm Ẩm Thực & Du Lịch 🍕☕",
  description = "Bộ sưu tập các nhà hàng, quán ăn và tiệm cà phê hot nhất được đánh giá cao.",
}: HeaderBannerProps) {
  return (
    <div className="bg-[#89d3ec] text-[#1c3775] py-12 px-4 sm:px-6">
      <div className="max-w-[1150px] mx-auto space-y-2.5">
        <p className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#1c3775]">
          <span className="inline-block h-[1.5px] w-6 bg-[#1c3775]" />
          {eyebrow}
        </p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-[#1c3775]">
          {title}
        </h1>
        <p className="text-[#1c3775]/80 text-sm md:text-base font-light max-w-2xl">
          {description}
        </p>
      </div>
    </div>
  );
}
