# BrightPath Load-Test Harness (k6)

Production-grade load testing for the BrightPath API — from a 30-second CI smoke
to a ramp-to-failure breakpoint, with an explicit **1-billion-user capacity
model** so the numbers you run mean something.

> **Safety first.** This harness **refuses to run against production** unless you
> set `ALLOW_PROD=1` deliberately (see `k6/config.js → assertNotProd`). Load
> tests belong on a dedicated **staging** environment with seeded throwaway data.
> Hammering prod is a self-inflicted DoS. Get explicit go-ahead before any run
> that touches shared infrastructure.

---

## Layout

```
load-tests/
├── k6/
│   ├── config.js      # env parsing, prod guard, token pool, SLO thresholds
│   ├── scenarios.js   # real journeys: health, students, attendance-sync, grades, invoices, mix
│   └── main.js        # entry — PROFILE × SCENARIO → k6 executor + thresholds
├── scripts/
│   └── generate-tokens.mjs   # pre-mint a Supabase JWT pool (dependency-free)
├── package.json       # npm run smoke|load|stress|soak|spike|breakpoint
├── .env.example       # every tunable, documented
└── README.md
```

## Prerequisites

1. **k6** — https://grafana.com/docs/k6/latest/set-up/install-k6/
   (`winget install k6 --source winget` / `brew install k6` / `choco install k6`).
2. A **staging** BrightPath backend (`BASE_URL`) and Supabase project.
3. A **token pool** — seed N test users on staging, then:
   ```bash
   SUPABASE_URL=https://<staging-ref>.supabase.co \
   SUPABASE_ANON_KEY=sb_publishable_... \
   USERS_FILE=./users.json OUT=./tokens.txt \
   npm run tokens
   ```

## Quick start

```bash
cp .env.example .env            # edit BASE_URL + TOKEN_FILE

npm run smoke                   # 1 VU / 30s against /health — proves the setup
npm run smoke:auth              # mixed authed journey, 1 VU — proves tokens work
npm run load                    # ramp to PEAK_VUS, hold, ramp down (the default SLA run)
npm run stress                  # open-model ramp past normal to find the knee
npm run spike                   # 8am attendance-rush surge then drop
npm run breakpoint              # ramp to failure — finds the per-node ceiling
```

Every run is one entry script parameterized by env:

```bash
k6 run k6/main.js \
  -e BASE_URL=https://staging-backend.example.com \
  -e TOKEN_FILE=./tokens.txt \
  -e PROFILE=load -e SCENARIO=mix \
  -e PEAK_VUS=500 -e P95_MS=600 -e ERROR_RATE=0.005
```

| `PROFILE` | Executor | Use |
|-----------|----------|-----|
| `smoke` | constant-vus (1) | CI gate; validate target + auth |
| `load` | ramping-vus | Expected peak; SLA verification |
| `stress` | ramping-arrival-rate | Push past normal; find the knee |
| `soak` | constant-vus (2h) | Leaks / pool exhaustion |
| `spike` | ramping-arrival-rate | Sudden surge → autoscaling response |
| `breakpoint` | ramping-arrival-rate | Ramp to failure → per-node ceiling |

`SCENARIO` ∈ `health | students | attendance | grades | invoices | mix`.

## SLO gates (pass/fail)

A run exits non-zero when thresholds (`k6/config.js → THRESHOLDS`) are breached —
wire `npm run smoke` and `npm run load` into CI as gates. Defaults (tunable):

- `http_req_failed   < 1%`
- `http_req_duration  p95 < 800ms, p99 < 1500ms`
- `trend_attendance_sync p95 < 1000ms`  (the highest-frequency write)
- `checks rate > 99%`

Non-breakpoint profiles also **abort early** if the error rate exceeds 25% for a
sustained minute, so a broken target doesn't burn cloud minutes.

---

## The 1-billion-user capacity model

You never literally drive 1e9 concurrent connections — that's neither
meaningful nor affordable. You **model** the peak the population implies, find a
**single k6 node's** ceiling against staging, then **extrapolate the fleet** and
the **backend provisioning** needed. The harness gives you all three.

### 1. From population to peak

| Quantity | Assumption | Value |
|----------|-----------|-------|
| Registered users | TAM aspiration | 1,000,000,000 |
| Daily active (DAU) | ~20% (weekday, school-bound) | 200,000,000 |
| Effective peak-hour actives | continent spans UTC+0…+3, so the morning attendance rush **smears** over ~4h, not one instant | ~120,000,000 |
| Avg session | short, task-focused (mark attendance / check grade) | ~240 s, ~6 requests |
| **Peak concurrency** | `actives × session_s / 3600` = 120M × 240/3600 | **≈ 8,000,000** |
| **Peak throughput** | `actives × req / 3600` = 120M × 6/3600 | **≈ 200,000 RPS** |
| Design headroom | surge / safety ×1.5 | **~300k RPS, ~12M concurrent** |

Key insight: African timezone spread is a *gift* — it de-synchronizes the
attendance rush. A single-timezone product of the same size would peak far
higher.

### 2. From peak to a k6 fleet

Use the **open model** (`ramping-arrival-rate`) — k6 reuses VUs to hit a target
*request rate*, so you're RPS-bound, not VU-bound. Run `breakpoint` against
staging to measure your real per-node ceiling, then:

```
nodes = ceil(design_RPS / per_node_sustained_RPS)
```

A 4-vCPU k6 node sustains ~10–30k RPS for light JSON. Conservatively 10k RPS/node:

```
300,000 / 10,000 ≈ 30 k6 nodes
```

Distribute with **k6-operator** (Kubernetes) or **Grafana Cloud k6**; both run
this exact script and shard the arrival rate. Set `PEAK_RPS` to the per-node
slice (`design_RPS / nodes`). Example for 30 nodes: `-e PEAK_RPS=10000`.

```bash
# k6-operator (self-hosted, 30 parallel runners)
kubectl apply -f - <<'YAML'
apiVersion: k6.io/v1alpha1
kind: TestRun
metadata: { name: brightpath-300k }
spec:
  parallelism: 30
  script: { configMap: { name: brightpath-k6, file: main.js } }
  arguments: -e PROFILE=stress -e SCENARIO=mix -e PEAK_RPS=10000 -e BASE_URL=https://staging...
YAML
```

### 3. The other half — can the backend serve it?

The load generator is easy; the **system under test** is the real question. At
~200k RPS the bottleneck is never the edge — it's data.

| Layer | At ~200k RPS | What it needs |
|-------|--------------|---------------|
| **Vercel Functions (Fluid Compute)** | reuses instances, Active-CPU billed; autoscales | fine for stateless routes; watch cold-start tail on spikes |
| **Supabase Postgres** | a single primary cannot do 200k mixed TPS | **Supavisor** pooling, **read replicas** for the read-heavy mix (grades/students/invoices lists), tenant **partitioning**, and the existing **Postgres-backed throttler** + idempotency tables to shed/abuse-protect |
| **Auth** | pre-minted token pool means **zero** auth RPS during the test | in prod, cache JWKS; never verify against the auth server per request |
| **Writes (attendance sync)** | bounded but concurrent | the `Serializable` upsert + unique constraints already prevent double-writes; shard hot tenants, batch sync where possible |

**Run order to get a defensible number:**
1. `smoke` → target + auth + harness sane.
2. `load` at expected real peak → confirm SLOs hold.
3. `breakpoint` (single node) → find where p95/error-rate break = **per-node ceiling**.
4. Compute fleet + backend provisioning from §2/§3.
5. `stress`/`spike` at the **provisioned** staging tier → validate the math.
6. `soak` (2h) → no leaks, no pool exhaustion, stable memory.

Document the measured per-node ceiling and the resulting fleet/provisioning in
your capacity plan — that, not a raw "we hit 1B", is the deliverable.

---

## Interpreting output

- **`http_req_duration` p95/p99** — latency SLO. Tail (p99) matters most on spikes.
- **`http_req_failed`** — error rate. >1% sustained = degraded.
- **`trend_*`** — per-journey business latency (attendance sync, students browse).
- **`sync_conflicts_409`** — expected when two clients race the same record; it's
  correct behaviour (last-write-wins), not an error.
- **`vus` vs `vus_max`** in open profiles — if `vus_max` is pinned, raise
  `maxVUs`/`preAllocatedVUs` (the generator, not the target, is saturated).

Export a shareable report: `k6 run ... --out json=results/run.json` or stream to
Grafana/Prometheus (`--out experimental-prometheus-rw`).

## CI integration

```yaml
# smoke as a deploy gate (fast, no infra cost)
- run: npm --prefix load-tests run smoke
  env: { BASE_URL: ${{ secrets.STAGING_URL }} }
```

Schedule `load`/`soak` nightly against staging; reserve `stress`/`breakpoint`
for capacity-planning sessions on an isolated tier.
