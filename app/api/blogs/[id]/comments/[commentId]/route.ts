import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { analyzeCommentSentiment } from "@/lib/comment-sentiment";
import { supportsSentimentVersion, COMMENT_SENTIMENT_VERSION } from "@/lib/sentiment-db";

type Context = { params: Promise<{ id: string; commentId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const { id, commentId } = await context.params;
    const body = await request.json();
    const content = String(body.content || "").trim();

    if (content.length < 2 || content.length > 2000) {
      return NextResponse.json(
        { success: false, message: "Bình luận phải từ 2 đến 2.000 ký tự." },
        { status: 400 }
      );
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      "SELECT user_id, status FROM blog_comments WHERE id=? AND blog_id=?",
      [commentId, id]
    );
    if (!rows.length || rows[0].status !== "visible") {
      return NextResponse.json({ success: false, message: "Không tìm thấy bình luận." }, { status: 404 });
    }

    if (Number(rows[0].user_id) !== user.id) {
      return NextResponse.json(
        { success: false, message: "Bạn chỉ có thể sửa bình luận của chính mình." },
        { status: 403 }
      );
    }

    const sentiment = analyzeCommentSentiment(content);
    const hasSentimentVersion = await supportsSentimentVersion();
    if (hasSentimentVersion) {
      await pool.execute(
        "UPDATE blog_comments SET content=?, sentiment=?, sentiment_analyzed_at=NOW(), sentiment_version=? WHERE id=?",
        [content, sentiment, COMMENT_SENTIMENT_VERSION, commentId],
      );
    } else {
      await pool.execute(
        "UPDATE blog_comments SET content=?, sentiment=?, sentiment_analyzed_at=NOW() WHERE id=?",
        [content, sentiment, commentId],
      );
    }

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật bình luận.",
      data: { id: Number(commentId), content },
    });
  } catch (error) {
    console.error("Update comment:", error);
    return NextResponse.json({ success: false, message: "Không thể cập nhật bình luận." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ success: false, message: "Vui lòng đăng nhập." }, { status: 401 });
    const { id, commentId } = await context.params;
    const [rows] = await pool.execute<RowDataPacket[]>("SELECT user_id FROM blog_comments WHERE id=? AND blog_id=?", [commentId, id]);
    if (!rows.length) return NextResponse.json({ success: false, message: "Không tìm thấy bình luận." }, { status: 404 });
    if (Number(rows[0].user_id) !== user.id && user.role !== "ADMIN") return NextResponse.json({ success: false, message: "Bạn không có quyền xóa bình luận này." }, { status: 403 });
    await pool.execute("UPDATE blog_comments SET status='hidden' WHERE id=?", [commentId]);
    return NextResponse.json({ success: true, message: "Đã xóa bình luận." });
  } catch (error) {
    console.error("Delete comment:", error);
    return NextResponse.json({ success: false, message: "Không thể xóa bình luận." }, { status: 500 });
  }
}
