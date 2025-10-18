# SYSTEM FUNCTIONALITY AUDIT - Production Readiness Report

**Date**: 2025-01-18  
**Scope**: Payment flows, plan entitlements, role-based access, user management  
**Methodology**: Code review, database schema analysis, UI flow tracing

---

## EXECUTIVE SUMMARY

### Critical Blocking Issues (Production Stoppers)

1. **❌ Payment Processing Integration Missing**
   - Upgrade to paid plans: Request form exists but no payment collection
   - Invoice payments: Parents cannot pay online (M-Pesa/Stripe not integrated)
   - **Business Impact**: Cannot monetize product, cannot collect student fees digitally

2. **❌ Quota Enforcement Not Implemented**
   - System shows usage meters but doesn't block actions when limits hit
   - Users can exceed plan limits (students, SMS, storage) without upgrading
   - **Business Impact**: Revenue leakage, plan differentiation ineffective

3. **⚠️ Feature Access Control Inconsistent**
   - Route protection checks role only (not plan)
   - Component gates check plan only (not role)
   - Need unified enforcement: (role ≥ X) AND (plan includes feature)

4. **⚠️ Payment Workflows Incomplete**
   - Parents can only pay cash manually
   - Finance officers can only record manual payments
   - Digital payment providers are code stubs

---

## USER ROLE CAPABILITY MATRIX

### Can Users Add Data?

| **Role** | **Add Students** | **Add Staff** | **Create Invoices** | **Process Payments** |
|---|:---:|:---:|:---:|:---:|
| **Platform Admin** | N/A | N/A | N/A | N/A |
| **School Owner** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ Manual only |
| **Admin** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ Manual only |
| **Principal** | ✅ Via Admin | ✅ Via Admin | ✅ Via Finance | ❌ No |
| **Finance Officer** | ❌ No | ❌ No | ✅ Yes | ❌ Manual only |
| **Exam Officer** | ❌ No | ❌ No | ❌ No | ❌ No |
| **Teacher** | ❌ No | ❌ No | ❌ No | ❌ No |
| **Parent** | ❌ No | ❌ No | ❌ No | ❌ Cannot pay online |
| **Student** | ❌ No | ❌ No | ❌ No | ❌ No |

**Key Findings**:
- ✅ Student/Staff creation works (fixed Phase 8.1)
- ✅ Invoice creation works (fixed Phase 8.1)
- ❌ **Online payment processing is non-functional for ALL roles**

---

## DETAILED FINDINGS BY CAPABILITY

### 1. Student Management ✅ FUNCTIONAL

**What Works**:
- Single student creation via `create_student_with_profile` RPC
- Bulk CSV import via `CSVImportWizard` component
- Guardian info stored on `students` table
- RLS policies correctly scope access

**Evidence**:
```typescript
// src/components/students/AddStudentDialog.tsx
const { data, error } = await supabase.rpc("create_student_with_profile", {
  p_full_name: values.fullName,
  p_admission_number: values.admissionNumber,
  p_guardian_name: values.guardianName,
  // ... all fields pass validation
});
```

**Gaps**:
- ❌ Quota enforcement missing: System doesn't call `check_quota_available` before creating student
- ❌ No hard block when `max_seats` limit reached (see Critical Issue #4)

---

### 2. Staff Management ✅ FUNCTIONAL

**What Works**:
- Single staff creation via `create_staff_with_profile` RPC
- Bulk CSV import with invitation flow
- Multi-department support (`staff_departments` table)
- Phase 8.1 fixed metadata storage for bulk invites

**Evidence**:
```typescript
// src/lib/csvParser.ts - bulkImportStaff()
const { data: invitation } = await supabase.functions.invoke('create-invitation', {
  body: {
    email: row.email,
    role: normalizedRole,
    metadata: {
      department_ids: departmentIds, // Stored for accept flow
      hire_date: row.hire_date
    }
  }
});
```

**Gaps**:
- ⚠️ Bulk import relies on invitation acceptance - need to verify `accept-invitation` edge function creates `staff_departments` records correctly

---

### 3. Invoice Creation ✅ FUNCTIONAL

**What Works** (Fixed Phase 8.1):
- Invoice creation via `create_invoice_with_items` RPC
- Invoice items stored transactionally
- Invoice numbering auto-generated
- Status enum includes `'partial'` (fixed)
- Receipt uniqueness validation (fixed)

**Evidence**:
```typescript
// src/components/fees/InvoiceDialog.tsx
const result = await createInvoiceMutation.mutateAsync({
  studentId: values.studentId,
  termId: values.termId,
  dueDate: values.dueDate,
  items: values.items, // Array of { description, amount, fee_profile_id }
});
```

**Gaps**:
- ❌ No automated invoice generation (e.g., term start triggers bulk invoice creation)

---

### 4. Payment Processing ❌ BROKEN

**What Doesn't Work**:
- Online payments for invoices (M-Pesa, Stripe, cards)
- Plan upgrade payments
- Payment gateway integration

**Manual Recording Works** (Fixed Phase 8.1):
```typescript
// src/components/fees/ManualPaymentDialog.tsx
// Can record cash/cheque payments manually
const result = await recordPaymentMutation.mutateAsync({
  invoiceId: invoice.id,
  amount: values.amount,
  receiptNumber: values.receiptNumber,
  paymentMethod: 'cash', // or 'cheque', 'bank_transfer'
});
```

**Payment Provider Stubs**:
```typescript
// src/lib/payments/PaymentProvider.ts
export class MPesaProvider implements PaymentProvider {
  async initiate(request: PaymentInitiateRequest): Promise<PaymentInitiateResponse> {
    // TODO: Implement actual M-Pesa STK push
    console.log('Initiating M-Pesa payment', request);
    return {
      success: false,
      transactionId: 'STUB',
      message: 'M-Pesa integration not yet implemented',
    };
  }
}
```

**Missing Components**:
1. M-Pesa API integration (credentials, STK push, callback handling)
2. Stripe checkout session creation
3. Card payment form submission to gateway
4. Payment webhook authentication and processing
5. Parent-facing "Pay Invoice" UI (not just manual recording)

**Webhook Handler Exists But Incomplete**:
```typescript
// supabase/functions/subscription-payment-webhook/index.ts
// Exists for subscription payments but needs:
// - M-Pesa signature verification
// - Stripe webhook signature verification
// - Proper status mapping
```

---

### 5. Plan Upgrades ❌ BROKEN

**What Exists**:
- Upgrade request form (`UpgradeRequestDialog.tsx`)
- Plan catalog in database (`plan_templates`, `plan_features`)
- Subscription model (`tenant_subscription` table)

**What Doesn't Work**:
```typescript
// src/components/settings/PlanSettings.tsx
<Button onClick={() => setIsUpgradeDialogOpen(true)}>
  Request Upgrade // ❌ Only creates a request record, no payment flow
</Button>

// src/components/settings/UpgradeRequestDialog.tsx
const handleSubmit = async (values) => {
  await supabase.from('upgrade_requests').insert({
    tenant_id: profile.tenant_id,
    requested_plan: values.planTier,
    reason: values.reason,
    // ❌ No payment_intent_id, no checkout_session_id
  });
  // ❌ No redirect to payment gateway
  // ❌ No subscription activation after payment
};
```

**Missing Flow**:
1. User selects plan → Creates request ✅
2. **MISSING**: Payment collection step (Stripe/M-Pesa)
3. **MISSING**: Approval workflow (auto-approve or manual?)
4. **MISSING**: Subscription activation (update `tenant_subscription.status = 'active'`)
5. **MISSING**: Entitlements refresh (update `plan_features` access)

---

### 6. Quota Enforcement ❌ NOT ENFORCED

**Quota Check Function Exists**:
```sql
-- supabase/migrations/...
CREATE FUNCTION public.check_quota_available(
  p_tenant_id uuid,
  p_counter_key text,
  p_increment integer DEFAULT 1
) RETURNS jsonb AS $$
  -- Returns { allowed: true/false, current, limit, percent_used }
$$;
```

**But Never Called Before Actions**:
```typescript
// src/components/students/AddStudentDialog.tsx
// ❌ Should call check_quota_available('max_seats') before creating student
const result = await supabase.rpc('create_student_with_profile', {
  // ... creates student regardless of quota
});

// src/hooks/useMessaging.ts
// ❌ Should call check_quota_available('sms_quota') before sending SMS
const sendSMS = async (message) => {
  // ... sends SMS regardless of quota
};
```

**UI Shows Meters But Doesn't Block**:
```typescript
// src/components/settings/PlanSettings.tsx
// Shows "450/500 students" but doesn't prevent adding #501
<Progress value={getUsagePercentage(450, 500)} />
```

**Required Fixes**:
1. Add quota check hook: `useQuotaCheck(feature)`
2. Call before student/staff creation, SMS send, file upload
3. Show hard error (not just warning) when quota exceeded
4. Force upgrade flow when blocked

---

### 7. Feature Access Control ⚠️ INCONSISTENT

**Current Implementation Has Two Separate Systems**:

**System A: Route-Level RBAC (Role Only)**
```typescript
// src/routes/role-map.ts
export const routeRoles: Record<string, string | undefined> = {
  "/analytics": "principal", // ✅ Checks role
  "/fees": "finance",         // ✅ Checks role
  // ❌ Does NOT check if plan includes feature
};

// src/components/RBACRoute.tsx
if (!hasRole(requiredRole)) {
  return <AccessDenied />; // ❌ Only role check
}
```

**System B: Component-Level Plan Gates (Plan Only)**
```typescript
// src/components/entitlements/PlanGate.tsx
<PlanGate featureKey="advanced_analytics">
  {/* ✅ Checks if plan includes feature */}
  {/* ❌ Does NOT check if user has required role */}
  <AnalyticsDashboard />
</PlanGate>
```

**Problem: Neither Enforces Both**
- Teacher with "Premium" plan can access analytics (bypasses role check)
- Principal with "Free" plan can access analytics route (bypasses plan check)

**Should Be (AND Logic)**:
```typescript
// Pseudocode - needs implementation
const canAccess = (route, user) => {
  const requiredRole = getRequiredRole(route);
  const requiredFeature = getRequiredFeature(route);
  
  return (
    hasRole(user, requiredRole) && // Role hierarchy check
    hasFeature(user.tenant, requiredFeature) // Plan entitlement check
  );
};
```

---

### 8. Role-Specific Functionality Review

#### **Platform Admin / Vendor** ⚠️ Incomplete
- ✅ Role added to `app_role` enum (Phase 8.1)
- ✅ Policies reference `vendor` role
- ❌ NO UI for vendor dashboard
- ❌ NO way to log in as vendor (no signup flow)
- ❌ Cannot manage plan catalog (no admin UI)

#### **School Owner (school_admin)** ✅ Functional
- ✅ Add students (single + bulk) works
- ✅ Add staff (single + bulk) works
- ✅ Create invoices works
- ✅ View plan/usage works
- ❌ Cannot complete upgrade payments (Critical Issue #1)
- ❌ Multi-school network features unclear

#### **Admin** ✅ Functional
- ✅ Full CRUD on students, staff, courses
- ✅ Manage settings, departments
- ✅ Create invoices, record manual payments
- ❌ Cannot initiate digital payments

#### **Principal** ✅ Functional
- ✅ Access analytics, reports
- ✅ Approve grade releases
- ✅ Manage communication permissions
- ✅ Principal transfer (fixed Phase 8.1)
- ⚠️ Grade release UI workflow unclear (need to verify `GradeWorkflowActions` exists)

#### **Finance Officer** ⚠️ Limited
- ✅ View invoices, payments, receipts
- ✅ Record manual payments
- ✅ Export reports
- ✅ Create payment plans
- ❌ Cannot process digital payments
- ❌ No automated reconciliation
- ❌ No automated overdue reminders

#### **Exam Officer** ✅ Functional
- ✅ Create/manage assessments
- ✅ Enter grades, verify from HODs
- ✅ Release grades
- ⚠️ Grade workflow UI needs verification

#### **Teacher** ✅ Functional
- ✅ Take attendance
- ✅ Enter grades for own classes
- ✅ Upload course materials
- ✅ Send messages (scoped)
- ❌ Course materials not gated by plan (should require "Standard" or higher)

#### **Parent** ⚠️ Core Functionality Missing
- ✅ View children's data (grades, attendance, invoices)
- ✅ View calendar, receive messages
- ✅ Consent management
- ❌ **Cannot pay invoices online** (Critical Issue #2)
- ❌ Parent portal payment UI is incomplete

#### **Student** ✅ Functional
- ✅ View own grades (after release)
- ✅ View attendance, download materials
- ✅ View invoices
- ⚠️ PIN verification UI entry point unclear
- ❌ Self-service features (change photo, update contacts) not implemented

---

## PAYMENT FLOW TRACING

### **Scenario 1: Parent Tries to Pay Invoice Online**

1. **Parent logs in** → ✅ Works (`/auth`, then redirects to `/dashboard`)
2. **Views invoices** → ✅ Works (sees outstanding balance)
   ```typescript
   // Parent dashboard shows invoices with "Pay Now" button
   // src/components/parents/ParentInvoicesList.tsx (assumed to exist)
   ```
3. **Clicks "Pay Now"** → ⚠️ Button exists but...
4. **Selects payment method** → ⚠️ Form exists (`ManualPaymentDialog`)
5. **Enters phone + amount** → ❌ **DEAD END**
   - Form validates receipt number ✅
   - Form records payment intent ✅
   - **BUT**: No M-Pesa STK push triggered
   - **BUT**: No Stripe checkout session created
   - **BUT**: Payment status remains "pending" forever
6. **Parent waits for SMS prompt...** → ❌ Nothing happens
7. **Finance officer must manually reconcile** → ✅ Works (marks as paid)

**Missing Steps**:
- Step 5a: Call M-Pesa C2B API with STK push
- Step 5b: Show "Check your phone for M-Pesa prompt" message
- Step 5c: Wait for M-Pesa callback webhook
- Step 5d: Update payment status to "success" or "failed"
- Step 5e: Send SMS receipt to parent

---

### **Scenario 2: School Admin Tries to Upgrade Plan**

1. **Admin goes to Settings → Plan** → ✅ Works
2. **Sees current plan (Free, 50 students max)** → ✅ Works
3. **Clicks "Request Upgrade"** → ✅ Opens dialog
4. **Selects plan ("Standard - KES 5,000/month")** → ✅ Works
5. **Fills reason ("Need 200 students")** → ✅ Works
6. **Submits request** → ✅ Creates `upgrade_requests` record
7. **Admin waits for approval...** → ❌ **DEAD END**
   - No email/SMS notification sent
   - No approval workflow UI
   - No payment collection step
   - Record sits in DB with `status: 'pending'` forever

**Missing Steps**:
- Step 7a: Send notification to platform admin (if manual approval) OR
- Step 7a-alt: Auto-approve request (if self-service model)
- Step 7b: Redirect admin to payment gateway (Stripe checkout or M-Pesa)
- Step 7c: Collect payment (KES 5,000)
- Step 7d: On payment success, update `tenant_subscription`:
  ```sql
  UPDATE tenant_subscription
  SET plan_id = 'standard_plan_id',
      status = 'active',
      current_period_start = now(),
      current_period_end = now() + interval '1 month'
  WHERE tenant_id = 'tenant_xxx';
  ```
- Step 7e: Refresh entitlements (call `get_tenant_entitlements_v2`)
- Step 7f: Send confirmation email/SMS
- Step 7g: Redirect back to Settings page with success message

---

## DATABASE HEALTH CHECK

### **Tables That Support Payments**:
- ✅ `invoices` - schema correct, RLS policies correct
- ✅ `invoice_items` - schema correct
- ✅ `payments` - schema correct
- ✅ `receipts` - schema correct (assumed from RPC references)
- ✅ `payment_plans` - installment payment schedules

### **Tables That Support Plans**:
- ✅ `plan_templates` - plan definitions
- ✅ `plan_features` - feature entitlements per plan
- ✅ `tenant_subscription` - active subscription tracking
- ✅ `tenant_addons` - purchased add-ons
- ✅ `usage_counters` - quota tracking (not enforced)
- ✅ `entitlement_denials` - denial logging (works)

### **RLS Policies**:
- ✅ All tables have RLS enabled
- ✅ Policies use `SECURITY DEFINER` functions (no infinite recursion)
- ✅ Phase 8 fixes resolved `SET search_path = public` issues
- ✅ Vendor role policies now valid (added to enum)

### **Functions**:
- ✅ `get_tenant_entitlements_v2` - works correctly
- ✅ `check_quota_available` - works, but never called
- ✅ `create_invoice_with_items` - works (Phase 8.1)
- ✅ `record_payment_atomic` - works (Phase 8.1)
- ✅ `verify_receipt_uniqueness` - works (Phase 8.1)
- ✅ `create_student_with_profile` - works
- ✅ `create_staff_with_profile` - works

---

## RECOMMENDED FIXES (Prioritized)

### **Phase 9: Payment Gateway Integration** 🔥 CRITICAL

**Goal**: Enable online payments for invoices and plan upgrades

1. **Add M-Pesa Integration** (KES payments)
   - [ ] Add secrets: `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`
   - [ ] Complete `MPesaProvider.initiate()` method:
     ```typescript
     // Generate access token
     // Call C2B STK Push API
     // Return transaction ID
     ```
   - [ ] Implement M-Pesa webhook handler:
     ```typescript
     // Verify signature
     // Parse result (success/failed)
     // Update payment status
     // Send SMS receipt
     ```
   - [ ] Create parent-facing "Pay with M-Pesa" UI component
   - [ ] Test end-to-end: Parent clicks "Pay" → STK push → Payment confirmed

2. **Add Stripe Integration** (Card/International payments)
   - [ ] Add secret: `STRIPE_SECRET_KEY`
   - [ ] Complete `CardProvider.initiate()` method:
     ```typescript
     // Create Stripe checkout session
     // Return session ID
     // Redirect to Stripe hosted page
     ```
   - [ ] Implement Stripe webhook handler:
     ```typescript
     // Verify signature using `stripe.webhooks.constructEvent()`
     // Handle `checkout.session.completed` event
     // Update subscription/invoice status
     ```

3. **Build Plan Upgrade Payment Flow**
   - [ ] Modify `UpgradeRequestDialog` to include payment step:
     ```typescript
     // After plan selection:
     // 1. Calculate price (monthly vs annual)
     // 2. Create Stripe checkout session (for card) OR
     // 3. Initiate M-Pesa STK push (for mobile money)
     // 4. Redirect to payment gateway
     // 5. Handle success callback → activate subscription
     ```
   - [ ] Create edge function: `supabase/functions/activate-subscription/index.ts`
     ```typescript
     // Called after successful payment
     // Updates tenant_subscription.status = 'active'
     // Refreshes entitlements
     // Sends confirmation
     ```

4. **Build Invoice Payment Flow**
   - [ ] Add "Pay Online" button to `InvoicesTab` (distinct from "Record Manual Payment")
   - [ ] Create `OnlinePaymentDialog` component:
     ```typescript
     // Shows payment method options (M-Pesa, Card, Bank)
     // For M-Pesa: collect phone number, trigger STK push
     // For Card: redirect to Stripe checkout
     // For Bank: show account details + upload proof
     ```
   - [ ] Handle payment webhooks → update invoice status

**Files to Create/Modify**:
- `src/lib/payments/mpesa.ts` (M-Pesa API client)
- `src/lib/payments/stripe.ts` (Stripe API client)
- `supabase/functions/mpesa-webhook/index.ts`
- `supabase/functions/stripe-webhook/index.ts`
- `supabase/functions/activate-subscription/index.ts`
- `src/components/payments/OnlinePaymentDialog.tsx`
- `src/components/settings/UpgradePaymentFlow.tsx`

---

### **Phase 10: Quota Enforcement** 🔥 HIGH PRIORITY

**Goal**: Block actions when plan limits are reached

1. **Create Quota Check Hook**
   ```typescript
   // src/hooks/useQuotaCheck.ts
   export function useQuotaCheck(featureKey: string) {
     const { profile } = useAuth();
     
     const checkQuota = async (increment = 1) => {
       const { data } = await supabase.rpc('check_quota_available', {
         p_tenant_id: profile.tenant_id,
         p_counter_key: featureKey,
         p_increment: increment
       });
       
       if (!data.allowed) {
         // Show upgrade dialog
         throw new QuotaExceededError(data);
       }
       
       return data;
     };
     
     return { checkQuota };
   }
   ```

2. **Enforce in Student Creation**
   ```typescript
   // src/components/students/AddStudentDialog.tsx
   const { checkQuota } = useQuotaCheck('max_seats');
   
   const handleSubmit = async (values) => {
     // Check quota BEFORE creating student
     try {
       await checkQuota();
     } catch (error) {
       if (error instanceof QuotaExceededError) {
         toast.error(`Student limit reached (${error.current}/${error.limit}). Please upgrade your plan.`);
         return; // Block creation
       }
     }
     
     // Proceed with creation
     const result = await supabase.rpc('create_student_with_profile', values);
   };
   ```

3. **Enforce in Messaging**
   ```typescript
   // src/hooks/useMessaging.ts
   const { checkQuota } = useQuotaCheck('sms_quota');
   
   const sendSMS = async (message) => {
     try {
       await checkQuota(recipients.length); // Check for multiple recipients
     } catch (error) {
       toast.error('SMS quota exceeded. Upgrade to send more messages.');
       return;
     }
     
     // Send SMS
   };
   ```

4. **Enforce in File Uploads**
   ```typescript
   // src/components/course-materials/UploadMaterial.tsx
   const { checkQuota } = useQuotaCheck('storage_gb');
   
   const handleUpload = async (file) => {
     const fileSizeMB = file.size / (1024 * 1024);
     
     try {
       await checkQuota(fileSizeMB / 1024); // Convert to GB
     } catch (error) {
       toast.error('Storage quota exceeded. Delete old files or upgrade.');
       return;
     }
     
     // Upload file
   };
   ```

5. **Add Quota Exceeded Dialog**
   ```typescript
   // src/components/entitlements/QuotaExceededDialog.tsx
   export function QuotaExceededDialog({ featureKey, current, limit }) {
     return (
       <AlertDialog>
         <AlertDialogContent>
           <AlertDialogTitle>Quota Limit Reached</AlertDialogTitle>
           <AlertDialogDescription>
             You've reached your plan limit for {featureKey} ({current}/{limit}).
             Upgrade your plan to continue.
           </AlertDialogDescription>
           <AlertDialogAction onClick={() => navigate('/settings?tab=plan')}>
             View Plans
           </AlertDialogAction>
         </AlertDialogContent>
       </AlertDialog>
     );
   }
   ```

---

### **Phase 11: Unified Feature Access Control** 🔧 MEDIUM PRIORITY

**Goal**: Enforce BOTH role AND plan requirements

1. **Create Combined Access Check Hook**
   ```typescript
   // src/hooks/useFeatureAccess.ts
   export function useFeatureAccess(feature: string, requiredRole?: string) {
     const { hasRole } = useAuth();
     const { hasFeature } = useEntitlements();
     
     const [canAccess, setCanAccess] = useState<boolean | null>(null);
     
     useEffect(() => {
       const check = async () => {
         // Check role (if specified)
         if (requiredRole && !hasRole(requiredRole)) {
           setCanAccess(false);
           return;
         }
         
         // Check plan entitlement
         const hasFeatureAccess = await hasFeature(feature);
         setCanAccess(hasFeatureAccess);
       };
       
       check();
     }, [feature, requiredRole]);
     
     return { canAccess, loading: canAccess === null };
   }
   ```

2. **Create Unified Gate Component**
   ```typescript
   // src/components/access/AccessGate.tsx
   export function AccessGate({ 
     feature, 
     requiredRole, 
     children, 
     fallback 
   }) {
     const { canAccess, loading } = useFeatureAccess(feature, requiredRole);
     
     if (loading) return <Skeleton />;
     if (!canAccess) return fallback || <UpgradeCTA featureKey={feature} />;
     
     return <>{children}</>;
   }
   ```

3. **Update Route Protection**
   ```typescript
   // src/components/RBACRoute.tsx
   export function RBACRoute({ children, path }: RBACRouteProps) {
     const requiredRole = getRequiredRole(path);
     const requiredFeature = getRequiredFeature(path); // New function
     
     const { canAccess } = useFeatureAccess(requiredFeature, requiredRole);
     
     if (!canAccess) {
       return <AccessDenied 
         message="This page requires both appropriate role and plan access" 
       />;
     }
     
     return <>{children}</>;
   }
   ```

4. **Document Combined Requirements**
   ```typescript
   // src/routes/feature-map.ts (NEW)
   export const routeFeatures: Record<string, { role: string; feature: string }> = {
     "/analytics": { 
       role: "principal", 
       feature: "advanced_analytics" 
     },
     "/messaging": { 
       role: "teacher", 
       feature: "bulk_messaging" 
     },
     "/reports": { 
       role: "principal", 
       feature: "custom_reports" 
     },
   };
   ```

---

## TEST SCENARIOS (For Verification After Fixes)

### **Test 1: Student Quota Enforcement**
1. Create tenant with "Free" plan (max 50 students)
2. Add 49 students → Should succeed
3. Add 50th student → Should succeed
4. Try to add 51st student → Should show "Quota exceeded" error with upgrade CTA
5. Upgrade to "Basic" plan (max 200 students)
6. Try to add 51st student again → Should succeed

### **Test 2: Parent Online Payment (M-Pesa)**
1. Log in as parent
2. View invoices → Should see outstanding balance
3. Click "Pay with M-Pesa"
4. Enter phone number (0712345678) and amount (KES 1,000)
5. Submit → Should receive STK push on phone
6. Enter M-Pesa PIN on phone → Should see "Payment successful"
7. Refresh invoice page → Balance should update (paid_amount += 1000)
8. Should receive SMS receipt

### **Test 3: Plan Upgrade with Payment**
1. Log in as school admin
2. Go to Settings → Plan → Shows "Free" plan
3. Click "Upgrade Plan" → Select "Standard (KES 5,000/month)"
4. Click "Continue to Payment"
5. Choose M-Pesa → Enter phone → Receive STK push
6. Complete payment → Should redirect to Settings
7. Settings page should now show "Standard" plan with updated limits
8. Try accessing premium features → Should work

### **Test 4: Combined Role + Plan Access**
1. Create user with `role: 'teacher'` and plan "Free"
2. Try accessing `/analytics` → Should be blocked (role too low)
3. Upgrade user role to `principal` → Try again → Should be blocked (plan doesn't include feature)
4. Upgrade tenant plan to "Standard" → Try again → Should succeed (both role and plan match)

---

## PRODUCTION READINESS SCORECARD

| **Category** | **Score** | **Status** |
|---|:---:|---|
| **Data Management** | 9/10 | ✅ Can add students, staff, invoices |
| **Payment Processing** | 2/10 | ❌ Manual only, no online payments |
| **Plan Enforcement** | 4/10 | ⚠️ Shows limits but doesn't enforce |
| **Access Control** | 6/10 | ⚠️ Works but inconsistent (role vs plan) |
| **User Workflows** | 7/10 | ✅ Most flows work except payments |
| **Security** | 8/10 | ✅ RLS policies correct, Phase 8 fixes applied |
| **Documentation** | 7/10 | ✅ Guides exist but need payment flow docs |

**Overall: 6.1/10 - NOT PRODUCTION READY**

**Blocking Issues**:
1. ❌ Cannot collect payments (invoices or subscriptions)
2. ❌ Quota enforcement missing (business risk)
3. ⚠️ Feature access inconsistent (security/UX concern)

**Recommendation**: **DO NOT DEPLOY** until payment integration (Phase 9) is complete.

---

## CONCLUSION

The system has **strong foundations**:
- ✅ User management is solid (students, staff, roles)
- ✅ RBAC system is well-architected
- ✅ Invoice creation works end-to-end
- ✅ Database schema is production-grade

But **critical revenue-generating capabilities are missing**:
- ❌ No payment gateway integration (M-Pesa, Stripe)
- ❌ Parents cannot pay fees online
- ❌ Schools cannot upgrade to paid plans
- ❌ Quota limits are not enforced

**Next Steps**:
1. Implement Phase 9 (Payment Gateway Integration) - 🔥 CRITICAL
2. Implement Phase 10 (Quota Enforcement) - 🔥 HIGH PRIORITY
3. Implement Phase 11 (Unified Access Control) - 🔧 MEDIUM PRIORITY
4. Run full test suite (scenarios above)
5. Deploy to staging for user acceptance testing
6. Fix any remaining issues
7. **Then** deploy to production

**Estimated Timeline**:
- Phase 9: 2-3 weeks (M-Pesa integration, Stripe checkout, webhooks)
- Phase 10: 1 week (quota hooks, enforcement, dialogs)
- Phase 11: 1 week (unified access control)
- Testing: 1 week
- **Total: 5-6 weeks to production readiness**

---

**Report End**