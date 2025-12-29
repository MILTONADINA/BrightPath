# Access Control

## Overview

Access control is enforced at multiple layers:

1. **Route Level** - UI route protection
2. **Component Level** - Feature visibility
3. **API Level** - Request authorization
4. **Database Level** - Row-Level Security

---

## Frontend Enforcement

### Route Protection

```tsx
// routes/index.tsx
<Route
  path="/admin/*"
  element={
    <ProtectedRoute allowedRoles={['admin', 'platform_admin']}>
      <AdminLayout />
    </ProtectedRoute>
  }
/>
```

### Component Gating

```tsx
function StudentActions({ student }) {
  const { hasPermission } = useAuth();
  
  return (
    <>
      <ViewButton />
      {hasPermission('edit_students') && <EditButton />}
      {hasPermission('delete_students') && <DeleteButton />}
    </>
  );
}
```

---

## Backend Enforcement

### RLS Policies

```sql
-- Users can only view their tenant's students
CREATE POLICY students_view ON students
FOR SELECT TO authenticated
USING (
  tenant_id IN (SELECT get_user_tenant_ids())
  OR is_platform_admin()
);

-- Only admins can modify students
CREATE POLICY students_modify ON students
FOR ALL TO authenticated
USING (
  has_role_in_tenant('admin', tenant_id)
  OR is_platform_admin()
);
```

### Helper Functions

```sql
-- Get user's tenant IDs
CREATE FUNCTION get_user_tenant_ids()
RETURNS UUID[] AS $$
  SELECT array_agg(tenant_id)
  FROM profiles
  WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Check if user is platform admin
CREATE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role = 'platform_admin'
  );
$$ LANGUAGE sql SECURITY DEFINER;
```

---

## Tenant Isolation Verification

Every data access is verified:

1. ✅ User is authenticated (`auth.uid()` exists)
2. ✅ User has profile (`profiles.id = auth.uid()`)
3. ✅ User's tenant matches data (`tenant_id` check)
4. ✅ User has required role (if applicable)

---

## Critical Access Points

| Resource | Read | Write | Delete |
|----------|------|-------|--------|
| Students | tenant + role | admin+ | admin+ |
| Grades | teacher+ | teacher+ | admin+ |
| Invoices | finance+ | finance+ | admin+ |
| Users | admin+ | admin+ | platform_admin |

---

## Audit Trail

All access changes are logged:

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id UUID,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```
