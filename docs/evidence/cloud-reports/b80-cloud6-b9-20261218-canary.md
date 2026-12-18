# B9 canary: run the two routed jobs on the self-hosted Linux runners (coordinator only)

Status: NOT RUN. The cloud workers have no Docker daemon and no runner host. Until every step below
prints its expected line, `e2e-tests#e2e-backend` and `schema-validation#generated-types-freshness`
are routed but UNPROVEN on bp-local (verdict b9 finding 2). Do not merge B9 before this passes.

Ref under test: `feature/b80-cloud7-repair-b9-20261218` (B9 plus the repair). Run on the runner host,
from a checkout of that ref: the supervisors read `scripts/ops/runner/Dockerfile` from the checkout
that started them (`image_tag`, scripts/ops/local-actions-runner.sh:108) and build only at `start`.

```bash
set -u
REF=feature/b80-cloud7-repair-b9-20261218
REPO=MILTONADINA/BrightPath
git fetch origin "$REF" && git switch --detach FETCH_HEAD      # a clean checkout or worktree
export DOCKER_HOST="unix://$HOME/.colima/bp-ci/docker.sock"     # the bp-ci VM daemon, never Docker Desktop

# 0. Routing variable. Expect: ["self-hosted","bp-local"]  (unset = ubuntu-latest, which never starts)
gh variable get BP_LINUX_RUNNER --repo "$REPO"

# 1. Image: restart the slots on the new Dockerfile; psql must be major 16.
scripts/ops/local-actions-runner.sh stop
scripts/ops/local-actions-runner.sh start 2                    # expect "building bp-actions-runner:<tag>" once
TAG="bp-actions-runner:$(git hash-object scripts/ops/runner/Dockerfile | cut -c1-10)"
docker run --rm --entrypoint psql "$TAG" --version             # expect: psql (PostgreSQL) 16.<n> ...
docker run --rm --entrypoint docker "$TAG" --version            # expect: Docker version <n> (the Supabase CLI
                                                               # needs it; the hook does not check it: verdict note 7)
docker run --rm --entrypoint /opt/bp/job-started.sh "$TAG"; echo "hook=$?"
                                                               # expect: no ::error line, hook=0
docker ps -a --format '{{.Names}}' | grep -c '^bp-ci-' ; docker volume ls -q | grep -c '^bp-ci-'
                                                               # baseline before the canary; expect 0 and 0

# 2. Collision rounds: two jobs of the SAME kind at once on the shared daemon, then one of each.
gh workflow run e2e-tests.yml --repo "$REPO" --ref "$REF"; gh workflow run e2e-tests.yml --repo "$REPO" --ref "$REF"
#    wait until both runs complete, then:
gh workflow run schema-validation.yml --repo "$REPO" --ref "$REF"; gh workflow run schema-validation.yml --repo "$REPO" --ref "$REF"
#    wait, then one e2e and one schema-validation together:
gh workflow run e2e-tests.yml --repo "$REPO" --ref "$REF"; gh workflow run schema-validation.yml --repo "$REPO" --ref "$REF"

# 3. Evidence per run (6 runs). List them, then for each run id R:
gh run list --repo "$REPO" --branch "$REF" --event workflow_dispatch --limit 10 \
  --json databaseId,workflowName,status,conclusion,createdAt
gh api "repos/$REPO/actions/runs/$R/jobs" --jq '.jobs[] | [.name, .runner_name, .conclusion] | @tsv'
#    expect: "Backend E2E Tests" and "Generated Supabase types match migrations" with runner_name
#    bp-local-<n> and conclusion success. validate-schema also goes to bp-local; advisor-gate is hosted.
gh run view "$R" --repo "$REPO" --log > "run-$R.log"
grep -E 'PASS: 734/734 supabase migrations applied to .* on PostgreSQL 17' "run-$R.log"   # e2e runs
grep -F 'Seed completed successfully.' "run-$R.log"                                         # e2e runs
grep -E 'PREPARED: .* project_id=bp-ci-[0-9a-f]{12} ports=' "run-$R.log"                    # schema runs
#    expect the two schema runs of one round to print DIFFERENT project_id and disjoint ports,
#    and the types step to end without "Supabase types are stale".

# 4. Cleanup on the shared daemon after the last run. Expect 0 and 0, and only bp-local-* runner
#    containers (or none) in docker ps -a.
docker ps -a --format '{{.Names}}' | grep -c '^bp-ci-' ; docker volume ls -q | grep -c '^bp-ci-'
docker ps -a --format '{{.Names}}\t{{.Status}}'
```

Record for each run: run id, job, runner_name, conclusion, and the matched lines above, in the merge
evidence. A failure in any round keeps the job unproven; re-adding it to HOSTED_EXEMPTIONS
(scripts/privileged-runner-rule.mjs) is the rollback, together with `gh variable delete BP_LINUX_RUNNER`
only if other routed jobs are also failing (docs/ops/LOCAL_ACTIONS_RUNNER.md:440).

Decision for the CTO before step 2: a `workflow_dispatch` of schema-validation.yml also runs
`advisor-gate` on ubuntu-latest, which reads `SUPABASE_ACCESS_TOKEN` and queries the hosted project's
advisors (read-only). It already runs on every push to dev/main. Accept that, or cancel that one job
in each dispatched run (`gh run cancel` cancels the whole run, so cancel only after the
generated-types job has finished, or accept the advisor run).
