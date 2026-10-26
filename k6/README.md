# k6 Load Testing — BrightPath

Load testing suite for the BrightPath API using [Grafana k6](https://k6.io/).

## Prerequisites

### Install k6

**macOS (Homebrew):**
```bash
brew install k6
```

**Windows (Chocolatey):**
```bash
choco install k6
```

**Windows (winget):**
```bash
winget install k6 --source winget
```

**Linux (Debian/Ubuntu):**
```bash
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg \
  --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D68
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" \
  | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update && sudo apt-get install k6
```

**Docker:**
```bash
docker run --rm -i grafana/k6 run - <k6/scenarios/health.js
```

## Directory Structure

```
k6/
  config.js                         # Shared configuration, auth helpers, base URL
  scenarios/
    health.js                       # Smoke test — /health endpoint
    auth-flow.js                    # Authentication cycle (login + protected endpoint)
    attendance-marking.js           # Teacher bulk attendance for 30 students
    grade-entry.js                  # Teacher sequential grade entry (30 grades)
    finance-dashboard.js            # Admin finance dashboard reads
    full-load.js                    # Combined weighted scenario (ramp/sustain/ramp-down)
  results/                          # Output directory for test results (gitignored)
```

## Running Individual Scenarios

Each scenario can be run independently.

### Against local dev server (default: localhost:3000)

```bash
k6 run k6/scenarios/health.js
k6 run k6/scenarios/auth-flow.js
k6 run k6/scenarios/attendance-marking.js
k6 run k6/scenarios/grade-entry.js
k6 run k6/scenarios/finance-dashboard.js
```

### Against a remote, non-production API

Aim load at a local or staging API you control, never at the live API (INV-SEC-045): the
scenarios send sustained traffic and authenticated requests. `BASE_URL` has no remote default.

```bash
k6 run -e BASE_URL=https://<non-production-api-host>/api/v1 k6/scenarios/health.js
```

### With Supabase Auth (required for authenticated scenarios on a remote API)

```bash
k6 run \
  -e BASE_URL=https://<non-production-api-host>/api/v1 \
  -e SUPABASE_URL=https://your-project.supabase.co \
  -e SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs... \
  -e TEACHER_EMAIL=teacher@test.example.com \
  -e TEACHER_PASSWORD=Test1234! \
  k6/scenarios/attendance-marking.js
```

## Running the Full Load Test

The full load test combines all scenarios with realistic weights:

```bash
k6 run k6/scenarios/full-load.js
```

**Traffic profile:**
- Ramp up: 0 to 50 virtual users over 2 minutes
- Sustained: 50 users for 5 minutes
- Ramp down: 50 to 0 over 1 minute

**Scenario mix:**
| Scenario | Weight | Rationale |
|----------|--------|-----------|
| Health checks | 30% | Monitoring / lightweight |
| Attendance marking | 25% | Morning peak workflow |
| Grade entry | 20% | Teacher workflow |
| Finance dashboard | 15% | Admin reads |
| Auth flow | 10% | Login / token refresh |

## Using the Runner Script

A convenience script runs all scenarios in order and saves results:

```bash
./scripts/run-load-tests.sh
```

Outputs are saved to `k6/results/` with timestamps.

Override the base URL:

```bash
BASE_URL=https://<non-production-api-host>/api/v1 ./scripts/run-load-tests.sh
```

## Saving Results to JSON

k6 can export detailed results for post-processing:

```bash
k6 run --out json=k6/results/health.json k6/scenarios/health.js
```

## Interpreting Results

After a run, k6 prints a summary including:

| Metric | What it means |
|--------|---------------|
| `http_req_duration` | Request latency (avg, med, p90, p95, p99, max) |
| `http_reqs` | Total requests made |
| `http_req_failed` | Percentage of failed requests (non-2xx) |
| `iterations` | Total completed VU iterations |
| `vus` | Current virtual users |
| `checks` | Pass/fail counts for assertions |

**Key thresholds to watch:**

- **p95 latency** — if this exceeds the threshold, the endpoint is too slow under load
- **Error rate** — any rate above the threshold indicates reliability issues
- **Iteration duration** — how long a full user journey takes

**What "passing" looks like:**

```
  ✓ health status is 200
  ✓ response time < 500ms

  checks.........................: 100.00% ✓ 500  ✗ 0
  http_req_duration..............: avg=45ms  min=12ms  p(95)=89ms  max=234ms
  ✓ { p(95)<500 }
```

**What "failing" looks like:**

```
  ✗ response time < 500ms
    ↳  72% — ✓ 360 / ✗ 140

  http_req_duration..............: avg=612ms  min=45ms  p(95)=1823ms  max=4502ms
  ✗ { p(95)<500 }
```

## Recommended Hardware for Testing

**Running k6 (load generator machine):**
- 4+ CPU cores
- 8 GB RAM minimum
- Low-latency network connection to the target
- Run k6 on a separate machine from the API server to avoid resource contention

**For local development testing:**
- A standard dev machine is fine for up to 50 VUs
- Keep the backend running in a separate terminal
- Close other resource-intensive applications

**For production-scale testing (100+ VUs):**
- Dedicated load generator VM (e.g., AWS c5.xlarge, 4 vCPU / 8 GB)
- Run from the same region as the target server to minimize network latency
- Consider k6 Cloud for distributed testing from multiple regions

## Environment Variables Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `BASE_URL` | `http://localhost:3000/api/v1` | API base URL |
| `SUPABASE_URL` | (none) | Supabase project URL for auth |
| `SUPABASE_ANON_KEY` | (none) | Supabase anonymous key for auth |
| `TEACHER_EMAIL` | `teacher@test.example.com` | Test teacher account |
| `TEACHER_PASSWORD` | `Test1234!` | Test teacher password |
| `ADMIN_EMAIL` | `admin@test.example.com` | Test admin account |
| `ADMIN_PASSWORD` | `Test1234!` | Test admin password |
