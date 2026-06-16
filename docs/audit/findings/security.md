# Security Audit Findings

| id | severity | owasp_or_asvs | file:line | root_cause |
|----|----------|---------------|-----------|------------|
| SEC-USAGE-001 | MEDIUM | A09:2021 Security Logging & Monitoring Failures (usage/quota monitoring misreport) | backend/src/analytics/stats-dashboard.service.ts:182-185 | `calculateRealTimeUsage` (GET /analytics/usage/realtime, summary "Calculate real-time usage metrics") returns literal `0` for `sms_sent`, `whatsapp_sent`, `storage_used_mb`, `api_calls`; only `seats_used` (students.count) and `staff_count` (profiles.count) are real Prisma queries. Backing tables exist and are queryable (broadcast_logs.sent_count schema:973; files size_bytes schema:2647). Two portal consumers (PlanSettings.tsx:168-228 "Usage & Limits" card and SubscriptionSettings.tsx:48-50) render these zeros as quota progress bars with 75%/90% color thresholds, so over-quota schools see a false healthy 0%, and quota-warning never fires. |

## SEC-USAGE-001 detail

- **evidence_command:** `grep -n "sms_sent\|whatsapp_sent\|storage_used_mb\|api_calls" backend/src/analytics/stats-dashboard.service.ts && grep -n "usage?.sms_sent\|storage_used_mb\|Usage & Limits" apps/portal/src/components/settings/PlanSettings.tsx`
- **evidence_output:** backend lines 182-185 = literal `0`; portal lines 148 ("Usage & Limits"), 175-228 render sms_sent/whatsapp_sent/storage_used_mb/api_calls as Progress bars.
- **data path:** useUsageTracking.tsx -> analyticsApi.fetchCurrentUsage -> tracking.ts:36-39 calculateRealTimeUsage -> GET /analytics/usage/realtime. Query is always enabled when profile.tenant_id is set; no feature flag gates it.
- **note:** SubscriptionSettings.tsx:40-41 carries a misleading comment ("Real usage figures ... not a fabricated placeholder") that the backend stub contradicts.
- **proposed_fix:** Replace the hardcoded zeros with real tenant-scoped aggregates: `prisma.broadcast_logs.aggregate({ _sum: { sent_count }, where: { tenant_id, channel: 'sms' / 'whatsapp', created_at: { gte: periodStart } } })` for SMS/WhatsApp, and `prisma.files.aggregate({ _sum: { size_bytes }, where: { tenant_id } })` / 1048576 for storage_used_mb. api_calls requires a real request-metering source; if none exists, drop the field from the response and the portal card rather than returning a fabricated 0. All queries MUST be tenant-scoped via getTenantId(userId) (the existing pattern in this service), never via body. NOT in a constrained zone (analytics, not auth/payments/RLS).
