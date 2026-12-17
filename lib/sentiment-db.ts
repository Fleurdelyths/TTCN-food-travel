import type { RowDataPacket } from "mysql2";
import { pool } from "@/lib/db";
import { COMMENT_SENTIMENT_VERSION } from "@/lib/comment-sentiment";

let sentimentVersionSupported: boolean | null = null;

export async function supportsSentimentVersion(): Promise<boolean> {
  if (sentimentVersionSupported !== null) return sentimentVersionSupported;
  const [columns] = await pool.execute<RowDataPacket[]>(
    "SHOW COLUMNS FROM blog_comments LIKE 'sentiment_version'",
  );
  sentimentVersionSupported = columns.length > 0;
  return sentimentVersionSupported;
}

export { COMMENT_SENTIMENT_VERSION };
