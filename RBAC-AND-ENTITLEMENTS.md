# RBAC and Entitlements

## Role-Based Access Control

### Available Roles

| Role             | Description          | Access Level             |
| ---------------- | -------------------- | ------------------------ |
| `platform_admin` | System administrator | All tenants              |
| `owner`          | Organization owner   | All schools in org       |
| `principal`      | School principal     | Full school access       |
| `admin`          | School administrator | Administrative functions |
| `finance`        | Finance officer      | Financial operations     |
| `exam_officer`   | Examinations head    | Assessment management    |
| `hod`            | Head of Department   | Department scope         |
| `teacher`        | Class teacher        | Teaching functions       |
| `parent`         | Student guardian     | View child data          |
| `student`        | Enrolled student     | View own data            |

## Role Assignment

Roles are stored in `user_roles` table:

```sql
CREATE TABLE user_roles (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  tenant_id UUID REFERENCES tenants(id),
  school_id UUID REFERENCES schools(id),
  role TEXT NOT NULL
);
```

## Permission Matrix

| Feature            | Admin | Finance | Teacher | Parent | Student |
| ------------------ | ----- | ------- | ------- | ------ | ------- |
| Manage Students    | ✅    | ❌      | 🔶      | ❌     | ❌      |
| View Grades        | ✅    | ❌      | ✅      | 🔶     | 🔶      |
| Manage Fees        | ✅    | ✅      | ❌      | ❌     | ❌      |
| Record Payments    | ✅    | ✅      | ❌      | ❌     | ❌      |
| Create Assessments | ✅    | ❌      | ✅      | ❌     | ❌      |
| View Dashboard     | ✅    | ✅      | ✅      | ✅     | ✅      |

✅ Full access | 🔶 Limited (own data) | ❌ No access

## Entitlements

Entitlements control feature access based on subscription tier:

| Feature            | Free | Basic | Pro  | Enterprise |
| ------------------ | ---- | ----- | ---- | ---------- |
| Max Students       | 50   | 500   | 2000 | Unlimited  |
| M-Pesa Integration | ❌   | ✅    | ✅   | ✅         |
| SMS Notifications  | ❌   | ❌    | ✅   | ✅         |
| Custom Reports     | ❌   | ❌    | ✅   | ✅         |
| API Access         | ❌   | ❌    | ❌   | ✅         |

## Implementation

### Frontend

```typescript
const { hasPermission } = useAuth();

if (hasPermission("manage_students")) {
  // Show student management UI
}
```

### Backend (RLS)

```sql
CREATE POLICY "teachers_view_students" ON students
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'teacher')
      AND tenant_id = students.tenant_id
    )
  );
```
