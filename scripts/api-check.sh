#!/usr/bin/env bash
# End-to-end API smoke test against a local BriefReady server.
set -u
BASE="http://127.0.0.1:8787/api"
J1=/tmp/br-c1.txt
J2=/tmp/br-c2.txt
rm -f "$J1" "$J2"

step() { printf '\n=== %s ===\n' "$1"; }

step "health"
curl -s "$BASE/health"; echo

step "register user 1"
curl -s -o /tmp/reg1.json -w '%{http_code}\n' -c "$J1" -H 'Content-Type: application/json' -X POST "$BASE/auth/register" \
  -d '{"name":"Jordan Ellis","email":"jordan@example.com","password":"CorrectHorse9!","acceptedTerms":true}'
cat /tmp/reg1.json; echo

step "duplicate registration (expect 409)"
curl -s -o /tmp/reg1b.json -w '%{http_code}\n' -c /tmp/br-dup.txt -H 'Content-Type: application/json' -X POST "$BASE/auth/register" \
  -d '{"name":"Jordan Again","email":"jordan@example.com","password":"CorrectHorse9!","acceptedTerms":true}'
cat /tmp/reg1b.json; echo

step "me with session"
curl -s -b "$J1" "$BASE/auth/me"; echo

step "create brief"
BID=$(curl -s -b "$J1" -H 'Content-Type: application/json' -X POST "$BASE/briefs" \
  -d '{"title":"Northline website","originalRequest":"Need a modern website ASAP","status":"draft"}' | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log(JSON.parse(d).brief.id))")
echo "brief id: $BID"

step "list briefs user 1"
curl -s -b "$J1" "$BASE/briefs" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const j=JSON.parse(d);console.log('count',j.briefs.length,'title',j.briefs[0]?.title)})"

step "register user 2"
curl -s -o /dev/null -w '%{http_code}\n' -c "$J2" -H 'Content-Type: application/json' -X POST "$BASE/auth/register" \
  -d '{"name":"Sam Reed","email":"sam@example.com","password":"AnotherPass9!","acceptedTerms":true}'

step "user 2 brief list (expect 0)"
curl -s -b "$J2" "$BASE/briefs" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>console.log('count',JSON.parse(d).briefs.length))"

step "user 2 reads user 1 brief (expect 404)"
curl -s -o /tmp/foreign.json -w '%{http_code}\n' -b "$J2" "$BASE/briefs/$BID"; cat /tmp/foreign.json; echo

step "email status (unconfigured expected)"
curl -s -b "$J1" "$BASE/email/status"; echo

step "send without config (expect 503)"
curl -s -o /tmp/send.json -w '%{http_code}\n' -b "$J1" -H 'Content-Type: application/json' -X POST "$BASE/emails/send" \
  -d '{"to":"client@example.com","subject":"Questions","body":"Hello, could you confirm the page count please?","briefId":"'"$BID"'"}'
cat /tmp/send.json; echo

step "save draft"
curl -s -o /tmp/draft.json -w '%{http_code}\n' -b "$J1" -H 'Content-Type: application/json' -X POST "$BASE/emails" \
  -d '{"briefId":"'"$BID"'","projectTitle":"Northline website","to":"client@example.com","subject":"A few questions","body":"Draft body","tone":"professional","length":"balanced"}'
cat /tmp/draft.json; echo

step "wrong password (expect 401)"
curl -s -o /dev/null -w '%{http_code}\n' -H 'Content-Type: application/json' -X POST "$BASE/auth/login" \
  -d '{"email":"jordan@example.com","password":"wrongwrong"}'

step "forgot password without email config (expect 503)"
curl -s -o /tmp/forgot.json -w '%{http_code}\n' -H 'Content-Type: application/json' -X POST "$BASE/auth/forgot-password" \
  -d '{"email":"jordan@example.com"}'
cat /tmp/forgot.json; echo

step "logout then me (expect 401)"
curl -s -o /dev/null -w 'logout %{http_code}\n' -b "$J1" -c "$J1" -X POST "$BASE/auth/logout"
curl -s -o /dev/null -w 'me %{http_code}\n' -b "$J1" "$BASE/auth/me"
