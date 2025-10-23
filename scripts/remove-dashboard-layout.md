# Remaining DashboardLayout Removals

For each of the following 27 files, apply these changes:

1. **Remove import**: Delete line with `import { DashboardLayout } from "@/components/DashboardLayout";`
2. **Update return**: Change `<DashboardLayout>` to `<>` or `<div>`
3. **Update closing**: Change `</DashboardLayout>` to `</>` or `</div>`

## Files to Process:
- src/pages/EmailWhitelistManagement.tsx
- src/pages/GradeEntry.tsx
- src/pages/InstitutionManagement.tsx
- src/pages/Integrations.tsx
- src/pages/IntegrationsManagement.tsx
- src/pages/InvoiceDetail.tsx
- src/pages/Library.tsx
- src/pages/MarkAttendance.tsx
- src/pages/OwnerConsole.tsx
- src/pages/ParentDashboard.tsx
- src/pages/ParentPortal.tsx
- src/pages/ParentSubscriptionBilling.tsx
- src/pages/Profile.tsx
- src/pages/Reports.tsx
- src/pages/StudentGrades.tsx
- src/pages/TeacherDashboard.tsx
- src/pages/TenantManagement.tsx
- src/pages/Timetable.tsx
- src/pages/VendorSubscriptionManagement.tsx
- src/pages/attendance/AttendanceManagement.tsx
- src/pages/courses/CoursesManagement.tsx
- src/pages/finance/FeesManagement.tsx
- src/pages/grades/AssessmentDetail.tsx
- src/pages/owner/OwnerDashboard.tsx
- src/pages/platform/TenantDirectory.tsx
- src/pages/staff/StaffManagement.tsx
- src/pages/students/Students.tsx

## After completing removals:
- Delete `src/components/DashboardLayout.tsx`
- Delete `src/components/IconSidebar.tsx`
