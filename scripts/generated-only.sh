#!/usr/bin/env bash
# Stops if the staged files include anything the daily update should not touch.
set -euo pipefail
staged=$(git diff --cached --name-only --no-renames)
odd=$(printf '%s\n' "$staged" | grep -vE '^(CHECKSUMS\.txt|README\.md|llms\.txt|sitemap\.xml|synced\.json|images/github/[A-Za-z0-9._-]+|[a-z0-9-]+\.html)$' || true)
byhand=$(printf '%s\n' "$staged" | grep -xE '404\.html|ask-onboarding\.html' || true)
if [ -n "$odd$byhand" ]; then
  echo "Not published. The update changed files it should not touch:"
  printf '%s\n' "$odd" "$byhand"
  exit 1
fi
