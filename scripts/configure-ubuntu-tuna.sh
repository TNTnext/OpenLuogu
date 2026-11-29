#!/bin/sh

set -eu

if [ "$(id -u)" -ne 0 ]; then
  echo "run as root" >&2
  exit 1
fi

if [ ! -r /etc/os-release ]; then
  echo "/etc/os-release not found" >&2
  exit 1
fi

# shellcheck disable=SC1091
. /etc/os-release

if [ "${ID:-}" != "ubuntu" ]; then
  echo "this script only supports Ubuntu" >&2
  exit 1
fi

case "${VERSION_ID:-}" in
  24.04) codename="noble" ;;
  *) codename="${UBUNTU_CODENAME:-${VERSION_CODENAME:-}}" ;;
esac

if [ -z "$codename" ]; then
  echo "unable to determine Ubuntu codename" >&2
  exit 1
fi

sources="/etc/apt/sources.list.d/ubuntu.sources"
backup="${sources}.bak"

if [ -f "$sources" ] && ! grep -q "mirrors.tuna.tsinghua.edu.cn/ubuntu/" "$sources"; then
  if [ ! -e "$backup" ]; then
    cp -a "$sources" "$backup"
  fi
fi

temp_file="$(mktemp)"
trap 'rm -f "$temp_file"' EXIT HUP INT TERM

cat >"$temp_file" <<EOF
Types: deb
URIs: https://mirrors.tuna.tsinghua.edu.cn/ubuntu/
Suites: ${codename} ${codename}-updates ${codename}-backports
Components: main universe restricted multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg

Types: deb
URIs: https://mirrors.tuna.tsinghua.edu.cn/ubuntu/
Suites: ${codename}-security
Components: main universe restricted multiverse
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
EOF

install -m 0644 "$temp_file" "$sources"

echo "APT sources now use https://mirrors.tuna.tsinghua.edu.cn/ubuntu/"
echo "backup: $backup"
echo "next: apt-get update"
