import assert from "node:assert/strict";
import test from "node:test";
import { canonicalPath } from "../src/routes.mjs";

test("canonicalPath resolves mirror and compatibility aliases", () => {
  const cases = new Map([
    ["/", "/"],
    ["/problem/list/", "/problem/list"],
    ["/problem/A1000", "/problem/A1000"],
    ["/record", "/record/list"],
    ["/contest/", "/contest/list"],
    ["/training", "/training/list"],
    ["/discussion", "/discuss"],
    ["/discussion/019b0000-0000-7000-8000-000000000001", "/discuss/019b0000-0000-7000-8000-000000000001"],
    ["/help-center/rules/community/", "/help-center/community-rules"],
    ["/help-center/rules/academic", "/help-center/community-rules"],
    ["/help-center/manual/class/after-sales", "/help-center/class-enroll"],
    ["/help-center/manual/class/course-enroll", "/help-center/class-enroll"],
    ["/help-center/manual/class/system-requirement", "/help-center/class-enroll"],
    ["/help-center/release-note", "/help-center"],
    ["/help-center/manual/luogu", "/help-center/submit-code"],
    ["/class/me", "/class"],
    ["/class/learn", "/class"],
    ["/class/course", "/class"],
    [String.raw`\problem\A1000`, "/problem/A1000"],
  ]);

  for (const [input, expected] of cases) {
    assert.equal(canonicalPath(input), expected, input);
  }
});
