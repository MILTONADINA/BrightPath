# Architectural & Design Decisions
*Document key choices made during implementation*

## 1. Multi-Tenancy Strategy

**Decision**: Row-Level Security (RLS) with `tenant_id` scoping

**Alternatives Considered**:
- Per-tenant databases
- Schema-per-tenant
- Shared schema with application-level filtering

**Rationale**:
- Simpler operations and maintenance
- Lower infrastructure cost
- Supabase's RLS is performant
- Easy to scale horizontally
- Built-in security at database level

**Trade-offs**:
- Potential noisy neighbor issues (mitigated with connection pooling)
- Single point of failure (mitigated with replication)
- Must ensure RLS on every table (enforced via linting)

**Implementation**:
```sql
-- Every table includes
tenant_id uuid NOT NULL REFERENCES tenants(id)

-- Every policy checks
WHERE tenant_id = get_user_tenant(auth.uid())
```

---

## 2. Authentication Flow

**Decision**: Email-based auth with OTP option for parents

**Spec Requirement**: Phone+OTP should be primary for K-12

**Current Status**: Email is primary, phone is secondary

**Next Steps**: Make phone+OTP the default for staff/parents

**Rationale**:
- Email verification is more reliable across countries
- Phone number portability issues in some regions
- Email provides better audit trail
- But: Many African users don't check email regularly

**Action**: Implement both, let schools choose default method

---

## 3. Payment Integration

**Decision**: Multi-provider strategy with abstraction layer

**Providers**:
- M-Pesa (Daraja API) - Kenya
- MTN Mobile Money - Uganda, Rwanda
- Airtel Money - Multiple countries
- Card/Bank (generic gateway)

**Rationale**:
- No single provider works everywhere
- Each country has preferred rails
- Abstraction allows easy addition of new providers

**Implementation**:
```typescript
// Abstract provider interface
interface PaymentProvider {
  initiate(amount, phone): Promise<PaymentResponse>
  checkStatus(txId): Promise<PaymentStatus>
  handleWebhook(payload): Promise<void>
}

// Each provider implements this interface
class MpesaProvider implements PaymentProvider { ... }
class MTNMomoProvider implements PaymentProvider { ... }
```

---

## 4. Grading Workflow

**Decision**: Multi-stage approval workflow

**Stages**:
1. Teacher submits grades
2. HOD verifies (optional)
3. Exam officer approves
4. Principal releases to students/parents

**Rationale**:
- Reduces errors in final grades
- Provides accountability
- Audit trail for disputes
- Common practice in African schools

**Trade-off**: More steps = slower release

**Flexibility**: Schools can disable HOD verification if not needed

---

## 5. Role-Based Access Control

**Decision**: Separate `user_roles` table instead of role on user profile

**Why**:
- Users can have multiple roles (e.g., teacher + HOD)
- Roles can be scoped to specific schools/departments
- Prevents privilege escalation
- Follows security best practices

**Security Definer Functions**:
```sql
CREATE FUNCTION has_role(_user_id uuid, _role app_role)
RETURNS boolean
SECURITY DEFINER
```
- Avoids recursive RLS issues
- Consistent role checking across policies

---

## 6. Subscription Plan Model

**Decision**: Template-based with instance overrides

**Structure**:
- `plan_templates` - Define standard plans (Free, Basic, Standard, Advanced)
- `plan_instances` - Link tenant to plan with snapshot
- `tenant_feature_overrides` - Custom contract adjustments

**Rationale**:
- Allows standard plans for self-service
- Enables custom contracts for enterprises
- Historical snapshot preserves what tenant paid for
- Overrides don't affect template

**Example**:
```
Tenant X subscribes to "Standard" plan
- Gets snapshot of Standard features at time of signup
- Later, template is updated (new features added)
- Tenant X keeps old snapshot until they upgrade
- But can have custom override: max_students = 2000
```

---

## 7. Messaging Channels

**Decision**: Multi-channel with fallback

**Channels**: in-app → email → SMS → WhatsApp

**Routing Logic**:
1. Check user preferences
2. Check plan entitlements
3. Try primary channel
4. Fall back to secondary if failure
5. Log delivery status

**Cost Management**:
- SMS/WhatsApp have per-message cost
- Free plans get in-app + email only
- Paid plans get SMS allowance
- WhatsApp requires opt-in (regulatory)

---

## 8. Offline Strategy

**Decision**: PWA with service worker + offline content packs

**Why PWA over Native App**:
- Single codebase
- No app store review delays
- Instant updates
- Lower development cost
- Good enough for MVP

**Content Packs**:
- Teacher generates pack per course/topic
- Contains: HTML pages, PDFs, low-res images, manifest
- Students download when online
- Access offline
- Submit work to queue
- Sync when online

**Service Worker**:
- Caches UI shell
- Caches API responses (stale-while-revalidate)
- Background sync for submissions

---

## 9. Data Isolation

**Decision**: Strict tenant isolation at DB level

**Enforcement**:
1. Every table has `tenant_id`
2. RLS policies enforce tenant check
3. Security definer function `get_user_tenant()` returns user's tenant
4. No cross-tenant queries allowed
5. Organizations can view aggregates, not raw data

**Network Owners**:
- Have `org_role` on `organizations` table
- Can see roll-up analytics
- Cannot access individual school's student data
- Can distribute policy templates (schools copy, not share)

**Verification**:
```sql
-- Test: User A tries to access User B's data
SELECT * FROM students WHERE id = 'user-b-student-id';
-- Result: 0 rows (RLS blocks it)
```

---

## 10. Admission Number Format

**Decision**: Configurable format with placeholders

**Format String**:
```
{YEAR}-{LEVEL}-{COUNTER:4}
Example: 2025-S-0001
```

**Placeholders**:
- `{YEAR}` - 4-digit year
- `{YEAR2}` - 2-digit year
- `{LEVEL}` - P/S/T/U for primary/secondary/tvet/university
- `{STREAM}` - Class stream code
- `{COUNTER:n}` - Auto-incrementing number, zero-padded to n digits

**Counter Management**:
- Separate counter per (year, level, stream) combination
- Atomic increment to avoid collisions
- Reset options: yearly, never, manual

---

## 11. Fee Structure

**Decision**: Flexible fee items with terms

**Model**:
```
Fee Profile
├── Fee Items (tuition, boarding, transport, etc.)
│   ├── Amount
│   ├── Frequency (yearly, termly, monthly)
│   └── Mandatory/Optional
└── Applicable to (class/stream)
```

**Invoice Generation**:
- Auto-generate at start of term
- Includes all mandatory items
- Optional items added on-demand
- Supports payment plans (partial payments)

**Benefits**:
- Handles diverse fee structures (day/boarding)
- Supports scholarships (fee waivers)
- Flexible payment schedules

---

## 12. Analytics Approach

**Decision**: Pre-computed aggregates + on-demand queries

**Pre-computed** (stored in cache tables):
- Mean scores per subject/class/department
- Attendance rates per class/student
- Fee collection rates
- Updated nightly via cron job

**On-demand** (real-time queries):
- Individual student reports
- Recent activity
- Current balances

**Rationale**:
- Fast dashboard loads
- Reduce DB load
- Historical trends preserved

---

## 13. File Storage

**Decision**: Supabase Storage with RLS

**Structure**:
```
buckets
├── course-materials (private)
│   └── {tenant_id}/{course_id}/{file}
├── student-submissions (private)
│   └── {tenant_id}/{student_id}/{assignment_id}/{file}
└── public-assets (public)
    └── {tenant_id}/logo.png
```

**RLS Policies**:
- Teachers can upload to course-materials
- Students can upload to own submissions folder
- Students can read published course-materials
- Finance can upload receipt images

---

## 14. Email System

**Decision**: Resend for transactional emails

**Why Resend**:
- Reliable delivery
- Good developer experience
- Affordable
- Africa-friendly servers
- Bounce/complaint handling

**Templates**:
- Welcome email
- Password reset
- Invoice issued
- Payment received
- Grade published
- Admission confirmation

**Tracking**:
- Open rates
- Click rates
- Bounces
- Complaints (unsubscribe)

---

## 15. Testing Strategy

**Levels**:
1. Unit tests (business logic)
2. Integration tests (API endpoints)
3. E2E tests (critical flows)
4. Load tests (scalability)

**Critical E2E Flows**:
- Signup → verify → setup → dashboard
- Invoice → payment → webhook → confirmation
- Assignment creation → submission → grading → publish
- Bulk messaging → delivery tracking

**Load Test Targets**:
- 1000 concurrent users
- 100 payments/second (webhook spikes)
- 10,000 messages/hour

---

## 16. Localization

**Decision**: react-i18next with server-side translations

**Languages**: English (default), Kiswahili, French

**Implementation**:
- UI strings in translation files
- Database content (announcements) stored as JSONB:
  ```json
  {
    "en": "School will close for holidays",
    "sw": "Shule itafungwa kwa likizo",
    "fr": "L'école fermera pour les vacances"
  }
  ```
- Auto-translate option using Google Translate API

**User Preference**:
- Stored in profile
- Defaults to country's primary language

---

## 17. Deployment

**Decision**: Lovable Cloud (Supabase backend)

**Why**:
- Fully managed
- Auto-scaling
- Built-in auth, storage, edge functions
- Generous free tier
- Africa-adjacent regions

**Edge Functions**:
- Payment webhooks
- Background jobs
- Email sending
- SMS dispatch
- Report generation

**Monitoring**:
- Supabase dashboard
- Custom analytics events
- Error tracking (future: Sentry)

---

## 18. Security Practices

**Implemented**:
1. RLS on all tables
2. Security definer functions
3. Email whitelist for staff
4. Strong password policy (10 chars, mixed case, numbers, special)
5. Row locking for payments (prevent double-charge)
6. Idempotency keys for webhooks
7. Audit logging

**Planned**:
1. MFA for admins
2. IP whitelisting
3. Rate limiting
4. Encryption at rest for credentials
5. Data retention policies
6. GDPR compliance tools

---

## 19. Performance Optimizations

**Current**:
- Database indexes on foreign keys
- RLS uses indexed columns
- React Query for client-side caching
- Lazy loading routes
- Image optimization (future)

**Planned**:
- CDN for static assets
- Redis for session management
- Read replicas for analytics
- Connection pooling
- Query optimization audit

---

## 20. Future Considerations

**Not Implemented Yet**:
1. Video conferencing integration (Zoom/Teams)
2. Mobile app (React Native)
3. Parent mobile app (simplified)
4. AI-powered insights
5. Plagiarism detection
6. Automated timetable generation
7. Alumni management
8. Transport management
9. Hostel/dormitory management
10. Inventory management (lab equipment, library books)

**When to Build**:
- Video conferencing: When remote learning becomes priority
- Native mobile: When PWA limitations hit (e.g., push notifications on iOS)
- AI insights: When enough data accumulated
- Others: Based on customer demand

---

## Conclusion

These decisions prioritize:
1. **Security** - Multi-layer protection
2. **Flexibility** - Configurable for diverse schools
3. **Scalability** - Can grow to 1000+ institutions
4. **Simplicity** - Don't over-engineer
5. **Africa-first** - Mobile payments, offline, low bandwidth

All decisions are **reversible** if requirements change. Documentation ensures knowledge continuity.
