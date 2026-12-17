#!/bin/sh
set -eu

lambda_dir="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
build_dir="$lambda_dir/build"
mkdir -p "$build_dir"

stage_dir="$(mktemp -d "$build_dir/.package.XXXXXX")"
trap 'rm -rf -- "$stage_dir"' EXIT
cp "$lambda_dir/index.mjs" "$lambda_dir/package.json" "$lambda_dir/package-lock.json" "$stage_dir/"

docker run --rm --platform linux/arm64 \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  --entrypoint /bin/sh -v "$stage_dir:/work" -w /work \
  public.ecr.aws/lambda/nodejs:22 \
  -ec 'npm ci --omit=dev --no-audit --no-fund && node --check index.mjs'

(
  cd "$stage_dir"
  zip -qr thumbnail.zip index.mjs package.json node_modules
)
mv "$stage_dir/thumbnail.zip" "$build_dir/thumbnail.zip"
printf '%s\n' "$build_dir/thumbnail.zip"
