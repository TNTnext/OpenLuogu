#!/bin/sh

set -eu

mirror="${TUNA_NODE_MIRROR:-https://mirrors.tuna.tsinghua.edu.cn/nodejs-release}"
major="${NODE_MAJOR:-22}"
prefix="${NODE_PREFIX:-/opt/node${major}}"

case "$(uname -m)" in
  x86_64) node_arch="linux-x64" ;;
  aarch64|arm64) node_arch="linux-arm64" ;;
  *)
    echo "unsupported architecture: $(uname -m)" >&2
    exit 1
    ;;
esac

if [ -e "$prefix" ] && [ -n "$(find "$prefix" -mindepth 1 -maxdepth 1 -print -quit 2>/dev/null)" ]; then
  echo "target directory is not empty: $prefix" >&2
  echo "remove it explicitly or set NODE_PREFIX to a new directory" >&2
  exit 1
fi

command -v curl >/dev/null
command -v sha256sum >/dev/null
command -v tar >/dev/null

temp_dir="$(mktemp -d)"
trap 'rm -rf "$temp_dir"' EXIT HUP INT TERM

listing="$(curl -fsSL "${mirror}/latest-v${major}.x/")"
archive="$(printf '%s' "$listing" \
  | grep -o "node-v${major}\\.[0-9][0-9.]*-${node_arch}\\.tar\\.xz" \
  | head -n 1)"
if [ -z "$archive" ]; then
  echo "unable to find a Node.js ${major}.x archive for ${node_arch}" >&2
  exit 1
fi

version="${archive#node-}"
version="${version%-${node_arch}.tar.xz}"
case "$version" in
  v"${major}".*) ;;
  *)
    echo "invalid Node.js version from TUNA: $version" >&2
    exit 1
    ;;
esac

base_url="${mirror}/${version}"

echo "downloading ${base_url}/${archive}"
curl -fL --retry 3 --connect-timeout 15 \
  -o "${temp_dir}/${archive}" "${base_url}/${archive}"
curl -fL --retry 3 --connect-timeout 15 \
  -o "${temp_dir}/SHASUMS256.txt" "${base_url}/SHASUMS256.txt"

checksum="$(grep " ${archive}\$" "${temp_dir}/SHASUMS256.txt")"
if [ -z "$checksum" ]; then
  echo "checksum missing for ${archive}" >&2
  exit 1
fi

(
  cd "$temp_dir"
  printf '%s\n' "$checksum" | sha256sum -c -
  tar -xJf "$archive"
)

mkdir -p "$(dirname "$prefix")"
mv "${temp_dir}/node-${version}-${node_arch}" "$prefix"

"${prefix}/bin/node" --version
"${prefix}/bin/npm" --version
echo "Node.js installed at $prefix"
