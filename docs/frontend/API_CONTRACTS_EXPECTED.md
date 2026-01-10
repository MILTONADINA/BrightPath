# API Contracts Expected

> **Last Updated:** 2026-01-08  
> **Purpose:** Documents API endpoints the frontend expects but may not yet exist in backend

---

## Missing API Endpoints

### 1. Student Clubs (JSS)
**Used by:** `src/pages/jss/ClubsManagement.tsx`

| Endpoint | Method | Status |
|----------|--------|--------|
| `/institution/clubs` | GET | ✅ Exists (`fetchStudentClubs`) |
| `/institution/clubs` | POST | ❌ Missing |
| `/institution/clubs/:id` | PUT | ❌ Missing |
| `/institution/clubs/:id` | DELETE | ❌ Missing |
| `/institution/memberships` | GET | ✅ Exists (`fetchClubMemberships`) |
| `/institution/memberships` | POST | ✅ Exists (`joinClub`) |

**Expected Create Payload:**
```typescript
{
  tenant_id: string;
  name: string;
  category: 'academic' | 'sports' | 'arts' | 'service' | 'tech' | 'other';
  description?: string;
  meeting_schedule?: string;
  patron_id?: string;
}
```

---

### 2. Course Registration (Tertiary)
**Used by:** `src/pages/tertiary/CourseRegistration.tsx`

| Endpoint | Method | Status |
|----------|--------|--------|
| `/course-offerings` | GET | ✅ Exists (`useCourseOfferings`) |
| `/student-enrollments/:studentId` | GET | ✅ Exists (`useStudentEnrollments`) |
| `/course-registrations` | POST | ❌ Missing |
| `/course-registrations/:id` | DELETE | ❌ Missing (drop course) |

**Expected Create Payload:**
```typescript
{
  student_id: string;
  course_offering_id: string;
  semester: string;
}
```

---

### 3. Subject Combination Creation (Secondary)
**Used by:** `src/pages/secondary/SubjectCombinations.tsx`

| Endpoint | Method | Status |
|----------|--------|--------|
| `/institution/subject-combinations` | GET | ✅ Exists (`fetchSubjectCombinations`) |
| `/institution/subject-combinations` | POST | ❌ Missing |

**Expected Create Payload:**
```typescript
{
  tenant_id: string;
  name: string;
  code: string;
  stream: 'science' | 'arts' | 'commerce' | 'technical';
  compulsory_subjects: string[];
  elective_subjects: string[];
}
```

---

## Existing API Coverage (Working)

| Module | Endpoints | Status |
|--------|-----------|--------|
| Homework (Primary) | CRUD | ✅ Complete |
| Industry Attachments (TVET) | CRUD | ✅ Complete |
| Development Milestones (PrePrimary) | CRUD | ✅ Complete |
| Reading Levels (Primary) | GET | ✅ Complete |
| BECE Prep Modules (JSS) | GET | ✅ Complete |
| School Stats | GET | ✅ Complete |
| Academic Structure | CRUD | ✅ Complete |
| Attendance | CRUD | ✅ Complete |
| Finances | CRUD | ✅ Complete |
| VC Dashboard (University) | GET | ✅ Complete |

---

## Analytics Pages (Sample Data Pattern)

The following pages display sample/demo data which is appropriate for analytics visualizations. These would require dedicated analytics endpoints to show real data:

| Page | Current State | Backend Needed |
|------|---------------|----------------|
| KCSEAnalytics | Sample data in component | `GET /analytics/kcse/:year` |
| Grade Distribution | Sample data | `GET /analytics/grades` |
| Subject Performance | Sample data | `GET /analytics/subjects` |

> [!NOTE]
> Analytics pages with sample data are valid for demos and staging environments. Backend analytics endpoints can be prioritized based on customer needs.

