-- Chạy một lần trong database TTCN.
-- Migration này chỉ bổ sung dữ liệu phân loại, không xóa hoặc thay thế comment hiện có.

ALTER TABLE blog_comments
  ADD COLUMN sentiment ENUM('positive','negative','neutral','mixed') NULL AFTER status,
  ADD COLUMN sentiment_analyzed_at DATETIME NULL AFTER sentiment,
  ADD COLUMN sentiment_version VARCHAR(20) NULL AFTER sentiment_analyzed_at,
  ADD KEY idx_comment_blog_sentiment (blog_id, status, sentiment, created_at);
