# RBAC Implementation Guide

## Overview

SchoolHub implements a comprehensive Role-Based Access Control (RBAC) system with hierarchical roles, department scoping, and workflow-based permissions.

## Role Hierarchy

Roles are organized by level (0-100), with higher levels inheriting lower-level permissions:

| Level | Role | Description |
|-------|------|-------------|
| 100 | Platform Admin | System-wide access, cross-tenant operations |
| 90 | Owner | Multi-school network management |
| 80 | Admin | School-wide administration |
| 70 | Principal | Academic leadership, grade release |
| 70 | Exam Officer | Assessment management, verification |
| 60 | HOD | Department-scoped management |
| 50 | Finance Officer | Billing and payment management |
| 40 | Teacher | Class-scoped teaching activities |
| 30 | Parent | Child-scoped access |
| 20 | Student | Own data access |

## Database Schema

### Core Tables

#### `role_hierarchy`
Defines role levels and metadata:
```sql
- role: text (primary key)
- role_level: integer
- display_name: text
- description: text
```

#### `user_roles`
Assigns roles to users with scoping:
```sql
- user_id: uuid (references profiles)
- role: app_role
- tenant_id: uuid
- school_id: uuid
- department_id: uuid (nullable)
- is_hod: boolean
- granted_by: uuid
- created_at: timestamp
```

### Workflow Tables

#### `grade_workflow_events`
Immutable audit trail for grade status transitions:
```sql
- assessment_id: uuid
- previous_status: text
- new_status: text
- actor_id: uuid
- action: text
- comment: text
- created_at: timestamp
```

#### `principal_transfer_requests`
Manages principal assignment changes:
```sql
- school_id: uuid
- current_principal_id: uuid
- requested_principal_id: uuid
- requested_by: uuid
- status: text (pending, approved, rejected, cancelled)
- reason: text
- reviewed_by: uuid
- reviewed_at: timestamp
```

#### `role_assignment_audit`
Tracks role grants and revocations:
```sql
- user_id: uuid
- role: app_role
- action: text (granted, revoked)
- performed_by: uuid
- school_id: uuid
- department_id: uuid
- reason: text
```

### Messaging Tables

#### `message_threads`
Thread-level message data:
```sql
- tenant_id: uuid
- subject: text
- message_type: text (direct, bulk, announcement)
- created_by: uuid
- created_at: timestamp
```

#### `message_recipients`
Recipient tracking with read status:
```sql
- thread_id: uuid
- user_id: uuid
- read_at: timestamp
- delivered_at: timestamp
```

## RLS Policies

### Level-Based Access Pattern

All major tables use level-based RLS policies:

```sql
-- Example: Assessments table
CREATE POLICY "Level 40+ manage assessments with scope"
ON public.assessments
FOR ALL
TO authenticated
USING (
  -- Level 70+: full access
  public.has_min_role_level(auth.uid(), school_id, 70)
  OR
  -- Level 60+ HOD: department only
  (public.has_min_role_level(auth.uid(), school_id, 60)
   AND public.is_hod_of_dept(auth.uid(), department_id))
  OR
  -- Level 40 Teacher: assigned sections only
  (public.has_min_role_level(auth.uid(), school_id, 40)
   AND public.teaches_section(auth.uid(), class_section_id))
);
```

### Helper Functions

#### `has_min_role_level(user_id, school_id, min_level)`
Returns true if user has at least the specified role level in the school.

#### `get_user_role_level(user_id, school_id)`
Returns the user's maximum role level in the school.

#### `is_hod_of_dept(user_id, department_id)`
Returns true if user is HOD of the specified department.

#### `teaches_section(user_id, class_section_id)`
Returns true if user teaches the specified class section.

## Grade Workflow

### Status Flow

```
draft → submitted → hod_verified → exam_verified → released
```

### State Transitions

| Current Status | Action | Required Role | Next Status |
|---------------|--------|---------------|-------------|
| draft | submit | Teacher (40+) | submitted |
| submitted | hod_verify | HOD (60+) | hod_verified |
| hod_verified | exam_verify | Exam Officer (70+) | exam_verified |
| exam_verified | release | Principal (70+) | released |
| any | reject | HOD/Exam Officer/Principal | draft |

### Workflow Component

`GradeWorkflowActions` provides UI for status progression:
- Checks user role level
- Validates prior status completion
- Logs action with comment
- Creates immutable audit entry
- Shows status-appropriate buttons

## Scoped Messaging

### Validation Rules

Server-side validation via `validate-message-scope` edge function:

| Sender Role | Can Bulk | Max Recipients | Allowed Recipients | Scope |
|------------|----------|----------------|-------------------|-------|
| Teacher | Yes | 100 | Students, Parents | Own classes only |
| HOD | Yes | 200 | Teachers, Students, Parents | Own department |
| Principal | Yes | 1000 | All staff, students, parents | School-wide |
| Admin | Yes | 1000 | All except other admins | School-wide |
| Parent | No | 5 | Class teacher, Principal | Child-related only |
| Finance | Yes | 500 | Parents, Students | Fee-related |

### Usage

```typescript
// Validate before sending
const { data, error } = await supabase.functions.invoke(
  "validate-message-scope",
  {
    body: {
      senderId: user.id,
      senderRole: "teacher",
      recipientIds: [/* recipient uuids */],
      messageType: "bulk",
      scopeType: "class",
      scopeId: classId,
    },
  }
);

if (data?.allowed) {
  // Proceed with sending
}
```

## Input Validation

All forms use Zod schemas for type-safe validation:

```typescript
import { studentSchema, validateWithErrors } from "@/lib/validations";

const result = validateWithErrors(studentSchema, formData);
if (result.success) {
  // Use result.data
} else {
  // Display result.errors
}
```

### Available Schemas

- `studentSchema` - Student registration
- `staffSchema` - Staff creation
- `gradeEntrySchema` - Grade entry
- `assessmentSchema` - Assessment creation
- `messageSchema` - Message sending
- `invoiceSchema` - Invoice creation
- `paymentSchema` - Payment recording
- `attendanceSessionSchema` - Attendance sessions

## Owner Dashboard

Multi-school network management at `/owner/dashboard`:

### Features

- **Network Overview**: Aggregated stats across schools
- **School Management**: List all schools with principal info
- **Usage Monitoring**: Per-school quota tracking
- **Principal Transfers**: Request principal changes
- **Analytics**: Network-wide performance metrics

### Access Control

Requires `owner` role (level 90):
```typescript
export const ownerRoutes = (
  <Route
    path="/owner/dashboard"
    element={
      <RBACRoute path="/owner/dashboard">
        <OwnerDashboard />
      </RBACRoute>
    }
  />
);
```

## Testing Checklist

### Role-Based Access
- [ ] Teacher cannot view grades for other teachers' classes
- [ ] HOD can verify only within their department
- [ ] Exam Officer cannot verify before HOD verification
- [ ] Principal release works only after exam verification
- [ ] Students see grades only after release
- [ ] Parents see only their children's data

### Messaging Scope
- [ ] Teachers can message only their students' parents
- [ ] Parents can message only class teacher and principal
- [ ] HOD bulk messages limited to department
- [ ] Bulk messaging blocked for parents

### Grade Workflow
- [ ] Status transitions follow sequence
- [ ] Workflow events logged immutably
- [ ] Comments required for actions
- [ ] Buttons appear only for authorized roles
- [ ] Prior status validated server-side

### Input Validation
- [ ] Client-side validation shows errors
- [ ] Server-side validation blocks invalid data
- [ ] Length limits enforced
- [ ] Character restrictions work
- [ ] SQL injection prevented

## Migration Phases

1. **Phase 1**: Database foundations (role hierarchy, workflow tables)
2. **Phase 2**: Component creation (workflow actions, transfer requests)
3. **Phase 3**: Integration (owner dashboard, edge functions)
4. **Phase 4**: Usage monitoring (network quotas, alerts)
5. **Phase 5**: RLS hardening (level-based policies across all tables)
6. **Phase 6**: Input validation (Zod schemas, server validation)

## Security Best Practices

1. **Always use RLS**: Every table must have RLS enabled
2. **Level-based checks**: Use `has_min_role_level` for cleaner policies
3. **Server-side validation**: Never trust client input
4. **Audit trails**: Log sensitive actions immutably
5. **Scope enforcement**: Validate scope on server, not just client
6. **Multi-role support**: Policies must OR across roles
7. **Input sanitization**: Use Zod schemas consistently

## Common Patterns

### Check User Role
```typescript
const { canAdminister } = useRoleHierarchy();
if (canAdminister()) {
  // Show admin UI
}
```

### Level-Based UI
```typescript
const { hasMinLevel } = useRoleHierarchy();
if (hasMinLevel(70)) {
  // Show principal-level actions
}
```

### Department Scoping
```typescript
const { isHODOfDepartment } = useRoleHierarchy();
if (isHODOfDepartment(departmentId)) {
  // Show HOD actions
}
```

### Workflow Progression
```typescript
<GradeWorkflowActions
  assessmentId={assessmentId}
  currentStatus={assessment.grade_status}
  onStatusChange={handleStatusChange}
/>
```

## Troubleshooting

### User Can't Access Resource
1. Check user has correct role via `user_roles` table
2. Verify RLS policy uses `has_min_role_level` or equivalent
3. Confirm scope (department_id, class_section_id) matches
4. Check role level is sufficient

### Grade Status Won't Change
1. Verify prior status is correct
2. Check user role level meets requirement
3. Ensure workflow event is logged
4. Confirm RLS policy allows update

### Message Won't Send
1. Validate via `validate-message-scope` first
2. Check recipient count against role limits
3. Verify scope (class/department) matches
4. Confirm RLS policy on message tables

## Future Enhancements

- [ ] Role delegation (temporary elevated permissions)
- [ ] Multi-tenant role mapping (cross-school roles)
- [ ] Granular feature permissions per role
- [ ] Scheduled role assignments (start/end dates)
- [ ] Role templates for quick setup
- [ ] Advanced audit log querying
- [ ] Automated role suggestions based on activity
