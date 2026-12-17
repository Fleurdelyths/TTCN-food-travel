import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { analyzeCommentSentiment, type CommentSentiment } from "@/lib/comment-sentiment";
import { supportsSentimentVersion, COMMENT_SENTIMENT_VERSION } from "@/lib/sentiment-db";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const sentiment = searchParams.get("sentiment") || "all";
    const mine = searchParams.get("mine") === "1";
    const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";
    const search = searchParams.get("search")?.trim() || "";
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(searchParams.get("limit") || "10", 10) || 10));
    const offset = (page - 1) * limit;
    const user = await getCurrentUser();

    const [blogRows] = await pool.execute<RowDataPacket[]>(
      "SELECT id FROM blogs WHERE id=? OR slug=? LIMIT 1",
      [id, id],
    );
    if (!blogRows.length) {
      return NextResponse.json({ success: false, message: "Bài viết không tồn tại." }, { status: 404 });
    }
    const blogId = Number(blogRows[0].id);

    const hasSentimentVersion = await supportsSentimentVersion();
    const [unclassified] = hasSentimentVersion
      ? await pool.execute<RowDataPacket[]>(
          `SELECT id, content
           FROM blog_comments
           WHERE blog_id=? AND status='visible'
             AND (sentiment IS NULL OR sentiment_version IS NULL OR sentiment_version<>?)`,
          [blogId, COMMENT_SENTIMENT_VERSION],
        )
      : await pool.execute<RowDataPacket[]>(
          "SELECT id, content FROM blog_comments WHERE blog_id=? AND status='visible' AND sentiment IS NULL",
          [blogId],
        );
    for (const comment of unclassified) {
      const label = analyzeCommentSentiment(String(comment.content));
      if (hasSentimentVersion) {
        await pool.execute(
          "UPDATE blog_comments SET sentiment=?, sentiment_analyzed_at=NOW(), sentiment_version=? WHERE id=?",
          [label, COMMENT_SENTIMENT_VERSION, comment.id],
        );
      } else {
        await pool.execute(
          "UPDATE blog_comments SET sentiment=?, sentiment_analyzed_at=NOW() WHERE id=? AND sentiment IS NULL",
          [label, comment.id],
        );
      }
    }

    const [statsRows] = await pool.execute<RowDataPacket[]>(
      `SELECT sentiment, COUNT(*) AS count
       FROM blog_comments
       WHERE blog_id=? AND status='visible'
       GROUP BY sentiment`,
      [blogId],
    );
    const stats: Record<CommentSentiment, number> = {
      positive: 0,
      negative: 0,
      neutral: 0,
      mixed: 0,
    };
    let total = 0;
    for (const row of statsRows) {
      const label = String(row.sentiment) as CommentSentiment;
      if (label in stats) stats[label] = Number(row.count);
      total += Number(row.count);
    }

    const conditions = ["c.blog_id=?", "c.status='visible'", "c.parent_id IS NULL"];
    const params: (string | number)[] = [blogId];
    if (["positive", "negative", "neutral", "mixed"].includes(sentiment)) {
      conditions.push("c.sentiment=?");
      params.push(sentiment);
    }
    if (mine) {
      if (!user) {
        conditions.push("1=0");
      } else {
        conditions.push("c.user_id=?");
        params.push(user.id);
      }
    }
    if (search) {
      const words = search.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
      for (const word of words) {
        conditions.push(`(
          LOWER(c.content) LIKE ?
          OR LOWER(u.name) LIKE ?
          OR EXISTS (
            SELECT 1 FROM blog_comments rc
            JOIN users ru ON ru.id=rc.user_id
            WHERE rc.parent_id=c.id AND rc.status='visible'
              AND (LOWER(rc.content) LIKE ? OR LOWER(ru.name) LIKE ?)
          )
        )`);
        const pattern = `%${word.replace(/[%_]/g, "\\$&")}%`;
        params.push(pattern, pattern, pattern, pattern);
      }
    }

    const where = conditions.join(" AND ");
    const [countRows] = await pool.execute<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM blog_comments c JOIN users u ON u.id=c.user_id
       WHERE ${where}`,
      params,
    );
    const filteredTotal = Number(countRows[0]?.total || 0);

    const order = sort === "oldest" ? "ASC" : "DESC";
    const [roots] = await pool.execute<RowDataPacket[]>(
      `SELECT c.id,c.blog_id,c.user_id,c.parent_id,c.content,c.sentiment,c.created_at,c.updated_at,
              u.name AS user_name,u.avatar AS user_avatar
       FROM blog_comments c JOIN users u ON u.id=c.user_id
       WHERE ${where}
       ORDER BY c.created_at ${order}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    let replies: RowDataPacket[] = [];
    if (roots.length) {
      const rootIds = roots.map((root) => Number(root.id));
      const placeholders = rootIds.map(() => "?").join(",");
      const [replyRows] = await pool.execute<RowDataPacket[]>(
        `SELECT c.id,c.blog_id,c.user_id,c.parent_id,c.content,c.sentiment,c.created_at,c.updated_at,
                u.name AS user_name,u.avatar AS user_avatar
         FROM blog_comments c JOIN users u ON u.id=c.user_id
         WHERE c.status='visible' AND c.parent_id IN (${placeholders})
         ORDER BY c.created_at ASC`,
        rootIds,
      );
      replies = replyRows;
    }

    return NextResponse.json({
      success: true,
      data: {
        comments: [...roots, ...replies],
        page,
        pageSize: limit,
        total: filteredTotal,
        stats: { total, positive: stats.positive, negative: stats.negative, neutral: stats.neutral, mixed: stats.mixed },
      },
    });
  } catch (error) { console.error("Get comments:",error); return NextResponse.json({success:false,message:"Không thể tải bình luận."},{status:500}); }
}
export async function POST(request: Request, context: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({success:false,message:"Đăng nhập để bình luận."},{status:401});
    const { id } = await context.params;
    const body = await request.json();
    const content = String(body.content || "").trim();
    const parentId = body.parent_id ? Number(body.parent_id) : null;
    if (content.length < 2 || content.length > 2000) return NextResponse.json({success:false,message:"Bình luận phải từ 2 đến 2.000 ký tự."},{status:400});
    const [blogs] = await pool.execute<RowDataPacket[]>("SELECT id FROM blogs WHERE id=? AND status='published'",[id]);
    if (!blogs.length) return NextResponse.json({success:false,message:"Bài viết không tồn tại."},{status:404});
    if (parentId) { const [parents] = await pool.execute<RowDataPacket[]>("SELECT id FROM blog_comments WHERE id=? AND blog_id=? AND parent_id IS NULL AND status='visible'",[parentId,id]); if (!parents.length) return NextResponse.json({success:false,message:"Bình luận cha không hợp lệ."},{status:400}); }
    const sentiment = analyzeCommentSentiment(content);
    const hasSentimentVersion = await supportsSentimentVersion();
    const [result] = hasSentimentVersion
      ? await pool.execute<ResultSetHeader>(
          "INSERT INTO blog_comments (blog_id,user_id,parent_id,content,sentiment,sentiment_analyzed_at,sentiment_version) VALUES (?,?,?,?,?,NOW(),?)",
          [id,user.id,parentId,content,sentiment,COMMENT_SENTIMENT_VERSION],
        )
      : await pool.execute<ResultSetHeader>(
          "INSERT INTO blog_comments (blog_id,user_id,parent_id,content,sentiment,sentiment_analyzed_at) VALUES (?,?,?,?,?,NOW())",
          [id,user.id,parentId,content,sentiment],
        );
    return NextResponse.json({success:true,message:"Đã gửi bình luận.",data:{id:result.insertId}},{status:201});
  } catch (error) { console.error("Create comment:",error); return NextResponse.json({success:false,message:"Không thể gửi bình luận."},{status:500}); }
}
