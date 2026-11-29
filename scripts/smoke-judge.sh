#!/bin/sh

set -eu

api_base="${API_BASE:-http://127.0.0.1:8080}"
admin_username="${ADMIN_USERNAME:-admin}"
admin_password="${ADMIN_PASSWORD:-OpenLuogu2026!}"
cookie_jar="$(mktemp)"
trap 'rm -f "$cookie_jar"' EXIT HUP INT TERM

command -v curl >/dev/null
command -v jq >/dev/null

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

submit() {
  language="$1"
  source_code="$2"
  idempotency_key="$(cat /proc/sys/kernel/random/uuid)"
  payload="$(jq -n \
    --arg language "$language" \
    --arg sourceCode "$source_code" \
    '{language: $language, sourceCode: $sourceCode}')"
  response="$(printf '%s' "$payload" | curl -fsS \
    -b "$cookie_jar" \
    -H "content-type: application/json" \
    -H "x-csrf-token: ${csrf_token}" \
    -H "idempotency-key: ${idempotency_key}" \
    --data-binary @- \
    "${api_base}/api/v1/problems/A1000/submissions")"
  printf '%s' "$response" | jq -er '.id'
}

wait_for_status() {
  submission_id="$1"
  expected_status="$2"
  attempt=0
  while [ "$attempt" -lt 30 ]; do
    attempt=$((attempt + 1))
    sleep 1
    record="$(curl -fsS -b "$cookie_jar" \
      "${api_base}/api/v1/submissions/${submission_id}")"
    status="$(printf '%s' "$record" | jq -r '.status')"
    case "$status" in
      queued|judging) continue ;;
    esac
    if [ "$status" != "$expected_status" ]; then
      printf 'submission %s: expected %s, got %s\n%s\n' \
        "$submission_id" "$expected_status" "$status" "$record" >&2
      exit 1
    fi
    printf '%s %s\n' "$expected_status" "$submission_id"
    return 0
  done
  echo "submission ${submission_id} did not finish within 30 seconds" >&2
  exit 1
}

run_case() {
  expected_status="$1"
  label="$2"
  source_code="$3"
  echo "checking ${label}"
  submission_id="$(submit cpp17 "$source_code")"
  wait_for_status "$submission_id" "$expected_status"
}

run_case accepted AC '#include <iostream>
int main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}'

run_case wrong_answer WA '#include <iostream>
int main(){std::cout<<0;}'

run_case time_limit_exceeded TLE '#include <iostream>
int main(){volatile long long x=0;while(true){++x;}}'

run_case runtime_error RE '#include <cstdlib>
int main(){std::abort();}'

run_case compile_error CE '#include <iostream>
int main( {'

echo "judge status matrix passed"
