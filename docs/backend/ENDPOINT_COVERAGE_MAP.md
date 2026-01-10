# Endpoint Coverage Map

> Frontend API calls mapped to backend implementation status

---

## Summary

| Domain | Frontend API File | Endpoints | Status |
|--------|------------------|-----------|--------|
| Students | `students.ts` (23KB) | ~50 | ⚠️ Partial |
| Teacher | `teacher.ts` (22KB) | ~45 | ⚠️ Partial |
| Grades | `grades.ts` (21KB) | ~40 | ⚠️ Partial |
| Financial | `financial.ts` (37KB) | ~60 | ⚠️ Partial |
| Institution | `institution.ts` (34KB) | ~50 | ✅ Exists |
| TVET | `tvet.ts` (23KB) | ~40 | ✅ Exists |
| Platform | `platform.ts` (23KB) | ~40 | ⚠️ Partial |
| Analytics | `analytics.ts` (21KB) | ~35 | ⚠️ Partial |

**Legend:** ✅ Implemented | ⚠️ Partial | ❌ Missing

---

## Core Student Endpoints

| Frontend Call | Backend Route | Controller | Status |
|---------------|---------------|------------|--------|
| `GET /students` | `/students` | StudentsController | ✅ |
| `GET /students/:id` | `/students/:id` | StudentsController | ✅ |
| `POST /students` | `/students` | StudentsController | ✅ |
| `PATCH /students/:id` | `/students/:id` | StudentsController | ✅ |
| `DELETE /students/:id` | `/students/:id` | StudentsController | ✅ |
| `GET /students/stats` | `/students/stats` | StudentsController | ✅ |
| `POST /students/bulk` | `/students/bulk` | StudentsController | ⚠️ Route exists |
| `GET /students/:id/certificates` | `/students/:id/certificates` | StudentsController | ✅ |
| `GET /students/:id/achievements` | `/students/:id/achievements` | StudentsController | ✅ |
| `GET /students/counseling/sessions` | `/students/counseling/sessions` | StudentsController | ✅ |
| `GET /students/profile/:id` | `/students/profile/:id` | StudentsController | ⚠️ Verify |
| `GET /students/:id/courses/count` | `/students/:id/courses/count` | StudentsController | ⚠️ Verify |

---

## Institution-Level Endpoints

### Pre-Primary (`InstitutionController`)
| Endpoint | Status |
|----------|--------|
| `GET /institution/pre-primary/activity-assessments` | ✅ |
| `POST /institution/pre-primary/activity-assessments` | ✅ |
| `GET /institution/pre-primary/milestones` | ✅ |
| `POST /institution/pre-primary/milestones/progress` | ✅ |
| `GET /institution/pre-primary/activity-reports` | ✅ |
| `POST /institution/pre-primary/feeding-logs` | ✅ |
| `POST /institution/pre-primary/nap-logs` | ✅ |
| `POST /institution/pre-primary/toilet-logs` | ✅ |

### Primary (`InstitutionController`)
| Endpoint | Status |
|----------|--------|
| `GET /institution/primary/kcpe-prep` | ✅ |
| `GET /institution/primary/kcpe-progress` | ✅ |
| `PATCH /institution/primary/kcpe-progress` | ✅ |
| `GET /institution/primary/reading-levels` | ✅ |
| `POST /institution/primary/reading-levels` | ✅ |

### JSS (`InstitutionController`)
| Endpoint | Status |
|----------|--------|
| `GET /institution/jss/practical-assessments` | ✅ |
| `POST /institution/jss/practical-assessments` | ✅ |
| `GET /institution/jss/career-exploration` | ✅ |
| `GET /institution/junior-secondary/clubs` | ✅ |

### Secondary (`InstitutionController`)
| Endpoint | Status |
|----------|--------|
| `GET /institution/secondary/form-streams` | ✅ |
| `GET /institution/secondary/subject-combinations` | ✅ |
| `GET /institution/secondary/prefect-board` | ✅ |
| `GET /institution/secondary/university-applications` | ✅ |

---

## Finance Endpoints

| Endpoint | Module | Status |
|----------|--------|--------|
| `GET /finance/students/:id/fees` | Finance | ⚠️ Verify |
| `GET /finance/students/:id/payments` | Finance | ⚠️ Verify |
| `GET /finance/students/:id/invoices` | Finance | ⚠️ Verify |
| `GET /finance/students/:id/summary` | Finance | ⚠️ Verify |
| `GET /finance/payments/by-invoices` | Finance | ⚠️ Verify |

---

## Known Gaps (To Investigate)

1. **Student Dashboard Endpoints** - Many specialized endpoints in `students.ts` lines 240-800
2. **Grades Endpoints** - Need to verify `/grades/student/:id` routes
3. **Attendance Endpoints** - Need to verify `/attendance/student/:id` routes
4. **Library Endpoints** - Need to verify `/library/books`, `/library/borrowings`
5. **Communication Endpoints** - Announcements, messages
6. **Timetable Endpoints** - `/timetable/class/:id`

---

## Next Steps

1. Verify each endpoint exists in backend controllers
2. Add missing routes
3. Ensure proper DTOs (remove `any` types)
4. Add integration tests
