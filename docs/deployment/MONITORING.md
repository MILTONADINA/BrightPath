# BrightPath Monitoring Setup (UptimeRobot)

This document covers external uptime monitoring for all BrightPath surfaces using UptimeRobot.

---

## Prerequisites

1. Create a free UptimeRobot account at https://uptimerobot.com
2. Generate an API key at https://uptimerobot.com/dashboard#mySettings (Main API Key, not a read-only key)
3. Store the API key securely -- never commit it to the repository

---

## Monitors to Configure

| Monitor Name | URL | Type | Interval | Keyword |
|---|---|---|---|---|
| BrightPath API Health | `https://brightpath-backend-delta.vercel.app/api/v1/health` | HTTP(S) GET | 5 min | `"ok"` |
| BrightPath API Detailed | `https://brightpath-backend-delta.vercel.app/api/v1/health/detailed` | HTTP(S) GET | 5 min | `"healthy"` |
| BrightPath Portal | `https://bright-path-ten.vercel.app` | HTTP(S) | 5 min | -- |
| BrightPath Marketing | `https://marketing-plum-sigma.vercel.app` | HTTP(S) | 5 min | -- |

### Why keyword monitoring for the API?

A simple HTTP 200 check only confirms the web server is responding. The `/health` endpoint returns `{"status":"ok",...}`, so checking for the keyword `"ok"` confirms the application is actually running (not just a reverse proxy or error page returning 200).

The `/health/detailed` endpoint additionally checks database connectivity,
truthfully identifies the process-local cache, and fails Vercel readiness when
the exact Git commit identity is absent. The cache check is **not** evidence
that Redis or any shared cache exists.

Availability monitoring and release provenance are separate. A successful
deployment check must also compare the health response's version to the exact
expected Vercel Git commit SHA. `"unknown"` is a failed provenance check even
when the endpoint returns HTTP 200.

---

## Alert Contacts

Configure at least one alert contact before creating monitors:

| Type | Value | Notes |
|---|---|---|
| Email | `miltonadina@gmail.com` | Primary alert recipient |
| Slack (optional) | Webhook URL | Add via UptimeRobot Slack integration |
| Discord (optional) | Webhook URL | Add via UptimeRobot Discord integration |

To add alert contacts via the dashboard:
1. Go to **My Settings** > **Alert Contacts**
2. Click **Add Alert Contact**
3. Select type (Email, Slack Webhook, Discord Webhook, etc.)
4. Save and note the contact ID for API usage

---

## Automated Setup

A script is provided to create all monitors via the UptimeRobot API v2:

```bash
# From the repository root:
UPTIMEROBOT_API_KEY=your-api-key-here ./scripts/setup-monitoring.sh
```

The script will:
1. Create an email alert contact (or find an existing one)
2. Create all four monitors with the alert contact attached
3. Print a summary with monitor IDs

See `scripts/setup-monitoring.sh` for details.

---

## Status Page

UptimeRobot offers free public status pages.

### Manual Setup (Dashboard)

1. Go to https://uptimerobot.com/dashboard#statusPages
2. Click **Add Status Page**
3. Name: `BrightPath Status`
4. Custom domain (optional): `status.marketing-plum-sigma.vercel.app`
   - Add a CNAME record: `status.marketing-plum-sigma.vercel.app` -> `stats.uptimerobot.com`
5. Select all four monitors to display
6. Save -- the page is live immediately at `https://stats.uptimerobot.com/xxxxx`

### Custom Domain DNS

If using `status.marketing-plum-sigma.vercel.app`:

```
CNAME  status  stats.uptimerobot.com  TTL=3600
```

---

## Health Check Endpoints Reference

### GET /api/v1/health (Basic)

Public, unauthenticated. Returns:

```json
{
  "status": "ok",
  "timestamp": "2026-04-02T12:00:00.000Z"
}
```

### GET /api/v1/health/detailed (Detailed)

Public, unauthenticated. Returns dependency status without exposing internals:

```json
{
  "status": "healthy",
  "version": "<exact Vercel Git commit SHA; unknown is not acceptable>",
  "provider": "vercel",
  "uptime": 86400,
  "checks": {
    "database": { "status": "up" },
    "cache": { "status": "up" },
    "artifact": { "status": "up" }
  }
}
```

When a required check fails, `status` becomes `"degraded"` or `"unhealthy"`
and the endpoint returns HTTP 503. `cache` describes a disposable in-process
optimization; distributed state still belongs in PostgreSQL.

### GET /api/v1/health/database (Full DB Health)

Authenticated (requires valid JWT). Returns detailed database health including function existence checks and query performance. Use for internal diagnostics, not external monitoring.

---

## Cold-Start Behavior

The backend runs as a Vercel serverless function. The first request after a
period of inactivity may incur a cold start. A five-minute probe is an
observation cadence, not a guarantee that Vercel will retain a particular
instance; alert thresholds must be based on measured cold and warm latency.

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| API monitor shows DOWN but site loads in browser | Keyword mismatch or function cold-start timeout | Check that the keyword matches exactly; increase timeout to 30s |
| Portal/Marketing DOWN | DNS not configured or SSL certificate issue | Verify DNS records in `docs/deployment/DOMAIN_SETUP.md` |
| Detailed health shows "degraded" | Database connectivity failure or cache-check exception | Check Vercel function logs and verify `DATABASE_URL`; do not diagnose Redis because BrightPath has no Redis runtime dependency |
| Detailed health reports `version: "unknown"` | Deployed artifact identity is not exposed | Treat release provenance as unverified; expose Vercel's Git commit SHA, redeploy, and compare it with the approved release SHA |
| All monitors DOWN simultaneously | Vercel outage or DNS propagation issue | Check https://www.vercel-status.com |
