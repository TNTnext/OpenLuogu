const exactAliases = new Map([
  ["/problem", "/problem/list"],
  ["/record", "/record/list"],
  ["/contest", "/contest/list"],
  ["/training", "/training/list"],
  ["/discussion", "/discuss"],
  ["/course", "/class"],
  ["/help", "/help-center"],
  ["/help-center/rules/community", "/help-center/community-rules"],
  ["/help-center/rules/academic", "/help-center/community-rules"],
  ["/help-center/manual/luogu", "/help-center/submit-code"],
  ["/help-center/release-note", "/help-center"],
  ["/class/me", "/class"],
  ["/class/learn", "/class"],
  ["/class/course", "/class"],
]);

const helpClassAliases = new Set([
  "/help-center/manual/class/after-sales",
  "/help-center/manual/class/course-enroll",
  "/help-center/manual/class/system-requirement",
]);

export function canonicalPath(input = "/") {
  let pathname = String(input).replaceAll("\\", "/").trim();
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  pathname = pathname.replace(/\/+$/, "") || "/";

  if (helpClassAliases.has(pathname)) {
    return "/help-center/class-enroll";
  }

  const discussionMatch = pathname.match(/^\/discussion\/([^/]+)$/);
  if (discussionMatch) return `/discuss/${discussionMatch[1]}`;

  return exactAliases.get(pathname) ?? pathname;
}
