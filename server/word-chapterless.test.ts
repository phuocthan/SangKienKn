import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuestionWordText } from "../shared/word-questions.js";
import { parseQuestionCsv } from "../shared/questions.js";

const paper = `Câu 1: Chu kì dao động là gì?
A. Thời gian một dao động
B. Số dao động trong 1 s
C. Biên độ
D. Pha ban đầu
Đáp án: A
Lời giải: Định nghĩa.
Câu 2: Xét con lắc lò xo.
A. Cơ năng bảo toàn khi không ma sát
B. Chu kì phụ thuộc biên độ
C. Lực đàn hồi hướng về vị trí cân bằng
D. Động năng cực đại ở biên
Đáp án: Đ S Đ S
Lời giải: Lý thuyết.
Câu 3: Tần số góc khi T = 2 s (rad/s, lấy pi = 3,14)?
Đáp án: 3,14
Lời giải: 2pi/T.`;

test("chapterless Word upload needs no lesson and infers question kinds", () => {
  const strict = parseQuestionWordText(paper);
  assert.equal(strict.questions.length, 0);
  assert.match(strict.errors[0], /Bài học/);

  const loose = parseQuestionWordText(paper, { requireLesson: false });
  assert.deepEqual(loose.errors, []);
  assert.deepEqual(
    loose.questions.map((q) => [q.kind ?? "multiple-choice", q.lesson]),
    [
      ["multiple-choice", "Bài luyện tập chung"],
      ["true-false", "Bài luyện tập chung"],
      ["short-answer", "Bài luyện tập chung"],
    ],
  );
  assert.equal(loose.questions[1].correctAnswer, "1010");
});

test("chapterless CSV upload accepts an empty lesson cell", () => {
  const header =
    "Bài học,Câu hỏi,A,B,C,D,Đáp án,Lời giải,Chủ đề,Loại câu hỏi";
  const row = ",Câu hỏi thử?,Một,Hai,Ba,Bốn,B,Vì vậy.,,";
  const csv = `${header}\n${row}`;
  assert.equal(parseQuestionCsv(csv).questions.length, 0);
  const loose = parseQuestionCsv(csv, { requireLesson: false });
  assert.deepEqual(loose.errors, []);
  assert.equal(loose.questions[0].lesson, "Bài luyện tập chung");
});
