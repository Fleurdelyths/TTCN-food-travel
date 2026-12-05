import React from "react";

interface BlogContentRendererProps {
  content: string;
}

/**
 * Hiển thị nội dung bài review có cấu trúc (tiêu đề phụ, đoạn văn, danh sách, trích dẫn)
 * và bảo vệ chống tràn khung với chuỗi ký tự dài.
 */
export default function BlogContentRenderer({ content }: BlogContentRendererProps) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Tiêu đề phụ (## hoặc ###)
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3
          key={`h3-${i}`}
          className="mt-6 mb-2 text-lg sm:text-xl font-semibold text-[#1c3775] break-words"
        >
          {trimmed.slice(4).trim()}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="mt-8 mb-3 text-xl sm:text-2xl font-bold text-[#1c3775] break-words border-l-4 border-[#0078d1] pl-3"
        >
          {trimmed.slice(3).trim()}
        </h2>
      );
      i++;
      continue;
    }

    // Trích dẫn (> )
    if (trimmed.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push(
        <blockquote
          key={`quote-${i}`}
          className="my-5 rounded-r-xl border-l-4 border-[#0078d1] bg-[#f2f6fb] px-4 py-3 text-sm sm:text-base italic text-[#1c3775]/90 break-words"
        >
          {quoteLines.join(" ")}
        </blockquote>
      );
      continue;
    }

    // Danh sách không thứ tự (- hoặc *)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${i}`}
          className="my-4 list-disc space-y-2 pl-6 text-[#17130e]/90 leading-7 break-words"
        >
          {items.map((item, idx) => (
            <li key={idx} className="break-words [overflow-wrap:anywhere]">
              {item}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Danh sách có thứ tự (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${i}`}
          className="my-4 list-decimal space-y-2 pl-6 text-[#17130e]/90 leading-7 break-words"
        >
          {items.map((item, idx) => (
            <li key={idx} className="break-words [overflow-wrap:anywhere]">
              {item}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Đoạn văn thông thường
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("## ") &&
      !lines[i].trim().startsWith("### ") &&
      !lines[i].trim().startsWith("> ") &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className="my-4 text-base sm:text-[16.5px] leading-8 text-[#17130e]/90 whitespace-pre-line break-words [overflow-wrap:anywhere]"
      >
        {paraLines.join("\n")}
      </p>
    );
  }

  return <div className="min-w-0 max-w-full overflow-hidden">{blocks}</div>;
}
