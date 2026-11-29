import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const shellRoot = path.join(appRoot, "mirror", "site", "shells");
const errors = [];

for (const filename of fs.readdirSync(shellRoot)) {
  const relative = path.join("mirror/site/shells", filename);
  const html = fs.readFileSync(path.join(shellRoot, filename), "utf8");
  const checks = [
    [/<script\b/i, "captured or inline script"],
    [/\b(?:www|class|ti|help)\.luogu\.com\.cn/i, "legacy upstream domain"],
    [/\blinlinlearnoi\b|2431068|ol_session\s*=/i, "captured account data"],
    [/mobile-nav-container|mobile-menu|mobile-nav/i, "mobile navigation shell"],
    [/\btarget=["']_blank["'][^>]*href=["']\/(?!\/)/i, "local link opens a new tab"],
    [/href=["']\/(?:chat|image|paste|theme|ranking|judgement)(?:\/|["'?#])/i, "dead feature link"],
  ];
  for (const [pattern, label] of checks) {
    if (pattern.test(html)) errors.push(`${relative}: ${label}`);
  }
}

const ownedCode = [
  path.join(appRoot, "src"),
  path.join(appRoot, "public"),
  path.join(appRoot, "scripts"),
];

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filename) : [filename];
  });
}

for (const filename of ownedCode.flatMap(walk)) {
  if (!/\.(?:mjs|js|css)$/.test(filename)) continue;
  const source = fs.readFileSync(filename, "utf8");
  if (/\bNext\.js\b|\bReact\b/.test(source)) {
    errors.push(`${path.relative(appRoot, filename)}: old frontend framework reference`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  JSON.stringify({
    shells: fs.readdirSync(shellRoot).length,
    desktopOnly: true,
  }),
);
