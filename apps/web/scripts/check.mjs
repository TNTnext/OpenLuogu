import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function walk(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filename) : [filename];
  });
}

const sourceFiles = [
  ...walk(path.join(appRoot, "src")),
  ...walk(path.join(appRoot, "scripts")),
  ...walk(path.join(appRoot, "public")),
].filter((filename) => /\.(?:mjs|js)$/.test(filename));

for (const filename of sourceFiles) {
  const checked = spawnSync(process.execPath, ["--check", filename], {
    encoding: "utf8",
  });
  if (checked.status !== 0) {
    errors.push(`${path.relative(appRoot, filename)}: ${checked.stderr.trim()}`);
  }
}

const manifestPath = path.join(appRoot, "mirror/manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.desktopOnly !== true) {
  errors.push("mirror/manifest.json must declare desktopOnly=true");
}
for (const [key, relative] of Object.entries(manifest.pages ?? {})) {
  if (!key.startsWith("@shell/")) errors.push(`unexpected shell key: ${key}`);
  if (!fs.existsSync(path.join(appRoot, "mirror", String(relative)))) {
    errors.push(`missing shell file for ${key}: ${relative}`);
  }
}
for (const [remote, relative] of Object.entries(manifest.assets ?? {})) {
  if (!/^https?:\/\//.test(remote)) errors.push(`invalid asset source: ${remote}`);
  if (!fs.existsSync(path.join(appRoot, "mirror", String(relative)))) {
    errors.push(`missing imported asset: ${relative}`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  JSON.stringify({
    checkedFiles: sourceFiles.length,
    shells: Object.keys(manifest.pages ?? {}).length,
    assets: Object.keys(manifest.assets ?? {}).length,
  }),
);
