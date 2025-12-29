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
