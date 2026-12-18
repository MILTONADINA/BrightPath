#!/bin/bash
# Practice-only Mac Docker transport proof. No provider, database or credentials.
set -euo pipefail
repo=$(pwd)
project="bp-job-gate-practice-signer-1217-$(date +%s)"
run=$(mktemp -d "${TMPDIR:?}/bp-job-gate-practice-signer-1217-XXXXXX")
name="${project}-practice-signer"
d() {
  python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
  nice -n 10 docker "$@"
}
cleanup() {
  d rm -fv "$name"
}
trap cleanup EXIT
printf 'PRACTICE_PROOF_HOST kernel=%s\n' "$(uname -s)"
printf 'PRACTICE_PROOF project=%s run=%s\n' "$project" "$run"
d run -d --name "$name" --label "com.docker.compose.project=$project" --network none --user root \
  -v "$repo/deploy/selfhost/practice:/gen:ro" -v "$run:/out" -v "$repo/backend/scripts:/scripts:ro" \
  bp-job-p-c4f1:candidate node /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root \
  --instance "$project" --environment "practice-$project" --boot-policy v4 --serve true \
  --socket-dir /tmp/practice-signer --profile-contract-set publication-school \
  --artifact-root /app/dist --response-proof-script /scripts/pre-principal-response-proof.mjs
sleep 3
d logs "$name"
d inspect "$name" --format 'PRACTICE_DOCKER network={{.HostConfig.NetworkMode}} running={{.State.Running}}'
d exec "$name" node -e 'const f=require("fs");for(const p of ["/out/root","/tmp/practice-signer","/tmp/practice-signer/signer.sock"]){const s=f.statSync(p);console.log("PRACTICE_MODE path="+p+" mode="+(s.mode&511).toString(8));}if(f.existsSync("/out/root/signer.sock"))process.exit(1);console.log("PRACTICE_HOST_SHARE socket=absent");'
d exec --user node "$name" node -e 'const s=require("net").createConnection("/tmp/practice-signer/signer.sock");s.on("connect",()=>{console.error("UNEXPECTED_OUTSIDE_ACCESS");process.exit(1)});s.on("error",e=>{if(e.code!=="EACCES")process.exit(1);console.log("PRACTICE_OUTSIDE_UID_REFUSED code="+e.code)});'
d exec "$name" node /gen/gen-practice-release-root.mjs school --out /out/root --socket-dir /tmp/practice-signer \
  --tenant 20000000-0000-4000-8000-00000000000a --school 20000000-0000-4000-8000-0000000000b1
d exec "$name" node -e 'const f=require("fs");const p=JSON.parse(f.readFileSync("/out/root/schools/20000000-0000-4000-8000-0000000000b1/school-profile.signed.json","utf8"));if(p.body.scope.tenant_id!=="20000000-0000-4000-8000-00000000000a"||p.body.scope.leaf_school_id!=="20000000-0000-4000-8000-0000000000b1")process.exit(1);console.log("PRACTICE_SCHOOL_SCOPE synthetic_post_provision_ids=exact");'
cleanup
trap - EXIT
if d container inspect "$name" --format '{{.Name}}' 2>/dev/null; then exit 1; fi
printf 'PRACTICE_PROOF_CLEANUP container=absent volumes=none-created\n'
