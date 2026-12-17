import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCommentSentiment } from "../lib/comment-sentiment.ts";

const cases: Array<{ input: string; expected: "positive" | "negative" | "neutral" | "mixed" }> = [
  { input: "Món ăn rất ngon.", expected: "positive" },
  { input: "Không gian rất đẹp.", expected: "positive" },
  { input: "Món này không hề tệ.", expected: "positive" },
  { input: "Không tệ như mình nghĩ, đồ ăn khá ngon.", expected: "positive" },
  { input: "Nhân viên nhiệt tình và thân thiện.", expected: "positive" },
  { input: "Giá hợp lý, chất lượng tốt.", expected: "positive" },
  { input: "Món ăn rất dở.", expected: "negative" },
  { input: "Món ăn không ngon.", expected: "negative" },
  { input: "Giá quá đắt.", expected: "negative" },
  { input: "Chưa hài lòng về dịch vụ.", expected: "negative" },
  { input: "Phục vụ rất chậm.", expected: "negative" },
  { input: "Đồ ăn nguội và nhạt.", expected: "negative" },
  { input: "Quán có hai tầng và khoảng 20 bàn.", expected: "neutral" },
  { input: "Quán nằm ở Quận 1.", expected: "neutral" },
  { input: "Mình đến quán vào lúc 19 giờ.", expected: "neutral" },
  { input: "Quán có phục vụ cả đồ ăn và nước uống.", expected: "neutral" },
  { input: "Địa điểm gần trung tâm thành phố.", expected: "neutral" },
  { input: "Món ăn ngon nhưng hơi đắt.", expected: "mixed" },
  { input: "Không ngon lắm nhưng không gian rất đẹp.", expected: "mixed" },
  { input: "Không gian đẹp nhưng đồ ăn không ngon.", expected: "mixed" },
  { input: "Đồ ăn dở nhưng nhân viên thân thiện.", expected: "mixed" },
  { input: "Giá cao nhưng chất lượng rất tốt.", expected: "mixed" },
  { input: "Quán sạch sẽ nhưng phục vụ chậm.", expected: "mixed" },
  { input: "Đồ ăn ngon nhưng khẩu phần hơi ít.", expected: "mixed" },
  { input: "Không tệ như mình nghĩ.", expected: "positive" },
  { input: "Không phải quá ngon nhưng cũng không đến nỗi dở.", expected: "mixed" },
  { input: "Không gian không đẹp.", expected: "negative" },
  { input: "Không phải nhân viên không nhiệt tình.", expected: "positive" },
  { input: "Không gian đẹp, không có gì phải chê.", expected: "positive" },
  { input: "Không gian không rộng nhưng rất sạch sẽ.", expected: "mixed" },
  { input: "Mon an ngon nhung hoi dat.", expected: "mixed" },
  { input: "Khong gian rat dep.", expected: "positive" },
  { input: "Quan co hai tang va khoang 20 ban.", expected: "neutral" },
  { input: "Do an khong ngon.", expected: "negative" },
  { input: "Nhan vien than thien nhung phuc vu cham.", expected: "mixed" },
];

for (const [index, item] of cases.entries()) {
  test(`sentiment case ${index + 1}: ${item.input}`, () => {
    const actual = analyzeCommentSentiment(item.input);
    assert.equal(actual, item.expected, `Expected ${item.expected}, received ${actual}`);
  });
}
