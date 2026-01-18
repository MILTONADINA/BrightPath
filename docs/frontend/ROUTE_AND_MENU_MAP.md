# Route and Menu Map

> Last Updated: 2026-01-17

## Route Structure Overview

Routes are defined in `src/routes/index.tsx` (5684 lines) with modular sub-routers.

## Route Files

| File | Purpose |
|------|---------|
| `index.tsx` | Main routing configuration |
| `admin.routes.tsx` | School admin routes |
| `finance.routes.tsx` | Finance routes |
| `teacher.routes.tsx` | Teacher routes |
| `student.routes.tsx` | Student routes |
| `parent.routes.tsx` | Parent routes |
| `owner.routes.tsx` | School owner routes |
| `platform.routes.tsx` | Platform admin routes |
| `exam.routes.tsx` | Exam officer routes |
| `hod.routes.tsx` | HOD routes |
| `nurse.routes.tsx` | Nurse routes |
| `counselor.routes.tsx` | Counselor routes |
| `principal.routes.tsx` | Principal routes |
| `settings.routes.tsx` | Settings routes |
| `security.routes.tsx` | Security routes |

## Institution Level Routes

### Pre-Primary (ECDE)
| Route | Page | Status |
|-------|------|--------|
| `/preprimary/dashboard` | ECDDashboard | ✅ |
| `/preprimary/daily-reports` | DailyReports | ✅ |
| `/preprimary/meals-naps` | MealsNaps | ✅ |
| `/preprimary/milestones` | DevelopmentMilestones | ✅ |
| `/preprimary/activity-assessment` | ActivityAssessment | ✅ |
| `/preprimary/toilet-training` | ToiletTraining | ✅ |

### Primary
| Route | Page | Status |
|-------|------|--------|
| `/primary/dashboard` | PrimaryDashboard | ✅ |
| `/primary/homework` | HomeworkTracker | ✅ |
| `/primary/reading` | ReadingProgram | ✅ |
| `/primary/prefects` | PrefectSystem | ✅ |
| `/primary/cat` | CATManagement | ✅ |
| `/primary/kcpe` | KCPEPrep | ✅ |

### JSS (Junior Secondary)
| Route | Page | Status |
|-------|------|--------|
| `/jss/dashboard` | JSSPrincipalDashboard | ✅ |
| `/jss/careers` | CareerExploration | ✅ |
| `/jss/clubs` | ClubsManagement | ✅ |
| `/jss/practicals` | PracticalAssessments | ✅ |
| `/jss/streaming` | SubjectStreaming | ✅ |
| `/jss/bece` | BECEPrep | ✅ |

### Secondary
| Route | Page | Status |
|-------|------|--------|
| `/secondary/dashboard` | SecondaryPrincipalDashboard | ✅ |
| `/secondary/streaming` | FormStreaming | ✅ |
| `/secondary/subjects` | SubjectCombinations | ✅ |
| `/secondary/kcse` | KCSEAnalytics | ✅ |
| `/secondary/careers` | CareerCounseling | ✅ |
| `/secondary/prefect-board` | PrefectBoard | ✅ |
| `/secondary/university-apps` | UniversityApplications | ✅ |

### Tertiary
| Route | Page | Status |
|-------|------|--------|
| `/tertiary/registration` | CourseRegistration | ✅ |
| `/tertiary/catalog` | ProgramCatalog | ✅ |
| `/tertiary/offerings` | CourseOfferingsPage | ✅ |
| `/tertiary/standing` | AcademicStanding | ✅ |
| `/tertiary/transcripts` | TranscriptRequests | ✅ |

### TVET
| Route | Page | Status |
|-------|------|--------|
| `/tvet/dashboard` | TVETDashboard | ✅ |
| `/tvet/units` | CompetencyUnits | ✅ |
| `/tvet/assessments` | CompetencyAssessments | ✅ |
| `/tvet/attachments` | IndustryAttachments | ✅ |
| `/tvet/logbooks` | AttachmentLogbooks | ✅ |
| `/tvet/summary` | CompetencySummaryPage | ✅ |

### University Roles
| Route | Page | Status |
|-------|------|--------|
| `/university/vc/*` | VC Dashboard | ✅ |
| `/university/dvc/*` | DVC Dashboard | ✅ |
| `/university/dean/*` | Dean Dashboard | ✅ |
| `/university/registrar/*` | Registrar Dashboard | ✅ |
| `/university/department-chair/*` | Dept Chair Dashboard | ✅ |
| `/university/lecturer/*` | Lecturer Dashboard | ✅ |

## Core Role Routes

### Platform Admin
| Route | Roles | Status |
|-------|-------|--------|
| `/platform-admin/dashboard` | platform_admin | ✅ |
| `/platform-admin/tenants` | platform_admin | ✅ |
| `/platform-admin/subscriptions` | platform_admin, vendor | ✅ |
| `/platform-admin/feature-flags` | platform_admin | ✅ |
| `/platform-admin/audit-logs` | platform_admin | ✅ |

### School Admin
| Route | Roles | Status |
|-------|-------|--------|
| `/admin/dashboard` | admin | ✅ |
| `/admin/users-roles` | admin | ✅ |
| `/admin/school-settings` | admin | ✅ |
| `/admin/academic-structure` | admin | ✅ |
| `/admin/enrollment` | admin | ✅ |

### Finance
| Route | Roles | Status |
|-------|-------|--------|
| `/finance/dashboard` | finance, admin | ✅ |
| `/finance/invoices` | finance, admin | ✅ |
| `/finance/payments` | finance, admin | ✅ |
| `/finance/reports` | finance, admin | ✅ |

### Teacher
| Route | Roles | Status |
|-------|-------|--------|
| `/teacher/dashboard` | teacher | ✅ |
| `/teacher/assessments` | teacher | ✅ |
| `/teacher/grades` | teacher | ✅ |
| `/teacher/attendance` | teacher | ✅ |
| `/teacher/timetable` | teacher | ✅ |
| `/teacher/materials` | teacher | ✅ |

### Student
| Route | Roles | Status |
|-------|-------|--------|
| `/student/dashboard` | student | ✅ |
| `/student/grades` | student | ✅ |
| `/student/attendance` | student | ✅ |
| `/student/timetable` | student | ✅ |
| `/student/assignments` | student | ✅ |

### Parent
| Route | Roles | Status |
|-------|-------|--------|
| `/parent/home` | parent | ✅ |
| `/parent/grades` | parent | ✅ |
| `/parent/attendance` | parent | ✅ |
| `/parent/fees` | parent | ✅ |
| `/parent/messages` | parent | ✅ |

## RBAC Implementation

- Auth guards: `ProtectedRoute.tsx`, `RBACRoute.tsx`
- Capability hook: `useCapabilities.ts`
- Navigation hook: `useRoleNavigation.ts`
- Role constants: `@/lib/rbac-constants.ts`
