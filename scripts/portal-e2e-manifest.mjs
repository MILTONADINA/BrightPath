// Exact gate-[32] inventory: every spec file the gate's full Chromium run
// executes. The third field is `pass`, a pinned annotated pass
// (`pass_bff_build_unconfirmed`, `pass_ux_responsive_report`), or the precise
// NOT-VERIFIED precondition whose annotation the report must carry.
export const EXPECTED_E2E_TESTS = Object.freeze([
  Object.freeze([
    'academic.spec.ts',
    'Academic Flow › Authenticated academic routes › teacher principal › teacher grade entry page renders without crashing',
    'teacher',
  ]),
  Object.freeze([
    'academic.spec.ts',
    'Academic Flow › Authenticated academic routes › teacher principal › report cards generator page renders without crashing',
    'teacher',
  ]),
  Object.freeze([
    'academic.spec.ts',
    'Academic Flow › Authenticated academic routes › admin principal › grade verification page renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'academic.spec.ts',
    'Academic Flow › Unauthenticated access › unauthenticated access to /teacher/grade-entry redirects away',
    'pass',
  ]),
  Object.freeze([
    'accessibility.spec.ts',
    'Accessibility › login page has proper heading hierarchy',
    'pass',
  ]),
  Object.freeze([
    'accessibility.spec.ts',
    'Accessibility › all form inputs have associated labels',
    'pass',
  ]),
  Object.freeze([
    'accessibility.spec.ts',
    'Accessibility › page has lang attribute on html element',
    'pass',
  ]),
  Object.freeze(['accessibility.spec.ts', 'Accessibility › images have alt text', 'pass']),
  Object.freeze([
    'accessibility.spec.ts',
    'Accessibility › interactive elements are keyboard focusable',
    'pass',
  ]),
  Object.freeze([
    'attendance.spec.ts',
    'Attendance Flow › Authenticated attendance routes › teacher principal › attendance tracker page renders without crashing',
    'teacher',
  ]),
  Object.freeze([
    'attendance.spec.ts',
    'Attendance Flow › Authenticated attendance routes › teacher principal › teacher attendance page renders without crashing',
    'teacher',
  ]),
  Object.freeze([
    'attendance.spec.ts',
    'Attendance Flow › Authenticated attendance routes › admin principal › attendance stats dashboard renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'attendance.spec.ts',
    'Attendance Flow › Unauthenticated access › unauthenticated access to /attendance/tracker redirects away',
    'pass',
  ]),
  Object.freeze([
    'auth-mfa-totp.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation',
    'admin',
  ]),
  Object.freeze([
    'auth-mfa-totp.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners',
    'admin',
  ]),
  Object.freeze([
    'auth-mfa-totp.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance',
    'admin',
  ]),
  Object.freeze([
    'auth-mfa-totp.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › factor removal ends the browser session › BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session',
    'admin',
  ]),
  Object.freeze([
    'auth-password-signin.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage',
    'pass',
  ]),
  Object.freeze([
    'auth-password-signin.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › password sign-in budget and outage answers stay generic (supports BP-IDENTITY-PASSWORD-AC-001)',
    'pass',
  ]),
  Object.freeze([
    'auth-password-signin.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules',
    'pass',
  ]),
  Object.freeze([
    'auth-recovery.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account',
    'pass',
  ]),
  Object.freeze([
    'auth-recovery.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery',
    'pass',
  ]),
  Object.freeze([
    'auth-recovery.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject',
    'pass',
  ]),
  Object.freeze([
    'auth-recovery.spec.ts',
    'BPA-AUTH-CEREMONIES D4 › BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition',
    'pass',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authentication › login page renders with email and password fields',
    'pass',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authentication › login form shows validation on empty submit',
    'pass',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authentication › unauthenticated user is redirected from protected route',
    'pass',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authentication › invalid credentials show error message',
    'pass',
  ]),
  Object.freeze(['auth.spec.ts', 'Authentication › signup link or tab is accessible', 'pass']),
  Object.freeze([
    'auth.spec.ts',
    'Authentication › unauthenticated visit to protected route does not render the protected content',
    'pass',
  ]),
  Object.freeze(['auth.spec.ts', 'Authentication › password reset page is accessible', 'pass']),
  Object.freeze([
    'auth.spec.ts',
    'Authenticated session journeys › an authenticated session can reach a protected portal route',
    'default',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authenticated session journeys › AUTH-02 sign-out › AUTH-02 uses the product sign-out action and loses protected access',
    'default',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authenticated session journeys › AUTH-03 session survives public-route navigation',
    'default',
  ]),
  Object.freeze([
    'auth.spec.ts',
    'Authenticated session journeys › AUTH-07 session rehydrates after a page reload',
    'default',
  ]),
  Object.freeze([
    'bff-credential-canary.spec.ts',
    'BFF credential canary sweep › US-51.2 sign-in leaves no canary in browser state and sends no Bearer or Supabase call',
    'pass_bff_build_unconfirmed',
  ]),
  Object.freeze([
    'communications.spec.ts',
    'Communications Flow › Authenticated communications routes › teacher principal › teacher messages page renders without crashing',
    'teacher',
  ]),
  Object.freeze([
    'communications.spec.ts',
    'Communications Flow › Authenticated communications routes › admin principal › announcements broadcast page renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'communications.spec.ts',
    'Communications Flow › Unauthenticated access › unauthenticated access to /communication redirects away',
    'pass',
  ]),
  Object.freeze([
    'dashboard.spec.ts',
    'Dashboard & App Shell › app shell renders navigation sidebar',
    'default',
  ]),
  Object.freeze([
    'dashboard.spec.ts',
    'Dashboard & App Shell › app loads without crashing',
    'default',
  ]),
  Object.freeze([
    'dashboard.spec.ts',
    'Dashboard & App Shell › responsive: mobile viewport does not break layout',
    'default',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Authenticated finance routes › invoice list page renders without crashing',
    'finance_session',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Authenticated finance routes › invoice list shows table or empty state',
    'finance_session',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Authenticated finance routes › payment list page renders without crashing',
    'finance_session',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Authenticated finance routes › payment list shows table or empty state',
    'finance_session',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Unauthenticated access › unauthenticated access to /finance/invoices redirects to auth',
    'pass',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Unauthenticated access › unauthenticated access to /finance/payments redirects to auth',
    'pass',
  ]),
  Object.freeze([
    'fee-payment-flow.spec.ts',
    'Fee Payment Flow › Unauthenticated access › unauthenticated access to /finance/dashboard redirects to auth',
    'pass',
  ]),
  Object.freeze([
    'full-commercial-platform.spec.ts',
    'P7 self-serve sign-up (release 1: off) › NOT_PROVEN: OWNER-IDENTITY-001 self-service sign-up enablement is undecided; every sign-up URL is denied to /auth',
    'pass',
  ]),
  Object.freeze([
    'full-commercial-platform.spec.ts',
    'P7 self-serve sign-up (release 1: off) › feature 05 release-1 decision (OWNER-IDENTITY-001): the only account-creation path the sign-in page offers is invitation activation',
    'pass',
  ]),
  Object.freeze([
    'marketing-to-portal.spec.ts',
    'Marketing Site to Portal Flow › marketing homepage loads without crashing',
    'pass',
  ]),
  Object.freeze([
    'marketing-to-portal.spec.ts',
    'Marketing Site to Portal Flow › landing page has clear CTAs for signup or signin',
    'pass',
  ]),
  Object.freeze([
    'marketing-to-portal.spec.ts',
    'Marketing Site to Portal Flow › Sign In button navigates to auth page',
    'pass',
  ]),
  Object.freeze([
    'marketing-to-portal.spec.ts',
    'Marketing Site to Portal Flow › clicking Sign In leads to a page with a login form',
    'pass',
  ]),
  Object.freeze([
    'marketing-to-portal.spec.ts',
    'Marketing Site to Portal Flow › landing page has visible content and links',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › unauthenticated /admin/dashboard redirects gracefully',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › unauthenticated /teacher/home redirects gracefully',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › unauthenticated /parent/home redirects gracefully',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › unauthenticated /student/home redirects gracefully',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › unauthenticated /finance/dashboard redirects gracefully',
    'pass',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › admin dashboard › renders for a real admin session',
    'seededAdmin',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › teacher dashboard › renders for a real teacher session',
    'teacher',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › parent dashboard › renders for a real parent session',
    'parent',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › student dashboard › renders for a real student session',
    'student',
  ]),
  Object.freeze([
    'multi-role-dashboard.spec.ts',
    'Multi-Role Dashboard Stability › finance dashboard › renders for a real finance session',
    'finance',
  ]),
  Object.freeze([
    'navigation.spec.ts',
    'Navigation & Routing › 404 page renders for invalid routes',
    'pass',
  ]),
  Object.freeze([
    'navigation.spec.ts',
    'Navigation & Routing › home page loads without errors',
    'pass',
  ]),
  Object.freeze([
    'navigation.spec.ts',
    'Navigation & Routing › auth page loads without console errors',
    'pass',
  ]),
  Object.freeze([
    'navigation.spec.ts',
    'Navigation & Routing › page has proper document title',
    'pass',
  ]),
  Object.freeze([
    'notifications.spec.ts',
    'Notifications Flow › Authenticated notifications routes › notification preferences page renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'notifications.spec.ts',
    'Notifications Flow › Authenticated notifications routes › system notifications dashboard renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'notifications.spec.ts',
    'Notifications Flow › Authenticated notifications routes › notification center renders without crashing',
    'admin',
  ]),
  Object.freeze([
    'notifications.spec.ts',
    'Notifications Flow › Unauthenticated access › unauthenticated access to /notifications redirects away',
    'pass',
  ]),
  Object.freeze([
    'offline.spec.ts',
    'Offline Capabilities › loads the cached app shell when offline',
    'offline',
  ]),
  Object.freeze([
    'onboarding.spec.ts',
    'Onboarding Flow › school admin signup page renders tenant creation form',
    'pass',
  ]),
  Object.freeze([
    'onboarding.spec.ts',
    'Onboarding Flow › accept invitation page renders without crashing',
    'pass',
  ]),
  Object.freeze([
    'onboarding.spec.ts',
    'Onboarding Flow › onboarding welcome route is protected and redirects unauthenticated users',
    'pass',
  ]),
  Object.freeze([
    'pwa-disabled.spec.ts',
    'the production portal never calls serviceWorker.register',
    'pass',
  ]),
  Object.freeze([
    'pwa-disabled.spec.ts',
    '/sw.js is not served as a JavaScript service worker',
    'pass',
  ]),
  Object.freeze([
    'pwa-offline-boundary.spec.ts',
    'US-27.3 PWA offline boundary (release 1: PWA mode off) › journey: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent',
    'pass',
  ]),
  Object.freeze([
    'pwa-offline-boundary.spec.ts',
    'US-27.3 PWA offline boundary (release 1: PWA mode off) › acceptance: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent',
    'pass',
  ]),
  Object.freeze([
    'role-boundary.spec.ts',
    'Role Boundary Enforcement › unauthenticated user cannot access /finance/dashboard',
    'pass',
  ]),
  Object.freeze([
    'role-boundary.spec.ts',
    'Role Boundary Enforcement › unauthenticated user cannot access /admin/dashboard',
    'pass',
  ]),
  Object.freeze([
    'role-boundary.spec.ts',
    'Role Boundary Enforcement › unauthenticated user cannot access /staff',
    'pass',
  ]),
  Object.freeze([
    'role-boundary.spec.ts',
    'Role Boundary Enforcement › unauthenticated user cannot access /reports',
    'pass',
  ]),
  Object.freeze([
    'role-boundary.spec.ts',
    'Role Boundary Enforcement › unauthenticated user cannot access /teacher/home',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'XSS Prevention › Auth submission treats XSS vector as inert input: <script>window.__xss_triggered=true</scr',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'XSS Prevention › Auth submission treats XSS vector as inert input: "><img src=x onerror="window.__xss_trigg',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    "XSS Prevention › Auth submission treats XSS vector as inert input: ';window.__xss_triggered=true;//@test.in",
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'XSS Prevention › Auth submission treats XSS vector as inert input: <svg onload="window.__xss_triggered=true',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'XSS Prevention › Auth submission treats XSS vector as inert input: javascript:window.__xss_triggered=true@t',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'XSS Prevention › Content-Type is application/json for API responses (prevents MIME sniffing XSS)',
    'api',
  ]),
  Object.freeze([
    'security.spec.ts',
    'CSRF Protection › State-changing requests without auth are rejected',
    'api',
  ]),
  Object.freeze([
    'security.spec.ts',
    'CSRF Protection › Cross-origin request to API returns no auth cookie (SameSite enforcement)',
    'api',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Authentication Bypass › Unauthenticated access to /admin/dashboard is redirected',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Authentication Bypass › Unauthenticated access to /finance/dashboard is redirected',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Authentication Bypass › Unauthenticated access to /staff is redirected',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Authentication Bypass › Unauthenticated access to /teacher/home is redirected',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Authentication Bypass › JWT with forged "admin" role claim is rejected by API',
    'api',
  ]),
  Object.freeze(['security.spec.ts', 'Authentication Bypass › Expired JWT is rejected', 'api']),
  Object.freeze([
    'security.spec.ts',
    'Session Fixation › Session tokens are not reflected from request parameters',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Clickjacking Prevention › App cannot be embedded in an iframe (X-Frame-Options)',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Clickjacking Prevention › API endpoint returns X-Frame-Options: DENY',
    'api',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Sensitive Data Exposure › Generic invalid-credentials response does not reveal whether an account exists',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Sensitive Data Exposure › Error pages do not expose stack traces in production',
    'pass',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Sensitive Data Exposure › API /health endpoint does not expose internal version or DB connection strings',
    'api',
  ]),
  Object.freeze([
    'security.spec.ts',
    'Security Headers via Browser › App response includes essential security headers',
    'pass',
  ]),
  Object.freeze([
    'session-expiry.spec.ts',
    'Session Expiry & Token Invalidation › clearing all storage and navigating to /admin/dashboard redirects away',
    'pass',
  ]),
  Object.freeze([
    'session-expiry.spec.ts',
    'Session Expiry & Token Invalidation › without auth, /finance/dashboard is not accessible',
    'pass',
  ]),
  Object.freeze([
    'session-expiry.spec.ts',
    'Session Expiry & Token Invalidation › real session invalidation › removing persisted browser state prevents session rehydration',
    'default',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow › unauthenticated access to /students redirects away',
    'pass',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow › authenticated admin routes › student list renders for a real admin session',
    'admin',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow › authenticated admin routes › enrollment manager renders for a real admin session',
    'admin',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow › authenticated admin routes › admin enrollment renders for a real admin session',
    'admin',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow › authenticated admin routes › student bulk import renders for a real admin session',
    'admin',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow (authenticated backend) › add student button is visible on students page',
    'admin_backend',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow (authenticated backend) › student enrollment form renders required fields',
    'admin_backend',
  ]),
  Object.freeze([
    'student-enrollment.spec.ts',
    'Student Enrollment Flow (authenticated backend) › student enrollment form validates required fields',
    'admin_backend',
  ]),
  Object.freeze([
    'tenant-isolation.spec.ts',
    'Tenant Isolation › navigating to a student from another tenant shows 403 or redirects',
    'pass',
  ]),
  Object.freeze([
    'tenant-isolation.spec.ts',
    'Tenant Isolation › API call to GET /students/:fake-uuid returns 401 or 404 (not 200)',
    'api',
  ]),
  Object.freeze([
    'tenant-isolation.spec.ts',
    'Tenant Isolation › API call with auth token to wrong tenant student returns 403 or 404',
    'api',
  ]),
  Object.freeze([
    'ux-accessibility-critical-journeys.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-ACCESSIBILITY-AC-001: automated and manual checks catch focus, chart-only, gesture-only and target-size defects',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-accessibility-critical-journeys.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 real portal routes › public sign-in journey is scanned at 360, 768 and 1280 px',
    'ux_audit',
  ]),
  Object.freeze([
    'ux-accessibility-critical-journeys.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 real portal routes › teacher principal › teacher attendance journey is scanned at 360, 768 and 1280 px',
    'ux_audit_teacher',
  ]),
  Object.freeze([
    'ux-attendance-lowend-usability.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-ATTENDANCE-RESEARCH-AC-001: independent teacher sessions on the target low-end device cover gloves, text scale, screen reader, bulk confirmation and roster drift',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-attendance-lowend-usability.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 emulated 50-learner register commit › a 50-learner register commit over the constrained profile is measured as EMULATED evidence only',
    'teacher_attendance_class',
  ]),
  Object.freeze([
    'ux-deployed-journey-synthetics.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-OUTCOME-OBSERVATION-AC-001: green component test cannot claim user success; deployed synthetics and observation support only their environment',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-deployed-journey-synthetics.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › a deployed-journey synthetic binds the artifact it ran against and alone supports no claim',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-effect-confirmation.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-EFFECT-CONFIRMATION-AC-001: stale confirmation for another amount or subject cannot commit; destructive check stays keyboard-accessible',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-effect-confirmation.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › an unknown outcome inside the dialog offers check status by the original reference and no retry',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-release-gate-evidence.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-release-gate-evidence.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › recorded release evidence (when supplied) is evaluated by the same gate',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-responsive-layout.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 › BP-UX-RESPONSIVE-LAYOUT-AC-001: data reachable at every approved width and text scale; no hover-only action or undersized target',
    'ux_harness',
  ]),
  Object.freeze([
    'ux-responsive-layout.spec.ts',
    'BPA-UX-ACCESSIBILITY D3 real portal routes (responsive) › public sign-in page reflows at every approved width and text scale',
    'pass_ux_responsive_report',
  ]),
  // Both real host policies, with the same identities exercised by the
  // isolated selfhost lane. The full lane must not silently omit this suite.
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T01 observed step-5 response retains both policies',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T01 enforced-target loading shell remains styled before JavaScript',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T01 login and hash-compatible Emotion CSSOM styles survive target enforcement',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T01 real LTR/RTL caches preserve mirrored styles and deny injected nonempty style',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T02 adverse font network still renders readable login without Google requests',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/Caddyfile › T02 noscript shell is readable with fonts unavailable',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T01 observed step-5 response retains both policies',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T01 enforced-target loading shell remains styled before JavaScript',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T01 login and hash-compatible Emotion CSSOM styles survive target enforcement',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T01 real LTR/RTL caches preserve mirrored styles and deny injected nonempty style',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T02 adverse font network still renders readable login without Google requests',
    'pass',
  ]),
  Object.freeze([
    'selfhost-headers.spec.ts',
    'deploy/selfhost/staging/Caddyfile.staging › T02 noscript shell is readable with fonts unavailable',
    'pass',
  ]),
]);
