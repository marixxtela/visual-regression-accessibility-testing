#!/usr/bin/env bash
# Tar up the aggregate report so it can be attached to a release thread.
# Use case: after a release candidate run, ship the html report next to the build artifact.

set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f reports/aggregate/index.html ]; then
  echo "reports/aggregate/index.html not found. Run: npx tsx scripts/aggregate-report.ts" >&2
  exit 1
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
out="reports/aggregate-${stamp}.tar.gz"

tar czf "$out" -C reports aggregate
echo "Wrote $out"
