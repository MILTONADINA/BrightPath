# Monitoring & Alerting Configuration

This directory contains configuration files for BrightPath's monitoring and alerting infrastructure.

---

## Services Overview

### 1. UptimeRobot (Uptime Monitoring)

- **Purpose**: Website availability checks
- **Check Interval**: 1 minute (paid plan)
- **Config**: `uptimerobot-monitors.json`

### 2. Grafana + Loki (Metrics & Logs)

- **Purpose**: Application metrics and log aggregation
- **Config**: `grafana-dashboards/`, `loki-config.yaml`, `promtail-config.yaml`

### 3. PagerDuty (Incident Management)

- **Purpose**: Alert routing and on-call management
- **Config**: `pagerduty-services.json`

### 4. Sentry (Error Tracking)

- **Purpose**: Application error monitoring
- **Config**: Already configured in `src/main.tsx`

---

## Quick Setup

### UptimeRobot

1. Create account at https://uptimerobot.com
2. Import monitors: Settings > Import Monitors > `uptimerobot-monitors.json`
3. Configure alert contacts (Email, SMS, Slack)

### Grafana + Loki

```bash
# Using Docker Compose (already configured)
cd monitoring/
docker-compose up -d

# Access Grafana: http://localhost:3000
# Login: admin / the GRAFANA_ADMIN_PASSWORD in .env. There is no default: compose refuses to start
# without it, and deploy.sh generates a random one in a mode-600 .env. All ports bind to 127.0.0.1;
# from another machine use an SSH tunnel (ssh -L 3000:127.0.0.1:3000 host) or an authenticating proxy.
```

### PagerDuty

1. Create account at https://www.pagerduty.com
2. Create service for BrightPath
3. Configure escalation policy
4. Import integration from `pagerduty-services.json`

---

## Alert Severity Levels

| Level             | Response Time | Notification                 |
| ----------------- | ------------- | ---------------------------- |
| **Critical (P0)** | <15 min       | PagerDuty + SMS + Phone Call |
| **High (P1)**     | <1 hour       | PagerDuty + Slack            |
| **Medium (P2)**   | <4 hours      | Slack                        |
| **Low (P3)**      | <24 hours     | Email                        |

---

## Files in This Directory

| File                        | Purpose                                  |
| --------------------------- | ---------------------------------------- |
| `uptimerobot-monitors.json` | UptimeRobot monitor configurations       |
| `grafana-dashboards/`       | Grafana dashboard JSON exports           |
| `loki-config.yaml`          | Loki log aggregation config              |
| `promtail-config.yaml`      | Promtail log shipping config             |
| `pagerduty-services.json`   | PagerDuty service and integration config |
| `alert-rules.yaml`          | Alert threshold definitions              |

---

## Monitoring Endpoints

### Health Checks

- Application: `https://app.brightpath.education/api/health`
- Database: Via Supabase Edge Function
- API: `https://app.brightpath.education/api/status`

### Key Metrics

- Response time P95 < 3s
- Error rate < 1%
- Database CPU < 70%
- Memory usage < 80%
- Payment success rate > 95%

---

## Maintenance

- **Weekly**: Review alert rules, adjust thresholds
- **Monthly**: Archive old logs, update dashboards
- **Quarterly**: Review on-call rotation, update runbooks
