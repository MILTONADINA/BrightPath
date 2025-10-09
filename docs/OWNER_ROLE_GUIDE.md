# Owner Role Implementation Guide

## Overview
The **Owner** role enables network/group administrators to manage multiple educational institutions from a centralized console.

## What's Been Implemented

### 1. Database Changes ✅
- Added `owner` to `app_role` enum
- Added `owner` to `org_role` enum
- Created `policy_templates` table
- Created `policy_template_distributions` table
- Created `get_network_analytics()` security definer function
- Updated RLS policies for owner access

### 2. Backend Features ✅
- Network-wide analytics aggregation
- Cross-institution data visibility (anonymized)
- Policy template creation and distribution
- Tenant management within organization

### 3. Frontend Components ✅
- `/owner` - Owner Dashboard with KPIs
- `/owner/policies` - Policy Templates Management
- `useNetworkAnalytics` hook
- `useOrganizations` hook
- `useOrganizationTenants` hook

### 4. Routes ✅
```typescript
/owner                  - Owner Dashboard
/owner/policies         - Policy Templates
/owner/institutions/*   - Institution Management (to be built)
/owner/plans/*          - Plan Management (to be built)
/owner/analytics/*      - Full Analytics (to be built)
```

## How to Assign Owner Role

### Method 1: Via SQL (for setup)
```sql
-- Insert user into org_users with owner role
INSERT INTO public.org_users (user_id, organization_id, role)
VALUES (
  '<user-uuid>',
  '<organization-uuid>',
  'owner'::org_role
);
```

### Method 2: Via Admin UI (to be built)
- Go to Organization Settings
- Manage Users
- Assign role: Owner

## Owner Capabilities

### Dashboard (`/owner`)
**KPIs Displayed:**
- Total Institutions
- Total Students (across network)
- Revenue This Month
- Average Attendance Rate

**Actions Available:**
- Add New Institution
- Manage Plans
- Create Policy Templates
- View Full Analytics

**Institution List:**
- View all schools in network
- See active plans
- Quick manage access

### Policy Templates (`/owner/policies`)
**Create Templates:**
- Grading scales
- Attendance rules
- Fee structures

**Distribute Templates:**
- Select institutions
- Send template copies
- Track distribution status

**Template Types:**
```typescript
type TemplateType = 
  | "grading_scale"
  | "attendance_rules" 
  | "fee_structure"
```

### Network Analytics (via `get_network_analytics()`)
**Returns:**
```typescript
{
  total_institutions: number;
  total_students: number;
  total_active_invoices: number;
  total_revenue_month: number;
  avg_attendance_rate: number;
  institutions: Array<{
    tenant_id: string;
    name: string;
    student_count: number;
    active_plan: string | null;
  }>;
}
```

## Security Model

### Data Access Rules
1. **Owners can:**
   - View aggregated analytics across all institutions
   - Manage organization-level settings
   - Assign plans to institutions
   - Create and distribute policy templates

2. **Owners CANNOT:**
   - Access individual student records directly
   - View institution's raw financial data
   - Modify grades or assessments
   - Access authentication credentials

3. **Anonymization:**
   - All analytics are aggregated
   - No personal student information exposed
   - Only institutional-level metrics visible

### RLS Policies
```sql
-- Owners manage their organization tenants
CREATE POLICY "Owners manage their organization tenants"
ON public.tenants
FOR ALL
USING (
  organization_id IN (
    SELECT organization_id FROM public.org_users
    WHERE user_id = auth.uid()
    AND role IN ('owner'::org_role, 'org_admin'::org_role)
  )
);

-- Owners manage organization plans
CREATE POLICY "Owners manage organization plans"
ON public.plan_instances
FOR ALL
USING (
  organization_id IN (
    SELECT organization_id FROM public.org_users
    WHERE user_id = auth.uid()
    AND role IN ('owner'::org_role, 'org_admin'::org_role)
  )
);
```

## Testing

### 1. Create Test Organization
```sql
INSERT INTO public.organizations (id, name, currency)
VALUES (gen_random_uuid(), 'Test School Network', 'KES')
RETURNING id;
```

### 2. Create Test Tenants
```sql
INSERT INTO public.tenants (organization_id, name, country_code, currency, institution_level)
VALUES 
  ('<org-id>', 'Test School 1', 'KE', 'KES', 'secondary'),
  ('<org-id>', 'Test School 2', 'KE', 'KES', 'primary');
```

### 3. Assign Owner Role
```sql
INSERT INTO public.org_users (user_id, organization_id, role)
VALUES ('<user-id>', '<org-id>', 'owner'::org_role);
```

### 4. Verify Access
1. Login as the owner user
2. Navigate to `/owner`
3. Verify you can see both schools
4. Check analytics display correctly

## Next Steps (To Be Built)

### Phase 1 Remaining
- [ ] Add Owner Console link to main navigation
- [ ] Create institution management UI (`/owner/institutions/*`)
- [ ] Build plan assignment interface (`/owner/plans`)
- [ ] Add full analytics dashboard (`/owner/analytics`)

### Phase 2 Features
- [ ] Bulk onboarding wizard
- [ ] Cross-school reports
- [ ] Budget allocation tools
- [ ] Resource sharing interface
- [ ] Compliance dashboards

## API Reference

### `get_network_analytics(p_organization_id, p_start_date?, p_end_date?)`
**Parameters:**
- `p_organization_id` (uuid) - Organization ID
- `p_start_date` (date) - Optional, defaults to 30 days ago
- `p_end_date` (date) - Optional, defaults to today

**Returns:** JSONB with analytics data

**Example:**
```typescript
const { data } = await supabase.rpc('get_network_analytics', {
  p_organization_id: orgId,
  p_start_date: '2025-01-01',
  p_end_date: '2025-01-31'
});
```

### Policy Templates Table
```sql
CREATE TABLE policy_templates (
  id uuid PRIMARY KEY,
  organization_id uuid NOT NULL,
  template_type text NOT NULL,
  name text NOT NULL,
  description text,
  template_data jsonb NOT NULL,
  is_active boolean DEFAULT true,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
```

### Policy Distributions Table
```sql
CREATE TABLE policy_template_distributions (
  id uuid PRIMARY KEY,
  template_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  distributed_by uuid,
  distributed_at timestamptz DEFAULT now(),
  status text DEFAULT 'pending'
);
```

## Troubleshooting

### "Access denied" error
**Problem:** User cannot access owner console

**Solution:**
1. Verify user has `owner` or `org_admin` role in `org_users` table
2. Check `organization_id` matches between user and tenants
3. Confirm RLS policies are enabled

### No analytics data showing
**Problem:** Dashboard shows zero for all metrics

**Solution:**
1. Verify tenants exist for the organization
2. Check students are linked to correct tenant
3. Ensure invoices/attendance records have valid links

### Cannot create policy templates
**Problem:** "Permission denied" when creating template

**Solution:**
1. Verify `policy_templates` table RLS is enabled
2. Check user's `org_users` entry has correct `organization_id`
3. Confirm `created_by` field allows nulls

## Migration Reference

**File:** `supabase/migrations/YYYYMMDD_add_owner_role.sql`

**Key Changes:**
```sql
ALTER TYPE app_role ADD VALUE 'owner';
ALTER TYPE org_role ADD VALUE 'owner';
CREATE TABLE policy_templates (...);
CREATE TABLE policy_template_distributions (...);
CREATE FUNCTION get_network_analytics(...);
```

## Compliance Notes

### Data Privacy
- Owner role does NOT grant access to:
  - Individual student PII
  - Guardian contact information
  - Student grades or assessments
  - Financial account numbers

### GDPR Compliance
- Aggregated data only
- No identifiable information exposed
- Audit logs track all owner actions
- Data exports exclude personal details

### Multi-Tenancy Guarantees
- Strict organization_id scoping
- RLS enforced at database level
- No cross-organization queries possible
- Each institution's data remains isolated

---

**Status:** ✅ Phase 1.2 Complete
**Next Phase:** 1.3 - MFA Enforcement for Admins
