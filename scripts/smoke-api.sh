#!/bin/sh

set -eu

api_base="${API_BASE:-http://127.0.0.1:8080}"
admin_username="${ADMIN_USERNAME:-admin}"
admin_password="${ADMIN_PASSWORD:-OpenLuogu2026!}"
cookie_jar="$(mktemp)"
trap 'rm -f "$cookie_jar"' EXIT HUP INT TERM

command -v curl >/dev/null
command -v jq >/dev/null

curl -fsS "${api_base}/health/live" | jq -e '.status == "ok"' >/dev/null
curl -fsS "${api_base}/health/ready" | jq -e '.status == "ready"' >/dev/null
curl -fsS "${api_base}/api/v1/problems" \
  | jq -e '.items | map(.slug) | index("A1000") != null' >/dev/null

login_payload="$(jq -n \
  --arg account "$admin_username" \
  --arg password "$admin_password" \
  '{account: $account, password: $password}')"
login_response="$(curl -fsS \
  -c "$cookie_jar" \
  -H "content-type: application/json" \
  --data-binary "$login_payload" \
  "${api_base}/api/v1/auth/login")"
csrf_token="$(printf '%s' "$login_response" | jq -er '.csrfToken')"

source_code='#include <iostream>
int main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}'
submission_payload="$(jq -n \
  --arg language cpp17 \
  --arg sourceCode "$source_code" \
  '{language: $language, sourceCode: $sourceCode}')"
idempotency_key="smoke-api-$(date +%s)-$$"
submission_response="$(printf '%s' "$submission_payload" | curl -fsS \
  -b "$cookie_jar" \
  -H "content-type: application/json" \
  -H "x-csrf-token: ${csrf_token}" \
  -H "idempotency-key: ${idempotency_key}" \
  --data-binary @- \
  "${api_base}/api/v1/problems/A1000/submissions")"
submission_id="$(printf '%s' "$submission_response" | jq -er '.id')"
duplicate_response="$(printf '%s' "$submission_payload" | curl -fsS \
  -b "$cookie_jar" \
  -H "content-type: application/json" \
  -H "x-csrf-token: ${csrf_token}" \
  -H "idempotency-key: ${idempotency_key}" \
  --data-binary @- \
  "${api_base}/api/v1/problems/A1000/submissions")"
duplicate_id="$(printf '%s' "$duplicate_response" | jq -er '.id')"
test "$submission_id" = "$duplicate_id"

attempt=0
while [ "$attempt" -lt 30 ]; do
  attempt=$((attempt + 1))
  sleep 1
  record="$(curl -fsS -b "$cookie_jar" "${api_base}/api/v1/submissions/${submission_id}")"
  status="$(printf '%s' "$record" | jq -r '.status')"
  case "$status" in
    queued|judging) continue ;;
    accepted)
      printf '%s\n' "$record" | jq '{id, status, score, cases}'
      exit 0
      ;;
    *)
      printf '%s\n' "$record" | jq '{id, status, score, compileOutput, cases}' >&2
      exit 1
      ;;
  esac
done

echo "submission ${submission_id} did not finish within 30 seconds" >&2
exit 1
