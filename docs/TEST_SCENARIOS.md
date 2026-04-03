# BrightPath Test Scenarios

## Testing Layers

| Layer | Tool | Trigger | Target |
|-------|------|---------|--------|
| Static Analysis | ESLint, TypeScript strict, Semgrep | Every commit | < 2 min |
| Unit Tests | Jest (backend), Vitest (portal) | Every PR | < 8 min |
| API Tests | Bruno CLI | Every PR | < 3 min |
| E2E Tests | Playwright | Merge to main | < 15 min |
| Security Scan | Semgrep + Gitleaks | Weekly cron + PR | < 5 min |
| DB Integrity | pgTAP via supabase test db | Pre-launch | < 2 min |
| Load Tests | k6 | Pre-launch milestone | < 10 min |

## Critical Test Scenarios (Must Pass Before Launch)

### Authentication
- [ ] Admin can sign up and create school
- [ ] Teacher can accept invitation and log in
- [ ] Parent can accept invitation and log in
- [ ] Student can log in with credentials
- [ ] Bursar can log in and see finance dashboard
- [ ] Invalid credentials return uniform error (no enumeration)
- [ ] Account locks after 5 failed attempts
- [ ] Locked account auto-unlocks after 30 minutes
- [ ] Password reset flow works end-to-end
- [ ] Social login (Google, Microsoft) redirects correctly

### Tenant Isolation (HIGHEST PRIORITY)
- [ ] Tenant A admin cannot see Tenant B students via URL manipulation
- [ ] Tenant A admin cannot see Tenant B grades
- [ ] Tenant A admin cannot see Tenant B payments
- [ ] Tenant A admin cannot see Tenant B attendance
- [ ] Cross-tenant API calls return 403/404 (not 200)
- [ ] RLS policies block direct DB access across tenants

### RBAC
- [ ] Teacher cannot access /finance routes
- [ ] Parent cannot access /admin routes
- [ ] Student cannot access /staff routes
- [ ] Bursar can access finance but not student management
- [ ] Platform admin can access all tenants
- [ ] HOD can verify grades but not release them

### School Onboarding
- [ ] New school admin completes 10-step wizard
- [ ] School provisioning creates tenant + organization
- [ ] Admin can invite teacher via email
- [ ] Teacher receives invitation and creates account
- [ ] Admin can enroll students
- [ ] Admin can set up fee structures
- [ ] Admin can configure academic year + terms

### Fee Payment (M-Pesa)
- [ ] Parent sees outstanding fees
- [ ] M-Pesa STK Push initiates correctly
- [ ] Payment status polling works
- [ ] Successful payment updates invoice balance
- [ ] Duplicate callback is handled (idempotency)

### Attendance
- [ ] Teacher marks attendance for a class
- [ ] Bulk attendance saves correctly
- [ ] Parent can view child's attendance
- [ ] Attendance works offline (Flutter)
- [ ] Offline data syncs when back online

### Grades
- [ ] Teacher enters grades for assessment
- [ ] Auto letter grade calculation works
- [ ] HOD verifies grades
- [ ] Principal releases grades
- [ ] Parent views child's grades
- [ ] Student views own grades

### Notifications
- [ ] SSE connection establishes on login
- [ ] SSE auto-reconnects on disconnect
- [ ] Push notification registration (FCM)
- [ ] Email notifications send via Resend

## Automation Status

| Scenario Group | Automated Tests | Manual Only | Gap |
|----------------|:-:|:-:|:-:|
| Authentication | 12 (Playwright) | 0 | Covered |
| Tenant Isolation | 3 (Playwright) + pgTAP | 0 | Covered |
| RBAC | 5 (Playwright) | 5 | Partial |
| Onboarding | 0 | 10 | Gap |
| Fee Payment | 1 (Playwright) | 4 | Gap |
| Attendance | 1 (Backend) | 4 | Gap |
| Grades | 2 (Backend) | 4 | Gap |
| Notifications | 0 | 4 | Gap |
