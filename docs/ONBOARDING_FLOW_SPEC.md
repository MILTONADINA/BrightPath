# Onboarding Flow Specification

## Owner (Org Administrator) Onboarding Flow

```mermaid
graph TD
    A[Owner Invited/Created] --> B{First Login?}
    B -->|Yes| C[Start Onboarding Checklist]
    B -->|No| D{Resume Existing?}
    D -->|Yes| C
    D -->|No| E[Dashboard]
    
    C --> F[Step 1: Organization Basics]
    F --> G{Valid?}
    G -->|No| F
    G -->|Skip| H[Mark Skipped + Reason]
    G -->|Yes| I[Save + Next]
    
    I --> J[Step 2: Branding]
    J --> K{Valid?}
    K -->|No| J
    K -->|Skip| L[Mark Skipped]
    K -->|Yes| M[Save + Next]
    
    M --> N[Step 3: Plans & Billing]
    N --> O{Valid?}
    O -->|No| N
    O -->|Skip| P[Mark Skipped]
    O -->|Yes| Q[Save + Next]
    
    Q --> R[Step 4: Integrations]
    R --> S[Test M-Pesa]
    S --> T[Test SMS/WhatsApp]
    T --> U{All Pass?}
    U -->|Skip| V[Mark Skipped]
    U -->|Yes| W[Save + Next]
    
    W --> X[Step 5: Data Import]
    X --> Y[Download Templates]
    Y --> Z[Upload & Validate]
    Z --> AA{Errors?}
    AA -->|Yes| AB[Show Error Preview]
    AB --> Z
    AA -->|Skip| AC[Mark Skipped]
    AA -->|No| AD[Commit Import]
    
    AD --> AE[Step 6: Roles & Invites]
    AE --> AF[Map RBAC]
    AF --> AG[Bulk Invite]
    AG --> AH{Valid?}
    AH -->|Skip| AI[Mark Skipped]
    AH -->|Yes| AJ[Send Invites]
    
    AJ --> AK[Step 7: Policies & Defaults]
    AK --> AL[Grading Scheme]
    AL --> AM[Fee Schedule]
    AM --> AN[Notification Defaults]
    AN --> AO{Valid?}
    AO -->|Skip| AP[Mark Skipped]
    AO -->|Yes| AQ[Save + Next]
    
    AQ --> AR[Step 8: Comms Templates]
    AR --> AS[Create Templates]
    AS --> AT[Test Send]
    AT --> AU{Valid?}
    AU -->|Skip| AV[Mark Skipped]
    AU -->|Yes| AW[Save + Next]
    
    AW --> AX[Success Screen]
    AX --> AY[Enable Demo Data?]
    AY --> AZ[Dashboard]
```

## End User Onboarding Flow

```mermaid
graph TD
    A[User Invited] --> B[Magic Link/OTP]
    B --> C{Verify OTP}
    C -->|Invalid| D[Show Error + Retry]
    C -->|Rate Limited| E[Wait/Cool-down]
    C -->|Valid| F[Verified]
    
    F --> G{Password/Passkey?}
    G -->|Set Password| H[Password Form]
    G -->|Set Passkey| I[Passkey Registration]
    
    H --> J{MFA Required?}
    I --> J
    J -->|Yes| K[Setup MFA]
    J -->|No| L[Profile Basics]
    
    K --> L
    L --> M[Enter Name]
    M --> N[Select Role]
    N --> O[Set Locale]
    O --> P[Upload Photo - Optional]
    P --> Q[Timezone Auto-detect]
    Q --> R{Confirm TZ?}
    R -->|No| S[Manual Select]
    S --> T[Save Profile]
    R -->|Yes| T
    
    T --> U[Consent to Policies]
    U --> V{Accept?}
    V -->|No| W[Cannot Proceed]
    V -->|Yes| X[Preferences]
    
    X --> Y[Notification Channels]
    Y --> Z[Quiet Hours]
    Z --> AA[Language]
    AA --> AB[Accessibility]
    AB --> AC[Save Preferences]
    
    AC --> AD{Start Tour?}
    AD -->|Skip| AE[Dashboard]
    AD -->|Yes| AF[First-Run Tour]
    
    AF --> AG[Tooltip 1: Primary Action]
    AG --> AH[Tooltip 2: Navigation]
    AH --> AI[Tooltip 3: Settings]
    AI --> AJ[Try It Now - Microtask]
    AJ --> AK{Complete?}
    AK -->|Skip| AE
    AK -->|Yes| AL[Tour Complete Event]
    AL --> AE
```

## State Persistence Schema

```typescript
interface OnboardingState {
  id: string;
  tenant_id: string;
  user_id: string;
  persona: 'owner' | 'end_user';
  current_step: number;
  total_steps: number;
  completed_steps: string[];
  skipped_steps: Array<{
    step: string;
    reason: string;
    skipped_at: string;
  }>;
  started_at: string;
  last_updated_at: string;
  completed_at: string | null;
  correlation_id: string;
  metadata: Record<string, any>;
}
```

## Checklist Steps Detail

### Owner Steps
1. **Organization Basics** (org_basics)
   - Required: name, country
   - Optional: timezone, locale, academic year
   - Validation: name 3-200 chars, country from preset list
   - Skip reason: "Will configure later"

2. **Branding** (branding)
   - Optional: logo, theme colors, subdomain
   - Validation: logo <5MB, subdomain DNS-safe, colors hex/hsl
   - Skip reason: "Using default branding"

3. **Plans & Billing** (billing)
   - Required: plan selection
   - Optional: payment method, VAT number
   - Validation: plan exists, payment validated
   - Skip reason: "Will set up billing later"

4. **Integrations** (integrations)
   - Optional: M-Pesa, SMS, WhatsApp, Email
   - Validation: test successful for each
   - Skip reason: "Will integrate later"

5. **Data Import** (import)
   - Optional: CSV upload for students/staff/courses
   - Validation: dry-run passes, no critical errors
   - Skip reason: "No bulk data to import"

6. **Roles & Invites** (roles)
   - Optional: RBAC mapping, bulk invites
   - Validation: valid emails/phones, role permissions
   - Skip reason: "Will invite manually"

7. **Policies & Defaults** (policies)
   - Optional: grading, fees, attendance, notifications
   - Validation: preset or custom valid ranges
   - Skip reason: "Using system defaults"

8. **Comms Templates** (templates)
   - Optional: SMS/WhatsApp/Email templates
   - Validation: variables resolved, test send successful
   - Skip reason: "Will customize later"

### End User Steps
1. **Activation** (activation)
   - Required: OTP verification
   - Validation: code matches, not expired, under rate limit
   - Cannot skip

2. **Identity** (identity)
   - Required: password/passkey, MFA if policy
   - Validation: password strength, MFA verified
   - Cannot skip

3. **Profile Basics** (profile)
   - Required: name, role, locale
   - Optional: photo, timezone
   - Validation: name 2-100 chars
   - Skip photo only

4. **Consent** (consent)
   - Required: policy acceptance
   - Validation: all policies accepted
   - Cannot skip

5. **Preferences** (preferences)
   - Optional: all fields
   - Validation: quiet hours valid range
   - Skip reason: "Using defaults"

6. **Tour** (tour)
   - Optional: guided walkthrough
   - Validation: none
   - Skip reason: "Already familiar"

## Recovery & Resumption

### On Page Reload
1. Check localStorage for `onboarding_correlation_id`
2. Fetch state from DB using correlation_id
3. Resume at `current_step`
4. Show banner: "Continue where you left off (Step X of Y)"

### On Error
1. Log error with correlation_id
2. Show user-friendly message + reference code
3. Offer: "Skip this step" or "Try again"
4. Do not block progress

### On Network Failure
1. Queue action with idempotency key
2. Show offline indicator
3. Retry with exponential backoff
4. Sync when online

## Validation Rules

### Client-Side (immediate feedback)
- Field format (email, phone, URL)
- Length constraints
- Required field presence
- File size/type

### Server-Side (before save)
- Uniqueness (subdomain, email)
- External service validation (DNS, payment)
- Business logic (plan limits, permissions)
- Idempotency (prevent duplicates)

## Analytics Events

All events include:
- `correlation_id`: UUID for the onboarding session
- `user_id`: UUID
- `tenant_id`: UUID
- `timestamp`: ISO 8601
- `persona`: 'owner' | 'end_user'

### Event List
1. `onboarding.started` - { persona, entry_point }
2. `onboarding.step.viewed` - { step, step_number }
3. `onboarding.step.completed` - { step, duration_ms, validation_errors }
4. `onboarding.step.skipped` - { step, skipped_reason }
5. `onboarding.integration.test_started` - { integration_type }
6. `onboarding.integration.test_succeeded` - { integration_type, duration_ms }
7. `onboarding.integration.test_failed` - { integration_type, error_code, error_message }
8. `onboarding.import.validated` - { rows, errors, warnings }
9. `onboarding.import.failed` - { error_reason }
10. `onboarding.import.committed` - { rows_imported, duration_ms }
11. `onboarding.invites.sent` - { count, channels }
12. `onboarding.invites.accepted` - { invite_id, time_to_accept_hours }
13. `onboarding.tour.started` - { }
14. `onboarding.tour.completed` - { duration_ms, microtask_completed }
15. `onboarding.completed` - { total_duration_ms, skipped_steps_count }
16. `onboarding.resumed` - { step, time_since_start_hours }

## Success Criteria
- TTV (Owner): ≤ 3 minutes to functional state
- TTV (End User): ≤ 2 minutes to dashboard
- Resume success rate: >99%
- Integration test pass rate: >95% (with valid creds)
- Import validation accuracy: 100% (no false positives)
- Accessibility: WCAG 2.1 AA compliant
- Keyboard-only completion: 100% possible
