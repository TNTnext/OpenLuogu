import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(appRoot, "dist");

const required = [
  "mirror/manifest.json",
  "mirror/provenance.json",
  "public/openluogu.css",
  "public/openluogu.js",
  "src/server.mjs",
];

for (const relative of required) {
  if (!fs.existsSync(path.join(appRoot, relative))) {
    throw new Error(`build input missing: ${relative}`);
  }
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

for (const directory of ["src", "mirror", "public"]) {
  fs.cpSync(path.join(appRoot, directory), path.join(dist, directory), {
    recursive: true,
  });
}

for (const file of ["package.json"]) {
  fs.copyFileSync(path.join(appRoot, file), path.join(dist, file));
}

const manifest = JSON.parse(
  fs.readFileSync(path.join(appRoot, "mirror/manifest.json"), "utf8"),
);
const report = {
  name: "@openluogu/web",
  version: "0.1.0",
  builtAt: new Date().toISOString(),
  desktopOnly: true,
  shells: Object.keys(manifest.pages ?? {}).length,
  assets: Object.keys(manifest.assets ?? {}).length,
  entry: "src/server.mjs",
};
fs.writeFileSync(
  path.join(dist, "build.json"),
  `${JSON.stringify(report, null, 2)}\n`,
);

console.log(JSON.stringify({ ...report, output: dist }));
