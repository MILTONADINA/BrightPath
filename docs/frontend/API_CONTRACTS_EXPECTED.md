# API Contracts Expected

> Last Updated: 2026-01-17

## API Architecture

The portal calls the same-origin `/api/v1` BFF (ADR-005). Deployment routing,
not a browser environment variable, selects the upstream with deployment-day
`BACKEND_ORIGIN`. Use `docs/deployment/DEPLOYMENT_GUIDE.md` sections 5.2/5.4;
stop promotion if the same-origin JSON check fails. Endpoint sketches below
are historical examples, not authority over the backend OpenAPI contract.

**Client**: `@/lib/api/backendApi.ts` (axios wrapper)
**Resources**: `@/lib/api/index.ts` (typed CRUD helpers)

## Core Endpoints

### Academic Years
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/academics/years` | - | `AcademicYear[]` |
| POST | `/academics/years` | `CreateAcademicYear` | `AcademicYear` |
| PATCH | `/academics/years/:id` | `UpdateAcademicYear` | `AcademicYear` |
| DELETE | `/academics/years/:id` | - | `void` |

### Terms
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/academics/terms` | `?yearId=` | `Term[]` |
| POST | `/academics/terms` | `CreateTerm` | `Term` |

### Students
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/students` | `?limit=&offset=` | `Student[]` |
| GET | `/students/:id` | - | `Student` |
| POST | `/students` | `CreateStudentInput` | `Student` |
| PATCH | `/students/:id` | `UpdateStudentInput` | `Student` |
| DELETE | `/students/:id` | - | `void` |

### Assessments
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/assessments` | `?termId=&type=` | `Assessment[]` |
| POST | `/assessments` | `CreateAssessment` | `Assessment` |
| PATCH | `/assessments/:id` | `UpdateAssessment` | `Assessment` |

### Grades
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/grades` | `?studentId=&assessmentId=` | `Grade[]` |
| POST | `/grades` | `CreateGrade` | `Grade` |
| POST | `/grades/bulk` | `{ grades: CreateGrade[] }` | `Grade[]` |

### Attendance
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/attendance/sessions` | `?date=&classId=` | `AttendanceSession[]` |
| POST | `/attendance/sessions` | `CreateSession` | `AttendanceSession` |
| POST | `/attendance/records` | `CreateRecord[]` | `AttendanceRecord[]` |

### Finance
| Method | Endpoint | Request | Response |
|--------|----------|---------|----------|
| GET | `/finance/invoices` | `?studentId=&status=` | `Invoice[]` |
| POST | `/finance/invoices` | `CreateInvoice` | `Invoice` |
| GET | `/finance/payments` | `?invoiceId=` | `Payment[]` |
| POST | `/finance/payments` | `CreatePayment` | `Payment` |

## Authentication

All endpoints require `Authorization: Bearer <jwt>` header.
Tenant context is derived from JWT claims.

## Error Response Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Description",
    "details": {}
  }
}
```

## Type Definitions

Types are in `@/types/models.ts`:
- `AcademicYear`, `Term`, `School`
- `Student`, `ClassSection`, `Course`
- `Assessment`, `Grade`
- `AttendanceSession`, `AttendanceRecord`
- `Invoice`, `Payment`
