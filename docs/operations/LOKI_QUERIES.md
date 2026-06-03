# BrightPath Loki Query Reference

## Setup
- Grafana: http://localhost:3001 (admin/brightpath)
- Loki datasource: http://loki:3100
- All queries use LogQL

---

## Error Monitoring

### All 5xx errors in last hour
```logql
{service="brightpath-backend"} | json | statusCode >= 500
  | line_format "{{.timestamp}} {{.userId}} {{.path}} {{.error}}"
```

### Slow requests (>2 seconds)
```logql
{service="brightpath-backend"} | json | duration > 2000
  | line_format "{{.duration}}ms {{.method}} {{.path}}"
```

---

## Tenant Activity

### All activity for a specific school
```logql
{service="brightpath-backend"} | json
  | tenantId="5a2275bd-7158-4cc3-a3fd-5b6822eec642"
```

### Requests per tenant (top 10)
```logql
sum by (tenantId) (count_over_time(
  {service="brightpath-backend"} | json | tenantId != "" [1h]
)) | topk(10, sum by (tenantId) (count_over_time(
  {service="brightpath-backend"} | json [1h]
)))
```

---

## Audit Trail

### All audit events
```logql
{service="brightpath-backend"} | json | message="AUDIT"
```

### Grade changes by a specific user
```logql
{service="brightpath-backend"} | json | message="AUDIT"
  | resource="Grade" | userId="[user-id]"
```

### All student record changes
```logql
{service="brightpath-backend"} | json | message="AUDIT"
  | resource="Student"
```

---

## Payments

### All payment events
```logql
{service="brightpath-backend"} | json | path=~".*payment.*"
```

### Failed payment attempts
```logql
{service="brightpath-backend"} | json | path=~".*payment.*"
  | statusCode >= 400
```

---

## Authentication

### Failed auth attempts
```logql
{service="brightpath-backend"} | json | statusCode=401
```

### All requests by a specific user
```logql
{service="brightpath-backend"} | json | userId="[user-id]"
```

---

## Notifications

### Notification sends and skips
```logql
{service="brightpath-backend"} | json | message=~".*otification.*"
```

### Skipped notifications (preference disabled)
```logql
{service="brightpath-backend"} | json | message=~".*skipped.*"
```

---

## Sync (Offline Queue)

### All sync operations
```logql
{service="brightpath-backend"} | json | path=~".*sync.*"
```

### Failed sync batches
```logql
{service="brightpath-backend"} | json | path=~".*sync.*"
  | statusCode >= 400
```

---

## Attendance

### Attendance marking events
```logql
{service="brightpath-backend"} | json | path=~".*attendance.*"
  | method="POST"
```

---

## Dashboard Alerts (Grafana)

Configure these as Grafana alerts:
1. **Error rate >5%** in 5min window
2. **P95 latency >3s** in 5min window
3. **Any 500 on payment endpoints** (immediate)
4. **No requests in 10min** (backend down)
