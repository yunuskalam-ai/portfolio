#!/usr/bin/env bash
# Waits until the live site serves this exact version. CHECKSUMS.txt covers every page,
# script, style and image, so it only matches once the new version is really out.
set -euo pipefail
site=${1:-$(node -p "JSON.parse(require('fs').readFileSync('content.json')).site")}
want=$(sha256sum < CHECKSUMS.txt)
for ((try = 1; try <= ${TRIES:-48}; try++)); do
  got=$(curl -fsS --max-time 20 "${site}CHECKSUMS.txt?v=$(date +%s)" 2>/dev/null | sha256sum || true)
  if [ "$got" = "$want" ]; then echo "The live site serves this version."; exit 0; fi
  sleep "${PAUSE:-15}"
done
echo "The change reached main, but the live site still serves another version."
exit 1
