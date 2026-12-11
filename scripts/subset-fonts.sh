#!/bin/sh
# Rebuilds fonts/*.woff2, the small font subsets build-profile.mjs embeds in
# each SVG (an SVG shown as an image cannot load fonts from anywhere else).
# Sources are Pilot's site fonts (SIL OFL; licences copied beside them).
set -eu
src="${1:-$HOME/code/pilot/site/fonts}"
out="$(cd "$(dirname "$0")/.." && pwd)/fonts"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
chars="U+0020-007E,U+00B7,U+2014,U+2019,U+2026,U+2192,U+2605"
ft() { uvx --quiet --from 'fonttools[woff]' fonttools "$@"; }
sub() { ft subset "$1" --unicodes="$chars" --flavor=woff2 --layout-features='kern,liga' --output-file="$out/$2.woff2"; }
for w in 300 400 600; do
  ft varLib.instancer "$src/Geist.ttf" wght=$w -q -o "$tmp/geist-$w.ttf"
  sub "$tmp/geist-$w.ttf" "geist-$w"
done
ft varLib.instancer "$src/GeistMono.ttf" wght=400 -q -o "$tmp/geistmono-400.ttf"
sub "$tmp/geistmono-400.ttf" geistmono-400
ft ttLib "$src/Unbounded-700.woff2" --flavor= -o "$tmp/unbounded-700.ttf" 2>/dev/null || cp "$src/Unbounded-700.woff2" "$tmp/unbounded-700.ttf"
sub "$tmp/unbounded-700.ttf" unbounded-700
cp "$src/Geist-OFL.txt" "$src/GeistMono-OFL.txt" "$src/Unbounded-OFL.txt" "$out/"
