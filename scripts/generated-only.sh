#!/usr/bin/env bash
# Stops if the staged files include anything the daily update should not touch.
# A case study page may change only if build.mjs made it, which its marker shows, so
# hand-made pages are protected without being listed here.
set -euo pipefail
marker='<!-- Built by scripts/build.mjs -->'
odd=''
while IFS= read -r f; do
  case "$f" in
    '' | CHECKSUMS.txt | README.md | llms.txt | sitemap.xml | synced.json | index.html) continue ;;
  esac
  if [[ "$f" =~ ^images/github/[A-Za-z0-9._-]+$ ]]; then continue; fi
  if [[ "$f" =~ ^[a-z0-9-]+\.html$ ]]; then
    ok=yes
    for version in "HEAD:$f" ":$f"; do # before and after; a new or removed page has only one
      if git cat-file -e "$version" 2>/dev/null && [[ "$(git show "$version")" != *"$marker"* ]]; then ok=no; fi
    done
    if [ "$ok" = yes ]; then continue; fi
  fi
  odd+="$f"$'\n'
done < <(git diff --cached --name-only --no-renames)
if [ -n "$odd" ]; then
  echo "Not published. The update changed files it should not touch:"
  printf '%s' "$odd"
  exit 1
fi
