# Troubleshooting Guide

**System:** SchoolHub Africa
**Audience:** Support Team, Engineers
**Date:** November 7, 2025

---

## Common Issues & Solutions

### Authentication Issues

#### Issue: Cannot Log In

**Symptoms:**
- "Invalid credentials" error
- Login form doesn't respond
- Stuck on login page

**Causes:**
1. Incorrect email/password
2. Account not verified
3. Account suspended
4. Rate limit reached
5. Database connectivity

**Solutions:**

**For User:**
1. Verify email/password correct
2. Check email for verification link
3. Try password reset
4. Wait 15 minutes (if rate limited)
5. Contact administrator

**For Admin:**
```sql
-- Check user account status
SELECT id, email, email_confirmed_at, created_at
FROM auth.users
WHERE email = '[user-email]';

-- Check if rate limited
-- (Check logs for rate limit messages)

-- Verify user profile
SELECT * FROM profiles WHERE email = '[user-email]';

-- Check user roles
SELECT * FROM user_roles WHERE user_id = '[user-id]';
```

**Fix:**
- Resend verification email
- Reset password
- Clear rate limit
- Check firewall rules

#### Issue: Session Expired

**Symptoms:**
- Suddenly logged out
- "Session expired" message
- Redirect to login

**Causes:**
1. Normal session timeout (1 hour)
2. Token revoked
3. Security policy change

**Solutions:**
- Log in again
- Check "Remember me" for longer sessions
- Contact support if happens frequently

---

### Performance Issues

#### Issue: Slow Page Load

**Symptoms:**
- Pages take >3 seconds to load
- Spinning loader indefinitely
- Timeout errors

**Diagnosis:**
```bash
# Check Web Vitals
# Open browser console and check Web Vitals logs

# Check network tab
# Look for slow requests (>1s)

# Check Sentry performance
# https://sentry.io/[project]/performance/
```

**Common Causes:**
1. Large database query
2. Network congestion
3. CDN cache miss
4. Too many simultaneous requests
5. Client device slow

**Solutions:**

**Immediate:**
- Refresh page
- Clear browser cache
- Check internet connection
- Try different browser

**For Engineers:**
```sql
-- Find slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;

-- Check database load
SELECT * FROM pg_stat_activity;
```

**Fix:**
- Optimize slow queries
- Add database indexes
- Enable query caching
- Reduce data fetched

#### Issue: High Memory Usage

**Symptoms:**
- Browser tab crashes
- "Out of memory" errors
- Device slowdown

**Causes:**
1. Memory leak in code
2. Too much data loaded
3. Large file uploads
4. Infinite loop

**Solutions:**
- Reload page
- Close other tabs
- Reduce data page size
- Report to engineering

---

### Data Issues

#### Issue: Missing Data

**Symptoms:**
- Expected data not showing
- Empty tables/lists
- "No results" when should have data

**Diagnosis:**
```sql
-- Check if data exists
SELECT COUNT(*) FROM students WHERE tenant_id = '[tenant-id]';

-- Check RLS policies
SET ROLE authenticated;
SELECT * FROM students LIMIT 5;
```

**Causes:**
1. Wrong tenant context
2. RLS policy blocking
3. Data not yet synced
4. Filter too strict

**Solutions:**
- Verify correct school selected
- Check filters/search terms
- Refresh page
- Check permissions

#### Issue: Data Not Saving

**Symptoms:**
- Changes don't persist
- "Save" button does nothing
- Error message on save

**Diagnosis:**
1. Check browser console for errors
2. Check network tab for failed requests
3. Check Sentry for server errors

**Causes:**
1. Validation error
2. Permission denied
3. Database constraint violation
4. Network error

**Solutions:**
- Fix validation errors shown
- Check field requirements
- Verify permissions
- Try again

---

### Payment Issues

#### Issue: M-Pesa Payment Not Processing

**Symptoms:**
- STK push not received
- Payment stuck in "pending"
- "Payment failed" error

**Diagnosis:**
```sql
-- Check payment status
SELECT * FROM payments
WHERE invoice_id = '[invoice-id]'
ORDER BY created_at DESC;

-- Check M-Pesa integration
SELECT * FROM integration_settings
WHERE integration_type = 'mpesa';
```

**Causes:**
1. Phone number format wrong
2. User cancelled STK push
3. Insufficient balance
4. M-Pesa API down
5. Wrong credentials

**Solutions:**

**For User:**
- Verify phone number format (+254...)
- Check M-Pesa balance
- Approve STK push prompt
- Try again after 5 minutes

**For Admin:**
- Verify M-Pesa credentials
- Check webhook URL configured
- Test with small amount first
- Check M-Pesa API status

**Emergency:**
- Enable manual payment recording
- Finance team verifies via bank statement

#### Issue: Stripe Payment Failing

**Check:**
1. Stripe integration enabled
2. API keys configured
3. Webhook endpoint accessible
4. Card details correct

**Fix:**
- Verify Stripe configuration
- Check webhook URL
- Test with test cards first
- Contact Stripe support

---

### UI/UX Issues

#### Issue: Page Not Responsive on Mobile

**Symptoms:**
- Horizontal scroll on mobile
- Buttons too small
- Text too small
- Layout broken

**Report to Engineering:**
- Device model
- Browser version
- Screenshot
- Steps to reproduce

**Workaround:**
- Rotate to landscape
- Zoom in
- Use desktop version
- Try different browser

#### Issue: Dark Mode Not Working

**Check:**
1. Theme setting (Settings → Appearance)
2. System preference
3. Browser support

**Fix:**
- Toggle theme manually
- Clear local storage
- Refresh page

---

### Notification Issues

#### Issue: Not Receiving Notifications

**Symptoms:**
- No notification badge
- Missing important alerts
- Emails not arriving

**Causes:**
1. Notifications disabled
2. Email in spam
3. Integration not configured
4. Browser notifications blocked

**Solutions:**
1. Check Settings → Notifications
2. Check email spam folder
3. Allow browser notifications
4. Verify email address correct
5. Test send notification

#### Issue: Too Many Notifications

**Solutions:**
1. Go to Settings → Notifications
2. Customize notification preferences
3. Disable non-critical notifications
4. Set digest mode (daily summary)

---

### Report Issues

#### Issue: Report Generation Fails

**Symptoms:**
- "Error generating report"
- PDF download fails
- Report incomplete

**Causes:**
1. Too much data
2. Timeout
3. Missing data
4. Permission issue

**Solutions:**
- Reduce date range
- Filter by class
- Try smaller report
- Contact support

#### Issue: Report Data Incorrect

**Verify:**
- Date range selected
- Filters applied
- Student/class selection
- Data recently updated

**If still incorrect:**
- Report to support with:
  - Report type
  - Parameters used
  - Expected vs actual
  - Screenshot

---

## Browser-Specific Issues

### Chrome/Edge

**Cache Issues:**
```
1. Open DevTools (F12)
2. Right-click refresh button
3. Select "Empty Cache and Hard Reload"
```

**Service Worker Issues:**
```javascript
// In console
navigator.serviceWorker.getRegistrations()
  .then(regs => regs.forEach(reg => reg.unregister()))
```

### Safari

**Private Browsing:**
- Some features don't work in private mode
- Use normal browsing mode

**Cookie Settings:**
- Enable cookies for site to work
- Check Settings → Safari → Privacy

### Firefox

**Tracking Protection:**
- May block some features
- Add site to exceptions if needed

---

## Network Issues

### Issue: "Network Error" or "Failed to Fetch"

**Check:**
1. Internet connection active
2. VPN not interfering
3. Firewall not blocking
4. DNS resolving correctly

**Test:**
```bash
# Test connectivity
ping schoolhub.africa

# Test DNS
nslookup schoolhub.africa

# Test HTTPS
curl -I https://schoolhub.africa
```

**Solutions:**
- Check WiFi connection
- Disable VPN temporarily
- Try mobile data
- Contact IT support

### Issue: Intermittent Connection

**Symptoms:**
- Works sometimes, fails other times
- Timeout errors
- Slow loading

**Solutions:**
- Enable offline mode (automatic)
- Queue operations will retry
- Check network stability
- Contact ISP if persistent

---

## Offline Mode

### Issue: Offline Indicator Showing When Online

**Check:**
1. Internet connection actually working
2. Backend services online
3. Browser network mode

**Fix:**
```javascript
// In console, check connection
navigator.onLine

// Force online check
window.dispatchEvent(new Event('online'));
```

### Issue: Changes Not Syncing When Back Online

**Check:**
1. Offline queue status
2. Browser storage not full
3. Authentication still valid

**Fix:**
- Wait 30 seconds (automatic retry)
- Refresh page to force sync
- Clear offline queue if necessary

---

## Admin Tools

### Clear User Session

```sql
-- Force logout user (if stuck/security issue)
-- They'll need to log in again
DELETE FROM auth.sessions
WHERE user_id = '[user-id]';
```

### Reset User Password

```bash
# Via Supabase dashboard
# 1. Go to Authentication → Users
# 2. Find user
# 3. Click "Send password reset"
```

### Check System Health

```bash
# Health endpoint
curl https://schoolhub.africa/api/health

# Database check
psql [connection-string] -c "SELECT 1;"

# Edge functions check
curl https://[project].supabase.co/functions/v1/health
```

---

## When to Escalate

### To Engineering Team

- Issue persists >30 minutes
- Affects multiple users
- Data integrity concern
- Security concern
- Unknown error

### To Management

- Major incident (P0/P1)
- User complaints escalating
- Media attention
- Regulatory concern

---

## Support Contacts

**User Support:** support@schoolhub.africa
**Technical Support:** techsupport@schoolhub.africa
**Emergency:** [On-call phone]
**Security Issues:** security@schoolhub.africa

**Response Times:**
- P0: 15 minutes
- P1: 1 hour
- P2: 4 hours
- P3: Next business day

---

## FAQ - Frequently Asked Questions

**Q: How do I reset my password?**
A: Click "Forgot Password" on login page, check email for reset link.

**Q: Why can't I see certain features?**
A: Features depend on your role and school's subscription plan. Contact your administrator.

**Q: How do I add a new student?**
A: Go to Students → Add Student. You need teacher/admin role.

**Q: How do I pay fees?**
A: Go to Fees → Select invoice → Pay with M-Pesa or other method.

**Q: Why are grades not showing?**
A: Grades must be released by the principal before students/parents can see them.

**Q: How do I mark attendance?**
A: Go to Attendance → Select class → Mark students present/absent.

**Q: Can I use the system offline?**
A: Yes! PWA works offline. Changes sync when back online.

**Q: How do I export data?**
A: Most pages have an "Export" button for CSV/PDF downloads.

---

**Last Updated:** November 7, 2025
**Owner:** Support Team
**Contributions:** Engineering Team

