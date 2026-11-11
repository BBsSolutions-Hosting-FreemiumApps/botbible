#!/usr/bin/env bash
# npm test: bouwen, lokale server (tegen dist/worker.js), vraagpagina-, site- en repo-checks.
set -u
cd "$(dirname "$0")/.."
mkdir -p screenshots
node scripts/build-assets.mjs && node scripts/bundle.mjs || exit 1
node test/local-server.mjs 8799 > test/server.log 2>&1 & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 50); do curl -s -o /dev/null http://127.0.0.1:8799/vraag && break; sleep 0.2; done
RC=0
node test/test-vraag.mjs || RC=1
node test/test-site.mjs || RC=1
node test/test-repo.mjs || RC=1
echo
grep -h "geslaagd$" test/*.log 2>/dev/null >/dev/null
[ $RC -eq 0 ] && echo "NPM TEST: ALLES GESLAAGD" || echo "NPM TEST: ER ZIJN FOUTEN"
exit $RC
