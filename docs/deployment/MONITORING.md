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
| BrightPath API Health | `https://brightpath-1-8lx7.onrender.com/api/v1/health` | HTTP(S) GET | 5 min | `"ok"` |
| BrightPath API Detailed | `https://brightpath-1-8lx7.onrender.com/api/v1/health/detailed` | HTTP(S) GET | 5 min | `"healthy"` |
| BrightPath Portal | `https://bright-path-ten.vercel.app` | HTTP(S) | 5 min | -- |
| BrightPath Marketing | `https://marketing-plum-sigma.vercel.app` | HTTP(S) | 5 min | -- |

### Why keyword monitoring for the API?

A simple HTTP 200 check only confirms the web server is responding. The `/health` endpoint returns `{"status":"ok",...}`, so checking for the keyword `"ok"` confirms the application is actually running (not just a reverse proxy or error page returning 200).

The `/health/detailed` endpoint additionally checks database and Redis connectivity, returning `{"status":"healthy",...}` when all dependencies are up, or `{"status":"degraded",...}` when something is down.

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
  "timestamp": "2026-04-02T12:00:00.000Z",
  "version": "1.0.0",
  "uptime": 86400,
  "checks": {
    "database": { "status": "up", "latencyMs": 12 },
    "redis": { "status": "up" }
  }
}
```

When a dependency is down, `status` becomes `"degraded"` and the failing check shows `"down"`.

### GET /api/v1/health/database (Full DB Health)

Authenticated (requires valid JWT). Returns detailed database health including function existence checks and query performance. Use for internal diagnostics, not external monitoring.

---

## Render Spin-Down Behavior

Render free-tier services spin down after 15 minutes of inactivity. UptimeRobot's 5-minute polling interval keeps the service warm. If you see occasional slow responses (cold starts taking 10-30 seconds), this is expected behavior on the free tier.

To avoid cold starts entirely, upgrade to a paid Render plan with "always on" enabled.

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| API monitor shows DOWN but site loads in browser | Keyword mismatch or Render cold start timeout | Check that the keyword matches exactly; increase timeout to 30s |
| Portal/Marketing DOWN | DNS not configured or SSL certificate issue | Verify DNS records in `docs/deployment/DOMAIN_SETUP.md` |
| Detailed health shows "degraded" | Database or Redis connection failure | Check Render logs; verify DATABASE_URL and REDIS_URL env vars |
| All monitors DOWN simultaneously | Render outage or DNS propagation issue | Check https://render.statuspage.io |
