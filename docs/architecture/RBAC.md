# Role-Based Access Control (RBAC)

## Overview

BrightPath implements hierarchical RBAC with 12+ roles, granular permissions, and plan-based entitlements.

---

## Role Hierarchy

```
Level 100: platform_admin (God mode)
    │
Level 90:  owner (School group owner)
    │
Level 80:  school_admin / admin
    │
Level 70:  principal
    │
Level 60:  hod (Head of Department)
    │
Level 50:  exam_officer
    │
Level 40:  finance
    │
Level 30:  teacher / librarian
    │
Level 20:  student
    │
Level 10:  parent
```

---

## Roles & Permissions Matrix

| Permission | platform_admin | owner | admin | principal | finance | teacher | student | parent |
|------------|:--------------:|:-----:|:-----:|:---------:|:-------:|:-------:|:-------:|:------:|
| **Users** |
| manage_users | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| view_users | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Students** |
| manage_students | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| view_students | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅* |
| **Grades** |
| manage_grades | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| view_grades | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅* | ✅* |
| **Finance** |
| manage_invoices | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| process_payments | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ |
| view_finances | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ✅* |
| **Settings** |
| manage_settings | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| manage_billing | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

*Limited to own records

---

## Staff work, time and leave: interim authority model (feature 43)

The operations of `BPA-WORK-AND-LEAVE` are behind the server-evaluated
`staff.hr.enabled` flag (absent while off) and decide authority in NestJS with
explicit tenant and leaf predicates. This is an **interim** model: authority is a
role label plus leaf scope, until the capability and relationship model of
`BPA-PRINCIPAL-CAPABILITIES` exists. The spec names the target capabilities
(`employment.terms.change`, `employment.schedule.publish`, `employment.clock.manual`,
`employment.timesheet.approve`, `employment.leave.decide`, `employment.leave.read`,
`employment.assessment.record`, `payroll.input.admit`); each role set below maps
onto one of them when that model lands.

| Role set | Roles | Operations |
|----------|-------|------------|
| HR | admin, school_admin, principal, owner, school_owner, org_admin | employment terms, capture settings, assessment criteria, leave policy, ledger postings, emergency records |
| MANAGER | HR plus deputy_principal, hod, hod_tvet, department_chair, dean | schedules, timesheets, assessments, leave queue and decisions |
| PAYROLL | HR plus bursar, finance | payroll time inputs |

Rules that hold today:

- **Scope is a non-null leaf grant.** A caller manages exactly the leaves named
  by their own `user_roles` rows with a role in the set. A row with a NULL
  `organization_id` is legacy migration debt and grants nothing (ADR-006
  section 5): it is never a tenant-wide wildcard, so an admin whose only row is
  NULL-scoped is told "not found" everywhere until given an explicit leaf grant.
  Out-of-scope records answer exactly like missing ones (404).
- **Interim limit.** Any manager of the leaf may act on any employee of that
  leaf, and any manager of the leaf may decide a leave request that names no
  designated decider. A relationship check (line manager, HOD of the department)
  needs the capability model and is not claimed today.
- **Separation of duties, no exception** (O-16-2, O-43-1d): nobody approves or
  corrects their own timesheet, decides their own leave, assesses themselves,
  changes their own employment terms or posts to their own leave balance; a
  second principal does it.
- **Designated decider.** A leave request that names a decider is decided, or
  cancelled for the school, only by that person; an HR role of the leaf may
  stand in, audited with who was stood in for (`fallback_for`); anyone else
  gets 403 `LEAVE.DECISION.NOT_DESIGNATED`.
- **Confidential evidence** is readable only by the requester, the designated
  decider or someone who actually decided the request (a cancellation is not a
  decision); the read is audited. Every other manager, and payroll, sees the
  leave category and dates only.
- **Compensation** is an effective-dated version. For a tenant that admits the
  family, the generic staff PATCH refuses `salary`
  (`EMPLOYMENT.COMPENSATION.USE_TERMS_ROUTE`).

---

## Implementation

### Frontend Route Protection

```tsx
<ProtectedRoute 
  allowedRoles={['admin', 'principal', 'finance']}
>
  <FinanceDashboard />
</ProtectedRoute>
```

### Hook Usage

```typescript
const { hasRole, hasPermission } = useAuth();

if (hasRole('finance')) {
  // Show finance features
}

if (hasPermission('manage_students')) {
  // Show student management
}
```

### Backend RLS

```sql
CREATE POLICY staff_view ON staff
FOR SELECT TO authenticated
USING (
  id = auth.uid()  -- Own record
  OR is_platform_admin()
  OR has_role_in_tenant('admin', tenant_id)
);
```

---

## Plan Entitlements

Features can be gated by subscription plan:

| Feature | Starter | Professional | Enterprise |
|---------|:-------:|:------------:|:----------:|
| Students | 100 | 500 | Unlimited |
| SMS | ❌ | 1000/mo | Unlimited |
| Multiple Schools | ❌ | ✅ | ✅ |
| API Access | ❌ | ❌ | ✅ |
| White-labeling | ❌ | ❌ | ✅ |

---

## Adding New Roles

1. Add to `user_roles` enum
2. Update `ROLE_HIERARCHY` in `rbac-constants.ts`
3. Add permissions mapping
4. Update RLS policies if needed
