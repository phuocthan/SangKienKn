import { test } from "node:test";
import assert from "node:assert/strict";
import {
  answerCorrect,
  canonicalShortNumber,
  validateQuestionAnswer,
} from "../shared/question-types.js";

function graded(correctAnswer: string, answer: string, text = "Giá trị?") {
  const q = { text, kind: "short-answer" as const, choices: [], correctAnswer };
  try {
    return answerCorrect(q, validateQuestionAnswer(q, answer));
  } catch {
    return false;
  }
}

test("every THPT short answer (≤4 characters) accepts a decimal point or comma", () => {
  // All numbers a 4-character answer box can hold: sign, digits, one separator.
  const keys = new Set<string>();
  for (let n = 0; n <= 9999; n++) {
    const digits = String(n);
    for (let cut = 1; cut <= digits.length; cut++)
      for (const sign of ["", "-"]) {
        const whole = digits.slice(0, cut),
          fraction = digits.slice(cut);
        const key = sign + whole + (fraction ? "," + fraction : "");
        if (key.length <= 4) keys.add(key);
      }
  }
  let checked = 0;
  for (const key of keys) {
    const dot = key.replace(",", ".");
    for (const [teacher, student] of [
      [key, dot],
      [dot, key],
      [key, key],
      [dot, dot],
    ]) {
      if (!graded(teacher, student))
        assert.fail(`Đáp án ${teacher} phải nhận ${student}`);
      checked++;
    }
  }
  assert.ok(checked > 40000);
});

test("short-answer numbers ignore how they were typed, not their value", () => {
  for (const [teacher, student] of [
    ["0,35", ".35"],
    ["0,35", ",35"],
    ["0,35", "0,350"],
    ["0,35", " 0 , 35 "],
    ["0,35", "0,35."],
    ["0,35", "+0,35"],
    ["0,35", "０，３５"], // full-width IME input
    ["0,35", "0‚35"], // U+201A low quote that looks like a comma
    ["-1,5", "−1.5"], // U+2212 minus
    ["-1,5", "–1,5"], // en dash
    ["-1,5", "- 1.5"],
    ["12", "12,0"],
    ["12", "012"],
    ["0", "-0"],
    ["0,35 m", "0.35 m"],
  ])
    assert.equal(graded(teacher, student), true, `${teacher} vs ${student}`);
  for (const [teacher, student] of [
    ["0,35", "0,36"],
    ["0,35", "35"],
    ["0,35", "3,5"],
    ["-1,5", "1,5"],
    ["1,5", "1,,5"],
    ["1,5", "1.5.0"],
  ])
    assert.equal(graded(teacher, student), false, `${teacher} vs ${student}`);
  assert.equal(canonicalShortNumber("1,2,3"), null);
});

test("answers with the unit the question asks for accept both separators", () => {
  const text = "Tính tốc độ v (m/s)?";
  for (const student of ["0,35 m/s", "0.35m/s", "0 , 35 m/s", "−0,35 (m/s)"])
    assert.equal(
      graded(student.startsWith("−") ? "-0.35" : "0.35", student, text),
      true,
      student,
    );
});
