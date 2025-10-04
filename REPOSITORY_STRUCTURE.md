# SchoolHub Repository Structure

```
SchoolHub/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   └── workflows/
│       ├── ci.yml
│       └── playwright.yml
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── CONTRIBUTING.md
│   ├── DEPLOYMENT_GUIDE.md
│   ├── DEVELOPMENT.md
│   ├── OFFLINE_SUPPORT.md
│   ├── PERFORMANCE.md
│   ├── SECURITY.md
│   ├── TESTING.md
│   └── USER_GUIDE.md
│
├── public/
│   ├── favicon.ico
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── manifest.json
│   ├── placeholder.svg
│   ├── screenshot-desktop.png
│   ├── screenshot-mobile.png
│   ├── service-worker.js
│   └── sw-register.js
│
├── src/
│   ├── components/
│   │   ├── announcements/
│   │   │   ├── AnnouncementCard.tsx
│   │   │   ├── AnnouncementForm.tsx
│   │   │   └── AnnouncementList.tsx
│   │   ├── assessments/
│   │   │   ├── AssessmentForm.tsx
│   │   │   ├── AssessmentList.tsx
│   │   │   └── GradeEntryForm.tsx
│   │   ├── attendance/
│   │   │   ├── AttendanceCalendar.tsx
│   │   │   ├── AttendanceChart.tsx
│   │   │   ├── AttendanceFilters.tsx
│   │   │   ├── AttendanceForm.tsx
│   │   │   ├── AttendanceMarkingInterface.tsx
│   │   │   └── AttendanceReports.tsx
│   │   ├── courses/
│   │   │   ├── CourseCard.tsx
│   │   │   ├── CourseForm.tsx
│   │   │   └── CourseList.tsx
│   │   ├── dashboard/
│   │   │   ├── ActivityFeed.tsx
│   │   │   ├── AdminDashboard.tsx
│   │   │   ├── AttendanceOverview.tsx
│   │   │   ├── GradesOverview.tsx
│   │   │   ├── ParentDashboard.tsx
│   │   │   ├── QuickActions.tsx
│   │   │   ├── StatsCards.tsx
│   │   │   ├── StudentDashboard.tsx
│   │   │   ├── TeacherDashboard.tsx
│   │   │   └── UpcomingEvents.tsx
│   │   ├── enrollments/
│   │   │   ├── EnrollmentBulkUpload.tsx
│   │   │   ├── EnrollmentForm.tsx
│   │   │   └── EnrollmentList.tsx
│   │   ├── fees/
│   │   │   ├── FeeInvoiceGenerator.tsx
│   │   │   ├── FeeStructureForm.tsx
│   │   │   ├── PaymentHistory.tsx
│   │   │   ├── PaymentRecordForm.tsx
│   │   │   └── mpesa/
│   │   │       ├── MpesaPaymentDialog.tsx
│   │   │       └── MpesaSetup.tsx
│   │   ├── grades/
│   │   │   ├── GradeBookView.tsx
│   │   │   ├── GradeDistributionChart.tsx
│   │   │   ├── GradeEntryInterface.tsx
│   │   │   ├── ReportCardGenerator.tsx
│   │   │   └── TranscriptGenerator.tsx
│   │   ├── inventory/
│   │   │   ├── AssetForm.tsx
│   │   │   ├── AssetList.tsx
│   │   │   ├── MaintenanceLog.tsx
│   │   │   └── MaintenanceSchedule.tsx
│   │   ├── library/
│   │   │   ├── BookCatalog.tsx
│   │   │   ├── BookCheckoutForm.tsx
│   │   │   ├── BookForm.tsx
│   │   │   └── CheckoutHistory.tsx
│   │   ├── parents/
│   │   │   ├── ChildProgressTracker.tsx
│   │   │   └── CommunicationCenter.tsx
│   │   ├── reports/
│   │   │   ├── AttendanceReportGenerator.tsx
│   │   │   ├── EnrollmentReportGenerator.tsx
│   │   │   ├── FinancialReportGenerator.tsx
│   │   │   ├── GradeReportGenerator.tsx
│   │   │   └── ReportExporter.tsx
│   │   ├── settings/
│   │   │   ├── AcademicYearForm.tsx
│   │   │   ├── ClassSectionForm.tsx
│   │   │   ├── GradingScaleForm.tsx
│   │   │   ├── ProfileSettings.tsx
│   │   │   ├── RolePermissionsManager.tsx
│   │   │   ├── SchoolSettings.tsx
│   │   │   ├── SubjectForm.tsx
│   │   │   ├── SystemNotifications.tsx
│   │   │   ├── TenantForm.tsx
│   │   │   └── UserRoleManager.tsx
│   │   ├── staff/
│   │   │   ├── StaffDirectory.tsx
│   │   │   ├── StaffForm.tsx
│   │   │   └── StaffProfile.tsx
│   │   ├── students/
│   │   │   ├── BulkUpload.tsx
│   │   │   ├── StudentForm.tsx
│   │   │   ├── StudentList.tsx
│   │   │   └── StudentProfile.tsx
│   │   ├── timetable/
│   │   │   ├── TimetableEditor.tsx
│   │   │   ├── TimetableView.tsx
│   │   │   └── WeekView.tsx
│   │   ├── transport/
│   │   │   ├── BusRouteForm.tsx
│   │   │   ├── BusSchedule.tsx
│   │   │   ├── RouteMap.tsx
│   │   │   ├── StudentAssignmentForm.tsx
│   │   │   └── TransportDashboard.tsx
│   │   ├── ui/
│   │   │   ├── accordion.tsx
│   │   │   ├── alert-dialog.tsx
│   │   │   ├── alert.tsx
│   │   │   ├── aspect-ratio.tsx
│   │   │   ├── avatar.tsx
│   │   │   ├── badge.tsx
│   │   │   ├── breadcrumb.tsx
│   │   │   ├── button.tsx
│   │   │   ├── calendar.tsx
│   │   │   ├── card.tsx
│   │   │   ├── carousel.tsx
│   │   │   ├── chart.tsx
│   │   │   ├── checkbox.tsx
│   │   │   ├── collapsible.tsx
│   │   │   ├── command.tsx
│   │   │   ├── context-menu.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── drawer.tsx
│   │   │   ├── dropdown-menu.tsx
│   │   │   ├── form.tsx
│   │   │   ├── hover-card.tsx
│   │   │   ├── input-otp.tsx
│   │   │   ├── input.tsx
│   │   │   ├── label.tsx
│   │   │   ├── menubar.tsx
│   │   │   ├── navigation-menu.tsx
│   │   │   ├── popover.tsx
│   │   │   ├── progress.tsx
│   │   │   ├── radio-group.tsx
│   │   │   ├── resizable.tsx
│   │   │   ├── scroll-area.tsx
│   │   │   ├── select.tsx
│   │   │   ├── separator.tsx
│   │   │   ├── sidebar.tsx
│   │   │   ├── skeleton.tsx
│   │   │   ├── slider.tsx
│   │   │   ├── sonner.tsx
│   │   │   ├── switch.tsx
│   │   │   ├── table.tsx
│   │   │   ├── tabs.tsx
│   │   │   ├── textarea.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── toaster.tsx
│   │   │   ├── toggle-group.tsx
│   │   │   ├── toggle.tsx
│   │   │   ├── tooltip.tsx
│   │   │   └── use-toast.ts
│   │   ├── AppSidebar.tsx
│   │   ├── DashboardLayout.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── LoadingSpinner.tsx
│   │   ├── OfflineIndicator.tsx
│   │   └── ProtectedRoute.tsx
│   │
│   ├── contexts/
│   │   ├── AuthContext.tsx
│   │   ├── OfflineContext.tsx
│   │   └── TenantContext.tsx
│   │
│   ├── hooks/
│   │   ├── useAcademicYears.ts
│   │   ├── useAnnouncements.ts
│   │   ├── useAssessments.ts
│   │   ├── useAttendance.ts
│   │   ├── useCourses.ts
│   │   ├── useEnrollments.ts
│   │   ├── useFees.ts
│   │   ├── useGrades.ts
│   │   ├── useInventory.ts
│   │   ├── useLibrary.ts
│   │   ├── useOfflineSync.ts
│   │   ├── useReports.ts
│   │   ├── useSettings.ts
│   │   ├── useStaff.ts
│   │   ├── useStudents.ts
│   │   ├── useSubjects.ts
│   │   ├── useTimetable.ts
│   │   └── useTransport.ts
│   │
│   ├── integrations/
│   │   └── supabase/
│   │       ├── client.ts
│   │       └── types.ts
│   │
│   ├── lib/
│   │   ├── analytics.ts
│   │   ├── api.ts
│   │   ├── auth.ts
│   │   ├── cache.ts
│   │   ├── config.ts
│   │   ├── constants.ts
│   │   ├── db.ts
│   │   ├── errorHandling.ts
│   │   ├── errorMonitoring.ts
│   │   ├── logger.ts
│   │   ├── monitoring.ts
│   │   ├── offlineStorage.ts
│   │   ├── permissions.ts
│   │   ├── queryClient.ts
│   │   ├── securityHeaders.ts
│   │   ├── testDataGenerator.ts
│   │   ├── utils.ts
│   │   ├── validation.ts
│   │   └── websocket.ts
│   │
│   ├── pages/
│   │   ├── AnnouncementsPage.tsx
│   │   ├── AssessmentsPage.tsx
│   │   ├── AttendancePage.tsx
│   │   ├── AuthPage.tsx
│   │   ├── CoursesPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── EnrollmentsPage.tsx
│   │   ├── FeesPage.tsx
│   │   ├── GradesPage.tsx
│   │   ├── InventoryPage.tsx
│   │   ├── LandingPage.tsx
│   │   ├── LibraryPage.tsx
│   │   ├── NotFound.tsx
│   │   ├── ReportsPage.tsx
│   │   ├── SettingsPage.tsx
│   │   ├── StaffPage.tsx
│   │   ├── StudentsPage.tsx
│   │   ├── TimetablePage.tsx
│   │   └── TransportPage.tsx
│   │
│   ├── tests/
│   │   ├── integration/
│   │   │   ├── attendance.test.ts
│   │   │   ├── auth.test.ts
│   │   │   ├── enrollments.test.ts
│   │   │   ├── fees.test.ts
│   │   │   └── grades.test.ts
│   │   ├── mocks/
│   │   │   ├── handlers.ts
│   │   │   └── server.ts
│   │   ├── security/
│   │   │   └── input-validation.test.ts
│   │   ├── unit/
│   │   │   ├── permissions.test.ts
│   │   │   ├── utils.test.ts
│   │   │   └── validation.test.ts
│   │   └── setup.ts
│   │
│   ├── types/
│   │   ├── assessment.ts
│   │   ├── attendance.ts
│   │   ├── common.ts
│   │   ├── enrollment.ts
│   │   ├── fee.ts
│   │   ├── grade.ts
│   │   ├── inventory.ts
│   │   ├── library.ts
│   │   ├── report.ts
│   │   ├── staff.ts
│   │   ├── student.ts
│   │   ├── timetable.ts
│   │   └── transport.ts
│   │
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── vite-env.d.ts
│
├── supabase/
│   ├── functions/
│   │   ├── _shared/
│   │   │   ├── config.ts
│   │   │   ├── cors.ts
│   │   │   ├── errorHandler.ts
│   │   │   ├── monitoring.ts
│   │   │   ├── supabaseClient.ts
│   │   │   └── validation.ts
│   │   ├── generate-report-card/
│   │   │   └── index.ts
│   │   ├── generate-transcript/
│   │   │   └── index.ts
│   │   ├── mpesa-callback/
│   │   │   └── index.ts
│   │   ├── mpesa-stk-push/
│   │   │   └── index.ts
│   │   ├── send-notification/
│   │   │   └── index.ts
│   │   └── sync-attendance/
│   │       └── index.ts
│   ├── migrations/
│   │   └── [auto-generated migration files]
│   └── config.toml
│
├── e2e/
│   ├── auth.spec.ts
│   ├── dashboard.spec.ts
│   ├── enrollment.spec.ts
│   ├── grades.spec.ts
│   └── students.spec.ts
│
├── .dockerignore
├── .env
├── .env.example
├── .gitignore
├── AUDIT_FIXES_APPLIED_V2.md
├── components.json
├── docker-compose.yml
├── Dockerfile
├── index.html
├── nginx.conf
├── package.json
├── package-lock.json
├── playwright.config.ts
├── postcss.config.js
├── PRODUCTION_AUDIT_COMPREHENSIVE_FINAL_V2.md
├── PRODUCTION_AUDIT_FOCUSED_V3.md
├── README.md
├── tailwind.config.ts
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
├── vercel.json
└── vite.config.ts
```

## Key Directories

### `/src` - Application Source Code
- **components/** - React components organized by feature
- **contexts/** - React Context providers for global state
- **hooks/** - Custom React hooks for data fetching and logic
- **integrations/** - Third-party integrations (Supabase)
- **lib/** - Utility functions, configuration, and helpers
- **pages/** - Top-level page components
- **tests/** - Unit, integration, and security tests
- **types/** - TypeScript type definitions

### `/supabase` - Backend Configuration
- **functions/** - Edge functions for serverless backend logic
- **migrations/** - Database schema migrations (auto-generated)
- **config.toml** - Supabase project configuration

### `/public` - Static Assets
- PWA manifests, icons, service workers

### `/docs` - Documentation
- Architecture, API, deployment, security, and user guides

### `/e2e` - End-to-End Tests
- Playwright tests for critical user flows

### Root Configuration Files
- Docker setup, Vercel deployment, TypeScript, Tailwind, Vite configs
