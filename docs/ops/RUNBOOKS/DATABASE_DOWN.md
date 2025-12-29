# Runbook: Database Down

## Symptoms

- Application shows "Connection refused" errors
- Dashboard fails to load data
- Login fails with network error

---

## Immediate Actions

### 1. Check Supabase Status

Visit: https://status.supabase.com

If Supabase has issues:
- Wait for their resolution
- Post status update to users

### 2. Check Project Status

1. Login to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select project
3. Check if project is paused (free tier auto-pause)
4. If paused: Click "Resume"

### 3. Check Connection Limits

```sql
-- Check active connections
SELECT count(*) FROM pg_stat_activity;
```

If at limit:
- Scale up compute
- Investigate connection leaks

---

## Escalation

| Time | Action |
|------|--------|
| 0-5 min | Check Supabase status |
| 5-15 min | Check project settings |
| 15+ min | Contact Supabase support |

---

## Post-Incident

1. Document root cause
2. Update monitoring if needed
3. Review connection pooling
4. Consider redundancy options

---

## Prevention

- Monitor connection count
- Set up alerts for DB health
- Review query performance
