# BrightPath Full Platform Smoke Test — Cursor Agent Prompt

> **IMPORTANT: This is a READ-ONLY audit. DO NOT modify any code, files, or configuration.**
> Your job is to TEST and REPORT, not to fix anything.

## Your Role

You are a QA engineer performing a comprehensive smoke test of the BrightPath multi-surface SaaS platform for African education management. You must test every surface, every feature, every user flow, and produce a detailed report.

## Platform Architecture

| Surface | Tech | URL |
|---------|------|-----|
| Backend API | NestJS | http://localhost:3000/api/v1 |
| Web Portal | React/Vite/MUI | http://localhost:8080 |
| Marketing Site | Next.js/MUI | http://localhost:3001 |
| Flutter Native | Flutter | Android/iOS phone app |
| Supabase | PostgreSQL + Auth | https://goyccjlekcczyyjipcqx.supabase.co |

## Step 0: Environment Setup

Before testing, start all services:

```bash
# Terminal 1: Backend
cd /Users/milto/Projects/BrightPath/backend
cp .env.example .env  # if .env doesn't exist
pnpm run start:dev

# Terminal 2: Frontend
cd /Users/milto/Projects/BrightPath
pnpm --filter portal dev

# Terminal 3: Marketing site
cd /Users/milto/Projects/BrightPath/apps/marketing
pnpm --filter marketing dev
```

Wait for all services to be running before proceeding.

## Step 1: Backend Health Check

Run these curl commands and report the results:

```bash
# Health endpoint
curl -s http://localhost:3000/api/v1/health | jq .

# Swagger docs accessible
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/docs

# Version check (public endpoint)
curl -s http://localhost:3000/api/v1/app/version-check | jq .
```

**Report:**
- [ ] Health endpoint returns `{ success: true }`
- [ ] Swagger UI loads (HTTP 200 or 301)
- [ ] Version check returns version info
- List any errors

## Step 2: Database Connectivity

```bash
# Database connectivity (requires auth token)
# First get a token by logging in via Supabase
curl -s http://localhost:3000/api/v1/health
```

**Report:**
- [ ] Backend can connect to Supabase PostgreSQL
- [ ] RLS policies are active
- List any connection errors

## Step 3: Frontend Loading

Open http://localhost:8080 in browser and check:

```bash
# Or via curl
curl -s -o /dev/null -w "%{http_code}" http://localhost:8080
```

**Report:**
- [ ] Landing page loads without white screen
- [ ] No JavaScript console errors
- [ ] MUI theme applied (brand colors visible)
- [ ] No Tailwind classes in DOM (inspect elements — should see MUI sx styles, not className with Tailwind)
- [ ] Service worker registers (check Application tab)
- [ ] Responsive at 360px width (no horizontal scroll)

## Step 4: Auth Flow

### 4a. Sign Up Flow
1. Navigate to /auth
2. Click "Sign Up"
3. Fill in: email, password, confirm password
4. Submit

**Report:**
- [ ] Sign up form renders correctly
- [ ] Form validation works (try empty fields, weak password)
- [ ] Submit calls POST /api/v1/auth or Supabase auth
- [ ] Success → redirects to onboarding
- [ ] Error → shows user-friendly message

### 4b. Login Flow
1. Navigate to /auth
2. Enter credentials
3. Submit

**Report:**
- [ ] Login form renders
- [ ] Invalid credentials → error message (not stack trace)
- [ ] Valid credentials → redirects to dashboard
- [ ] JWT token stored (check Application > Cookies or localStorage)
- [ ] Role-based redirect works (admin → admin dashboard, teacher → teacher dashboard)

### 4c. Logout
1. Click user menu → Logout

**Report:**
- [ ] Redirects to landing page
- [ ] Token cleared
- [ ] Protected routes redirect to /auth

## Step 5: Onboarding Flow

After signup, the user should go through onboarding:

1. Organization setup (name, country, type)
2. Academic structure (academic year, terms)
3. Branding (logo, colors)
4. Integrations (optional)
5. Data import (optional)

**Report:**
- [ ] Wizard steps render correctly
- [ ] Progress indicator shows current step
- [ ] Each step saves to backend
- [ ] Can navigate back and forth
- [ ] Completion → redirects to dashboard

## Step 6: Dashboard

After login, check the dashboard:

**Report:**
- [ ] Dashboard loads with real data (not "undefined" or empty)
- [ ] Stats cards show numbers (students, attendance, revenue)
- [ ] Quick actions work (navigate to correct pages)
- [ ] Upcoming events load
- [ ] Recent activity feed loads

## Step 7: Feature-by-Feature Test

### 7a. Students
1. Navigate to Students page
2. Try adding a student
3. Try editing a student
4. Try searching
5. Try bulk import

**Report for each:**
- [ ] Page loads with student list (or empty state)
- [ ] Add student form submits to backend
- [ ] Edit updates the record
- [ ] Search filters results
- [ ] Bulk import wizard works

### 7b. Attendance
1. Navigate to Attendance
2. Create a session
3. Mark students present/absent
4. Save

**Report:**
- [ ] Class list loads
- [ ] Attendance marking interface works
- [ ] Save submits to backend
- [ ] Reports tab shows data

### 7c. Grades
1. Navigate to Grades
2. Create an assessment
3. Enter grades for students
4. Generate report card

**Report:**
- [ ] Assessment creation works
- [ ] Grade entry form works
- [ ] Report card generates (PDF or HTML)
- [ ] Grade scales apply correctly

### 7d. Finance
1. Navigate to Finance
2. View fee structures
3. Create an invoice
4. Record a payment

**Report:**
- [ ] Fee structures display
- [ ] Invoice creation works
- [ ] Payment recording works
- [ ] Balance updates correctly

### 7e. Communication
1. Navigate to Communication
2. Compose a message
3. Send to recipient(s)
4. Check inbox

**Report:**
- [ ] Message composition works
- [ ] Recipient selection works
- [ ] Send submits to backend
- [ ] Inbox shows messages

### 7f. Timetable
1. Navigate to Timetable
2. Create a slot
3. Assign teacher/class
4. Check for conflicts

**Report:**
- [ ] Timetable grid renders
- [ ] Slot creation works
- [ ] Conflict detection fires on overlap
- [ ] Teacher timetable view works

### 7g. Calendar
1. Navigate to Calendar
2. Create an event
3. Edit an event
4. Delete an event

**Report:**
- [ ] Calendar renders (month/week/day views)
- [ ] Event CRUD works
- [ ] Recurring events work

### 7h. Settings
1. Navigate to Settings
2. Check school settings
3. Check security settings
4. Check integration settings

**Report:**
- [ ] Settings load current values
- [ ] Save updates persist
- [ ] Country/currency selection works

## Step 8: API Contract Verification

Run the backend test suite:

```bash
cd /Users/milto/Projects/BrightPath/backend
pnpm test
```

**Report:**
- [ ] Total test suites: ___/55
- [ ] Total tests: ___/332
- [ ] Failed tests: list any failures

## Step 9: Frontend Build Verification

```bash
cd /Users/milto/Projects/BrightPath
pnpm run build
```

**Report:**
- [ ] Build succeeds
- [ ] No TypeScript errors
- [ ] Bundle size: ___ KB (main chunk)
- [ ] Service worker generated

## Step 10: Marketing Site

Open http://localhost:3001:

**Report:**
- [ ] Landing page loads
- [ ] Pricing page loads
- [ ] Contact page loads
- [ ] Privacy/Terms pages load
- [ ] SEO meta tags present
- [ ] Mobile responsive

## Step 11: Flutter App (if available)

```bash
cd /Users/milto/Projects/BrightPath/apps/flutter
flutter analyze
flutter devices
flutter run -d <android-or-ios-device-id>
```

**Report:**
- [ ] Analysis passes (0 errors)
- [ ] App launches
- [ ] Login screen renders
- [ ] Dashboard loads after login
- [ ] Attendance marking works
- [ ] Grades viewer works
- [ ] Messages screen works
- [ ] Offline indicator appears when disconnected

## Step 12: Security Checks

```bash
# Check for exposed secrets in source
grep -r "sk_live\|SUPABASE_SERVICE_ROLE_KEY=ey" /Users/milto/Projects/BrightPath/src/ /Users/milto/Projects/BrightPath/backend/src/ --include="*.ts" --include="*.tsx"

# Check CSP headers on frontend
curl -I http://localhost:8080 | grep -i "content-security-policy"

# Check security headers on backend
curl -I http://localhost:3000/api/v1/health | grep -i "x-frame-options\|strict-transport\|x-content-type"
```

**Report:**
- [ ] No hardcoded secrets in source
- [ ] CSP header present on frontend
- [ ] Security headers present on backend (Helmet.js)
- [ ] CORS properly restricted

## Step 13: Multi-Tenant Isolation

If you can create two test accounts in different tenants:

1. Login as Tenant A user
2. Note a student ID
3. Login as Tenant B user
4. Try to access Tenant A's student via direct URL

**Report:**
- [ ] Cross-tenant access blocked (403 or empty result)
- [ ] URL manipulation doesn't leak data

## Step 14: Responsive Design

Test the web portal at these widths:
- 360px (mobile phone)
- 768px (tablet)
- 1024px (small laptop)
- 1440px (desktop)

**Report per breakpoint:**
- [ ] No horizontal scroll
- [ ] Navigation adapts (sidebar collapses, bottom nav appears)
- [ ] Forms are usable
- [ ] Tables have horizontal scroll wrapper
- [ ] Touch targets are >= 44px on mobile

## Step 15: Error Handling

Test error scenarios:

1. Stop the backend → frontend shows error state (not blank page)
2. Send invalid data to a form → validation errors appear
3. Navigate to non-existent route → 404 page
4. Try to access admin page as teacher → forbidden page

**Report:**
- [ ] Network errors show user-friendly messages
- [ ] Validation errors show field-level feedback
- [ ] 404 page renders
- [ ] 403/unauthorized redirects work

---

## OUTPUT FORMAT

Create a file `/Users/milto/Projects/BrightPath/docs/qa/SMOKE_TEST_REPORT.md` with:

```markdown
# BrightPath Smoke Test Report

**Date:** YYYY-MM-DD
**Tester:** Cursor Agent
**Environment:** Local development

## Summary
- Total checks: X
- Passed: X
- Failed: X
- Blocked: X (could not test)

## Results by Section

### Step 1: Backend Health
- [x] or [ ] for each item
- Notes: ...

### Step 2: Database
...

(continue for all 15 steps)

## Critical Issues Found
1. ...
2. ...

## Warnings
1. ...

## Recommendations
1. ...
```

**REMINDER: DO NOT modify any code. Only test and report.**
