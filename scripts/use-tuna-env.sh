#!/bin/sh

set -eu

export RUSTUP_DIST_SERVER="https://mirrors.tuna.tsinghua.edu.cn/rustup"
export RUSTUP_UPDATE_ROOT="https://mirrors.tuna.tsinghua.edu.cn/rustup/rustup"
export NODEJS_ORG_MIRROR="https://mirrors.tuna.tsinghua.edu.cn/nodejs-release"
export NVM_NODEJS_ORG_MIRROR="$NODEJS_ORG_MIRROR"

if [ ! -x "${CARGO_HOME:-$HOME/.cargo}/bin/cargo" ]; then
  echo "cargo not found under ${CARGO_HOME:-$HOME/.cargo}/bin" >&2
  exit 127
fi
PATH="${CARGO_HOME:-$HOME/.cargo}/bin:$PATH"
export PATH

if [ "$#" -gt 0 ]; then
  exec "$@"
fi
