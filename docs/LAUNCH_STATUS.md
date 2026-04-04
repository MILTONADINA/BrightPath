# BrightPath Launch Status

Last updated: 2026-03-30

---

## Infrastructure

| Service | URL | Provider |
|---------|-----|----------|
| Backend API | https://brightpath-1-8lx7.onrender.com | Render (Docker) |
| Portal | https://bright-path-ten.vercel.app | Vercel |
| Marketing | Pending separate Vercel project | Vercel |
| Database | Supabase (goyccjlekcczyyjipcqx) | Supabase |
| Error Tracking | Sentry (project: 4510372980981760) | Sentry |
| SMS | Africa's Talking (sandbox) | Africa's Talking |
| AI Insights | Google Gemini 1.5 Flash (free tier) | Google AI |
| Push Notifications | Firebase (brghtpath-e1f46) | Firebase |

## CI/CD Status

- **Workflows**: 15/15 passing
- **PR Checks**: 27/27 green
- **Backend Tests**: 413/413 passing (63 suites)
- **Portal Tests**: 1238/1238 passing (103 suites)
- **Flutter Tests**: Passing (verified in CI)

## Feature Completeness

| Feature | Backend | Portal | Flutter | Desktop | Status |
|---------|---------|--------|---------|---------|--------|
| Dashboard stats | ✅ | ✅ | ✅ | ✅ | Ready |
| Attendance marking | ✅ | ✅ | ✅ | ✅ | Ready |
| Grade management | ✅ | ✅ | ✅ | ✅ | Ready |
| Timetable | ✅ | ✅ | ✅ | ✅ | Ready |
| Report cards (PDF) | ✅ | ✅ | ✅ | ✅ | Ready |
| Financial reports | ✅ | ✅ | Via portal | Via portal | Ready |
| AI insights | ✅ | ✅ | Via portal | Via portal | Ready |
| Payment (M-Pesa) | ✅ | ✅ | ✅ | Via portal | Ready |
| Payment (MTN/Airtel) | ✅ | ✅ | ✅ | Via portal | Ready |
| Push notifications | ✅ | In-app | ✅ | In-app | Ready |
| SMS | ✅ | ✅ | Via backend | Via backend | Ready |
| Email | ✅ | ✅ | Via backend | Via backend | Ready |
| Messaging (real-time) | ✅ | ✅ | ✅ | ✅ | Ready |
| Offline sync | ✅ | IndexedDB | ✅ | ✅ | Ready |
| Onboarding wizard | ✅ | ✅ | Via portal | Via portal | Ready |
| User management | ✅ | ✅ | Via portal | Via portal | Ready |
| Marketing site | ✅ | ✅ | N/A | N/A | Ready |
| System tray | N/A | N/A | N/A | ✅ | Ready |
| Conflict detection | ✅ | ✅ | ✅ | ✅ | Ready |

## Security Posture

- Helmet HTTP headers on all responses
- CORS locked to FRONTEND_URL in production
- Rate limiting (3-tier: 5/sec, 30/10sec, 120/min)
- Certificate pinning on Flutter release builds
- Webhook validation (M-Pesa IP allowlist, Stripe signature, Airtel/MTN secret)
- strictNullChecks enabled (103 errors fixed)
- Non-root Docker container
- Sentry error tracking on backend + portal + Flutter
- CodeQL static analysis on every push
- Dependency vulnerability scanning (production deps)
- Secret detection on every PR (Gitleaks)

## Demo School

| Item | Value |
|------|-------|
| Tenant ID | 5a2275bd-7158-4cc3-a3fd-5b6822eec642 |
| School ID | 49aefc24-dfb0-4857-a094-eb56d6e6aeb6 |
| Admin Email | admin@brightpathdemo.school |
| Students | 15 (5 per class × 3 classes) |
| Subjects | 4 (Mathematics, English, Science, Kiswahili) |
| Academic Year | 2026 (3 terms) |

## Open Items Before Store Submission

- [ ] Build release APK: `flutter build apk --release --dart-define-from-file=flutter-build.env`
- [ ] Install on real Android device and walk through all 4 user journeys
- [ ] Push notification E2E test on device
- [ ] Create Google Play Console listing
- [ ] Upload AAB to internal testing track
- [ ] Set up Play Store privacy policy URL

## Open Items Before Domain Setup

See `docs/deployment/DOMAIN_SETUP.md` for full checklist:
- [ ] Purchase marketing-plum-sigma.vercel.app domain
- [ ] Configure DNS (3 CNAME records)
- [ ] Update FRONTEND_URL on Render
- [ ] Update VITE_API_URL on Vercel
- [ ] Update Flutter cert pins + rebuild
- [ ] Update M-Pesa callback URL

## iOS Launch Checklist

- [ ] Enroll in Apple Developer Program ($99/year)
- [ ] Register bundle ID: school.brightpath.brightpath
- [ ] Create distribution certificate + provisioning profile
- [ ] Download GoogleService-Info.plist from Firebase
- [ ] Upload APNs auth key to Firebase
- [ ] Configure Xcode signing
- [ ] Build IPA and upload to TestFlight
- [ ] Submit for App Review

## Known Accepted Items

| Item | Why Accepted |
|------|-------------|
| E2E tests use warning annotation | Requires live Supabase with data — CI uses test env |
| iOS/macOS builds use continue-on-error | sentry_flutter + workmanager CocoaPods incompatible with Flutter master |
| Flutter uses master channel | Required for Dart 3.11 (wildcard patterns, null-aware elements) |
| Local pnpm install has file lock issues | Windows-specific — CI passes clean |

## Code Quality Status (Post-Audit — 2026-03-30)

| Metric | Value |
|--------|-------|
| Swagger coverage | 890/894 (99.6%) |
| DTO validation | 100% of mutation endpoints (0 unvalidated @Body) |
| Undocumented `as any` | 0 (4 documented in backup restore) |
| TODOs in source | 0 |
| Navigator.push violations | 0 |
| Flutter analyze errors | 0 (71 info-level style hints) |
| Multi-tenancy | All queries tenant-scoped |
| Soft delete | All financial/academic models (payments, invoices, credit_notes, fee_structures, enrollments, grades) |
| Backend build errors | 0 |
| Portal build | Clean (27.9s) |
| Prisma version | 7.6.0 (with @prisma/adapter-pg) |
| Hardcoded secrets | 0 |
| Direct supabase.from() in portal | 0 (all in comments/docs) |
| Overall CTO score | 9.25/10 |
