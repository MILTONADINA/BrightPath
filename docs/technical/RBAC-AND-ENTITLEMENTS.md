# RBAC and Entitlements

## Role-Based Access Control (RBAC)

### Role Hierarchy

Roles are ordered by privilege level:

```typescript
ROLES = {
  superadmin: 1000,      // Platform-wide access
  platform_admin: 900,   // Platform management
  owner: 800,            // Tenant owner
  principal: 700,        // School head
  admin: 600,            // School admin
  exam_officer: 500,     // Exam management
  hod: 400,              // Department head
  finance: 300,          // Finance officer
  teacher: 200,          // Teacher
  parent: 100,           // Parent
  student: 50,           // Student
}
```

### Permission Model

**Three-Level Authorization:**

1. **Role-Based** - User's role determines base permissions
2. **Capability-Based** - Feature-level permissions
3. **Entity-Based** - Resource-level access control

### Permission Checking

```typescript
// Check if user can perform action
const { allowed } = await checkPermission(
  userId,
  'create',
  'students'
);

// Check entity access
const { allowed } = await checkEntityAccess(
  userId,
  'students',
  studentId
);
```

## Plan-Based Entitlements

### Subscription Plans

- **Free Plan** - Basic features, limited usage
- **Basic Plan** - Standard features, moderate limits
- **Premium Plan** - All features, higher limits
- **Enterprise Plan** - Custom features, unlimited usage

### Feature Gating

Features are gated by:
1. **Plan Subscription** - User's current plan
2. **Feature Flags** - Global feature toggles
3. **Usage Quotas** - Per-feature usage limits

### Quota Management

```typescript
// Check if quota available
const quota = await checkQuotaAvailable(
  tenantId,
  'students',
  1
);

// Increment usage
await incrementUsage(
  tenantId,
  'students',
  1
);
```

## Implementation

### Authorization Checks

- **Frontend** - Route protection, UI element visibility
- **Backend** - RLS policies, Edge Function checks
- **Database** - RLS policies enforce at query level

### Audit Logging

All permission checks and access attempts are logged:
- Successful access
- Denied access attempts
- Permission changes
- Role assignments

For security details, see [SECURITY-MODEL.md](SECURITY-MODEL.md).

