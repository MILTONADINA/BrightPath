#!/usr/bin/env bash
# The one entry point that regenerates lib/l10n.
#
#   tool/gen_l10n.sh             write every set's Dart into the app
#   tool/gen_l10n.sh --out DIR   write it into DIR instead
#   tool/gen_l10n.sh --check     write nothing; exit 1, naming the files, when
#                                the app's Dart is not what the tool writes
#
# It writes only into the checkout it lives in, its own temporary folder, or an
# empty --out folder, and refuses (exit 65) a caller standing in another
# checkout, a generated folder or file that is a link leading elsewhere, and an
# --out folder that holds files. It deletes nothing but its temporary folder.
#
# Sets: the main one (l10n.yaml) and every lib/l10n/<set>/<set>_en.arb, as class
# <Set>Localizations in app_localizations_generated/l10n/
# app_localizations_<set>*.dart, beside the main set's files.
#
# Each set is generated in a staging folder, because gen-l10n ignores its flags
# while l10n.yaml exists and takes the current directory as the project. Needs
# `flutter pub get` to have run.
set -euo pipefail

app="$(cd "$(dirname "$0")/.." && pwd -P)"
flutter="${FLUTTER_ROOT:+$FLUTTER_ROOT/bin/}flutter"
generated="lib/l10n/app_localizations_generated/l10n"
out="$app/$generated"
own_output=1
check=0
if [[ "${1:-}" == "--out" ]]; then
  out="${2:?--out needs a directory}"
  own_output=0
elif [[ "${1:-}" == "--check" ]]; then
  check=1
  own_output=0
  out=""
elif [[ $# -gt 0 ]]; then
  echo "usage: tool/gen_l10n.sh [--out DIR | --check]" >&2
  exit 64
fi

refuse() {
  echo "gen_l10n: refused: $1" >&2
  exit 65
}
checkout_of() { git -C "$1" rev-parse --show-toplevel 2>/dev/null || true; }

here="$(checkout_of "$PWD")"
if [[ -n "$here" && "$here" != "$(checkout_of "$app")" ]]; then
  refuse "you are in another checkout ($here); run its own tool/gen_l10n.sh"
fi
if [[ $own_output -eq 0 && -n "$out" && -e "$out" && -n "$(ls -A "$out")" ]]; then
  refuse "--out $out is not empty"
fi
if [[ -n "$out" ]]; then mkdir -p "$out"; fi
if [[ $own_output -eq 1 ]]; then
  real="$(cd "$out" && pwd -P)"
  if [[ "$real/" != "$app/"* ]]; then
    refuse "the generated folder leads outside this checkout: $real"
  fi
  for file in "$out"/*.dart; do
    if [[ -L "$file" ]]; then refuse "$file is a link"; fi
  done
fi
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
if [[ $check -eq 1 ]]; then
  out="$staging/written"
  mkdir "$out"
fi

# A project that looks like the app to gen-l10n and to the formatter it runs.
stage() {
  local project="$staging/$1"
  mkdir -p "$project/.dart_tool" "$project/lib/l10n"
  cp "$app/pubspec.yaml" "$app/analysis_options.yaml" "$project/"
  cp "$app/.dart_tool/package_config.json" "$project/.dart_tool/"
  cp "$app/lib/l10n/design_widgets.header" "$project/lib/l10n/"
  echo "$project"
}

generate() {
  local project="$1"
  if ! (cd "$project" && "$flutter" gen-l10n >"$project/gen.log" 2>&1); then
    cat "$project/gen.log" >&2
    exit 1
  fi
  cp "$project/$generated"/*.dart "$out/"
}

main="$(stage main)"
cp "$app/l10n.yaml" "$main/"
cp "$app"/lib/l10n/*.arb "$main/lib/l10n/"
generate "$main"

for dir in "$app"/lib/l10n/*/; do
  name="$(basename "$dir")"
  [[ -f "$dir${name}_en.arb" ]] || continue
  class="$(printf '%s' "$name" |
    awk -F_ '{ for (i = 1; i <= NF; i++) printf "%s%s", toupper(substr($i, 1, 1)), substr($i, 2) }')"
  project="$(stage "set-$name")"
  cp "$dir"*.arb "$project/lib/l10n/"
  cat >"$project/l10n.yaml" <<YAML
arb-dir: lib/l10n
output-dir: $generated
template-arb-file: ${name}_en.arb
output-localization-file: app_localizations_${name}.dart
output-class: ${class}Localizations
header-file: design_widgets.header
YAML
  generate "$project"
done

if [[ $check -eq 1 ]] && ! diff -rq "$out" "$app/$generated" >&2; then
  echo "gen_l10n: the committed Dart is stale: run tool/gen_l10n.sh" >&2
  exit 1
fi
