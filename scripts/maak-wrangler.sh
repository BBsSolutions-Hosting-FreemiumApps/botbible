#!/usr/bin/env bash
# Maakt een LOKALE wrangler.toml (staat in .gitignore) uit env-bestanden met ids en niet-geheime vars.
# Gebruik:  scripts/maak-wrangler.sh [cloudflare.env] [antwoord.env]
#   of via env: CLOUDFLARE_ENV_FILE=... ANTWOORD_ENV_FILE=... scripts/maak-wrangler.sh
# Standaard: ../geheim/cloudflare.env en ../geheim/antwoord.env, relatief aan de repo-map.
# Herkende sleutels (KEY=waarde, één per regel):
#   ACCOUNT_ID, DATA_KV_ID, VRAGEN_KV_ID, COMPATIBILITY_DATUM, VRAAGBOT_WEBHOOK_URL, SENDER_KEY_HEADER, TURNSTILE_SITEKEY
# Geheimen (TURNSTILE_SECRET, VRAAGBOT_SENDER_KEY, ANTWOORD_SLEUTEL, RL_ZOUT) worden NOOIT in wrangler.toml gezet;
# die gaan via `wrangler secret put` of de Cloudflare-API (zie docs/deploy.md). De env-bestanden worden alleen gelezen, niet uitgevoerd.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CF_ENV="${1:-${CLOUDFLARE_ENV_FILE:-$REPO/../geheim/cloudflare.env}}"
AW_ENV="${2:-${ANTWOORD_ENV_FILE:-$REPO/../geheim/antwoord.env}}"
UIT="${WRANGLER_UIT:-$REPO/wrangler.toml}"
declare -A V=()
TOEGESTAAN=" ACCOUNT_ID DATA_KV_ID VRAGEN_KV_ID COMPATIBILITY_DATUM VRAAGBOT_WEBHOOK_URL SENDER_KEY_HEADER TURNSTILE_SITEKEY "
lees() {
  local f="$1"
  if [[ ! -f "$f" ]]; then echo "Let op: $f niet gevonden, overgeslagen" >&2; return; fi
  while IFS= read -r regel || [[ -n "$regel" ]]; do
    regel="${regel%$'\r'}"
    [[ "$regel" =~ ^[[:space:]]*(#|$) ]] && continue
    [[ "$regel" =~ ^[[:space:]]*(export[[:space:]]+)?([A-Z_][A-Z0-9_]*)=(.*)$ ]] || continue
    local k="${BASH_REMATCH[2]}" w="${BASH_REMATCH[3]}"
    w="${w#\"}"; w="${w%\"}"; w="${w#\'}"; w="${w%\'}"
    if [[ "$TOEGESTAAN" == *" $k "* ]]; then V[$k]="$w"; fi   # al het andere (zoals geheimen) wordt genegeerd
  done < "$f"
  return 0
}
lees "$CF_ENV"; lees "$AW_ENV"
w() { local k="$1" p="$2"; local x="${V[$k]:-}"; if [[ -z "$x" ]]; then echo "Let op: $k ontbreekt, plekhouder $p blijft staan" >&2; x="$p"; fi
      if [[ "$x" == *'"'* || "$x" == *'\'* || "$x" == *$'\n'* ]]; then echo "Fout: ongeldige tekens in $k" >&2; exit 1; fi; printf '%s' "$x"; }
for k in DATA_KV_ID VRAGEN_KV_ID ACCOUNT_ID; do
  if [[ -n "${V[$k]:-}" && ! "${V[$k]}" =~ ^[0-9a-f]{32}$ ]]; then echo "Let op: $k lijkt geen Cloudflare-id (32 hex-tekens)" >&2; fi
done
{
  echo "# GEGENEREERD door scripts/maak-wrangler.sh – staat in .gitignore, niet committen."
  echo "name = \"studiebot\""
  echo "main = \"dist/worker.js\""
  echo "compatibility_date = \"$(w COMPATIBILITY_DATUM '[COMPATIBILITY-DATUM]')\""
  if [[ -n "${V[ACCOUNT_ID]:-}" ]]; then echo "account_id = \"$(w ACCOUNT_ID '[ACCOUNT-ID]')\""; fi
  echo "workers_dev = false"
  echo "routes = [ { pattern = \"studiebot.bbss.pro\", custom_domain = true } ]"
  echo
  echo "[[kv_namespaces]]"; echo "binding = \"DATA\""; echo "id = \"$(w DATA_KV_ID '[DATA-KV-ID]')\""
  echo; echo "[[kv_namespaces]]"; echo "binding = \"VRAGEN_KV\""; echo "id = \"$(w VRAGEN_KV_ID '[VRAGEN-KV-ID]')\""
  echo; echo "[vars]"
  echo "VRAAGBOT_WEBHOOK_URL = \"$(w VRAAGBOT_WEBHOOK_URL '[VRAAGBOT-WEBHOOK-URL]')\""
  echo "SENDER_KEY_HEADER = \"$(w SENDER_KEY_HEADER '[SENDER-KEY-HEADER]')\""
  echo "TURNSTILE_SITEKEY = \"$(w TURNSTILE_SITEKEY '[TURNSTILE-SITEKEY]')\""
  echo; echo "# Secrets NIET hier: TURNSTILE_SECRET, VRAAGBOT_SENDER_KEY, ANTWOORD_SLEUTEL, RL_ZOUT (zie docs/deploy.md)"
} > "$UIT.tmp"
mv "$UIT.tmp" "$UIT"
echo "Geschreven: $UIT"
