# BrightPath / SchoolHub Africa - Technical Blueprint

**Version:** 2.0
**Last Updated:** 2026-03-20
**Purpose:** Complete technical blueprint for implementing a multi-tenant, offline-first, multi-surface school management platform for African schools

> **Multi-Surface Platform (v2.0):** As of March 2026, BrightPath is a four-surface platform — not a single web app. See `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` for the definitive architecture and `docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md` for delivery decisions.
>
> **The four surfaces are:**
> 1. **Marketing Website** — Next.js SSR/SSG (`apps/marketing/`) for public pages, SEO, pricing, lead capture
> 2. **Web Admin/Customer Portal** — React 18 + Vite SPA (`apps/portal/`) for admin workflows, billing, configuration
> 3. **Native Product Apps** — Flutter (Dart) truly native apps (`apps/flutter/`) for iOS and Android phones
> 4. **Web/PWA Fallback** — Same SPA with service worker + manifest for universal access
>
> One shared backend (NestJS), one shared domain model (PostgreSQL/Supabase), one shared package (`@brightpath/shared`) for types, API client, roles, validation, offline primitives, and design tokens. See `CLAUDE.md` for contributor operating rules.

---

## Related Architecture Documents

> This blueprint covers the domain model, feature specifications, and technical foundation. For the multi-surface platform architecture, see:
> - `CLAUDE.md` — Contributor operating rules and quick reference
> - `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` — Surface definitions, shared core, deployment topology
> - `docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md` — Platform delivery decisions with alternatives evaluated
> - `docs/architecture/GAP_ANALYSIS.md` — Current-state vs target-state gap analysis
> - `docs/architecture/MIGRATION_ROADMAP.md` — Phased migration plan (Phase 0-3)
> - `docs/architecture/ROUTE_CLASSIFICATION.md` — Every route classified by surface and UX profile
> - `docs/architecture/guardrails/SURFACE_GUARDRAILS.md` — Per-surface rules and constraints

## Table of Contents

1. [System Architecture & Technical Foundation](#1-system-architecture--technical-foundation)
2. [Data Model & Database Schema](#2-data-model--database-schema)
3. [Tenancy & Isolation](#3-tenancy--isolation)
4. [Authentication & Authorization (RBAC)](#4-authentication--authorization-rbac)
5. [Complete Department Coverage](#5-complete-department-coverage)
6. [Academic Operations](#6-academic-operations)
7. [Student Lifecycle Management](#7-student-lifecycle-management)
8. [Staff & HR Management](#8-staff--hr-management)
9. [Finance & Payments](#9-finance--payments)
10. [Communication System](#10-communication-system)
11. [Offline-First Architecture](#11-offline-first-architecture)
12. [African Context Features](#12-african-context-features)
13. [UI/UX Specifications](#13-uiux-specifications)
14. [API Patterns & Endpoints](#14-api-patterns--endpoints)
15. [Security & Compliance](#15-security--compliance)
16. [Integration Points](#16-integration-points)
17. [Workflows & State Machines](#17-workflows--state-machines)
18. [Tertiary Education Institution Models](#18-tertiary-education-institution-models)
19. [Course Registration & Management](#19-course-registration--management)
20. [Student Academic Lifecycle (Tertiary)](#20-student-academic-lifecycle-tertiary)
21. [Transcript & GPA Management](#21-transcript--gpa-management)
22. [Research & Competency Workflows](#22-research--competency-workflows)
23. [Learning Management System (LMS)](#23-learning-management-system-lms)
24. [Alumni Management](#24-alumni-management)

---

# 1. System Architecture & Technical Foundation

## 1.1 Technology Stack

### Frontend — Multi-Surface

- **Marketing Website:** Next.js (App Router) with SSR/SSG for SEO — in `apps/marketing/`
- **Web Admin Portal:** React 18+ with TypeScript + Vite SPA — in `apps/portal/`
- **Native Product Apps:** Flutter 3.x (Dart) — truly native rendering for iOS and Android phones — in `apps/flutter/`
- **PWA Fallback:** Same SPA with service worker + manifest — supplemental, not primary
- **Shared Packages:** `@brightpath/shared` (TypeScript) for web surfaces; `packages/dart-sdk` (Dart) for Flutter — both generated from backend OpenAPI spec
- **Web State Management:** TanStack React Query (server state) + Redux (global client state)
- **Native State Management:** Riverpod 2.x (Flutter)
- **Web UI Framework:** Material UI (MUI) v7+ — sole component library for ALL web surfaces. No shadcn, Radix, Chakra, Tailwind.
- **Native UI Framework:** Flutter Material 3 + Cupertino — platform-native widgets, NOT MUI
- **Web Forms:** React Hook Form + Zod validation
- **Native Forms:** Flutter form widgets + Dart validation
- **Charts:** Recharts (web), fl_chart (Flutter)
- **PDF Generation:** jsPDF + jspdf-autotable (web), pdf package (Flutter)
- **Monorepo:** pnpm workspaces for web; Flutter managed separately via pub
- **API Contract:** OpenAPI 3.0 spec auto-generated from NestJS — single source of truth for all clients

### Backend

- **Runtime:** Node.js 20+ LTS
- **Framework:** NestJS (modular, TypeScript-native, scalable)
- **API:** REST + GraphQL (for complex queries)
- **Validation:** class-validator + class-transformer
- **Job Queue:** BullMQ (Redis-backed) for async tasks
- **Real-time:** Socket.io for notifications

### Database & Storage

- **Primary DB:** PostgreSQL 15+ with Row-Level Security (RLS)
- **Caching:** Redis 7+ (sessions, queues, rate limiting)
- **File Storage:** AWS S3 / R2 / MinIO (for African deployments)
- **Search:** PostgreSQL full-text search + optional Meilisearch
- **Backup:** Automated daily backups with point-in-time recovery

### Infrastructure

- **Containerization:** Docker + Docker Compose (dev), Kubernetes (prod)
- **CDN:** Cloudflare (global edge, DDoS protection, African PoPs)
- **Monitoring:** Sentry (errors), Grafana + Prometheus (metrics)
- **Logging:** Winston + Elasticsearch / Loki
- **Email:** SendGrid / Amazon SES with African relay support
- **SMS:** Africa's Talking, Twilio
- **Payment Gateways:**
  - M-Pesa (Kenya, Tanzania, etc.) via Safaricom/Vodacom APIs
  - Airtel Money, MTN MoMo
  - Flutterwave / Paystack (multi-country aggregators)
  - Stripe (cards, international)

### DevOps

- **CI/CD:** GitHub Actions (12 workflows — CI, deploy, security, performance, a11y, schema validation)
- **Secrets:** Supabase Dashboard + Vercel environment variables
- **Testing:** Vitest (frontend unit), Jest (backend unit), Playwright (E2E), axe (accessibility)
- **Monitoring:** Sentry (errors), Grafana + Prometheus (metrics), Loki (logs)

## 1.2 Deployment Architecture

### Multi-Surface Deployment Topology

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ marketing-plum-sigma.vercel.app │     │app.brightpath.   │     │ App Store / APK  │
│ (Marketing)      │     │school (Portal+PWA)│     │ (Flutter Native)  │
│ Vercel SSR       │     │ Vercel SPA       │     │ iOS / Android    │
└────────┬─────────┘     └────────┬─────────┘     └────────┬─────────┘
         │                        │                         │
         │         ┌──────────────┴──────────────┐          │
         │         │                             │          │
         └────────►│  brightpath-backend-delta.vercel.app │◄─────────┘
                   │  NestJS Backend             │
                   │  Docker / Cloud Run         │
                   └──────────────┬──────────────┘
                                  │
                   ┌──────────────┴──────────────┐
                   │  Supabase (PostgreSQL)       │
                   │  Auth + DB + Edge Functions  │
                   │  + RLS + Storage             │
                   └─────────────────────────────┘
```

| Surface | Domain | Deployment | Framework |
|---------|--------|-----------|-----------|
| Marketing | `marketing-plum-sigma.vercel.app` | Vercel (Next.js SSR/SSG) | Next.js + MUI |
| Portal + PWA | `bright-path-ten.vercel.app` | Vercel (Vite SPA) | React 18 + MUI |
| API | `brightpath-backend-delta.vercel.app` | Vercel (Serverless) | NestJS |
| Native Apps | N/A (embedded API URL) | App Store / Play Store | Flutter (Dart) |

### Future Multi-Region Strategy for Africa

For scale, the backend can be deployed across multiple regions:

```
┌─────────────────────────────────────────────────────────────┐
│                     Cloudflare CDN / WAF                      │
│         (Edge PoPs in Johannesburg, Nairobi, Lagos)         │
└────────────────────────┬────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        │                │                │
   ┌────▼─────┐    ┌────▼─────┐    ┌────▼─────┐
   │ Region:  │    │ Region:  │    │ Region:  │
   │  East    │    │  West    │    │  South   │
   │ Africa   │    │ Africa   │    │ Africa   │
   │ (Nairobi)│    │ (Lagos)  │    │ (Jo'burg)│
   └────┬─────┘    └────┬─────┘    └────┬─────┘
        │                │                │
   ┌────▼──────────┬────▼──────────┬────▼────────────┐
   │  App Servers  │  App Servers  │  App Servers    │
   │  (K8s/ECS)    │  (K8s/ECS)    │  (K8s/ECS)      │
   └────┬──────────┴────┬──────────┴────┬────────────┘
        │                │                │
   ┌────▼─────┐    ┌────▼─────┐    ┌────▼─────┐
   │PostgreSQL│    │PostgreSQL│    │PostgreSQL│
   │ Primary  │◄───┤ Replica  │◄───┤ Replica  │
   │ (Multi-  │    │          │    │          │
   │   AZ)    │    │          │    │          │
   └──────────┘    └──────────┘    └──────────┘
```

### Single Tenant Instance (Large Enterprise)

- Option for schools/networks requiring dedicated infrastructure
- Isolated VPC with dedicated DB cluster
- Custom domain (e.g., `schoolname.brightpath.africa`)

## 1.3 African Context Technical Considerations

### Connectivity Challenges

1. **Low Bandwidth Optimization**

   - **Image compression:** WebP format, lazy loading
   - **Code splitting:** Route-based chunking
   - **API response compression:** Gzip/Brotli
   - **GraphQL:** Fetch only needed fields
   - **Pagination:** Default 20-50 items per page

2. **Intermittent Connectivity**

   - **Service Worker:** Cache-first strategies for static assets
   - **IndexedDB:** Store data locally (students, timetables, attendance drafts)
   - **Background Sync API:** Queue actions for retry
   - **Network status detection:** Navigator.onLine + ping endpoint
   - **Graceful degradation:** Read-only mode when offline

3. **Mobile-First Performance**
   - **Target devices:** Entry-level Android (2GB RAM, slow CPUs)
   - **Bundle size:** <500KB initial JS bundle
   - **Render time:** First contentful paint <2s on 3G
   - **Battery optimization:** Throttle background sync

### Localization & Language Support

- **Supported languages:** English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
- **Translation library:** i18next with lazy-loaded language packs
- **RTL support:** For Arabic
- **Currency:** Multi-currency (KES, UGX, TZS, NGN, GHS, ZAR, etc.)
- **Date/time formats:** Locale-aware (ISO 8601 for storage)

### Payment Infrastructure

- **Mobile Money dominance:** 60-80% of transactions
- **STK Push (M-Pesa):** Auto-debit where supported
- **USSD fallback:** For feature phones
- **Cash reconciliation:** Manual entry with receipt scanning
- **Multi-currency:** School can set base currency

### Regulatory Compliance

- **Data protection:** African Union Convention on Cyber Security and Personal Data Protection
- **Kenya:** Data Protection Act 2019
- **Nigeria:** NDPR (Nigeria Data Protection Regulation)
- **South Africa:** POPIA (Protection of Personal Information Act)
- **Data residency:** Option to keep data within country/region
- **Student data privacy:** FERPA-equivalent protection

---

# 2. Data Model & Database Schema

_This section provides comprehensive descriptions of all database tables, their fields, relationships, and purposes within the BrightPath system._

## 2.1 Schema Organization

### Database Structure Overview

The BrightPath database is organized into logical groupings:

**Core Identity & Access:**

- Tenants, Organizations, Users, Roles, Permissions
- Authentication tokens, Sessions

**Academic Entities:**

- Students, Parents/Guardians, Staff
- Classes, Grade Levels, Subjects
- Academic Years, Terms

**Academic Operations:**

- Attendance records
- Grades & Assessments
- Timetables & Schedules
- Report Cards

**Financial:**

- Fee Structures, Invoices, Payments
- Scholarships, Discounts
- Financial Transactions

**Communication:**

- Messages, Announcements
- Notifications, SMS/Email logs

**Administrative:**

- Calendar Events
- Documents & Files
- Audit Logs

### Naming Conventions

**Table Names:**

- Plural nouns: `students`, `classes`, `payments`
- Snake_case: `fee_structures`, `student_enrollments`

**Column Names:**

- Snake_case: `first_name`, `date_of_birth`
- Foreign keys: `{referenced_table}_id` (e.g., `student_id`, `tenant_id`)

**Common Columns (All Tables):**

- `id`: UUID primary key
- `created_at`: Timestamp of record creation
- `updated_at`: Timestamp of last update
- `deleted_at`: Soft delete timestamp (null if not deleted)
- `tenant_id`: Foreign key to tenants table (for multi-tenant isolation)

---

## 2.2 Core Identity Tables

### tenants

**Purpose:** Represents each school or school network in the multi-tenant system.

**Fields:**

- **id** (UUID, Primary Key)

  - Unique identifier for the tenant
  - Auto-generated on creation

- **name** (String, Required)

  - School or network name
  - Example: "St. Mary's International School"
  - Maximum 255 characters

- **type** (Enum, Required)

  - Tenant organization type
  - Values: 'standalone' (single school) or 'network' (multiple schools)

- **slug** (String, Unique, Required)

  - URL-friendly identifier
  - Used in subdomains: `{slug}.marketing-plum-sigma.vercel.app`
  - Example: "st-marys-nairobi"
  - Lowercase, alphanumeric + hyphens only

- **domain** (String, Optional)

  - Custom domain if school has one
  - Example: "school.st-marys.ac.ke"

- **status** (Enum, Required)

  - Current tenant status
  - Values: 'trial', 'active', 'suspended', 'canceled'
  - Default: 'trial'

- **settings** (JSON, Optional)

  - Tenant-specific configuration
  - Contains: branding (logo URL, colors), locale preferences, feature flags
  - Example structure: `{"logo": "url", "primaryColor": "#0066CC", "locale": "en-KE"}`

- **timezone** (String, Required)

  - Tenant's default timezone
  - Example: "Africa/Nairobi", "Africa/Lagos"
  - Used for scheduling, datetime displays

- **currency** (String, Required)

  - Base currency for financial operations
  - ISO 4217 code: "KES", "NGN", "UGX", "TZS", "ZAR", "GHS"
  - Default: "KES"

- **country_code** (String, Required)

  - ISO 3166-1 alpha-2 country code
  - Example: "KE" (Kenya), "NG" (Nigeria), "TZ" (Tanzania)
  - Used for localization, compliance rules

- **subscription_id** (UUID, Foreign Key)

  - References `tenant_subscriptions` table
  - Current active subscription

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Has many: Organizations, Users, Students, Classes (all tenant-scoped data)
- Has one: Active subscription (tenant_subscriptions)

---

### organizations

**Purpose:** Represents individual schools within a tenant (for network tenants) or the single school (for standalone tenants).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

  - References `tenants.id`
  - Enforces tenant isolation

- **name** (String, Required)

  - School name
  - Example: "St. Mary's Westlands Campus"

- **type** (Enum, Required)

  - School type
  - Values: 'primary', 'secondary', 'blended' (mixed levels), 'kindergarten'

- **code** (String, Optional)

  - School code or registration number
  - Example: "MOE/KE/12345" (Ministry of Education registration)

- **address** (Text, Optional)

  - Physical address
  - Multi-line text field

- **city** (String, Optional)

- **postal_code** (String, Optional)

- **phone** (String, Optional)

  - School contact number
  - E.164 format: "+254722123456"

- **email** (String, Optional)

  - School official email

- **website** (String, Optional)

- **principal_name** (String, Optional)

  - Current principal/headmaster name

- **established_year** (Integer, Optional)

  - Year school was founded

- **settings** (JSON, Optional)

  - Organization-specific settings
  - Contains: academic year structure, grading systems, school calendar

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant
- Has many: Students, Classes, Staff

---

### users

**Purpose:** Represents all system users (admins, teachers, parents, students with portal access).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

  - NULL for platform super-admins only

- **email** (String, Unique, Required)

  - User's email address
  - Used for login
  - Normalized to lowercase

- **phone** (String, Optional)

  - Mobile number in E.164 format
  - Used for SMS OTP login

- **password_hash** (String, Optional)

  - Bcrypt hashed password
  - NULL for OAuth-only users or users who haven't set password yet
  - Cost factor: 12

- **first_name** (String, Required)

- **last_name** (String, Required)

- **preferred_name** (String, Optional)

  - Nickname or preferred name

- **avatar_url** (String, Optional)

  - Profile photo URL

- **status** (Enum, Required)

  - Values: 'active', 'inactive', 'suspended'
  - Default: 'active'

- **email_verified_at** (Timestamp, Optional)

  - NULL until email verified
  - Set when user clicks verification link

- **phone_verified_at** (Timestamp, Optional)

- **last_login_at** (Timestamp, Optional)

  - Tracks last successful login

- **two_factor_enabled** (Boolean, Required)

  - Whether 2FA/MFA is enabled
  - Default: false

- **two_factor_secret** (String, Optional)

  - TOTP secret (encrypted)
  - NULL if 2FA not enabled

- **preferred_language** (String, Required)

  - ISO 639-1 code: "en", "fr", "sw", "ar"
  - Default: "en"

- **timezone** (String, Optional)

  - User's timezone preference
  - Overrides tenant default if set

- **settings** (JSON, Optional)

  - User preferences: theme (light/dark), notification preferences

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)
- **deleted_at** (Timestamp, Optional)
  - Soft delete timestamp

**Relationships:**

- Belongs to: Tenant
- Has many: Role assignments (user_roles), Sessions, Audit logs

**Indexes:**

- Unique: email (for fast login lookup)
- Index: tenant_id, status (for tenant user queries)

---

### roles

**Purpose:** Defines user roles in the RBAC system.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Optional)

  - NULL for system-wide roles (platform admin)
  - Set for tenant-specific roles

- **name** (String, Required)

  - Role name
  - Examples: "school_owner", "principal", "teacher", "parent", "student"

- **display_name** (String, Required)

  - Human-readable name
  - Example: "School Owner", "Class Teacher"

- **description** (Text, Optional)

  - Role purpose description

- **type** (Enum, Required)

  - Role category
  - Values: 'system' (platform admins), 'school' (school staff), 'guardian' (parents), 'learner' (students)

- **level** (Integer, Required)

  - Hierarchical level (for permission inheritance)
  - 0 = highest (platform admin), 100 = lowest (student)
  - Used to determine if User A can manage User B

- **is_default** (Boolean, Required)

  - Whether this role assigned by default
  - Example: 'parent' role auto-assigned when parent registers
  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant (optional)
- Has many: Permission assignments (role_permissions), User assignments (user_roles)

---

### permissions

**Purpose:** Granular permissions that can be assigned to roles.

**Fields:**

- **id** (UUID, Primary Key)

- **name** (String, Unique, Required)

  - Permission identifier
  - Format: `resource.action`
  - Examples: "students.view", "grades.create", "fees.delete"

- **display_name** (String, Required)

  - Human-readable name
  - Example: "View Students", "Create Grades"

- **description** (Text, Optional)

- **resource** (String, Required)

  - Resource category
  - Examples: "students", "grades", "fees", "users"

- **action** (String, Required)

  - Action type
  - Values: "view", "create", "update", "delete", "manage" (all actions)

- **created_at** (Timestamp, Required)

**Relationships:**

- Has many: Role permission assignments (role_permissions)

---

### user_roles

**Purpose:** Junction table assigning roles to users.

**Fields:**

- **id** (UUID, Primary Key)

- **user_id** (UUID, Foreign Key, Required)

  - References `users.id`

- **role_id** (UUID, Foreign Key, Required)

  - References `roles.id`

- **organization_id** (UUID, Foreign Key, Optional)

  - Scope: NULL (tenant-wide) or specific organization
  - Example: Teacher may have role only for specific campus

- **assigned_by** (UUID, Foreign Key, Optional)

  - User who assigned this role

- **assigned_at** (Timestamp, Required)

- **expires_at** (Timestamp, Optional)
  - For temporary role assignments

**Relationships:**

- Belongs to: User, Role, Organization (optional)

**Unique Constraint:** (user_id, role_id, organization_id) - User can't have duplicate roles in same scope

---

### role_permissions

**Purpose:** Junction table assigning permissions to roles.

**Fields:**

- **id** (UUID, Primary Key)

- **role_id** (UUID, Foreign Key, Required)

- **permission_id** (UUID, Foreign Key, Required)

- **created_at** (Timestamp, Required)

**Unique Constraint:** (role_id, permission_id) - Each permission assigned to role only once

---

## 2.3 Student Tables

### students

**Purpose:** Core student information.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

  - School the student attends

- **admission_number** (String, Unique within tenant, Required)

  - Student's unique identifier
  - Example: "SMS/2024/001"
  - Format configurable per tenant

- **first_name** (String, Required)

- **middle_name** (String, Optional)

- **last_name** (String, Required)

- **preferred_name** (String, Optional)

- **date_of_birth** (Date, Required)

- **gender** (Enum, Required)

  - Values: 'male', 'female', 'other'

- **nationality** (String, Optional)

  - ISO 3166-1 alpha-2 country code

- **national_id** (String, Optional)

  - National ID or birth certificate number

- **photo_url** (String, Optional)

  - Student photo

- **current_status** (Enum, Required)

  - Values: 'active', 'graduated', 'withdrawn', 'transferred', 'suspended'
  - Default: 'active'

- **enrollment_date** (Date, Required)

  - Date student first enrolled

- **graduation_date** (Date, Optional)

  - Filled when student graduates

- **withdrawal_date** (Date, Optional)

- **withdrawal_reason** (Text, Optional)

- **special_needs** (Text, Optional)

  - Learning disabilities, accommodations required

- **notes** (Text, Optional)

  - Administrative notes

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)
- **deleted_at** (Timestamp, Optional)

**Relationships:**

- Belongs to: Tenant, Organization
- Has many: Student enrollments (per academic year), Parent associations, Medical records, Attendance records, Grades, Fee invoices

**Indexes:**

- Unique: (tenant_id, admission_number)
- Index: (tenant_id, current_status) for active students query

---

### student_enrollments

**Purpose:** Tracks student enrollment per academic year and grade level.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

  - References `academic_years.id`

- **term_id** (UUID, Foreign Key, Optional)

  - Current term (if tracking per term)

- **grade_level_id** (UUID, Foreign Key, Required)

  - References `grade_levels.id`
  - Example: "Grade 5", "Form 2"

- **class_id** (UUID, Foreign Key, Required)

  - Specific class/section
  - Example: "5A", "Form 2 Blue"

- **status** (Enum, Required)

  - Values: 'enrolled', 'promoted', 'repeated', 'transferred', 'withdrawn', 'graduated'
  - Default: 'enrolled'

- **enrollment_date** (Date, Required)

- **completion_date** (Date, Optional)

  - End of academic year or when left

- **promoted_to** (UUID, Foreign Key, Optional)

  - References next enrollment record if promoted

- **transfer_details** (JSON, Optional)

  - For inter-school transfers: destination school, date, reason

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Academic Year, Grade Level, Class

---

### student_guardians

**Purpose:** Junction table linking students to parents/guardians.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **guardian_id** (UUID, Foreign Key, Required)

  - References `guardians.id`

- **relationship** (Enum, Required)

  - Values: 'mother', 'father', 'guardian', 'grandmother', 'grandfather', 'aunt', 'uncle', 'sibling', 'other'

- **is_primary_contact** (Boolean, Required)

  - Primary contact for school communications
  - Default: false
  - Only one parent should be primary per student

- **is_emergency_contact** (Boolean, Required)

  - Can be contacted in emergencies
  - Default: true

- **can_pickup** (Boolean, Required)

  - Authorized to pick up student from school
  - Default: true

- **custody_rights** (Enum, Optional)

  - Values: 'full', 'partial', 'none'
  - For separated/divorced parents

- **notes** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Unique Constraint:** (student_id, guardian_id) - Each guardian linked once per student

---

### guardians

**Purpose:** Parent/guardian information.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **user_id** (UUID, Foreign Key, Optional)

  - Link to user account if guardian has portal access
  - NULL if no account yet

- **title** (Enum, Optional)

  - Values: 'Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Rev'

- **first_name** (String, Required)

- **last_name** (String, Required)

- **phone_primary** (String, Required)

  - Primary contact number
  - E.164 format

- **phone_secondary** (String, Optional)

- **email** (String, Optional)

- **address** (Text, Optional)

- **city** (String, Optional)

- **postal_code** (String, Optional)

- **occupation** (String, Optional)

- **employer** (String, Optional)

- **work_phone** (String, Optional)

- **national_id** (String, Optional)

- **photo_url** (String, Optional)

- **preferred_language** (String, Required)

  - For multilingual communications
  - Default: "en"

- **preferred_contact_method** (Enum, Required)

  - Values: 'sms', 'email', 'phone_call', 'whatsapp', 'in_app'
  - Default: 'sms'

- **sms_opt_in** (Boolean, Required)

  - Consent for SMS communications
  - Default: true

- **email_opt_in** (Boolean, Required)

  - Consent for email communications
  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, User (optional)
- Has many: Student associations (student_guardians), Payments

**Indexes:**

- Index: (tenant_id, phone_primary) for quick parent lookup
- Index: user_id for portal access queries

---

### student_medical_records

**Purpose:** Student health and medical information.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Unique, Required)

  - One medical record per student

- **blood_group** (Enum, Optional)

  - Values: 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'

- **genotype** (Enum, Optional)

  - African-specific: Important for sickle cell awareness
  - Values: 'AA', 'AS', 'AC', 'SS', 'SC'

- **known_allergies** (Text, Optional)

  - List of allergies (food, medication, environmental)

- **current_medications** (Text, Optional)

  - Ongoing medications student takes

- **medical_conditions** (Text, Optional)

  - Chronic conditions: asthma, diabetes, epilepsy, etc.

- **disabilities** (Text, Optional)

  - Physical or learning disabilities

- **immunization_status** (JSON, Optional)

  - Vaccination records
  - Structure: `[{"vaccine": "Polio", "date": "2015-01-10", "doses": 3}]`

- **insurance_provider** (String, Optional)

- **insurance_policy_number** (String, Optional)

- **emergency_medical_contact** (String, Optional)

  - Doctor/hospital contact

- **special_dietary_requirements** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student (one-to-one)

---

## 2.4 Staff Tables

### staff

**Purpose:** School staff members (teachers, administrators, support staff).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **user_id** (UUID, Foreign Key, Unique, Required)

  - Link to user account
  - All staff must have system access

- **staff_number** (String, Unique within tenant, Required)

  - Employee number
  - Example: "TCHR/2024/001"

- ** employee_type** (Enum, Required)

  - Values: 'teaching', 'administrative', 'support'

- **designation** (String, Required)

  - Job title
  - Examples: "Senior Teacher", "Bursar", "Librarian", "Groundskeeper"

- **department** (Enum, Optional)

  - Values: 'academics', 'administration', 'finance', 'support', 'sports'

- **date_of_birth** (Date, Required)

- **gender** (Enum, Required)

- **national_id** (String, Optional)

- **phone** (String, Required)

- **phone_secondary** (String, Optional)

- **address** (Text, Optional)

- **emergency_contact_name** (String, Optional)

- **emergency_contact_phone** (String, Optional)

- **emergency_contact_relationship** (String, Optional)

- **hire_date** (Date, Required)

- **probation_end_date** (Date, Optional)

- **employment_status** (Enum, Required)

  - Values: 'probation', 'permanent', 'contract', 'part_time', 'resigned', 'retired', 'terminated'
  - Default: 'probation'

- **contract_end_date** (Date, Optional)

  - For contract staff

- **resignation_date** (Date, Optional)

- **termination_date** (Date, Optional)

- **termination_reason** (Text, Optional)

- **qualifications** (JSON, Optional)

  - Educational background
  - Structure: `[{"degree": "BSc Education", "institution": "University X", "year": 2015}]`

- **tsc_number** (String, Optional)

  - Teachers Service Commission number (Kenya-specific)

- **bank_name** (String, Optional)

  - For salary payments

- **bank_account_number** (String, Optional)

- **bank_branch** (String, Optional)

- **tax_pin** (String, Optional)

  - KRA PIN (Kenya), TIN (other countries)

- **nssf_number** (String, Optional)

  - National Social Security Fund (Kenya)

- **nhif_number** (String, Optional)

  - National Hospital Insurance Fund (Kenya)

- **salary** (Decimal, Optional)

  - Monthly gross salary
  - Encrypted in database

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)
- **deleted_at** (Timestamp, Optional)

**Relationships:**

- Belongs to: Tenant, Organization, User
- Has many: Class assignments (staff_class_assignments), Leave requests, Performance reviews, Payroll records

**Indexes:**

- Unique: (tenant_id, staff_number)
- Index: (tenant_id, employment_status) for active staff queries

---

## 2.5 Academic Structure Tables

### academic_years

**Purpose:** Academic year definition (e.g., "2024", "2024/2025").

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "2024", "2024/2025"

- **start_date** (Date, Required)

- **end_date** (Date, Required)

- **is_current** (Boolean, Required)

  - Only one current year per tenant
  - Default: false

- **status** (Enum, Required)

  - Values: 'upcoming', 'active', 'completed', 'archived'

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant
- Has many: Terms, Student enrollments

**Unique Constraint:** (tenant_id, name)

---

### terms

**Purpose:** Academic terms within a year (e.g., Term 1, Term 2, Term 3).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "Term 1", "Semester 1"

- **number** (Integer, Required)

  - Ordinal: 1, 2, 3

- **start_date** (Date, Required)

- **end_date** (Date, Required)

- **is_current** (Boolean, Required)

  - Only one current term per academic year
  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Academic Year
- Has many: Assessments, Invoices

---

### grade_levels

**Purpose:** Grade/form levels offered by school.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Optional)

  - NULL for tenant-wide, set for organization-specific

- **name** (String, Required)

  - Example: "Grade 1", "Form 4", "PP1", "Year 7"

- **code** (String, Required)

  - Short code: "G1", "F4", "PP1"

- **level** (Integer, Required)

  - Ordinal for sorting: 0 (kindergarten), 1 (grade 1), ... 12 (Form 4/Grade 12)

- **education_level** (Enum, Required)

  - Values: 'pre_primary', 'primary', 'secondary'

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization (optional)
- Has many: Classes, Student enrollments

**Unique Constraint:** (tenant_id, organization_id, name)

---

### classes

**Purpose:** Specific class sections within a grade level.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

  - Classes are year-specific (new classes created each year)

- **grade_level_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "5A", "Form 2 Blue"

- **code** (String, Optional)

  - Short code: "5A", "F2B"

- **class_teacher_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Primary teacher responsible for class

- **capacity** (Integer, Optional)

  - Maximum students allowed
  - Default: 40

- **room_number** (String, Optional)

  - Classroom location

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Academic Year, Grade Level, Class Teacher (staff)
- Has many: Student enrollments, Subject assignments, Timetable entries, Attendance records

**Unique Constraint:** (tenant_id, academic_year_id, name)

---

### subjects

**Purpose:** Academic subjects taught in school.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "Mathematics", "English", "Kiswahili", "Science"

- **code** (String, Required)

  - Short code: "MATH", "ENG", "KIS", "SCI"

- **description** (Text, Optional)

- **category** (Enum, Optional)

  - Values: 'core', 'elective', 'co-curricular'

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant
- Has many: Subject-class assignments, Grades

**Unique Constraint:** (tenant_id, code)

---

## 2.6 Attendance Tables

### attendance_records

**Purpose:** Daily attendance tracking per class.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **class_id** (UUID, Foreign Key, Required)

- **date** (Date, Required)

- **marked_by** (UUID, Foreign Key, Required)

  - References `users.id` (teacher who marked)

- **marked_at** (Timestamp, Required)

- **status** (Enum, Required)

  - Values: 'draft', 'submitted', 'approved'
  - Draft allows editing, submitted locks record

- **notes** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Class, User (marker)
- Has many: Student attendance entries (attendance_entries)

**Unique Constraint:** (tenant_id, class_id, date) - One attendance record per class per day

---

### attendance_entries

**Purpose:** Individual student attendance status for a specific date.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **attendance_record_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **status** (Enum, Required)

  - Values: 'present', 'absent', 'late', 'excused'

- **arrival_time** (Time, Optional)

  - If late, record time

- **notes** (Text, Optional)

  - Reason for absence/lateness

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Attendance Record, Student

**Unique Constraint:** (attendance_record_id, student_id)

**Indexes:**

- Index: (tenant_id, student_id, status) for absence queries

---

## 2.7 Grading Tables

### assessments

**Purpose:** Define assessment types (CATs, exams, assignments).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **term_id** (UUID, Foreign Key, Optional)

- **name** (String, Required)

  - Example: "CAT 1", "Mid-Term Exam", "Final Exam"

- **type** (Enum, Required)

  - Values: 'cat', 'exam', 'assignment', 'project', 'practical'

- **weight** (Decimal, Optional)

  - Percentage contribution to final grade
  - Example: 0.1 (10%), 0.6 (60%)

- **max\_ marks** (Integer, Required)

  - Maximum possible score
  - Default: 100

- **due_date** (Date, Optional)

- **is_published** (Boolean, Required)

  - Whether results are visible to students/parents
  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Term
- Has many: Grades

---

### grades

**Purpose:** Student grades/scores for assessments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **subject_id** (UUID, Foreign Key, Required)

- **assessment_id** (UUID, Foreign Key, Required)

- **class_id** (UUID, Foreign Key, Required)

- **term_id** (UUID, Foreign Key, Required)

- **marks_obtained** (Decimal, Required)

  - Actual score

- **max_marks** (Integer, Required)

  - Maximum possible (usually from assessment, but can be overridden)

- **percentage** (Decimal, Computed)

  - Auto-calculated: (marks_obtained / max_marks) \* 100

- **letter_grade** (String, Optional)

  - A, B, C, D, E, F (or A+, A, B+, etc. depending on grading scale)
  - Auto-calculated based on percentage

- **points** (Integer, Optional)

  - For GPA calculation (e.g., A=12, B=10)

- **remarks** (Text, Optional)

  - Teacher comments

- **entered_by** (UUID, Foreign Key, Required)

  - References `users.id` (teacher)

- **entered_at** (Timestamp, Required)

- **verified_by** (UUID, Foreign Key, Optional)

  - References `users.id` (HOD/Principal if approval required)

- **verified_at** (Timestamp, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Subject, Assessment, Class, Term, Entered By (User)

**Unique Constraint:** (student_id, subject_id, assessment_id, term_id)

**Indexes:**

- Index: (tenant_id, student_id, term_id) for report card queries
- Index: (tenant_id, class_id, subject_id, assessment_id) for class grade entry

---

## 2.8 Financial Tables

### fee_structures

**Purpose:** Define fee categories and amounts.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Optional)

- **academic_year_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "Tuition", "Boarding", "Transport", "Activity Fee"

- **category** (Enum, Required)

  - Values: 'tuition', 'boarding', 'transport', 'activity', 'exam', 'uniform', 'books', 'miscellaneous'

- **amount** (Decimal, Required)

  - Fee amount in base currency

- **billing_frequency** (Enum, Required)

  - Values: 'one_time', 'per_term', 'per_semester', 'annual'

- **grade_level_id** (UUID, Foreign Key, Optional)

  - NULL if applies to all grades, specific grade otherwise

- **is_mandatory** (Boolean, Required)

  - Required for all students vs. optional
  - Default: true

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Academic Year, Grade Level (optional)

---

### invoices

**Purpose:** Fee invoices issued to students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **invoice_number** (String, Unique within tenant, Required)

  - Auto-generated: "INV-T2-2024-001"

- **student_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

- **term_id** (UUID, Foreign Key, Optional)

- **issue_date** (Date, Required)

- **due_date** (Date, Required)

- **subtotal** (Decimal, Required)

  - Sum of line items

- **discount_amount** (Decimal, Default: 0)

  - Total discounts applied

- **total_amount** (Decimal, Required)

  - Subtotal - discount

- **amount_paid** (Decimal, Default: 0)

  - Total payments received

- **balance** (Decimal, Computed)

  - total_amount - amount_paid

- **status** (Enum, Required)

  - Values: 'draft', 'issued', 'partially_paid', 'paid', 'overdue', 'canceled'
  - Auto-updated based on balance and due date

- **notes** (Text, Optional)

- **created_by** (UUID, Foreign Key, Required)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Academic Year, Term
- Has many: Invoice line items, Payments

**Indexes:**

- Unique: (tenant_id, invoice_number)
- Index: (tenant_id, student_id, status) for parent invoice queries
- Index: (tenant_id, status, due_date) for overdue invoice queries

---

### invoice_items

**Purpose:** Line items on invoices (individual fees).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **invoice_id** (UUID, Foreign Key, Required)

- **fee_structure_id** (UUID, Foreign Key, Optional)

  - References `fee_structures.id` if based on fee structure
  - NULL for custom line items

- **description** (String, Required)

  - Fee name

- **quantity** (Integer, Default: 1)

- **unit_price** (Decimal, Required)

- **amount** (Decimal, Computed)

  - quantity \* unit_price

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Invoice, Fee Structure (optional)

---

### payments

**Purpose:** Record of payments made by parents.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **receipt_number** (String, Unique within tenant, Required)

  - Auto-generated: "RCT-2024-0001"

- **student_id** (UUID, Foreign Key, Required)

- **invoice_id** (UUID, Foreign Key, Optional)

  - Specific invoice if payment allocated to one

- **guardian_id** (UUID, Foreign Key, Optional)

  - Who made the payment

- **amount** (Decimal, Required)

- **payment_method** (Enum, Required)

  - Values: 'mpesa', 'bank_transfer', 'cash', 'cheque', 'card', 'airtel_money', 'mtn_momo', 'orange_money'

- **payment_reference** (String, Optional)

  - M-Pesa transaction ID, bank reference, cheque number

- **phone_number** (String, Optional)

  - For mobile money payments

- **payment_date** (Date, Required)

- **processed_by** (UUID, Foreign Key, Optional)

  - User who recorded payment (for cash/cheque)

- **status** (Enum, Required)

  - Values: 'pending', 'completed', 'failed', 'reversed'
  - Default: 'completed' (for manual entry), 'pending' (for M-Pesa until confirmed)

- **notes** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Invoice (optional), Guardian

**Indexes:**

- Unique: (tenant_id, receipt_number)
- Index: (tenant_id, student_id, payment_date) for payment history
- Index: payment_reference for reconciliation

---

## 2.9 Communication Tables

### messages

**Purpose:** Internal messaging system.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **sender_id** (UUID, Foreign Key, Required)

  - References `users.id`

- **subject** (String, Required)

- **body** (Text, Required)

- **parent_message_id** (UUID, Foreign Key, Optional)

  - For threading/replies

- **sent_at** (Timestamp, Required)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Sender (User), Parent message (self-referential)
- Has many: Recipients (message_recipients), Attachments

---

### message_recipients

**Purpose:** Recipients of messages (junction table).

**Fields:**

- **id** (UUID, Primary Key)

- **message_id** (UUID, Foreign Key, Required)

- **recipient_id** (UUID, Foreign Key, Required)

  - References `users.id`

- **read_at** (Timestamp, Optional)

  - NULL until message read

- **deleted_at** (Timestamp, Optional)

  - Soft delete for recipient

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Message, Recipient (User)

---

### announcements

**Purpose:** School-wide or targeted announcements.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **title** (String, Required)

- **content** (Text, Required)

- **author_id** (UUID, Foreign Key, Required)

- **target_audience** (Enum, Required)

  - Values: 'all', 'all_parents', 'all_staff', 'all_students', 'specific_grade', 'specific_class', 'custom'

- **target_grade_id** (UUID, Foreign Key, Optional)

- **target_class_id** (UUID, Foreign Key, Optional)

- **priority** (Enum, Required)

  - Values: 'low', 'normal', 'high', 'urgent'
  - Default: 'normal'

- **publish_at** (Timestamp, Required)

  - Can schedule for future

- **expires_at** (Timestamp, Optional)

- **is_published** (Boolean, Required)

  - Default: false

- **channels** (JSON, Required)

  - Delivery channels: `["in_app", "email", "sms"]`

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Author (User), Target Grade (optional), Target Class (optional)

---

## 2.10 Audit & System Tables

### audit_logs

**Purpose:** Track all significant system actions for security and compliance.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Optional)

  - NULL for platform-level events

- **user_id** (UUID, Foreign Key, Optional)

  - NULL for system-automated actions

- **action** (String, Required)

  - Example: "login", "student.created", "grade.updated", "payment.recorded"

- **resource_type** (String, Required)

  - Table/entity name: "students", "grades", "payments"

- **resource_id** (UUID, Optional)

  - Specific record affected

- **changes** (JSON, Optional)

  - Before/after values for updates
  - Structure: `{"field": {"old": "value1", "new": "value2"}}`

- **ip_address** (String, Optional)

- **user_agent** (Text, Optional)

- **status** (Enum, Required)

  - Values: 'success', 'failure'

- **error_message** (Text, Optional)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, User

**Indexes:**

- Index: (tenant_id, created_at DESC) for audit trail browsing
- Index: (user_id, created_at DESC) for user activity
- Index: (resource_type, resource_id) for entity history

---

## 2.11 Timetable & Scheduling Tables

### timetables

**Purpose:** Master timetable/schedule for classes.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

- **term_id** (UUID, Foreign Key, Optional)

- **name** (String, Required)

  - Example: "Term 1 Timetable 2024", "Weekly Schedule"

- **type** (Enum, Required)

  - Values: 'weekly', 'daily', 'exam'

- **effective_from** (Date, Required)

  - When timetable becomes active

- **effective_to** (Date, Optional)

  - When timetable expires

- **is_active** (Boolean, Required)

  - Only one active timetable per organization at a time
  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Academic Year, Term
- Has many: Timetable entries

---

### timetable_entries

**Purpose:** Individual time slots in a timetable (periods/lessons).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **timetable_id** (UUID, Foreign Key, Required)

- **class_id** (UUID, Foreign Key, Required)

  - Which class this lesson is for

- **subject_id** (UUID, Foreign Key, Required)

  - Subject being taught

- **teacher_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Teacher assigned to this lesson

- **day_of_week** (Enum, Required)

  - Values: 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'

- **period_number** (Integer, Required)

  - Lesson/period order within day (1, 2, 3, etc.)

- **start_time** (Time, Required)

  - Lesson start time (e.g., "08:00")

- **end_time** (Time, Required)

  - Lesson end time (e.g., "08:40")

- **room** (String, Optional)

  - Classroom/room number

- **notes** (Text, Optional)

  - Special instructions

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Timetable, Class, Subject, Teacher (staff)

**Unique Constraint:** (timetable_id, class_id, day_of_week, period_number) - No overlapping lessons

**Indexes:**

- Index: (tenant_id, class_id, day_of_week) for daily timetable queries
- Index: (teacher_id, day_of_week) for teacher schedule queries

---

## 2.12 Events & Calendar Tables

### calendar_events

**Purpose:** School events, holidays, important dates.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Optional)

  - NULL for tenant-wide events, set for org-specific

- **title** (String, Required)

  - Event name
  - Example: "Sports Day", "Mid-Term Break", "Parent-Teacher Conference"

- **description** (Text, Optional)

- **event_type** (Enum, Required)

  - Values: 'holiday', 'exam', 'sports', 'academic', 'meeting', 'trip', 'ceremony', 'other'

- **start_date** (Date, Required)

- **end_date** (Date, Required)

- **start_time** (Time, Optional)

  - For specific time events

- **end_time** (Time, Optional)

- **all_day** (Boolean, Required)

  - Full-day event flag
  - Default: true

- **location** (String, Optional)

  - Event venue

- **target_audience** (Enum, Required)

  - Values: 'all', 'students', 'staff', 'parents', 'specific_grade', 'specific_class'

- **target_grade_id** (UUID, Foreign Key, Optional)

- **target_class_id** (UUID, Foreign Key, Optional)

- **is_recurring** (Boolean, Required)

  - Default: false

- **recurrence_pattern** (JSON, Optional)

  - For recurring events: `{"frequency": "weekly", "interval": 1, "days": ["monday", "wednesday"]}`

- **color** (String, Optional)

  - Calendar display color (hex code)

- **created_by** (UUID, Foreign Key, Required)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization (optional), Creator (user)

**Indexes:**

- Index: (tenant_id, start_date, end_date) for calendar range queries
- Index: (organization_id, event_type) for filtering

---

## 2.13 Document Management Tables

### documents

**Purpose:** File/document storage and management.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **title** (String, Required)

  - Document title/name

- **description** (Text, Optional)

- **file_name** (String, Required)

  - Original filename

- **file_url** (String, Required)

  - Cloud storage URL (S3, R2, etc.)

- **file_size** (BigInteger, Required)

  - Size in bytes

- **file_type** (String, Required)

  - MIME type: "application/pdf", "image/jpeg", etc.

- **category** (Enum, Required)

  - Values: 'policy', 'report', 'form', 'certificate', 'letter', 'photo', 'curriculum', 'other'

- **uploaded_by** (UUID, Foreign Key, Required)

  - References `users.id`

- **access_level** (Enum, Required)

  - Values: 'public', 'staff_only', 'specific_users', 'admin_only'
  - Default: 'staff_only'

- **related_entity_type** (String, Optional)

  - If attached to specific entity: "student", "staff", "class", etc.

- **related_entity_id** (UUID, Optional)

  - ID of related entity

- **is_archived** (Boolean, Required)

  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)
- **deleted_at** (Timestamp, Optional)

**Relationships:**

- Belongs to: Tenant, Uploader (user)
- Can be associated with: Students, Staff, Classes, etc. (polymorphic)

**Indexes:**

- Index: (tenant_id, category, is_archived) for document browsing
- Index: (related_entity_type, related_entity_id) for entity documents
- Full-text index on title, description for search

---

## 2.14 Library Management Tables

### library_books

**Purpose:** Library book/resource inventory.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **title** (String, Required)

- **author** (String, Optional)

- **isbn** (String, Unique within tenant, Optional)

  - International Standard Book Number

- **publisher** (String, Optional)

- **publication_year** (Integer, Optional)

- **edition** (String, Optional)

- **category** (Enum, Required)

  - Values: 'textbook', 'fiction', 'non_fiction', 'reference', 'periodical', 'multimedia'

- **subject** (String, Optional)

  - Subject area for textbooks

- **language** (String, Required)

  - Book language: "en", "sw", "fr"
  - Default: "en"

- **total_copies** (Integer, Required)

  - Total books in inventory
  - Default: 1

- **available_copies** (Integer, Required)

  - Currently available for borrowing
  - Updated real-time

- **shelf_location** (String, Optional)

  - Physical location in library

- **condition** (Enum, Required)

  - Values: 'excellent', 'good', 'fair', 'poor', 'damaged'
  - Default: 'good'

- **purchase_date** (Date, Optional)

- **purchase_price** (Decimal, Optional)

- **is_active** (Boolean, Required)

  - Can be borrowed
  - Default: true

- **cover_image_url** (String, Optional)

- **notes** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization
- Has many: Borrowing records (library_borrowings)

**Indexes:**

- Unique: (tenant_id, isbn) where isbn is not null
- Index: (tenant_id, category, is_active) for catalog browsing
- Full-text index on title, author for search

---

### library_borrowings

**Purpose:** Track book checkouts and returns.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **book_id** (UUID, Foreign Key, Required)

- **borrower_type** (Enum, Required)

  - Values: 'student', 'staff'

- **borrower_id** (UUID, Foreign Key, Required)

  - References either `students.id` or `staff.id` depending on borrower_type

- **borrowed_date** (Date, Required)

  - Checkout date

- **due_date** (Date, Required)

  - Expected return date (e.g., borrowed_date + 14 days)

- **returned_date** (Date, Optional)

  - NULL until returned

- **status** (Enum, Required)

  - Values: 'borrowed', 'returned', 'overdue', 'lost'
  - Auto-updated based on dates

- **condition_at_return** (Enum, Optional)

  - Values: 'excellent', 'good', 'fair', 'poor', 'damaged'
  - Assessed when returned

- **fine_amount** (Decimal, Default: 0)

  - Late return or damage fines

- **fine_paid** (Boolean, Default: false)

- **notes** (Text, Optional)

- **issued_by** (UUID, Foreign Key, Required)

  - Librarian who issued the book

- **returned_to** (UUID, Foreign Key, Optional)

  - Librarian who received return

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Book (library_books), Borrower (student or staff), Issuer (user), Receiver (user)

**Indexes:**

- Index: (tenant_id, status) for active borrowings
- Index: (borrower_type, borrower_id, status) for user borrowing history
- Index: (due_date, status) for overdue detection

---

## 2.15 Transport Management Tables

### transport_routes

**Purpose:** School bus/transport routes.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **route_name** (String, Required)

  - Example: "Route A - CBD", "Westlands Route"

- **route_code** (String, Optional)

  - Short code: "R-A", "R-WL"

- **description** (Text, Optional)

  - Route details, stops

- **driver_name** (String, Optional)

- **driver_phone** (String, Optional)

- **vehicle_registration** (String, Optional)

  - License plate number

- **vehicle_capacity** (Integer, Optional)

- **morning_departure_time** (Time, Optional)

- **afternoon_departure_time** (Time, Optional)

- **monthly_fee** (Decimal, Required)

  - Transport fee for this route

- **is_active** (Boolean, Required)

  - Currently operating
  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization
- Has many: Student assignments (student_transport), Route stops

---

### student_transport

**Purpose:** Student-to-route assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **route_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

- **pickup_location** (String, Optional)

  - Specific stop/landmark

- **dropoff_location** (String, Optional)

- **status** (Enum, Required)

  - Values: 'active', 'inactive', 'suspended'
  - Default: 'active'

- **start_date** (Date, Required)

- **end_date** (Date, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Route (transport_routes), Academic Year

**Unique Constraint:** (student_id, route_id, academic_year_id) - Student on one route per year

---

## 2.16 Boarding/Dormitory Management Tables

### dormitories

**Purpose:** Boarding house/dormitory information.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **name** (String, Required)

  - Example: "Boys Dorm A", "Girls Hostel - Seniors"

- **code** (String, Optional)

  - Short code: "BDA", "GHS"

- **gender** (Enum, Required)

  - Values: 'male', 'female', 'mixed'

- **grade_level_min** (Integer, Optional)

  - Minimum grade level (e.g., 7 for Form 1+)

- **grade_level_max** (Integer, Optional)

  - Maximum grade level

- **capacity** (Integer, Required)

  - Total bed spaces

- **occupied** (Integer, Default: 0)

  - Current occupants
  - Updated real-time

- **matron_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Dorm matron/supervisor

- **building** (String, Optional)

  - Building name/number

- **floor** (Integer, Optional)

- **facilities** (JSON, Optional)

  - Amenities: `["hot_water", "wifi", "study_room"]`

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Matron (staff)
- Has many: Bed allocations (student_dormitory_allocations)

---

###student_dormitory_allocations

**Purpose:** Student bed/room assignments in dormitories.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **dormitory_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

- **term_id** (UUID, Foreign Key, Optional)

- **room_number** (String, Optional)

- **bed_number** (String, Optional)

- **status** (Enum, Required)

  - Values: 'allocated', 'checked_in', 'checked_out', 'exeat', 'vacated'
  - Default: 'allocated'

- **check_in_date** (Date, Optional)

  - When student moved in

- **check_out_date** (Date, Optional)

  - When student moved out

- **notes** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Dormitory, Academic Year, Term

**Unique Constraint:** (student_id, academic_year_id, term_id) - Student in one dorm per term

**Indexes:**

- Index: (dormitory_id, status) for occupancy queries
- Index: (student_id, academic_year_id) for student dorm history

---

## 2.16.1 University Hostel/Accommodation Management

_University hostels differ from K-12 boarding in structure and operations. These tables support tertiary accommodation management._

### university_hostels

**Purpose:** Halls of residence/hostels for university students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **hostel_name** (String, Required)

  - Example: "Hall 1", "Jomo Kenyatta Hall", "Ladies Hostel A"

- **hostel_code** (String, Required)

  - Short code: "H1", "JKH", "LHA"

- **hostel_type** (Enum, Required)

  - Values: 'male', 'female', 'mixed', 'graduate', 'undergraduate', 'postgraduate'

- **total_rooms** (Integer, Required)

- **total_capacity** (Integer, Required)

  - Total bed spaces across all rooms

- **current_occupancy** (Integer, Default: 0)

- **warden_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Hostel warden/caretaker

- **location** (String, Optional)

  - Campus location

- **facilities** (JSON, Optional)

  - Amenities: `["wifi", "study_rooms", "common_room", "kitchen", "laundry", "security"]`

- **mess_attached** (Boolean, Default: false)

  - Has dining hall/cafeteria

- **fee_per_semester** (Decimal, Required)

  - Accommodation fee

- **is_active** (Boolean, Default: true)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Organization, Warden (staff)
- Has many: Hostel rooms, Hostel allocations

**Unique Constraint:** (tenant_id, organization_id, hostel_code)

---

### hostel_rooms

**Purpose:** Individual rooms within university hostels.

**Fields:**

- **id** (UUID, Primary Key)

- **hostel_id** (UUID, Foreign Key, Required)

- **room_number** (String, Required)

  - "101", "A204", "G12"

- **floor** (Integer, Optional)

- **block** (String, Optional)

  - "Block A", "Wing B"

- **room_type** (Enum, Required)

  - Values: 'single', 'double', 'triple', 'quad', 'suite'

- **capacity** (Integer, Required)

  - Number of beds: 1, 2, 3, 4

- **current_occupants** (Integer, Default: 0)

- **is_available** (Boolean, Default: true)

- **amenities** (JSON, Optional)

  - `["ensuite_bathroom", "balcony", "ac", "study_desk"]`

- **condition** (Enum, Default: 'good')

  - Values: 'excellent', 'good', 'fair', 'needs_repair'

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Hostel
- Has many: Hostel allocations

**Unique Constraint:** (hostel_id, room_number)

---

### hostel_allocations

**Purpose:** Student allocation to hostel rooms (semester-based for tertiary).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **hostel_room_id** (UUID, Foreign Key, Required)

- **student_program_id** (UUID, Foreign Key, Required)

  - Links to `student_programs` (tertiary students)

- **semester_id** (UUID, Foreign Key, Required)

  - Allocation per semester, not term

- **bed_number** (String, Optional)

  - "Bed 1", "Bed A" (for shared rooms)

- **check_in_date** (Date, Optional)

- **check_out_date** (Date, Optional)

- **status** (Enum, Required)

  - Values: 'allocated', 'checked_in', 'checked_out', 'transferred', 'vacated'
  - Default: 'allocated'

- **payment_status** (Enum, Required)

  - Values: 'pending', 'partial', 'paid', 'waived'
  - Default: 'pending'

- **amount_due** (Decimal, Required)

  - Hostel fee for semester

- **amount_paid** (Decimal, Default: 0)

- **special_requirements** (Text, Optional)

  - Disability accommodations, medical needs

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Hostel Room, Student Program, Semester

**Unique Constraint:** (hostel_room_id, bed_number, semester_id) - One student per bed per semester

**Indexes:**

- Index: (student_program_id, semester_id, status)
- Index: (hostel_room_id, status)

---

### mess_bills

**Purpose:** Cafeteria/dining hall charges for hostel students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **hostel_allocation_id** (UUID, Foreign Key, Required)

- **billing_period_start** (Date, Required)

- **billing_period_end** (Date, Required)

- **total_amount** (Decimal, Required)

- **meals_consumed** (Integer, Default: 0)

  - Number of meals taken

- **payment_status** (Enum, Default: 'pending')

  - Values: 'pending', 'paid', 'overdue'

- **paid_amount** (Decimal, Default: 0)

- **due_date** (Date, Required)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Hostel Allocation

---

---

## 2.17 Tertiary Education Tables (Universities, TVETs, Polytechnics, Colleges)

_These tables support tertiary institutions including universities, technical and vocational education training (TVETs), polytechnics, and colleges. They coexist with K-12 tables in the same platform, activated based on organization type._

### programs

**Purpose:** Academic programs/degrees offered by tertiary institutions.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **program_name** (String, Required)

  - Example: "Bachelor of Science in Computer Science", "Diploma in Mechanical Engineering", "Certificate in Hospitality Management"

- **program_code** (String, Required)

  - Short code: "BSCS", "DME", "CHM"

- **program_type** (Enum, Required)

  - Values: 'certificate', 'diploma', 'bachelors', 'masters', 'phd', 'postgraduate_diploma'

- **institution_type** (Enum, Required)

  - Values: 'university', 'tvet', 'polytechnic', 'college', 'teacher_training'
  - Determines which features are available

- **faculty_id** (UUID, Foreign Key, Optional)

  - References `faculties.id` (for universities)
  - NULL for TVETs/polytechnics without faculty structure

- **department_id** (UUID, Foreign Key, Optional)

  - References `departments_tertiary.id`

- **duration_years** (Decimal, Required)

  - Program length: 1.0, 2.0, 3.0, 4.0, 5.0, 6.0 years
  - TVETs may have shorter durations: 0.5, 1.5

- **duration_semesters** (Integer, Required)

  - Total semesters: 2, 4, 6, 8, 10, 12

- **credit_hours_required** (Integer, Optional)

  - Total credits needed to graduate
  - Example: 120 for bachelor's, 60 for diploma

- **admission_requirements** (JSON, Optional)

  - Entry requirements
  - Structure: `{"min_grade": "C+", "required_subjects": ["Math", "English"], "kcse_points": 24}`

- **is_active** (Boolean, Required)

  - Currently accepting students
  - Default: true

- **accreditation_body** (String, Optional)

  - Example: "Commission for University Education (CUE)", "NITA", "KNEC"

- **accreditation_date** (Date, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Faculty (optional), Department (optional)
- Has many: Courses, Student enrollments

**Unique Constraint:** (tenant_id, organization_id, program_code)

---

### faculties

**Purpose:** Top-level academic units in universities (Faculty of Science, Faculty of Arts, etc.).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **faculty_name** (String, Required)

  - Example: "Faculty of Science", "Faculty of Engineering", "School of Business"

- **faculty_code** (String, Required)

  - Short code: "SCI", "ENG", "BUS"

- **dean_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Dean of the faculty

- **description** (Text, Optional)

- **established_year** (Integer, Optional)

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Dean (staff)
- Has many: Departments, Programs

**Unique Constraint:** (tenant_id, organization_id, faculty_code)

---

### departments_tertiary

**Purpose:** Academic departments within faculties (different from K-12 staff departments).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **faculty_id** (UUID, Foreign Key, Optional)

  - NULL for standalone departments in TVETs/colleges

- **department_name** (String, Required)

  - Example: "Department of Computer Science", "Department of Mechanical Engineering"

- **department_code** (String, Required)

  - "CS", "ME", "EEE"

- **hod_id** (UUID, Foreign Key, Optional)

  - Head of Department
  - References `staff.id`

- **description** (Text, Optional)

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Faculty (optional), HOD (staff)
- Has many: Programs, Courses

**Unique Constraint:** (tenant_id, organization_id, department_code)

---

### semesters

**Purpose:** Academic semesters for tertiary institutions.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **academic_year_id** (UUID, Foreign Key, Required)

  - Can reuse existing `academic_years` table

- **semester_name** (String, Required)

  - Example: "Semester 1 - 2024/2025", "First Semester", "Block 1" (for TVET)

- **semester_number** (Integer, Required)

  - 1, 2, 3 (trimester systems)

- **start_date** (Date, Required)

- **end_date** (Date, Required)

- **registration_start** (Date, Required)

  - When course registration opens

- **registration_end** (Date, Required)

  - Registration deadline

- **add_drop_deadline** (Date, Required)

  - Last date to add/drop courses

- **is_current** (Boolean, Required)

  - Only one current semester per academic year
  - Default: false

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Academic Year
- Has many: Course offerings, Student registrations

---

### courses

**Purpose:** Course/module catalog for tertiary institutions.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_code** (String, Required)

  - Example: "CS101", "ENG201", "MTH301"

- **course_title** (String, Required)

  - Example: "Introduction to Programming", "Data Structures", "Advanced Mathematics"

- **description** (Text, Optional)

- **credit_hours** (Integer, Required)

  - Course credits: 1, 2, 3, 4, 5, 6

- **course_type** (Enum, Required)

  - Values: 'core', 'elective', 'minor', 'general_education'

- **level** (Integer, Required)

  - Year/level: 100 (1st year), 200 (2nd year), 300, 400, 500, 600

- **department_id** (UUID, Foreign Key, Optional)

  - References `departments_tertiary.id`

- **prerequisites** (JSON, Optional)

  - Required courses before taking this one
  - Structure: `["CS100", "MTH101"]`

- **corequisites** (JSON, Optional)

  - Courses that must be taken simultaneously
  - Structure: `["CS101L"]` (lab component)

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Department
- Has many: Course offerings, Prerequisites (self-referential)

**Unique Constraint:** (tenant_id, organization_id, course_code)

---

### course_offerings

**Purpose:** Specific course instances offered each semester with lecturer assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **course_id** (UUID, Foreign Key, Required)

- **semester_id** (UUID, Foreign Key, Required)

- **lecturer_id** (UUID, Foreign Key, Required)

  - References `staff.id`
  - Primary lecturer/instructor

- **section** (String, Optional)

  - For multiple sections: "A", "B", "Morning", "Evening"

- **max_capacity** (Integer, Required)

  - Maximum students allowed
  - Default: 50

- **enrolled_count** (Integer, Default: 0)

  - Current enrollments
  - Updated real-time

- **schedule** (JSON, Optional)

  - Class times
  - Structure: `[{"day": "Monday", "start": "09:00", "end": "11:00", "room": "LH1"}]`

- **delivery_mode** (Enum, Required)

  - Values: 'in_person', 'online', 'hybrid', 'block_release' (TVET)
  - Default: 'in_person'

- **is_active** (Boolean, Required)

  - Default: true

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Course, Semester, Lecturer (staff)
- Has many: Student registrations, Assessments

**Unique Constraint:** (course_id, semester_id, section)

---

### student_course_registrations

**Purpose:** Student registration for specific courses in a semester.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Required)

- **semester_id** (UUID, Foreign Key, Required)

- **registration_date** (Date, Required)

- **status** (Enum, Required)

  - Values: 'registered', 'dropped', 'withdrawn', 'completed', 'failed', 'deferred'
  - Default: 'registered'

- **grade** (String, Optional)

  - Final grade: "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "E", "F"
  - NULL until course completed

- **grade_points** (Decimal, Optional)

  - Numeric grade: 4.0, 3.7, 3.3, 3.0, etc.

- **marks_obtained** (Decimal, Optional)

  - Percentage: 0-100

- **credit_hours** (Integer, Required)

  - Credits for this course (copied from course)

- **drop_date** (Date, Optional)

  - When student dropped the course

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Course Offering, Semester

**Unique Constraint:** (student_id, course_offering_id) - Can't register for same course offering twice

**Indexes:**

- Index: (student_id, semester_id, status) for transcript queries

---

### student_programs

**Purpose:** Student enrollment in degree/diploma programs.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **program_id** (UUID, Foreign Key, Required)

- **admission_number** (String, Unique within tenant, Required)

  - Example: "UON/SCI/CS/2024/001"
  - Different format from K-12 admission numbers

- **admission_year** (Integer, Required)

  - Year admitted: 2024, 2023

- **expected_graduation_year** (Integer, Required)

  - Calculated: admission_year + program.duration_years

- **current_year** (Integer, Required)

  - 1, 2, 3, 4 (which year of study)

- **current_semester** (Integer, Required)

  - 1-12 depending on program length

- **program_status** (Enum, Required)

  - Values: 'active', 'deferred', 'suspended', 'graduated', 'withdrawn', 'discontinued'
  - Default: 'active'

- **cumulative_gpa** (Decimal, Default: 0.0)

  - Current GPA: 0.0 - 4.0
  - Updated after each semester

- **credits_completed** (Integer, Default: 0)

  - Total credits earned so far

- **graduation_date** (Date, Optional)

- **thesis_title** (String, Optional)

  - For postgraduate programs

- **supervisor_id** (UUID, Foreign Key, Optional)

  - References `staff.id`
  - Research supervisor for Masters/PhD

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Program, Supervisor (staff)
- Has many: Course registrations, Transcript entries

**Unique Constraint:** (tenant_id, admission_number)

---

### transcripts

**Purpose:** Academic transcript records - permanent record of all courses taken.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_program_id** (UUID, Foreign Key, Required)

- **semester_id** (UUID, Foreign Key, Required)

- **semester_gpa** (Decimal, Required)

  - GPA for this semester: 0.0 - 4.0

- **cumulative_gpa** (Decimal, Required)

  - GPA up to and including this semester

- **credits_earned_semester** (Integer, Required)

  - Credits completed this semester

- **credits_earned_cumulative** (Integer, Required)

  - Total credits to date

- **class_rank** (Integer, Optional)

  - Student's rank in cohort this semester

- **dean_list** (Boolean, Default: false)

  - Academic excellence recognition (GPA > 3.5)

- **probation** (Boolean, Default: false)

  - Academic probation (GPA < 2.0)

- **generated_at** (Timestamp, Required)

- **generated_by** (UUID, Foreign Key, Required)

  - Registrar/admin who generated

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student Program, Semester

**Unique Constraint:** (student_program_id, semester_id) - One transcript per semester

---

### research_projects

**Purpose:** Research projects, theses, dissertations for postgraduate students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_program_id** (UUID, Foreign Key, Required)

- **title** (String, Required)

  - Research/thesis title

- **abstract** (Text, Optional)

- **research_type** (Enum, Required)

  - Values: 'thesis' (Masters), 'dissertation' (PhD), 'project' (undergrad), 'capstone'

- **supervisor_id** (UUID, Foreign Key, Required)

  - Primary supervisor
  - References `staff.id`

- **co_supervisor_id** (UUID, Foreign Key, Optional)

- **status** (Enum, Required)

  - Values: 'proposal', 'ongoing', 'submitted', 'under_review', 'corrections', 'approved', 'published'
  - Default: 'proposal'

- **proposal_date** (Date, Optional)

- **submission_date** (Date, Optional)

- **defense_date** (Date, Optional)

- **approval_date** (Date, Optional)

- **document_url** (String, Optional)

  - Link to uploaded thesis/dissertation

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student Program, Supervisor (staff), Co-supervisor (staff)

---

### competencies

**Purpose:** Competency-based training units for TVETs.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **program_id** (UUID, Foreign Key, Required)

- **competency_code** (String, Required)

  - NITA code or internal code
  - Example: "ELE/CU/WD/CC/01/5/A"

- **competency_title** (String, Required)

  - Example: "Install Electrical Wiring"

- **description** (Text, Optional)

- **level** (Integer, Required)

  - Competency level: 1-6 (NITA levels)

- **credit_hours** (Integer, Required)

- **theory_hours** (Integer, Required)

- **practical_hours** (Integer, Required)

- **is_core** (Boolean, Required)

  - Core vs. elective competency
  - Default: true

- **prerequisites** (JSON, Optional)

  - Required competencies before this one

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Program

**Unique Constraint:** (tenant_id, program_id, competency_code)

---

### student_competency_assessments

**Purpose:** Track competency achievement for TVET students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_program_id** (UUID, Foreign Key, Required)

- **competency_id** (UUID, Foreign Key, Required)

- **assessment_date** (Date, Required)

- **assessor_id** (UUID, Foreign Key, Required)

  - References `staff.id`
  - Instructor who assessed

- **theory_result** (Enum, Required)

  - Values: 'competent', 'not_yet_competent', 'pending'

- **practical_result** (Enum, Required)

  - Values: 'competent', 'not_yet_competent', 'pending'

- **overall_result** (Enum, Required)

  - Values: 'competent', 'not_yet_competent'
  - Competent only if both theory and practical are competent

- **remarks** (Text, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student Program, Competency, Assessor (staff)

**Unique Constraint:** (student_program_id, competency_id, assessment_date)

---

### industry_attachments

**Purpose:** Internships/industrial attachments for TVET and other programs.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_program_id** (UUID, Foreign Key, Required)

- **company_name** (String, Required)

- **company_address** (Text, Optional)

- **supervisor_name** (String, Optional)

  - Industry supervisor

- **supervisor_phone** (String, Optional)

- **supervisor_email** (String, Optional)

- **start_date** (Date, Required)

- **end_date** (Date, Required)

- **status** (Enum, Required)

  - Values: 'pending', 'approved', 'ongoing', 'completed', 'canceled'

- **logbook_url** (String, Optional)

  - Link to student's attachment logbook

- **evaluation_score** (Decimal, Optional)

  - Industry supervisor's evaluation: 0-100

- **institution_assessor_id** (UUID, Foreign Key, Optional)

  - School staff who supervises attachment
  - References `staff.id`

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student Program, Institution Assessor (staff)

---

This expands BrightPath's database schema to **48 total tables** (37 K-12 + 11 tertiary), providing comprehensive coverage for ALL African learning institutions from kindergarten through postgraduate programs. All tables maintain multi-tenancy principles with `tenant_id` foreign keys and standard timestamps.

---

# 3. Tenancy & Isolation

_This section details how BrightPath enforces strict data isolation in a multi-tenant architecture, ensuring schools can never access each other's data._

## 3.1 Multi-Tenancy Architecture Overview

### Tenancy Model

BrightPath uses a **shared database, shared schema** multi-tenancy model with **Row-Level Security (RLS)** for data isolation. This approach provides:

- **Cost efficiency:** All tenants share the same infrastructure
- **Simplified maintenance:** Schema changes apply universally
- **Strong isolation:** Database-level security prevents data leaks
- **Performance:** Efficient resource utilization
- **Scalability:** Easy to add new tenants

### Tenant Hierarchy

The system supports two tenant organization models:

**1. Standalone School (Single-Tenant Mode)**

- One tenant = one organization = one school
- Simplest model for independent schools
- Example: "St. Mary's Primary School" operates independently

**2. School Network/Group (Multi-Organization Mode)**

- One tenant = multiple organizations = multiple schools
- For school chains, diocese networks, education groups
- Example: "Kenya Methodist Schools" tenant contains 15 schools across the country
- Shared administrative oversight, separate school operations

### Tenant Identifier Propagation

Every database table requiring isolation includes a `tenant_id` column. The tenant context flows through the application:

1. **User Login:** Authentication service identifies user's tenant from JWT token
2. **Request Context:** Middleware extracts tenant_id and sets application context
3. **Database Queries:** All queries automatically filter by tenant_id via RLS policies
4. **Response:** Only tenant-scoped data is returned

**Critical Rule:** Tenant context is set ONCE per request and cannot be modified during request lifecycle.

---

## 3.2 Row-Level Security (RLS) Implementation

### RLS Policy Architecture

PostgreSQL Row-Level Security enforces tenant isolation at the database layer, regardless of application bugs or malicious queries.

### Policy Structure for Each Table

Every multi-tenant table has:

**1. Policy Name Convention:**
`{table_name}_tenant_isolation`

**2. Policy Logic:**
Filter rows where `tenant_id` matches the session variable `app.current_tenant_id`

**3. Session Variable Setting:**
Application sets `app.current_tenant_id` at the start of each database transaction based on authenticated user's tenant.

### Example: Schools Table RLS

**Table Structure:**

- Schools table contains: `id`, `tenant_id`, `name`, `code`, `country_code`, etc.
- Every row belongs to exactly one tenant

**RLS Policy Logic:**

- When user from Tenant A queries schools table, they see ONLY schools where `tenant_id = Tenant A UUID`
- When user from Tenant B queries, they see ONLY Tenant B schools
- No application code can override this (unless using admin bypass)

**Policy Application:**

- Applies to SELECT, INSERT, UPDATE, DELETE operations
- INSERT: Automatically enforces that `tenant_id` matches session tenant
- UPDATE/DELETE: Can only modify rows matching session tenant
- SELECT: Filters results to session tenant

### Exceptions: Platform-Wide Tables

Some tables are NOT tenant-scoped and don't have RLS:

- `plans`: Subscription plans are global
- `roles`: Standard roles are platform-wide
- `audit_logs`: May store cross-tenant platform events (but have separate RLS policy)

### Admin Bypass Mechanism

Platform administrators need to access all tenants for support and maintenance.

**Bypass Process:**

1. Admin authenticates with platform-level account
2. System checks admin has `platform_admin` role
3. Sets special session variable `app.bypass_rls = true`
4. RLS policies check this variable and allow access if true
5. All admin actions are logged in `audit_logs` with `impersonator_id`

**Security Safeguards:**

- Admin bypass is logged extensively
- Time-limited: bypass expires after 1 hour
- Requires re-authentication for sensitive operations
- Alerts sent to security team on bypass activation

---

## 3.3 Application-Level Tenant Context

### Middleware Architecture

**Request Flow:**

1. **Authentication Middleware**

   - Validates JWT token
   - Extracts `user_id` and `tenant_id` from token payload
   - Verifies token hasn't been revoked

2. **Tenant Context Middleware**

   - Retrieves tenant record from database
   - Validates tenant status is `active` (not `suspended` or `churned`)
   - Stores tenant context in request object for use by controllers
   - Sets PostgreSQL session variable `app.current_tenant_id`

3. **Request Handler (Controller)**

   - Accesses tenant context from request object
   - Performs business logic
   - All database queries automatically filtered by RLS

4. **Response**
   - Clears tenant context
   - Returns data to client

### Tenant Context Storage

**In-Request Storage:**
The tenant context is stored in the request object and includes:

- `tenantId`: UUID of the tenant
- `tenantSlug`: URL slug (e.g., 'st-marys-primary')
- `tenantName`: Display name
- `tenantType`: 'standalone' or 'network'
- `subscriptionStatus`: 'active', 'trial', 'past_due', 'canceled'
- `planTier`: Current plan level (0-3)
- `quotas`: Usage limits from subscription

**Usage in Controllers:**
Controllers access this via dependency injection or request context helpers. Example logic:

- Check if feature is enabled for tenant's plan tier
- Validate quota usage (e.g., "Has tenant exceeded max students?")
- Log tenant-specific events

### Cross-Tenant Operations Prevention

**Rule:** Application code CANNOT make cross-tenant queries.

**Enforcement Mechanisms:**

1. **Type Safety:** Repository patterns require tenant_id parameter
2. **Query Builders:** ORM configured to automatically inject tenant filter
3. **RLS:** Even if application code is buggy, database rejects cross-tenant access
4. **Code Reviews:** Manual audits flag any queries without tenant scope
5. **Testing:** Integration tests verify isolation

**Common Mistake Prevention:**

Developers might accidentally write:
"Find all students with email = x@example.com"

This would search across ALL tenants if not scoped. Prevention:

- ORM forces: "Find students in tenant X with email = x@example.com"
- RLS ensures even accidental queries only return current tenant's data

---

## 3.4 Multi-Organization Support (School Networks)

### Network Tenant Structure

For school networks (e.g., diocese with 20 schools), the hierarchy is:

**Tenant (Network Level)**

- Represents the entire network
- Has one subscription covering all schools
- Example: "Catholic Diocese of Nairobi Schools"

**Organizations (Administrative Units)**

- Optional grouping layer
- Example: "Primary Schools Division", "Secondary Schools Division"

**Schools (Operational Units)**

- Individual schools within the network
- Each school has separate classes, students, staff
- Example: "St. Joseph Primary - Westlands", "Holy Family Secondary - Karen"

### Data Sharing Rules in Networks

**Principle:** Schools within same tenant can share SOME data, but maintain operational independence.

**Shared Data (Network-Wide):**

- User accounts: Staff member can work at multiple schools in network
- Payment accounts: Central bursar office handles all schools' finances
- Curriculum templates: Standardized across diocese
- Reports: Network administrator sees aggregated data

**Isolated Data (School-Specific):**

- Student records: Cannot transfer between schools without explicit process
- Class assignments: Specific to each school
- Attendance: Tracked per school
- Grades: Each school manages independently

**Permission Model:**

- Network Administrator: Can access all schools in tenant
- School Principal: Can only access their assigned school
- Teacher: Can only access their assigned classes within their school

### Cross-School Transfer Workflow

When student transfers from School A to School B **within same network:**

1. **Initiation:** School A marks student status as `transferring`
2. **Transfer Request:** Record created with source school, target school, effective date
3. **Approval:** School B administrator approves/rejects transfer
4. **Data Copy:** Student record copied to School B with new `school_id`
5. **Historical Link:** Original record in School A marked `transferred`, linked to new record
6. **Enrollment Update:** Student removed from active enrollment in School A, added to School B

**Data Retained at School A:**

- Historical attendance
- Historical grades
- Historical invoices/payments

**Data Transferred to School B:**

- Student profile
- Medical records
- Parent/guardian linkages

---

## 3.5 Subscription & Plan Enforcement

### Plan-Based Feature Gating

Each tenant has a subscription to a plan (Free, Basic, Pro, Enterprise). Features are gated based on plan tier.

**Enforcement Points:**

**1. UI Level (Soft Gating):**

- Features not in plan are hidden or shown as "Upgrade Required"
- User sees locked icon, tooltip: "Available in Pro plan"
- Prevents accidental access through UI

**2. API Level (Hard Gating):**

- Backend validates tenant's plan before executing operation
- Returns error if feature not available: "This feature requires Pro plan or higher"
- Prevents API access even if user bypasses UI

**3. Background Jobs:**

- Scheduled tasks check plan before running
- Example: Automated report generation only for Pro+ tenants

### Quota Enforcement

Plans include usage quotas (e.g., max students, max storage). System enforces limits:

**Student Enrollment Quota:**

- Free plan: 50 students
- Basic: 200 students
- Pro: 1000 students
- Enterprise: Unlimited

**Enforcement Logic:**

1. Admin attempts to enroll new student
2. System counts active students for tenant
3. Checks against plan quota
4. If at limit: Error "You've reached your plan's student limit (50). Please upgrade."
5. If within limit: Enrollment proceeds

**Quota Tracking:**
Quotas are cached in Redis for performance:

- Key: `tenant:{tenantId}:quota:students`
- Value: Current count
- TTL: 1 hour (refreshed on change)
- On critical operations, verify against database

**Soft Limits vs Hard Limits:**

**Soft Limit:** Warning shown, but operation allowed

- Example: "You're at 95% of student limit"
- Use case: Give grace period before hard cutoff

**Hard Limit:** Operation blocked

- Example: "Cannot add student. Limit exceeded."
- Use case: Enforce plan restrictions

---

## 3.6 Data Region & Residency

### Regional Data Storage

African data sovereignty laws require data to be stored within specific regions.

**Tenant Configuration:**

- Each tenant has `data_region` field
- Options: `east-africa`, `west-africa`, `southern-africa`, `north-africa`
- Determines which database cluster and file storage region is used

**Database Clustering by Region:**

**East Africa Cluster (Nairobi):**

- Serves Kenya, Uganda, Tanzania, Rwanda
- PostgreSQL primary in AWS eu-central-1 or local data center
- Replica in secondary AZ for failover

**West Africa Cluster (Lagos):**

- Serves Nigeria, Ghana, Senegal, Ivory Coast
- PostgreSQL primary in AWS eu-west-2 or local data center

**Southern Africa Cluster (Cape Town/Johannesburg):**

- Serves South Africa, Botswana, Namibia, Zimbabwe
- Local hosting for compliance with SA POPIA

### Cross-Region Data Transfer Restrictions

**Rule:** Student/staff data cannot be transferred across regions without explicit consent and legal review.

**Exception:** Network tenants spanning multiple regions

- Example: International school group with campuses in Kenya, Nigeria, South Africa
- Special configuration allows cross-region access
- Logged and audited extensively
- Requires explicit data processing agreement

### Backup & Disaster Recovery per Region

Each regional cluster has independent backup strategy:

- Daily automated backups retained for 30 days
- Point-in-time recovery for last 7 days
- Backups stored in same region (compliance requirement)
- Tested restore procedures quarterly

---

## 3.7 Tenant Lifecycle Management

### Tenant Onboarding Process

**Step 1: Registration**

- User signs up with email, school name
- System creates tenant record with status `pending`
- Generates unique `slug` for subdomain (e.g., `st-marys-primary.brightpath.africa`)

**Step 2: Email Verification**

- Verification email sent
- User clicks link to confirm email
- Tenant status → `email_verified`

**Step 3: School Setup Wizard**

- User provides school details: location, level (primary/secondary), curriculum
- Selects plan (Free trial for 30 days)
- Creates first school record under tenant

**Step 4: Initial Configuration**

- User sets up first academic year, terms
- Defines classes, subjects
- Invites staff members

**Step 5: Activation**

- System validates all required fields completed
- Tenant status → `active`
- Trial period starts

### Tenant Suspension

**Reasons for Suspension:**

- Payment failure (subscription past due >15 days)
- Terms of service violation
- Excessive resource usage (abuse)

**Suspension Process:**

1. Warning emails sent at Day 3, Day 7, Day 14 overdue
2. At Day 15: Tenant status → `suspended`
3. **Impact:**
   - Login blocked for all users except owner
   - Owner can only access billing page
   - No data access for teachers, parents, students
   - Scheduled tasks paused
4. **Restoration:**
   - Owner updates payment method and clears dues
   - Status → `active` immediately
   - All access restored

### Tenant Cancellation

**Voluntary Cancellation:**

- Owner navigates to billing settings, clicks "Cancel Subscription"
- Confirms cancellation intent
- Subscription status → `canceled`
- **Grace Period:** Access continues until end of current billing period
- After period ends: Tenant status → `canceled`

**Data Retention After Cancellation:**

- **30 days:** Data kept in live database (Soft delete: `deleted_at` timestamp set)
- **60 days:** Data archived to cold storage (S3 Glacier)
- **After 90 days:** Data permanently deleted (right to erasure)

**Reactivation:**

- Within 30 days: Owner can reactivate, all data immediately available
- Within 60 days: Data restored from archive (takes 1-2 hours)
- After 90 days: Cannot restore, must start fresh tenant

### Tenant Deletion & Data Purging

**Permanent Deletion Request:**

- Owner requests full data deletion via support ticket
- Requires email confirmation + 2FA verification
- 7-day waiting period before deletion starts
- **Cascade Deletion:**
  1. All users under tenant deleted
  2. All schools, classes, students deleted
  3. All files deleted from S3
  4. All database records for tenant purged
  5. Tenant record itself deleted
- **Irreversible:** No backup, no recovery

**Compliance:** GDPR Article 17 (Right to Erasure), POPIA Section 16

---

## 3.8 Security Considerations

### Tenant Impersonation Prevention

**Attack Vector:** Malicious user modifies JWT token to change `tenant_id` and access another tenant's data.

**Mitigations:**

1. **Token Signing:** JWTs signed with secret key, tampering invalidates signature
2. **Tenant Validation:** Backend verifies token's tenant_id matches database user record
3. **RLS:** Even if token is forged, database RLS prevents cross-tenant data access
4. **Audit Logging:** All tenant context switches logged

### Subdomain Hijacking Prevention

**Attack Vector:** Attacker registers domain similar to legitimate tenant slug.

**Mitigations:**

1. **Slug Validation:** Only alphanumeric + hyphens allowed
2. **Reserved Slugs:** Common words ('admin', 'www', 'api') blocked
3. **SSL Wildcard Certificate:** All subdomains under `*.brightpath.africa`
4. **DNS Verification:** Tenant slug → tenant_id mapping validated on each request

### SQL Injection in Tenant Context

**Attack Vector:** Injecting malicious tenant_id in queries.

**Mitigations:**

1. **Parameterized Queries:** All database queries use prepared statements
2. **ORM Validation:** TypeORM/Prisma sanitizes inputs
3. **Type Checking:** tenant_id must be valid UUID format
4. **RLS Fallback:** Even if SQL injection succeeds, RLS limits damage to current tenant

---

# 4. Authentication & Authorization (RBAC)

_This section details the complete authentication and authorization system, including login flows, JWT token management, role-based access control, and permission enforcement._

## 4.1 Authentication Overview

### Authentication vs Authorization

**Authentication (AuthN):** Verifying WHO the user is

- Login with email/password
- OAuth social login (Google, Microsoft)
- Token validation
- Session management

**Authorization (AuthZ):** Verifying WHAT the user can do

- Role-based permissions
- Resource-level access control
- Feature gating by plan
- Data filtering by tenant/school

### Authentication Flow Types

BrightPath supports multiple authentication flows:

1. **Email/Password (Primary)**

   - Traditional credentials-based login
   - Secure password hashing (bcrypt, 12 rounds)
   - Email verification required

2. **OAuth 2.0 / OIDC (Optional)**

   - Google Workspace (common for schools)
   - Microsoft 365 / Azure AD
   - Apple Sign-In
   - Used for "Sign in with Google" functionality

3. **Magic Link (Passwordless)**

   - Email-based one-time login link
   - Useful for parents who forget passwords frequently
   - Link expires after 15 minutes

4. **SMS OTP (Future)**
   - One-time PIN sent via SMS
   - Useful in Africa where email access is limited
   - Not yet implemented in MVP

---

## 4.2 User Registration & Onboarding

### Registration Flow for School Owner (Tenant Creation)

**Step 1: Initial Signup**

- User visits `brightpath.africa/signup`
- Provides: Email, Full Name, School Name
- Selects: Country, School Level (Primary/Secondary/Both)
- Clicks "Create Account"

**System Actions:**

- Validates email format and uniqueness (globally across all tenants)
- Generates unique `user_id` (UUID)
- Creates `tenant` record with status `pending`
- Creates `user` record with `email_verified = false`
- Sends verification email with 6-digit code

**Step 2: Email Verification**

- User receives email: "Verify your email to continue"
- Email contains 6-digit code (e.g., 123456)
- User enters code in application
- System validates code (expires after 24 hours)
- If valid: `user.email_verified = true`, `tenant.status = email_verified`

**Step 3: Password Creation**

- User creates password meeting requirements:
  - Minimum 8 characters
  - At least 1 uppercase, 1 lowercase, 1 number
  - Optional: 1 special character
- Password hashed with bcrypt (cost factor 12)
- Stored in `user.password_hash` field

**Step 4: School Setup**

- User completes school profile:
  - Address, phone, website
  - Curriculum (KCSE, IGCSE, CBC, etc.)
  - Boarding type, gender, capacity
- System creates `school` record linked to tenant

**Step 5: Plan Selection**

- User selects subscription plan
- Free plan: Activated immediately
- Paid plans: Starts 30-day trial, requires payment method later
- System creates `tenant_subscription` record

**Step 6: Role Assignment**

- System automatically assigns user the "Owner" role for the tenant
- Creates `role_assignment` record:
  - user_id, role_id (owner), tenant_id, school_id, assigned_at

**Step 7: First Login**

- User logs in with email + password
- System generates JWT token
- User redirected to dashboard

### Registration for Staff Members (Invitation-Based)

**Step 1: Invitation by Admin**

- Principal/Admin navigates to "Staff Management"
- Clicks "Invite Staff Member"
- Provides: Email, Full Name, Role (Teacher, Librarian, etc.)
- Assigns to school (if multi-school tenant)
- System validates:
  - Email not already in use within tenant
  - Role is valid for tenant's plan
- Creates `user` record with `status = invited`, random password
- Sends invitation email

**Step 2: Accepting Invitation**

- Staff member receives email: "You've been invited to join [School Name]"
- Email contains invitation link with token
- User clicks link, redirected to onboarding flow
- System validates invitation token (expires in 7 days)

**Step 3: Profile Setup**

- User sets password (if email/password auth)
- Or: User can choose "Sign in with Google" (if OAuth enabled)
- Provides additional profile info
- `user.status = active`

**Step 4: Access Granted**

- User can now log in
- Permissions determined by assigned role

### Registration for Parents

Parents are created when students are added to the system.

**Step 1: Student Admission**

- Admin adds new student to school
- Provides student details + parent/guardian info:
  - Parent name, email, phone, relationship

**Step 2: Parent Account Creation**

- System checks if email already exists in tenant
- If new: Creates `user` record for parent with `status = pending_activation`
- Creates `parent` record
- Links parent to student via `student_parent_relationships`

**Step 3: Account Activation Email**

- Email sent: "Your child has been enrolled at [School Name]"
- Contains activation link
- Parent clicks link, sets password
- `user.status = active`

**Step 4: Multi-Child Support**

- If parent already has account and new child is enrolled
- System automatically links new student to existing parent account
- Parent sees all children in single dashboard

---

## 4.3 Login & Authentication Flows

### Email/Password Login

**Step 1: User Navigates to Login Page**

- URL: `brightpath.africa/login` or `{school-slug}.brightpath.africa/login`
- If accessing via school subdomain, system pre-fills tenant context

**Step 2: User Enters Credentials**

- Email address
- Password
- Optional: "Remember me" checkbox

**Step 3: Backend Validation**

- System queries `users` table for email
- If not found: Error "Invalid email or password" (generic message for security)
- If found: Retrieves `password_hash`
- Compares entered password with hash using bcrypt
- If mismatch: Error "Invalid email or password"
- If match: Proceeds to Step 4

**Step 4: Account Status Validation**

- Checks `user.status`:
  - If `suspended`: Error "Your account has been suspended. Contact administrator."
  - If `pending_activation`: Error "Please activate your account via email."
  - If `invited`: Error "Please accept your invitation first."
  - If `active`: Proceed

**Step 5: Tenant Status Validation**

- Retrieves user's tenant
- Checks `tenant.status`:
  - If `suspended`: Error "Your school's subscription is suspended. Please contact billing."
  - If `canceled`: Error "Your school's account has been canceled."
  - If `active` or `trial`: Proceed

**Step 6: Multi-Tenancy Check**

- If user belongs to MULTIPLE tenants (rare, only for network staff)
- Display tenant selection screen
- User selects which school to access
- For most users (single tenant), skip this step

**Step 7: JWT Token Generation**

- System generates JWT token containing:
  - `user_id`: UUID
  - `email`: string
  - `tenant_id`: UUID
  - `roles`: Array of role IDs user has
  - `iat`: Issued at timestamp
  - `exp`: Expiration timestamp (default: 24 hours)
- Token signed with secret key (HS256 algorithm)

**Step 8: Session Creation (Optional)**

- If "Remember me" checked:
  - Create refresh token (long-lived, 30 days)
  - Stored in `refresh_tokens` table
  - Sent as HTTP-only cookie
- If not checked:
  - Access token only (24 hours)

**Step 9: Redirect to Dashboard**

- Return JWT token to frontend
- Frontend stores in memory (React state) or sessionStorage
- User redirected to appropriate dashboard based on role:
  - Admin/Owner → Admin Dashboard
  - Teacher → Teacher Dashboard
  - Parent → Parent Dashboard
  - Student → Student Portal

**Step 10: Audit Logging**

- Log successful login to `audit_logs`:
  - user_id, action: 'login', ip_address, user_agent, timestamp

### OAuth Login (Google/Microsoft)

**Step 1: User Clicks "Sign in with Google"**

- Frontend initiates OAuth flow
- Redirects to Google's authorization URL
- Includes: client_id, redirect_uri, scope (email, profile)

**Step 2: User Authorizes on Google**

- Google presents consent screen
- User approves access
- Google redirects back to BrightPath with authorization code

**Step 3: Backend Exchanges Code for Tokens**

- BrightPath backend receives authorization code
- Exchanges code for access token and ID token from Google
- Validates ID token signature using Google's public keys

**Step 4: User Matching**

- Extracts email from Google ID token
- Queries `users` table for matching email
- **Scenario A: Email exists**
  - Links Google account to existing user
  - Stores Google `sub` (subject ID) in `user.oauth_provider_id`
  - Proceeds to login (same as Step 5 in email/password flow)
- **Scenario B: Email doesn't exist**
  - If this is signup flow: Create new user account
  - If this is login flow: Error "No account found. Please sign up first."

**Step 5: JWT Token Generation**

- Same as email/password flow Step 7
- User authenticated via OAuth, no password needed

### Magic Link Login (Passwordless)

**Step 1: User Requests Magic Link**

- User enters email on login page
- Clicks "Send Magic Link"

**Step 2: System Generates Link**

- Validates email exists in system
- Generates random token (32 bytes, base64-encoded)
- Stores in Redis with TTL 15 minutes:
  - Key: `magic_link:{token}`
  - Value: `{user_id, tenant_id, email, created_at}`
- Sends email with link: `brightpath.africa/auth/magic?token={token}`

**Step 3: User Clicks Link**

- User clicks link in email
- Frontend extracts token from URL query parameter
- Sends token to backend for validation

**Step 4: Backend Validates Token**

- Retrieves token from Redis
- If not found or expired: Error "Link expired. Request a new one."
- If valid: Extract user_id
- Delete token from Redis (one-time use)

**Step 5: JWT Token Generation**

- Same as email/password flow Step 7
- User logged in without password

---

## 4.4 JWT Token Management

### Token Structure

**Access Token (Short-lived, 24 hours):**

Payload contains:

```
{
  "user_id": "uuid-here",
  "email": "john.doe@example.com",
  "tenant_id": "tenant-uuid",
  "roles": ["teacher", "class_teacher"],
  "iat": 1699000000,
  "exp": 1699086400
}
```

**Refresh Token (Long-lived, 30 days):**

Payload contains:

```
{
  "user_id": "uuid-here",
  "tenant_id": "tenant-uuid",
  "token_family": "random-uuid",
  "iat": 1699000000,
  "exp": 1701592000
}
```

### Token Storage

**Frontend Storage Options:**

1. **Memory (React State) - Most Secure**

   - Access token stored in React Context/Redux
   - Lost on page refresh
   - Requires refresh token to get new access token
   - **Pros:** Immune to XSS if state is not persisted
   - **Cons:** User must re-auth on every page refresh (or use refresh token)

2. **SessionStorage - Moderate Security**

   - Access token in sessionStorage
   - Cleared when browser tab closed
   - **Pros:** Survives page refresh
   - **Cons:** Vulnerable to XSS attacks

3. **LocalStorage - Least Secure (NOT RECOMMENDED)**
   - Access token persists across sessions
   - **Pros:** User stays logged in indefinitely
   - **Cons:** Highly vulnerable to XSS, persists even after browser close

**Recommended Approach:**

- Access token in memory/sessionStorage
- Refresh token in HTTP-only cookie (not accessible to JavaScript)

### Token Refresh Flow

**When Access Token Expires:**

**Step 1: Frontend Detects Expiration**

- API request returns 401 Unauthorized
- Or: Frontend proactively checks `exp` before making request

**Step 2: Frontend Sends Refresh Token**

- Makes request to `/auth/refresh` endpoint
- Refresh token sent in HTTP-only cookie

**Step 3: Backend Validates Refresh Token**

- Extracts token from cookie
- Verifies signature
- Checks `exp` not expired
- Queries `refresh_tokens` table to confirm token not revoked

**Step 4: Token Rotation (Security Best Practice)**

- Backend issues NEW access token
- Backend issues NEW refresh token
- Old refresh token is revoked (deleted from `refresh_tokens` table)
- Returns new token pair to frontend

**Step 5: Frontend Updates Tokens**

- Stores new access token
- Continues with original API request

### Token Revocation

**Scenarios Requiring Token Revocation:**

1. **User Logout**

   - User clicks "Logout"
   - Frontend calls `/auth/logout` endpoint
   - Backend deletes refresh token from `refresh_tokens` table
   - Access token cannot be revoked (stateless), but will expire in 24 hours

2. **Password Change**

   - User changes password
   - Backend revokes ALL refresh tokens for that user
   - User must re-login on all devices

3. **Security Breach**

   - Admin suspects account compromise
   - Admin clicks "Force Logout All Devices"
   - Backend revokes all tokens for user

4. **Account Suspension**
   - Tenant suspended or user account disabled
   - Backend revokes all tokens
   - Middleware checks user/tenant status on each request

### Token Blacklisting (Optional, for High Security)

For immediate access token revocation (instead of waiting 24 hours), use Redis blacklist:

**On Logout/Security Event:**

- Add access token's `jti` (JWT ID) to Redis blacklist
- Key: `blacklist:{jti}`
- TTL: Time until token's natural expiration

**On Every Request:**

- Middleware checks if token's `jti` is in blacklist
- If yes: Reject request with 401 Unauthorized

**Trade-off:**

- Adds Redis lookup to every request (performance cost)
- Provides instant token revocation

---

## 4.5 Role-Based Access Control (RBAC)

### Role Hierarchy

BrightPath uses a hierarchical role system with permission inheritance:

**Platform Level (Tier 100):**

- **Platform Admin:** Full system access across all tenants
- **Vendor:** Read-only access for support/debugging

**Organization Level (Tier 80):**

- **Owner:** Full control over tenant, billing, all schools in network

**School Level (Tier 50-60):**

- **Principal:** Full control over single school
- **Deputy Principal:** Similar to Principal but may have restrictions

**Department Level (Tier 40-50):**

- **Head of Department (HOD):** Manages department, verifies grades
- **Exam Officer:** Manages assessments, grade entry, report cards
- **Bursar:** Financial operations
- **Librarian:** Library management
- **School Nurse:** Health services
- **Sports Coordinator:** Sports & co-curricular
- **ICT Coordinator:** System configuration
- **Guidance Counselor:** Student welfare

**Teacher Level (Tier 30-40):**

- **Class Teacher:** Homeroom responsibilities + subject teaching
- **Teacher:** Subject teaching only

**Parent Level (Tier 20):**

- **Parent/Guardian:** View own children, pay fees, communicate

**Student Level (Tier 10):**

- **Student:** View own data, submit assignments

### Permission Model

Permissions follow the format: `{resource}.{action}`

**Examples:**

- `students.view`: Can view student list
- `students.create`: Can add new students
- `students.edit`: Can modify student records
- `students.delete`: Can delete students
- `grades.enter`: Can enter grades
- `grades.verify`: Can verify/approve grades
- `fees.pay`: Can make payments
- `reports.view`: Can view reports
- `attendance.mark`: Can mark attendance

**Wildcards:**

- `students.*`: All student permissions
- `*`: All permissions (Platform Admin only)

### Role-Permission Assignment

**Predefined Roles:**

The `roles` table contains system-defined roles that cannot be deleted:

**Principal Role Capabilities:**

```
[
  "school.*",              // Full school access
  "students.*",
  "staff.view",
  "staff.create",
  "staff.edit",
  "attendance.*",
  "grades.*",
  "fees.*",
  "reports.*",
  "communications.*",
  "settings.edit"
]
```

**Teacher Role Capabilities:**

```
[
  "students.view",         // View students in assigned classes
  "attendance.mark",       // Mark attendance for assigned classes
  "grades.enter",          // Enter grades for assigned subjects
  "assignments.create",
  "assignments.edit",
  "messages.send",         // Send messages to parents
  "own.view",              // View own profile
  "own.edit"               // Edit own profile
]
```

**Parent Role Capabilities:**

```
[
  "children.view",         // View own children only
  "grades.view",          // View children's grades
  "attendance.view",      // View children's attendance
  "fees.view",            // View invoices
  "fees.pay",             // Make payments
  "messages.send",        // Message teachers
  "reports.view"          // View children's report cards
]
```

**Custom Roles (Pro+ Plan):**

Admins can create custom roles with specific capability combinations:

- Role name: "Assistant Teacher"
- Capabilities: Select from available permissions
- Scope: School or Department level

### Role Assignment Process

**Assigning Role to User:**

**Step 1: Admin Selection**

- Admin navigates to user profile
- Clicks "Assign Role"

**Step 2: Role & Scope Selection**

- Selects role from dropdown (filtered by user type)
- For school-scoped roles: Selects school (for network tenants)
- For department-scoped roles: Select department
- For class-scoped roles: Selects classes

**Step 3: Validation**

- System checks:
  - Admin has permission to assign this role
  - Role is available in tenant's plan
  - User doesn't already have this role in same scope
  - Maximum role limit not exceeded (e.g., only 1 Principal per school)

**Step 4: Record Creation**

- Creates `role_assignment` record:
  - user_id, role_id, tenant_id
  - school_id (if school-scoped)
  - department_id (if department-scoped)
  - scope_metadata: JSON with additional scope info (e.g., class IDs for teacher)
  - assigned_by, assigned_at

**Step 5: Notification**

- User receives email: "You've been assigned the role of [Role] at [School]"
- User's permissions updated immediately (cached in Redis)

### Multi-Role Support

Users can have MULTIPLE roles simultaneously:

**Example: Principal who also teaches:**

- Role 1: Principal (school-wide scope)
- Role 2: Teacher (specific classes)

**Permission Resolution:**

- User has UNION of all permissions from all roles
- When checking permission: "Does user have capability X?"
- System checks ALL user's role assignments
- If ANY role grants the capability → Allowed

**Scope Resolution:**

- More specific scope takes precedence
- Example: User has "Teacher" role for Class 1A and "HOD" role for Math Department
- When accessing Class 1A students: Uses "Teacher" permissions
- When accessing all Math teachers: Uses "HOD" permissions

---

## 4.6 Permission Checking & Enforcement

### Backend Permission Checks

**Request-Level Authorization:**

Every API endpoint enforces permission checks before executing logic.

**Middleware Flow:**

1. **Authentication Middleware**

   - Validates JWT token
   - Extracts user_id, tenant_id

2. **Tenant Context Middleware**

   - Sets tenant context
   - Validates tenant is active

3. **Permission Middleware (Decorator-Based)**
   - Checks if user has required capability
   - Example: Endpoint requires `students.create`
   - Middleware queries user's role assignments
   - Aggregates capabilities from all roles
   - If `students.create` present → Allow
   - If not → HTTP 403 Forbidden

**Capability Checking Logic:**

```
Function: checkPermission(user, requiredCapability, resource)
1. Retrieve all role_assignments for user in current tenant
2. For each role_assignment:
   - Get role's capabilities array
   - Check if requiredCapability matches:
     - Exact match: "students.create" === "students.create"
     - Wildcard match: "students.*" matches "students.create"
     - Super wildcard: "*" matches anything
3. If scope matters (e.g., accessing specific student):
   - Verify resource belongs to user's scope
   - Example: Teacher can only mark attendance for assigned classes
4. Return true if any role grants permission, false otherwise
```

### Resource-Level Authorization

Beyond role capabilities, check if user can access SPECIFIC resource.

**Example: Viewing Student Profile**

**Capability Check:** Does user have `students.view`?

- Principal: Yes (has `students.*`)
- Teacher: Yes (if student in assigned class)
- Parent: Yes (if student is their child)
- Other parent: No

**Resource-Level Check:** Can THIS user view THIS specific student?

```
Function: canViewStudent(user, student_id)
1. Check capability: students.view (fast check)
2. Get student record
3. Verify student.school_id in user's accessible schools
4. If user is Teacher:
   - Query: Is student enrolled in any class taught by user?
   - If yes → Allow
5. If user is Parent:
   - Query: student_parent_relationships for user_id
   - If student_id in results → Allow
6. If user is Principal/Admin:
   - Check student.school_id matches user's school
   - Allow
7. Else: Deny
```

This ensures:

- Teachers only see students they teach
- Parents only see their own children
- Admins see all students in their school

### Data Filtering (Implicit Authorization)

Instead of checking each record, filter queries to return only authorized data.

**Example: List All Students Endpoint**

Naive approach:

```
1. Fetch all students in school
2. For each student:
   - Check if user can view
   - Filter out unauthorized students
3. Return filtered list
```

Problems: Inefficient, reveals student count via pagination

**Optimized approach with Query Scoping:**

```
1. Determine user's scope:
   - If Principal: school_id IN user's schools
   - If Teacher: student_id IN (students enrolled in user's classes)
   - If Parent: student_id IN (user's children)
2. Build database query with scope filter built-in
3. Execute query → Already filtered
4. Return results
```

Benefits:

- Single database query
- No loop through results
- User can't infer existence of unauthorized data

---

## 4.7 Password Management

### Password Requirements

**Complexity Rules:**

- Minimum length: 8 characters
- Maximum length: 128 characters (bcrypt limit)
- Must contain:
  - At least 1 uppercase letter (A-Z)
  - At least 1 lowercase letter (a-z)
  - At least 1 number (0-9)
- Optional:
  - Special characters (!@#$%^&\*) recommended but not required

**Forbidden Passwords:**

- Common passwords list (top 10,000 weak passwords blocked)
- Email address or parts of email
- School name
- User's name

### Password Hashing

**Algorithm:** bcrypt with cost factor 12

**Hashing Process:**

1. User submits password during registration/change
2. Backend generates salt (automatic in bcrypt)
3. Hashes password with salt and cost factor 12
4. Stores hash in `users.password_hash`
5. Password in plain text NEVER stored or logged

**Verification Process:**

1. User submits password during login
2. Backend fetches stored hash from database
3. Runs bcrypt compare function
4. Returns true/false (constant-time comparison to prevent timing attacks)

### Password Reset Flow

**Step 1: User Requests Reset**

- User clicks "Forgot Password" on login page
- Enters email address
- Clicks "Send Reset Link"

**Step 2: System Generates Reset Token**

- Validates email exists in database
- Generates random token (32 bytes, cryptographically secure)
- Stores in `password_reset_tokens` table:
  - user_id, token (hashed), created_at, expires_at (1 hour)
- Sends email with reset link: `brightpath.africa/reset-password?token={token}`

**Step 3: User Clicks Reset Link**

- User receives email (check spam folder reminder in email)
- Clicks link
- Redirected to password reset form

**Step 4: User Enters New Password**

- Form validates token is not expired (< 1 hour old)
- If valid: Shows password input fields
- User enters new password (must meet complexity requirements)
- Confirms password (must match)
- Clicks "Reset Password"

**Step 5: Backend Processes Reset**

- Validates token again (server-side)
- Validates new password meets requirements
- Hashes new password with bcrypt
- Updates `users.password_hash`
- Deletes used token from `password_reset_tokens` (one-time use)
- Revokes all existing refresh tokens (force logout all devices)
- Sends confirmation email: "Your password was reset"

**Step 6: User Logs In**

- User redirected to login page
- Logs in with new password

**Security Measures:**

- Token valid for only 1 hour
- Token is one-time use (deleted after reset)
- Reset confirmation email sent (alerts user if unauthorized reset)
- Rate limiting: Max 3 reset requests per hour per email

---

## 4.8 Two-Factor Authentication (2FA) - Optional

### 2FA Methods Supported

**1. TOTP (Time-Based One-Time Password) - Authenticator Apps**

- Google Authenticator, Authy, Microsoft Authenticator
- 6-digit code regenerates every 30 seconds
- Works offline

**2. SMS OTP - African Context**

- One-time code sent via SMS
- Important for African users with limited smartphone access
- 6-digit code, valid for 10 minutes

**3. Email OTP - Fallback**

- Code sent to verified email
- Useful if phone is lost

### 2FA Enrollment Flow

**Step 1: User Enables 2FA**

- User navigates to "Security Settings"
- Clicks "Enable Two-Factor Authentication"
- Selects method: TOTP or SMS

**Step 2: TOTP Setup** (if chosen)

- Backend generates secret key (base32-encoded, 32 characters)
- Stores in `users.totp_secret` (encrypted at rest)
- Generates QR code containing:
  - `otpauth://totp/BrightPath:[email]?secret=[secret]&issuer=BrightPath`
- User scans QR code with authenticator app
- App shows 6-digit code

**Step 3: Verification**

- User enters 6-digit code from app
- Backend verifies code against secret using TOTP algorithm
- If valid: `users.two_factor_enabled = true`
- Backend generates 10 backup codes (for recovery if phone lost)
- User shown backup codes, must save securely

**Step 4: SMS Setup** (if chosen)

- User confirms phone number
- System sends test SMS with 6-digit code
- User enters code to verify
- If valid: `users.two_factor_method = 'sms'`, `users.two_factor_enabled = true`

### 2FA Login Flow

**Modified Login Steps:**

After password verification succeeds:

**Step 1: System Detects 2FA Enabled**

- Checks `users.two_factor_enabled = true`

**Step 2: Challenge User for 2FA Code**

- If TOTP: Prompt "Enter code from your authenticator app"
- If SMS: Send SMS with code, prompt "Enter code sent to \*\*\*1234"

**Step 3: User Enters Code**

- For TOTP: 6-digit code from app
- For SMS: 6-digit code from text message

**Step 4: Backend Validates Code**

- For TOTP: Verifies code against stored secret
- For SMS: Compares with stored temporary code
- Allows 30-second window for TOTP (accounts for clock skew)

**Step 5: If Valid**

- Proceed with JWT token generation
- User logged in

**Step 6: If Invalid**

- Error: "Invalid code"
- Allow 3 attempts before temp lockout (15 minutes)
- After 3 failed attempts: User must request new code or use backup code

### Recovery with Backup Codes

If user loses phone/authenticator:

- Click "I don't have access to my authenticator" during login
- Prompted to enter one of 10 backup codes
- Backend validates code
- If valid: User logged in, backup code marked as used
- User should re-enable 2FA with new device and get new backup codes

---

## 4.9 Session Management

### Session Types

**1. Standard Session (24 hours)**

- Access token expires in 24 hours
- User must log in again after expiration
- Default for most users

**2. Extended Session ("Remember Me" - 30 days)**

- User checks "Remember me" during login
- Refresh token issued with 30-day expiration
- Access token still expires in 24 hours, but auto-refreshes silently
- User stays logged in for 30 days unless they explicitly logout

**3. Persistent Session (Enterprise - 90 days)**

- Available for Enterprise plan tenants
- Longer session duration for staff stability
- Configurable by admin

### Concurrent Session Limits

To prevent account sharing abuse:

**Default Limits by Plan:**

- Free: 2 concurrent sessions
- Basic: 3 concurrent sessions
- Pro: 5 concurrent sessions
- Enterprise: Unlimited

**Enforcement:**

- Backend tracks active refresh tokens per user
- On new login, if limit exceeded:
  - Option A: Deny new login, show "Maximum sessions reached. Logout from another device."
  - Option B: Revoke oldest session, allow new login (configurable)

### Session Termination

**User-Initiated Logout:**

- User clicks "Logout"
- Frontend calls `/auth/logout` endpoint
- Backend deletes refresh token
- User redirected to login page

**Logout All Devices:**

- User navigates to "Security Settings"
- Sees list of active sessions with:
  - Device type (Mobile Safari, Chrome on Windows, etc.)
  - IP address
  - Last active time
- User clicks "Logout All Devices"
- Backend revokes all refresh tokens for user
- User must re-login on current device

**Forced Logout (Admin Action):**

- Admin suspects compromised account
- Admin opens user profile, clicks "Force Logout"
- All sessions terminated immediately

**Automatic Session Expiration:**

- Idle timeout (optional, Enterprise feature):
  - If no activity for 2 hours, session expires
  - User must re-authenticate
  - Implemented via refresh token TTL

---

## 4.10 Security Best Practices

### Account Lockout Policy

**Failed Login Attempts:**

- After 5 failed password attempts within 15 minutes:
  - Account temporarily locked for 15 minutes
  - User shown: "Too many failed attempts. Try again in 15 minutes."
  - Option to reset password instead

**Lockout Storage:**

- Track failed attempts in Redis:
  - Key: `login_attempts:{email}`
  - Value: Count
  - TTL: 15 minutes
- On successful login: Clear counter

### Rate Limiting

**Login Endpoint:**

- Limit: 10 requests per minute per IP address
- Prevents brute force attacks

**Password Reset:**

- Limit: 3 requests per hour per email
- Prevents spam/harassment

**API Endpoints:**

- General rate limit: 100 requests per minute per user
- Prevents abuse and ensures fair usage

### Audit Logging for Auth Events

All authentication events logged to `audit_logs`:

**Login Success:**

- user_id, action: 'login', ip_address, user_agent, timestamp

**Login Failure:**

- email (no user_id since failed), action: 'login_failed', reason: 'invalid_password', ip_address

**Password Reset:**

- user_id, action: 'password_reset_requested' and 'password_reset_completed'

**2FA Enabled/Disabled:**

- user_id, action: '2fa_enabled' or '2fa_disabled'

**Role Assignment:**

- user_id, action: 'role_assigned', metadata: {role, assigned_by}, timestamp

**Logs Retention:** 2 years minimum (compliance requirement)

### Secure Headers

**Response Headers for Security:**

- `Strict-Transport-Security`: Force HTTPS
- `X-Content-Type-Options: nosniff`: Prevent MIME sniffing
- `X-Frame-Options: DENY`: Prevent clickjacking
- `Content-Security-Policy`: Restrict resource loading
- `X-XSS-Protection: 1; mode=block`: Enable XSS protection

### Password Policy Enforcement

**Password Expiration (Optional, Enterprise):**

- Force password change every 90 days
- Admin can configure expiration policy
- User prompted on login: "Your password expires in 7 days. Please change it."

**Password History:**

- Prevent reusing last 5 passwords
- Stored as array of hashes in `users.password_history`

**Compromised Password Detection:**

- Check password against Have I Been Pwned API
- Warn user if password appears in known breaches
- Recommend password change

---

# 5. Complete Department Coverage

_This section covers ALL functional departments in African schools that were missing from the source of truth._

## 5.1 Department Overview

African schools have these functional departments beyond core academics:

| Department             | Key Role(s)           | Primary Responsibilities                 | Plan Level |
| ---------------------- | --------------------- | ---------------------------------------- | ---------- |
| Sports & Co-Curricular | Sports Coordinator    | Teams, events, achievements              | Basic+     |
| Guidance & Counseling  | Guidance Counselor    | Student welfare, counseling sessions     | Basic+     |
| Health Services        | School Nurse          | Health records, sick bay, screenings     | Pro+       |
| Library                | Librarian             | Cataloging, borrowing, digital resources | All        |
| ICT                    | ICT Coordinator       | System config, integrations              | Pro+       |
| Transport              | Transport Coordinator | Routes, vehicles, student assignments    | Pro+       |
| Security & Facilities  | Security Officer      | Visitor logs, maintenance requests       | Enterprise |
| Boarding/Hostel        | Matron/Warden         | Dormitory assignments, roll call         | Pro+       |

---

## 5.2 Sports & Co-Curricular Activities

### Role: Sports Coordinator / Games Master

**Capabilities:** `sports.*`, `students.view`, `events.create`

### Data Structures

```typescript
// TypeScript interfaces for reference
interface SportsActivity {
  id: uuid;
  schoolId: uuid;
  name: string; // 'Football', 'Athletics', 'Drama Club'
  type: "sport" | "club" | "society";
  category: "team_sport" | "individual" | "academic" | "arts";
  coachUserId?: uuid; // Internal staff
  externalCoachName?: string;
  schedule: {
    days: string[]; // ['Monday', 'Thursday']
    time: string; // '15:00-17:00'
    venue: string;
  };
  capacity: number;
  isActive: boolean;
}

interface TeamMember {
  activityId: uuid;
  studentId: uuid;
  position: string; // 'Captain', 'Vice Captain', 'Member'
  jerseyNumber?: number;
  status: "active" | "inactive" | "benched" | "injured";
}

interface SportsEvent {
  id: uuid;
  name: string;
  type: "inter_house" | "inter_school" | "tournament";
  eventDate: Date;
  venue: string;
  opponentSchool?: string;
  result?: "won" | "lost" | "draw";
  score?: string; // '3-2', '1st Place'
}

interface Achievement {
  studentId: uuid;
  type: "sports" | "academic" | "leadership" | "arts";
  title: string;
  award: string; // 'Gold Medal', 'Best Player'
  level: "school" | "district" | "regional" | "national" | "international";
  dateAchieved: Date;
  certificateUrl?: string;
}
```

### UI Screens

**Dashboard:**

- Upcoming events (next 7 days)
- Active teams count with member totals
- Recent achievements
- Equipment requests (if enabled)

**Teams & Clubs List:**

- Grid/list of all activities
- Filters: type (sport/club), status (active/inactive)
- Each card shows: name, coach, member count, next practice
- Actions: View details, Add members, Schedule practice

**Event Management:**

- Calendar view of all events
- Create event form:
  - Event type, activity, opponent, date, venue
  - Participant selection from team members
- Post-event: enter score, mark MVP, upload photos (gallery feature)

**Achievements Log:**

- Searchable table: student, achievement type, title, date, level
- Add achievement form with certificate upload
- Visible on student profiles

### Workflows

1. **Creating a team:**

   - Navigate to Sports → Teams → "Create Team"
   - Fill: name, type, coach, schedule, capacity
   - Auto-notify eligible students (filter by class/gender if needed)

2. **Adding students to team:**

   - Open team → "Add Members"
   - Search/filter students
   - Multi-select → assign positions
   - Notify parents of participation

3. **Logging an event result:**

   - Navigate to Events → select event
   - Enter score, result, notes
   - Mark participants, highlight MVPs
   - Optional: auto-post announcement to school feed

4. **Recording achievement:**
   - From student profile OR achievements page
   - Select student, type, fill details
   - Upload certificate (PDF/image)
   - Achievement badge appears on student profile

---

## 5.3 Guidance & Counseling

### Role: Guidance Counselor / Welfare Officer

**Capabilities:** `counseling.*`, `students.view`, `student.notes.confidential`

### Data Structures

```typescript
interface CounselingSession {
  id: uuid;
  studentId: uuid;
  counselorId: uuid;
  sessionDate: Date;
  sessionType: "individual" | "group" | "parent_student" | "crisis";
  topic: string; // 'Academic stress', 'Behavioral', 'Career'
  notes: string; // Encrypted at rest
  followUpRequired: boolean;
  followUpDate?: Date;
  privacyLevel: "confidential" | "restricted" | "normal";
}

interface WelfareNote {
  studentId: uuid;
  createdBy: uuid; // Teacher, counselor, principal
  noteType: "behavioral" | "welfare" | "discipline" | "commendation";
  title: string;
  description: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  isConfidential: boolean;
  parentNotified: boolean;
  actionTaken?: string;
}

interface StudentReferral {
  studentId: uuid;
  referredBy: uuid; // Teacher
  referredTo: uuid; // Counselor
  reason: string;
  urgency: "low" | "medium" | "high" | "urgent";
  status: "pending" | "in_progress" | "resolved" | "external_referral";
}
```

### Privacy & Access Control

- **Counseling notes:** visible ONLY to counselor + principal (encrypted)
- **Welfare notes marked confidential:** same as above
- **General welfare notes:** visible to class teacher, HOD, principal
- **Referrals:** visible to referrer, assignee, principal

### UI Screens

**Dashboard:**

- Pending referrals (sorted by urgency)
- Today's sessions
- Students needing follow-up
- At-risk students widget (AI-flagged or manual)

**Students Overview:**

- All students with filter/search
- Visual flags: at-risk icon, recent referral badge
- Click student → full welfare view

**Session Management:**

- Calendar with scheduled/completed sessions
- Create session: select student, type, date → log notes
- Mark follow-up checkbox → auto-reminder

**Referrals Inbox:**

- List of teacher referrals with urgency badges
- Triage: acknowledge → schedule session → resolve
- Update status as progress

**Welfare Notes:**

- Timeline of all notes for a student (filtered by privacy)
- Add note form: type, severity, description
- Option to notify parent via SMS/email

### Workflows

1. **Teacher refers a student:**

   - Teacher navigates to student profile → "Refer to Counselor"
   - Fill reason, urgency → submit
   - Counselor gets notification → reviews → schedules session

2. **Conduct counseling session:**

   - Counselor opens session calendar → create/select session
   - During session: log encrypted notes
   - Mark follow-up if needed → set date
   - Close session

3. **Flagging at-risk student:**

   - Manual: counselor/principal adds "At Risk" tag on student profile
   - AI/System: auto-flag based on:
     - Attendance <70% + grade drop >15%
     - Multiple behavioral notes in 30 days
     - Repeated sick bay visits
   - At-risk students shown on counselor + principal dashboards

4. **Behavioral incident:**
   - Class teacher logs welfare note (type: behavioral)
   - If serious: select "Refer to counselor" checkbox
   - If parent should be notified: check box → auto-send SMS/email template

---

## 5.4 Health Services

### Role: School Nurse / Matron

**Capabilities:** `health.*`, `students.view_health`, `sick_bay.manage`

### Data Structures

```typescript
interface StudentHealthRecord {
  studentId: uuid;
  bloodGroup?: string;
  genotype?: string; // Critical in Africa for sickle cell awareness
  knownAllergies: string[];
  chronicConditions: string[];
  currentMedications: {
    name: string;
    dosage: string;
    reason: string;
  }[];
  immunizationRecords: {
    vaccine: string;
    date: Date;
    nextDue?: Date;
  }[];
  emergencyContact: {
    person: string;
    phone: string;
    relationship: string;
  };
  insuranceProvider?: string;
  policyNumber?: string;
}

interface SickBayVisit {
  studentId: uuid;
  visitDate: Date;
  symptoms: string;
  temperature?: number;
  diagnosis: string;
  treatmentGiven: string;
  medicationAdministered?: string;
  attendedBy: uuid; // Nurse
  parentNotified: boolean;
  sentHome: boolean;
  followUpRequired: boolean;
}

interface HealthScreening {
  schoolId: uuid;
  screeningType: "dental" | "vision" | "bmi" | "general";
  screeningDate: Date;
  conductedBy: string; // External provider
  results: {
    studentId: uuid;
    result: string;
    recommendations: string;
    referralNeeded: boolean;
  }[];
}
```

### UI Screens

**Dashboard:**

- Today's sick bay visits
- Students with active conditions needing monitoring
- Upcoming follow-ups
- Vaccination compliance rate (Pro+ feature)

**Student Health Records:**

- Search student → view/edit health profile
- Tabs: Basic Health, Allergies, Medications, Immunizations, Emergency Contacts
- Upload medical documents (doctor's notes, vaccination cards)

**Sick Bay Log:**

- Register visit button → quick form:
  - Student (search/scan ID)
  - Symptoms (checkboxes + free text)
  - Temperature reading
  - Diagnosis & treatment
  - Checkboxes: Notify parent? Send home?
- History view: timeline of all visits per student

**Health Screenings:**

- Schedule screening event (date, type, provider)
- Batch record results (CSV upload or individual entry)
- Auto-generate parent notifications for those needing referrals
- Export screening reports

**Reports:**

- Common ailments chart (identify outbreaks)
- Vaccination compliance by class
- Students with chronic conditions (filtered list)

### Workflows

1. **Student visits sick bay:**

   - Nurse opens sick bay log → "New Visit"
   - Search student → auto-loads health record (allergies visible)
   - Enter symptoms, temperature, diagnosis, treatment
   - If serious: check "Send home" + "Notify parent" → auto-SMS sent
   - Save → visit logged

2. **Mass health screening:**

   - Nurse schedules screening event → sets date, type
   - On screening day: batch record results
   - For students needing referrals: system flags
   - Nurse clicks "Notify All Parents" → automated messages sent with recommendations

3. **Managing chronic condition:**
   - Student with asthma enrolled → nurse adds to health record
   - Record includes: condition, triggers,emergency medication (inhaler location)
   - Teachers can see high-level flag "Has medical condition - see nurse" (no details)
   - Emergency protocols visible to nurse + principal only

---

## 5.5 Library & Resource Center

_Already detailed in source of truth, enhanced here with technical specifics_

### Database Schema

```sql
CREATE TABLE library_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    type VARCHAR(50) CHECK (type IN ('book', 'textbook', 'journal', 'digital', 'equipment')),
    title VARCHAR(500) NOT NULL,
    author VARCHAR(255),
    isbn VARCHAR(20),
    subjects VARCHAR(100)[], -- Array for multi-subject tagging
    classes_applicable VARCHAR(50)[], -- ['Form 1', 'Form 2']
    quantity_total INT NOT NULL DEFAULT 1,
    quantity_available INT NOT NULL DEFAULT 1,
    digital_file_url TEXT, -- S3/R2 URL for eBooks/PDFs
    cover_image_url TEXT,
    condition VARCHAR(50),
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'lost', 'damaged', 'withdrawn')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE library_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES library_items(id),
    student_id UUID REFERENCES students(id),
    staff_id UUID REFERENCES users(id),
    transaction_type VARCHAR(50) CHECK (transaction_type IN ('borrow', 'return', 'renew', 'reserve')),
    borrowed_at TIMESTAMPTZ DEFAULT NOW(),
    due_date DATE NOT NULL,
    returned_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'returned', 'overdue', 'lost'))
);

CREATE TABLE library_fines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES library_transactions(id),
    student_id UUID NOT NULL REFERENCES students(id),
    fine_type VARCHAR(50) CHECK (fine_type IN ('overdue', 'damage', 'lost')),
    amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'waived')),
    waived_reason TEXT
);
```

### Digital Library Features

- **File storage:** PDFs, ePub stored in S3 with signed URLs (expiry: 1 hour)
- **Access control:**
  - Students see only items for their class level
  - Teachers see all curriculum resources
- **Offline access:** Students can download PDFs (watermarked with school + student info)
- **Analytics:** Track popular items, usage by subject/class

### Workflows

1. **Borrowing a book:**

   - Student presents ID card (barcode/QR scan or manual search)
   - Librarian scans book barcode → system checks availability
   - Set due date (default: 14 days from school settings)
   - Confirm → quantity_available decrements
   - Optional: print receipt

2. **Returning a book:**

   - Scan book + student
   - If overdue: calculate fine (e.g., KES 5/day)
   - If damaged: add damage fine
   - Mark as returned → quantity_available increments
   - If fine: show balance, option to pay now or link to fee invoice

3. **Digital library access:**
   - Student logs in → Library tab
   - Filter by subject, class, type
   - Click eBook → preview + "Download PDF" button
   - System generates signed URL → download starts (watermarked)

---

## 5.6 ICT & Technology Coordination

### Role: ICT Coordinator / Admin

**Capabilities:** `school.settings`, `ict.*`, `integrations.configure`, `system.monitor`

### Responsibilities

1. Configure school integrations (M-Pesa, SMS, email)
2. Monitor system usage vs quotas
3. Train staff on platform use
4. Troubleshoot issues
5. Request upgrades/downgrades
6. Manage user accounts (assist principal)

### Data Structures

```typescript
interface SystemConfiguration {
  schoolId: uuid;
  configKey: string; // 'sms_provider', 'payment_gateway_mpesa'
  configValue: Record<string, any>; // Encrypted credentials
  isActive: boolean;
  lastTestedAt?: Date;
  testStatus: "success" | "failed" | "not_tested";
}

interface IntegrationLog {
  schoolId: uuid;
  integrationType: string; // 'mpesa', 'sms', 'email'
  action: string; // 'payment_initiated', 'sms_sent'
  status: "success" | "failed";
  errorMessage?: string;
  createdAt: Date;
}

interface UsageMetric {
  tenantId: uuid;
  metricType: "sms_sent" | "storage_used_mb" | "active_users";
  metricValue: number;
  periodStart: Date;
  periodEnd: Date;
}
```

### UI Screens

**Dashboard:**

- System health indicators (all green/red status)
- Active integrations status
- Quota usage bars (SMS, storage, users vs plan limits)
- Recent errors/alerts

**Integration Settings:**

- Cards for each integration type:
  - M-Pesa, Airtel Money, MTN, Stripe
  - SMS (Africa's Talking, Twilio)
  - Email (SendGrid, SES)
  - WhatsApp Business API
- Each card: status badge, "Configure" button
- Configuration wizards with step-by-step forms, test connection buttons

**Usage & Quotas:**

- Graphs: SMS usage over time, storage trends
- Current vs limit indicators
- Warnings when approaching limits (e.g., 90% of SMS quota)
- "Request Upgrade" button → notify owner/principal

**Integration Logs:**

- Filterable table: date, type, action, status
- Error messages expandable
- Export for debugging

### Workflows

1. **Configure M-Pesa:**

   - Navigate to Finance → Integrations → M-Pesa card → Configure
   - Wizard steps:
     - Choose environment: Sandbox / Production
     - Enter: Consumer Key, Consumer Secret, Shortcode, Passkey
     - Input callback URL (auto-generated, copy to M-Pesa portal)
     - Test connection → system initiates test transaction
     - If success: save + activate
     - If failed: show error, allow retry

2. **Monitor quotas:**

   - ICT Coordinator checks dashboard weekly
   - If SMS usage at 85%: notification sent
   - Click "View Details" → see breakdown by message type
   - If needed: click "Request Upgrade" → principal notified

3. **Troubleshoot integration failure:**
   - Finance reports: "Parent didn't receive invoice SMS"
   - ICT opens Integration Logs → filter by SMS, recent
   - Finds failed SMS with error: "Insufficient credits"
   - Checks SMS provider balance → tops up
   - Resends message manually or via bulk retry

---

## 5.7 Transport & Logistics

### Role: Transport Coordinator

**Capabilities:** `transport.*`, `students.view`

### Data Structures

```typescript
interface TransportRoute {
  schoolId: uuid;
  routeName: string;
  routeCode: string;
  pickupPoints: {
    name: string;
    time: string; // '06:30'
    gpsCoords?: { lat: number; lng: number };
  }[];
  dropPoints: { name: string; time: string }[];
  distanceKm: number;
  estimatedDurationMins: number;
  isActive: boolean;
}

interface Vehicle {
  schoolId: uuid;
  vehicleNumber: string; // Plate/registration
  vehicleType: "bus" | "van" | "minibus";
  capacity: number;
  driver: {
    name: string;
    phone: string;
    licenseNumber: string;
  };
  lastServiceDate: Date;
  nextServiceDue: Date;
  insuranceExpiry: Date;
}

interface StudentTransportAssignment {
  studentId: uuid;
  routeId: uuid;
  vehicleId: uuid;
  pickupPoint: string;
  dropPoint: string;
  feeAmount?: number;
  status: "active" | "suspended" | "canceled";
}
```

### UI Screens

**Dashboard:**

- Active routes today with assigned vehicles
- Vehicle status (on road / in garage / maintenance due)
- Students without transport (if list maintained)
- Upcoming maintenance alerts

**Routes Management:**

- List of all routes
- Create/edit route: name, stops with times, assign vehicle
- View student list per route
- Map view (if GPS coords available)

**Vehicle Management:**

- Vehicle list with status indicators
- Add/edit vehicle: registration, type, driver info, capacity
- Maintenance log: record service dates, set next due
- Insurance/license expiry alerts

**Student Assignments:**

- Assign students to routes (bulk or individual)
- Set pickup/drop points from route's defined stops
- optionally link transport fee to student invoices

**Reports:**

- Route utilization (seats filled vs capacity)
- Transport fee collection status
- Maintenance expense tracking

### Workflows

1. **Create a route:**

   - Navigate to Transport → Routes → "Add Route"
   - Enter: name, code
   - Add pickup points: name + time (morning)
   - Add drop points (afternoon, may mirror pickup)
   - Assign vehicle from dropdown
   - Save → route active

2. **Assign student to route:**

   - From student profile OR Transport → Assignments
   - Search student → select route
   - Choose pickup point from route's stops
   - Set transport fee (if applicable) → auto-add to next invoice
   - Save → parent notified of route details

3. **Vehicle maintenance:**
   - Transport Coordinator receives alert: "Vehicle KBZ 123A service due in 7 days"
   - Navigate to Vehicles → select vehicle
   - Log service: date, provider, description, cost
   - Set next service due date (+3 months or per policy)
   - Upload invoice/receipt
   - Vehicle status auto-updates

---

## 5.8 Security & Facilities Management

### Roles: Security Supervisor / Facilities Manager

**Capabilities:** `security.*`, `facilities.*`

_(Optional module - Enterprise plan)_

### Data Structures

```typescript
interface VisitorLog {
  schoolId: uuid;
  visitorName: string;
  visitorPhone: string;
  visitorIDNumber: string; // National ID
  purpose: string;
  personToSee: string;
  entryTime: Date;
  exitTime?: Date;
  approvedBy: uuid; // Staff who approved entry
}

interface MaintenanceRequest {
  schoolId: uuid;
  reportedBy: uuid; // Any staff member
  category: "electrical" | "plumbing" | "furniture" | "grounds" | "other";
  location: string;
  description: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  assignedTo?: string; // Contractor name
  resolvedAt?: Date;
}
```

### UI (Enterprise)

**Visitor Log:**

- Register entry: name, ID, person to see → auto-timestamp
- Check out: search visitor → mark exit time
- History view with filters

**Maintenance Requests:**

- Submit request form (any staff)
- Dashboard for facilities manager: open tickets, prioritized
- Assign to contractor, update status, mark resolved

---

## 5.9 Boarding / Hostel Management

### Role: Matron / Hostel Warden

**Capabilities:** `boarding.*`, `students.view`

### Data Structures

```typescript
interface Dormitory {
  schoolId: uuid;
  name: string;
  type: "boys" | "girls";
  capacity: number;
  currentOccupancy: number;
  matronUserId: uuid;
  isActive: boolean;
}

interface DormitoryAssignment {
  studentId: uuid;
  dormitoryId: uuid;
  bedNumber: string;
  academicYearId: uuid;
  assignedAt: Date;
  releasedAt?: Date;
}

interface BoardingRollCall {
  dormitoryId: uuid;
  rollCallDate: Date;
  rollCallTime: "morning" | "evening" | "lights_out";
  conductedBy: uuid;
  totalExpected: number;
  totalPresent: number;
  absentStudents: uuid[];
  notes: string;
}

interface Exeat {
  studentId: uuid;
  reason: string;
  departureDate: Date;
  expectedReturnDate: Date;
  actualReturnDate?: Date;
  approvedBy: uuid;
  parentNotified: boolean;
}
```

### UI Screens

**Dashboard:**

- Occupancy per dormitory (current / capacity)
- Today's roll call status
- Students on exeat (away from campus)
- Incidents/behavioral notes

**Dormitory Assignments:**

- List dorms with capacity bars
- Assign student: select student, dorm, bed number
- Auto-check capacity before assigning

**Roll Call:**

- Select dorm + time (morning/evening)
- Student checklist (expected boarders)
- Mark present/absent
- For absent: add note, option to notify parent
- Submit → logged

**Exeats/Permits:**

- Request exeat: student, reason, dates
- Approval by matron/principal
- Notify parent
- Track return

### Workflows

1. **Assign student to dormitory:**

   - At start of academic year or mid-year enrollment
   - Matron opens Boarding → Assignments
   - Select student, dorm, bed number
   - Save → student profile updated, parent notified

2. **Evening roll call:**

   - Matron opens Roll Call → select dorm + "Evening"
   - System loads expected boarders (from assignments)
   - Mark each as present/absent
   - If absent: add reason (exeat, sick bay, unauthorized)
   - Submit → if unauthorized absence: flag for follow-up

3. **Approve exeat:**
   - Student submits exeat request (or parent via portal)
   - Matron reviews → approves/denies
   - If approved: student can leave, expected return date tracked
   - On return: matron marks actual return time

---

**Summary:** This section adds **8 complete departments** with data models, UI mockups, and workflows, addressing the source of truth gap.

---

# 6. Academic Operations

_This section details the core academic processes: term management, grading workflows, assessments, and report cards._

## 6.1 Academic Structure Setup

### Academic Years & Terms

```typescript
interface AcademicYear {
  id: uuid;
  schoolId: uuid;
  name: string; // '2024', '2024/2025'
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  status: "draft" | "active" | "completed" | "archived";
}

interface Term {
  id: uuid;
  academicYearId: uuid;
  schoolId: uuid;
  name: string; // 'Term 1', 'Semester 1'
  termNumber: number; // 1, 2, 3
  startDate: Date;
  endDate: Date;
  isCurrent: boolean;
  gradesLockedAt?: Date; // When final grades were locked
  reportCardsPublishedAt?: Date;
}
```

**Database Schema:**

```sql
CREATE TABLE academic_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'completed', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, name)
);

CREATE TABLE terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(100) NOT NULL,
    term_number INT NOT NULL CHECK (term_number > 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN DEFAULT FALSE,
    grades_locked_at TIMESTAMPTZ,
    report_cards_published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(academic_year_id, term_number)
);

-- Ensure only one current year per school
CREATE UNIQUE INDEX idx_one_current_year_per_school ON academic_years(school_id)
    WHERE is_current = TRUE;

-- Ensure only one current term per school
CREATE UNIQUE INDEX idx_one_current_term_per_school ON terms(school_id)
    WHERE is_current = TRUE;
```

### Classes & Streams

```typescript
interface Class {
  id: uuid;
  schoolId: uuid;
  name: string; // 'Form 1A', 'Grade 7 East'
  grade: string; // 'Form 1', 'Grade 7'
  stream?: string; // 'A', 'East', null for single stream
  classTeacherUserId?: uuid;
  academicYearId: uuid;
  capacity: number;
  currentEnrollment: number;
  roomNumber?: string;
  isActive: boolean;
}

interface StudentEnrollment {
  id: uuid;
  studentId: uuid;
  classId: uuid;
  academicYearId: uuid;
  enrollmentDate: Date;
  status: "active" | "transferred" | "completed" | "withdrawn";
  endDate?: Date;
  admissionNumber?: string; // Class-specific or school-wide
}
```

**Database Schema:**

```sql
CREATE TABLE classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID NOT NULL REFERENCES schools(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    name VARCHAR(255) NOT NULL,
    grade VARCHAR(100) NOT NULL, -- 'Form 1', 'Grade 7'
    stream VARCHAR(50), -- 'A', 'B', 'East', null
    class_teacher_user_id UUID REFERENCES users(id),
    capacity INT,
    current_enrollment INT DEFAULT 0,
    room_number VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, academic_year_id, name)
);

CREATE TABLE student_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'transferred', 'completed', 'withdrawn')),
    end_date DATE,
    admission_number VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(student_id, academic_year_id) -- One class per student per year
);

CREATE INDEX idx_enrollments_class ON student_enrollments(class_id);
CREATE INDEX idx_enrollments_student ON student_enrollments(student_id);
```

### Departments & Subjects

```typescript
interface Department {
  id: uuid;
  schoolId: uuid;
  name: string; // 'Mathematics', 'Sciences', 'Languages', 'Humanities'
  code: string; // 'MATH', 'SCI'
  hodUserId?: uuid; // Head of Department
  description?: string;
  isActive: boolean;
}

interface Subject {
  id: uuid;
  schoolId: uuid;
  departmentId?: uuid;
  name: string; // 'Mathematics', 'English', 'Biology'
  code: string; // 'MATH', 'ENG', 'BIO'
  description?: string;
  isCore: boolean; // Core/compulsory vs elective
  applicableGrades: string[]; // ['Form 1', 'Form 2', 'Form 3', 'Form 4']
  isActive: boolean;
}

interface SubjectAssignment {
  id: uuid;
  classId: uuid;
  subjectId: uuid;
  teacherUserId: uuid;
  academicYearId: uuid;
  termId?: uuid; // Optional per-term assignment
  assignedAt: Date;
  isActive: boolean;
}
```

**Database Schema:**

```sql
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    hod_user_id UUID REFERENCES users(id),
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, code)
);

CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID NOT NULL REFERENCES schools(id),
    department_id UUID REFERENCES departments(id),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    description TEXT,
    is_core BOOLEAN DEFAULT FALSE,
    applicable_grades VARCHAR(50)[], -- Array
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, code)
);

CREATE TABLE subject_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    class_id UUID NOT NULL REFERENCES classes(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    teacher_user_id UUID NOT NULL REFERENCES users(id),
    academic_year_id UUID NOT NULL REFERENCES academic_years(id),
    term_id UUID REFERENCES terms(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE(class_id, subject_id, academic_year_id) WHERE is_active = TRUE
);

CREATE INDEX idx_subject_assignments_teacher ON subject_assignments(teacher_user_id);
CREATE INDEX idx_subject_assignments_class ON subject_assignments(class_id);
```

---

## 6.2 Assessment & Grading System

### Assessment Types & Configuration

African schools typically have multiple assessment types per term:

- **CAT (Continuous Assessment Tests):** 1-3 per term, 15-30 marks each
- **Assignments/Homework:** Ongoing, 5-10 marks
- **Mid-term Exam:** Optional, 30-40 marks
- **End-of-term Exam:** Major, 60-100 marks
- **Total:** CATs + Assignments + Exam = 100 marks

```typescript
interface AssessmentType {
  id: uuid;
  schoolId: uuid;
  name: string; // 'CAT 1', 'End Term Exam', 'Assignment'
  code: string;
  category: "cat" | "assignment" | "exam" | "project" | "practical";
  defaultWeight: number; // Percentage contribution to total
  isActive: boolean;
}

interface Assessment {
  id: uuid;
  schoolId: uuid;
  classId: uuid;
  subjectId: uuid;
  termId: uuid;
  assessmentTypeId: uuid;
  name: string; // 'CAT 1 - Mathematics - Form 1A - Term 1'
  totalMarks: number; // e.g., 30, 100
  weight: number; // % contribution to final grade
  dueDate?: Date;
  instructions?: string;
  status: "draft" | "active" | "grading" | "submitted" | "verified" | "locked";
  createdBy: uuid; // Exam officer or teacher
  createdAt: Date;
}

interface Grade {
  id: uuid;
  assessmentId: uuid;
  studentId: uuid;
  score: number;
  maxScore: number; // From assessment.totalMarks
  percentage: number; // Calculated: (score / maxScore) * 100
  letterGrade: string; // 'A', 'B+', 'C', etc., calculated via grading scale
  points: number; // Grade points (12, 11, 10...)
  teacherComment?: string;
  enteredBy: uuid; // Teacher
  enteredAt: Date;
  verifiedBy?: uuid; // HOD or Exam Officer
  verifiedAt?: Date;
  status: "draft" | "submitted" | "returned" | "verified" | "locked";
  isAbsent: boolean; // Student was absent
}
```

**Database Schema:**

```sql
CREATE TABLE assessment_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) NOT NULL,
    category VARCHAR(50) CHECK (category IN ('cat', 'assignment', 'exam', 'project', 'practical')),
    default_weight DECIMAL(5,2), -- Percentage
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, code)
);

CREATE TABLE assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    school_id UUID NOT NULL REFERENCES schools(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    term_id UUID NOT NULL REFERENCES terms(id),
    assessment_type_id UUID NOT NULL REFERENCES assessment_types(id),
    name VARCHAR(500) NOT NULL,
    total_marks INT NOT NULL,
    weight DECIMAL(5,2), -- % contribution
    due_date DATE,
    instructions TEXT,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'grading', 'submitted', 'verified', 'locked')),
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    locked_at TIMESTAMPTZ
);

CREATE TABLE grades (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID NOT NULL REFERENCES assessments(id),
    student_id UUID NOT NULL REFERENCES students(id),
    score DECIMAL(6,2),
    max_score INT NOT NULL,
    percentage DECIMAL(5,2),
    letter_grade VARCHAR(5),
    points DECIMAL(4,2),
    teacher_comment TEXT,
    entered_by UUID NOT NULL REFERENCES users(id),
    entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'returned', 'verified', 'locked')),
    is_absent BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(assessment_id, student_id)
);

CREATE INDEX idx_grades_student ON grades(student_id);
CREATE INDEX idx_grades_assessment ON grades(assessment_id);
CREATE INDEX idx_grades_status ON grades(status);
```

### Grading Scales

Schools can define custom grading scales:

```typescript
interface GradingScale {
  id: uuid;
  schoolId: uuid;
  name: string; // 'KCSE Grading', 'IGCSE Grading'
  isDefault: boolean;
  scaleType: "percentage" | "points";
  grades: {
    letterGrade: string; // 'A', 'B+', 'C'
    minPercentage: number;
    maxPercentage: number;
    points: number; // Grade points
    description: string; // 'Excellent', 'Good'
  }[];
  isActive: boolean;
}
```

**Example: Kenyan 8-4-4 System:**

| Letter Grade | Min % | Max % | Points | Description   |
| ------------ | ----- | ----- | ------ | ------------- |
| A            | 80    | 100   | 12     | Excellent     |
| A-           | 75    | 79    | 11     | Very Good     |
| B+           | 70    | 74    | 10     | Good          |
| B            | 65    | 69    | 9      | Good          |
| B-           | 60    | 64    | 8      | Above Average |
| C+           | 55    | 59    | 7      | Average       |
| C            | 50    | 54    | 6      | Average       |
| C-           | 45    | 49    | 5      | Below Average |
| D+           | 40    | 44    | 4      | Poor          |
| D            | 35    | 39    | 3      | Poor          |
| D-           | 30    | 34    | 2      | Very Poor     |
| E            | 0     | 29    | 1      | Fail          |

**Database Schema:**

```sql
CREATE TABLE grading_scales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES schools(id),
    name VARCHAR(255) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    scale_type VARCHAR(50) CHECK (scale_type IN ('percentage', 'points')),
    grades JSONB NOT NULL, -- Array of grade definitions
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(school_id, name)
);

-- Ensure only one default scale per school
CREATE UNIQUE INDEX idx_one_default_scale_per_school ON grading_scales(school_id)
    WHERE is_default = TRUE AND is_active = TRUE;
```

---

## 6.3 Grading Workflow & State Machine

### Teacher Grade Entry Flow

```mermaid
stateDiagram-v2
    [*] --> Draft: Teacher creates assessment
    Draft --> Active: Exam Officer publishes
    Active --> Grading: Teacher starts entering
    Grading --> Submitted: Teacher submits all grades
    Submitted --> Returned: HOD returns with comments
    Returned --> Grading: Teacher revises
    Submitted --> Verified: HOD/Exam Officer verifies
    Verified --> Locked: Exam Officer locks for term
    Locked --> [*]: Final, immutable
```

### States & Transitions

1. **Draft** (Assessment)

   - Created by exam officer or teacher
   - Not visible to students/parents
   - Can be edited/deleted
   - **Transition:** Exam officer clicks "Publish" → **Active**

2. **Active** (Assessment)

   - Visible to assigned teacher
   - Grade entry grid enabled
   - **Transition:** Teacher clicks "Start Grading" → **Grading**

3. **Grading** (Grades)

   - Teacher enters scores for students
   - Saves as **draft** grades (can edit)
   - Auto-calculates percentage, letter grade, points
   - **Transition:** When all students have scores + teacher clicks "Submit for Verification" → **Submitted**

4. **Submitted** (Grades)

   - Grade entry locked for teacher
   - HOD/Exam Officer notified
   - **Transitions:**
     - HOD approves → **Verified**
     - HOD returns with comments → **Returned**

5. **Returned** (Grades)

   - Teacher can edit again
   - Comments visible from HOD
   - **Transition:** Teacher resubmits → **Submitted**

6. **Verified** (Grades)

   - Approved by HOD/Exam Officer
   - Still not visible to students/parents
   - **Transition:** Exam Officer locks entire term → **Locked**

7. **Locked** (Grades)
   - Immutable, final
   - Visible to students/parents (if report cards published)
   - No further edits allowed

### Permissions by State

| State     | Teacher Can Edit | HOD Can Verify | Visible to Students |
| --------- | ---------------- | -------------- | ------------------- |
| Draft     | Yes              | No             | No                  |
| Grading   | Yes              | No             | No                  |
| Submitted | No               | Yes            | No                  |
| Returned  | Yes              | No             | No                  |
| Verified  | No               | No             | No                  |
| Locked    | No               | No             | Yes (if published)  |

---

## 6.4 Term Grade Aggregation & Report Cards

### Term Summary Calculation

For each student-subject-term, aggregate all assessments:

```typescript
interface TermGradeSummary {
  studentId: uuid;
  subjectId: uuid;
  termId: uuid;
  assessmentGrades: {
    assessmentId: uuid;
    score: number;
    weight: number; // %
    weightedScore: number; // score * (weight/100)
  }[];
  totalScore: number; // Sum of weighted scores
  totalPossible: number; // 100
  percentage: number;
  letterGrade: string;
  points: number;
  position: number; // Rank in class for this subject
  teacherComment?: string;
  hodComment?: string;
}

interface StudentReportCard {
  studentId: uuid;
  termId: uuid;
  classId: uuid;
  subjectSummaries: TermGradeSummary[];
  overallMeanGrade: string; // Mean of all subject points
  overallPercentage: number;
  classPosition: number; // Overall rank
  totalPossiblePoints: number;
  totalEarnedPoints: number;
  principalComment?: string;
  classTeacherComment?: string;
  conductGrade?: string; // Behavioral assessment
  attendanceDays: { present: number; total: number };
  publishedAt?: Date;
}
```

**Calculation Logic:**

1. **Per Subject:**

   ```
   Total Score = Σ(assessment score × weight%)
   Percentage = Total Score (already out of 100 if weights sum to 100%)
   Letter Grade = lookup from grading scale
   Points = points from grading scale
   ```

2. **Overall Mean Grade:**

   ```
   Total Points = Σ(subject points)
   Mean Points = Total Points / Number of Subjects
   Mean Grade = letter grade corresponding to mean points
   ```

3. **Class Position:**
   - Rank students by total points (or mean percentage)
   - Handle ties appropriately

**Database Schema:**

```sql
CREATE TABLE term_grade_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id),
    subject_id UUID NOT NULL REFERENCES subjects(id),
    term_id UUID NOT NULL REFERENCES terms(id),
    total_score DECIMAL(6,2) NOT NULL,
    total_possible DECIMAL(6,2) NOT NULL DEFAULT 100,
    percentage DECIMAL(5,2) NOT NULL,
    letter_grade VARCHAR(5) NOT NULL,
    points DECIMAL(4,2) NOT NULL,
    position INT, -- Class position for this subject
    teacher_comment TEXT,
    hod_comment TEXT,
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(student_id, subject_id, term_id)
);

CREATE TABLE student_report_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id),
    term_id UUID NOT NULL REFERENCES terms(id),
    class_id UUID NOT NULL REFERENCES classes(id),
    overall_mean_grade VARCHAR(5) NOT NULL,
    overall_percentage DECIMAL(5,2) NOT NULL,
    class_position INT,
    total_possible_points DECIMAL(6,2) NOT NULL,
    total_earned_points DECIMAL(6,2) NOT NULL,
    principal_comment TEXT,
    class_teacher_comment TEXT,
    conduct_grade VARCHAR(5),
    attendance_summary JSONB, -- {present: 45, total: 50, percentage: 90}
    published_at TIMESTAMPTZ,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(student_id, term_id)
);

CREATE INDEX idx_report_cards_term ON student_report_cards(term_id);
CREATE INDEX idx_report_cards_student ON student_report_cards(student_id);
```

### Report Card Generation Workflow

1. **All grades locked for term**
   - Exam officer verifies all assessments are in "locked" state
2. **Calculate summaries**

   - Background job (BullMQ):
     - For each student-subject: aggregate weighted scores
     - Calculate letter grades, points
     - Compute class positions per subject
   - Insert into `term_grade_summaries`

3. **Generate report cards**

   - For each student:
     - Fetch all subject summaries
     - Calculate overall mean grade, position
     - Fetch attendance data
     - Insert into `student_report_cards`

4. **Add comments**

   - Class teachers add comments per student
   - Principal adds comments (optional bulk or individual)

5. **Publish**
   - Exam officer/Principal clicks "Publish Report Cards"
   - Set `published_at` timestamp
   - **Trigger notifications:**
     - In-app notification to students/parents
     - SMS/Email: "Term 1 report card available"
   - Parents can now view/download PDF

### Report Card PDF Template

**Layout:**

```
┌──────────────────────────────────────────────────────────────┐
│ [School Logo]          ST. MARY'S HIGH SCHOOL                │
│                    P.O. Box 12345, Nairobi                   │
│                                                              │
│              TERM 1  REPORT CARD - 2024                      │
│──────────────────────────────────────────────────────────────│
│ Student: JOHN DOE              Admission No: SMS/2024/001   │
│ Class: Form 2A                 Term: Term 1, 2024           │
│──────────────────────────────────────────────────────────────│
│                                                              │
│ SUBJECT          | SCORE | GRADE | POINTS | POS | TEACHER   │
│──────────────────────────────────────────────────────────────│
│ Mathematics      | 78    | A-    | 11     | 3   | Mrs. Wanjiku│
│ English          | 85    | A     | 12     | 1   | Mr. Kamau │
│ Biology          | 72    | B+    | 10     | 5   | Dr. Omondi│
│ ...              | ...   | ...   | ...    | ... | ...       │
│──────────────────────────────────────────────────────────────│
│ TOTAL POINTS: 95      MEAN GRADE: A-                        │
│ CLASS POSITION: 2/40  ATTENDANCE: 48/50 (96%)               │
│──────────────────────────────────────────────────────────────│
│ Class Teacher's Comment:                                     │
│ Excellent performance. Keep up the good work!               │
│                                                              │
│ Principal's Comment:                                         │
│ Well done. Promoted to Form 3.                              │
│────────────────────────────────────────────────────────────  │
│ Signature: _____________  Date: ___________                 │
└──────────────────────────────────────────────────────────────┘
```

---

## 6.5 Attendance Integration with Academic Records

Attendance data feeds into report cards:

```typescript
// Summary calculation
const attendanceSummary = {
  present: countWhere(attendance, (status) => status === "present"),
  absent: countWhere(attendance, (status) => status === "absent"),
  late: countWhere(attendance, (status) => status === "late"),
  excused: countWhere(attendance, (status) => status === "excused"),
  total: totalSchoolDays,
  percentage: (present / totalSchoolDays) * 100,
};

// Flag at-risk students
if (attendanceSummary.percentage < 75) {
  flagStudent(studentId, "low_attendance");
}
```

**Report card includes:**

- Attendance percentage
- Days absent
- Late arrivals count

---

## 6.6 UI Screens for Academic Operations

### Exam Officer Dashboard

**Widgets:**

- Assessments by status (draft, active, grading, submitted, verified, locked)
- Pending verifications (count)
- Current term progress (% of assessments locked)
- Grade distribution chart (A, B, C, D, E)

**Actions:**

- Create assessment
- Publish assessments
- Lock grades for term
- Generate report cards
- Publish report cards

### Teacher Grade Entry Screen

**Layout:**

```
┌────────────────────────────────────────────────────────┐
│ Assessment: CAT 1 - Mathematics - Form 2A - Term 1     │
│ Total Marks: 30    Due Date: 2024-05-15                │
│ Status: Grading    [Save Draft] [Submit for Verification] │
├────────────────────────────────────────────────────────┤
│                                                        │
│ ┌──────────────────────────────────────────────────┐  │
│ │ Student         | Adm No | Score | Grade | Remark││
│ ├──────────────────────────────────────────────────┤  │
│ │ John Doe        | 001    | [28]  | A     | [___] ││
│ │ Jane Smith      | 002    | [25]  | A-    | [___] ││
│ │ Peter Mwangi    | 003    | [  ]  | -     | [___] ││
│ │ ...             | ...    | ...   | ...   | ...   ││
│ └──────────────────────────────────────────────────┘  │
│                                                        │
│ Graded: 25/30 students  [Mark All Present]            │
│ [Bulk Actions ▼] [Export to Excel]                    │
└────────────────────────────────────────────────────────┘
```

**Features:**

- **Inline editing:** Click score cell to edit
- **Auto-calculate grade:** As teacher types score, letter grade updates
- **Absent checkbox:** Mark student absent (score = null, show "ABS" in report)
- **Bulk actions:** Mark all as present, set default score, etc.
- **Validation:** Score must be ≤ totalMarks
- **Save draft:** Autosave every 30s + manual save
- **Submit:** Only enabled when all students have scores or marked absent

### HOD Grade Verification Screen

**Layout:**

```
┌────────────────────────────────────────────────────────┐
│ Pending Verifications - Mathematics Department         │
├────────────────────────────────────────────────────────┤
│ Assessment                  | Teacher   | Submitted     │
│ CAT 1 - Form 2A - Term 1    | Mrs. K   | 2024-05-16   │
│ CAT 1 - Form 2B - Term 1    | Mr. O    | 2024-05-16   │
│ ...                          | ...      | ...          │
└────────────────────────────────────────────────────────┘

[Select: CAT 1 - Form 2A - Term 1]

┌────────────────────────────────────────────────────────┐
│ Grade Distribution:                                    │
│ A: ████ 5    B: ██████ 10   C: ████ 6   D: ██ 3   E: █ 1 │
│                                                        │
│ Mean: 72%    Highest: 95%    Lowest: 35%              │
│                                                        │
│ [View All Grades] [Flag Anomalies] [Add Comment]      │
│                                                        │
│ Actions:                                               │
│ [✓ Verify & Approve]  [↩ Return to Teacher with Comment] │
└────────────────────────────────────────────────────────┘
```

**Workflow:**

- HOD reviews grade distribution
- Can drill down to individual scores
- If issues found: click "Return" → add comment → teacher re-edits
- If satisfied: click "Verify" → grades move to verified state

---

# 7. Student Lifecycle Management

_This section covers the complete student journey from initial inquiry through graduation and alumni tracking._

## 7.1 Student Lifecycle Overview

### Lifecycle Stages

The student lifecycle in BrightPath encompasses all interactions from prospective student to alumni:

**1. Prospect/Inquiry (Pre-Admission)**

- Initial contact with school
- Information requests
- School tours, open days
- Application submission

**2. Applicant (Under Review)**

- Application being evaluated
- Interviews, entrance exams
- Document verification
- Admission decision pending

**3. Admitted (Accepted, Not Yet Enrolled)**

- Offer of admission extended
- Awaiting acceptance and payment
- Grace period for decision

**4. Enrolled (Active Student)**

- Formally registered for academic year
- Assigned to class
- Active participant in school activities
- Status remains until year-end or withdrawal

**5. Promoted (Year Transition)**

- Successfully completed academic year
- Moving to next grade level
- Re-enrollment process for new year

**6. Transferred (Moving Schools)**

- Within network: Transfer to another school in same tenant
- External: Leaving to different school system
- Transfer records maintained

**7. Withdrawn (Left Before Completion)**

- Voluntary withdrawal
- Expulsion (disciplinary)
- Extended absence
- Reason documented

**8. Graduated (Completed Program)**

- Successfully completed final year
- Awarded completion certificate
- Ready for alumni status

**9. Alumni (Former Student)**

- Graduated students
- Maintained in system for networking, events
- Historical records preserved

---

## 7.2 Admission Process

### Pre-Admission Management

**Inquiry/Lead Capture:**

Schools receive inquiries through multiple channels:

- Website contact form
- Phone calls
- Walk-ins
- Referrals from current parents
- Open day registrations

**Inquiry Record:**

- Parent/guardian contact information
- Student basic info (name, age, current grade)
- Inquiry date and source
- Preferred start date (which academic year/term)
- Inquiry status: new, contacted, visited, not_interested

**Follow-Up Workflow:**

1. Inquiry received → Auto-response email sent
2. Admissions officer assigned
3. Officer calls parent within 24 hours
4. If interested: Schedule school tour
5. After tour: Send application form link
6. Track: inquiry → application → admission

**Conversion Tracking:**

- Inquiries to applications conversion rate
- Applications to admissions conversion rate
- Critical for marketing ROI analysis

### Application Submission

**Application Form Fields:**

**Student Information:**

- Full legal name (as per birth certificate)
- Preferred name (if different)
- Date of birth
- Gender
- Nationality, citizenship
- Religion (optional, relevant for religious schools)
- Languages spoken at home
- Previous school(s) attended with dates

**Academic Information:**

- Current grade/year
- Grade applying for
- Previous academic performance (report cards)
- Special talents, achievements
- Learning difficulties or special needs
- Subjects of interest

**Parent/Guardian Information (Multiple):**

- Full name
- Relationship to student
- Contact details: phone (mobile + landline), email, address
- Occupation, employer
- Emergency contact designation
- Who is primary contact
- Who is financially responsible

**Medical Information:**

- Blood group, genotype (critical in Africa for sickle cell awareness)
- Known allergies
- Chronic conditions (asthma, diabetes, etc.)
- Current medications
- Immunization records
- Doctor's name and contact
- Medical insurance provider and policy number

**Financial Information:**

- Fee payment plan preference (annual, termly, monthly)
- Request for scholarship/bursary (if applicable)
- Reference for fee sponsorship (organization, church, etc.)

**Supporting Documents Upload:**

- Student's birth certificate (PDF/Image)
- Recent passport photo
- Previous school report cards (last 2 years)
- Transfer certificate from previous school (if applicable)
- Parent ID copies
- Medical records
- Proof of residence (utility bill, lease agreement)

**Application Workflow:**

**Step 1: Parent Initiates Application**

- Logs into parent portal (or creates account)
- Fills online application form
- Can save draft and resume later
- Uploads required documents

**Step 2: Application Fee Payment**

- Non-refundable application processing fee (varies by school)
- Payment via M-Pesa, card, or bank transfer
- Application not submitted until fee paid
- Receipt generated automatically

**Step 3: Submission**

- Parent reviews all information
- Accepts terms and conditions
- Clicks "Submit Application"
- Application status → "submitted"
- Confirmation email sent with application number

**Step 4: Initial Review**

- Admissions officer reviews application
- Checks completeness of documents
- Validates information accuracy
- If incomplete: Request additional documents via email
- Parent uploads missing items
- If complete: Application status → "under_review"

### Application Assessment

**Assessment Methods (Varies by School):**

**1. Document Review Only (Common for Primary)**

- Previous academic performance
- Age eligibility (e.g., must be 6 years old for Grade 1)
- Available space in desired grade
- Quick decision

**2. Entrance Examination (Secondary Schools)**

- Written test: Mathematics, English, Science
- Scheduled exam date announced
- Student invited to sit exam
- Results entered in system
- Pass mark threshold (e.g., 50% minimum)

**3. Interview (Selective Schools)**

- Student interview: Assess communication, confidence, interests
- Parent interview: Gauge family values alignment, expectations
- Interview notes recorded in application
- Interviewer rates: recommend, maybe, not_recommend

**4. Holistic Review (International Schools)**

- Academic performance weight: 40%
- Entrance exam weight: 30%
- Interview weight: 20%
- Extra-curricular achievements: 10%
- Calculated score determines admission

**Assessment Workflow:**

**Step 1: Schedule Assessments**

- Admissions officer selects assessment method(s)
- For exams: Assigns student to exam session
- For interviews: Sends calendar invite to parents
- Reminders sent 3 days, 1 day before

**Step 2: Conduct Assessments**

- Student sits exam (if applicable)
- Results marked and entered
- Interview conducted, notes recorded
- All scores/feedback stored in application record

**Step 3: Admissions Committee Review**

- Committee meets (Principal, Deputy, HODs)
- Reviews applications with all assessment data
- Discusses borderline cases
- Makes admission decisions:
  - Accepted (with or without conditions)
  - Waitlisted (if space fills up)
  - Rejected

**Step 4: Decision Communication**

- Accepted: Offer letter sent via email + SMS
- Waitlisted: Notification with estimated timeline
- Rejected: Polite decline with general reason (e.g., "limited space")
- Application status updated accordingly

### Admission Offer Management

**Offer Letter Contents:**

- Congratulations message
- Grade/class offered for
- Academic year and term start date
- Fee structure breakdown
- Acceptance deadline (typically 14 days)
- Instructions for acceptance
- Required documents for enrollment
- School policies, code of conduct
- Contact for questions

**Offer Acceptance:**

**Parent Actions:**

- Receives offer letter via email
- Reviews fees and terms
- Decides to accept or decline

**If Accepting:**

1. Parent logs into portal
2. Clicks "Accept Offer"
3. Confirms agreement to school policies
4. Pays admission/registration fee (separate from tuition)
5. Uploads any additional documents requested
6. Application status → "accepted"

**If Declining:**

1. Parent clicks "Decline Offer"
2. Optional: Provides reason (feedback for school)
3. Application status → "declined"
4. Opens spot for waitlisted applicant

**If No Response by Deadline:**

- Auto-reminder emails at Day 7, Day 12
- After deadline: Offer automatically expires
- Application status → "offer_expired"
- Spot released to next applicant

**Waitlist Management:**

- Waitlisted applicants ranked by admissions score
- When accepted student declines or doesn't respond:
  - System auto-notifies next waitlisted applicant
  - Offer letter generated and sent
  - Process repeats

**Enrollment Finalization:**

Once parent accepts offer:

**Step 1: Enrollment Form Completion**

- Additional details required for school records
- Student photo upload (if not done earlier)
- Emergency contacts verification
- Consent forms:
  - Photography/media consent (for school publications)
  - Field trip consent
  - Medical treatment consent
  - Data protection consent

**Step 2: Fee Payment (Initial)**

- First term fees due before start date
- Payment plan selection if installments allowed
- Generate invoice
- Payment confirmation

**Step 3: Class Assignment**

- Admissions officer assigns student to specific class/stream
- Considerations: gender balance, class size, special needs support
- Student receives admission number (e.g., SMS/2024/125)
- Class teacher notified of new student

**Step 4: Orientation**

- New student orientation scheduled
- Parent-student handbook sent
- School tour arranged
- Introduction to class teacher, mentor (if applicable)

**Step 5: Student Record Creation**

- Full student profile created in main database
- Status: "enrolled"
- Linked to parent accounts
- Historical application data archived

---

## 7.3 Student Profile & Records Management

### Student Master Record

**Core Profile Fields:**

**Personal Information:**

- Legal full name
- Preferred name (for daily use)
- Admission number (unique, permanent identifier)
- Gender
- Date of birth (with age auto-calculated)
- Place of birth
- Nationality, ethnicity (optional)
- Religion (if relevant for school context)
- Home language(s)
- Photo (recent passport-style)

**Contact Information:**

- Home address (street, city, postal code, county, country)
- Residential address (if different, for boarding students)
- Student's personal email (for secondary/tertiary students)
- Student's mobile phone (for older students)

**Academic Information:**

- Current grade/year
- Current class and stream assignment
- Academic year of enrollment
- Date of admission
- Expected graduation year
- Enrollment status: enrolled, promoted, transferred, withdrawn, graduated

**Administrative:**

- Student ID card number
- School email address (auto-generated: firstname.lastname@schooldomain)
- House/dorm assignment (for house system or boarding)
- Student category: day_scholar, boarder, half_boarder
- Special designations: scholarship, bursary, staff_child

  **Previous Education:**

- Schools attended (name, dates, reason for leaving)
- Transfer certificate details
- Previous academic performance summary

**Special Needs & Accommodations:**

- Learning disabilities (dyslexia, ADHD, etc.)
- Physical disabilities (mobility, vision, hearing)
- Accommodations required:
  - Extra time on exams
  - Front-row seating
  - Assistive technology
  - Modified curriculum
- IEP (Individualized Education Plan) status: yes/no
- Support services assigned: resource teacher, therapist, etc.

### Parent/Guardian Records

**Student-Parent Linkages:**

Each student linked to 1-4 parents/guardians with defined relationships:

**Relationship Types:**

- Father
- Mother
- Legal guardian
- Grandparent
- Foster parent
- Other (specify)

**Per Relationship, Track:**

- Is primary contact (yes/no)
- Lives with student (yes/no)
- Financial responsibility (yes/no)
- Emergency contact designation (1st, 2nd, 3rd priority)
- School communication recipient (yes/no for: academic reports, events, emergencies)

**Guardian Profile Fields:**

- Full name
- ID/passport number
- Phone numbers (mobile primary, mobile secondary, work, home)
- Email addresses (personal, work)
- Physical address (if different from student's)
- Occupation, employer name
- Work address
- Office phone
- Employer contacts (for fee payment follow-up in some African schools)
- Preferred contact method: SMS, email, phone call, WhatsApp

**Parent Portal Access:**

- Each parent has individual login
- View all linked children in single account
- See different data based on type:
  - Academic reports: All guardians
  - Financial: Only those marked "financial responsibility"
  - Disciplinary: Primary contact + parents living with student

### Medical & Health Records

**Health Profile:**

- Blood group
- Genotype (important in Africa: AA, AS, SS for sickle cell)
- Allergies: food, medicine, environmental (detail severity)
- Chronic conditions:
  - Asthma (with severity level)
  - Diabetes (type, insulin regimen)
  - Epilepsy (seizure triggers, emergency protocol)
  - Sickle cell disease (crisis management protocol)
  - Others
- Current medications:
  - Drug name
  - Dosage and frequency
  - Reason/condition
  - Prescribing doctor
  - Storage requirements (refrigeration, etc.)
  - Administration schedule during school hours
  - Consent for school nurse to administer
- Medical alerts:
  - "Do NOT give aspirin" (for certain conditions)
  - "Bee sting anaphylaxis - EpiPen in nurse office"
  - Displayed prominently on student profile

**Immunization Records:**
Table of vaccines with dates and next due:

- BCG, Polio, DPT, Measles, Yellow Fever (common in Africa)
- Tetanus boosters
- COVID-19 vaccination status (relevant in recent years)
- Meningitis (required for boarding schools in some countries)
- HPV (for eligible female students)

**Medical Insurance:**

- Insurance provider name
- Policy number
- Group/member ID
- Coverage type, limits
- Valid from/to dates
- Claim procedures
- Direct billing to school clinic (yes/no)

**Doctor & Emergency Contacts:**

- Family doctor: name, clinic, phone
- Preferred hospital
- In emergency, who to contact:
  - Primary: Parent X, phone, relationship
  - Secondary: Guardian Y, phone
  - Tertiary: Neighbor/relative Z
- Medical consent: Parent gives school permission to seek emergency medical treatment if unable to reach parent (Yes/No, signature)

### Attendance History

**Attendance Tracking:**

- Daily attendance records linked to student
- Aggregate statistics visible in profile:
  - Total days present this term
  - Total days absent
  - Late arrivals count
  - Attendance percentage
  - Comparison to school average

**Attendance Patterns Analysis:**

- Flag students with <80% attendance (at-risk indicator)
- Identify patterns:
  - Frequent Mondays/Fridays absences (possible truancy)
  - Absences increasing over term (investigate cause)
- Trigger alerts to guidance counselor, class teacher

### Academic Progress Tracking

**Grades & Report Cards:**

- All historical grades visible in student profile
- Per term: subject grades, overall mean, class position
- Trend analysis:
  - Grade progression chart (improving, declining, stable)
  - Subject strengths and weaknesses
- Alerts:
  - Failing grades (multiple subjects)
  - Sudden grade drop (investigate: health, family issues, etc.)

**Behavioral & Conduct Records:**

- Disciplinary incidents linked to student (see Section 7.7)
- Conduct grades per term (Excellent, Good, Fair, Poor)
- Positive recognitions:
  - Student of the month
  - Academic excellence awards
  - Good behavior commendations

---

## 7.4 Student Transfers

### Transfer Within Network (School A → School B, Same Tenant)

**Use Case:** Parent relocates; student moves from one school in the diocese to another.

**Process:**

**Step 1: Transfer Request Initiation**

- Source school (School A) marks student status: "transfer_pending"
- Admissions officer creates transfer request:
  - Target school (School B)
  - Effective date (start of next term recommended)
  - Reason for transfer
  - Parent consent confirmation

**Step 2: Notification to Target School**

- School B admissions receives notification
- Reviews student's complete record (grades, attendance, conduct)
- Checks space availability in relevant grade
- Can view but not edit student data while pending

**Step 3: Target School Decision**

- School B principal/admissions reviews
- Options:
  - **Approve:** Accept student
  - **Reject:** Decline (provide reason, e.g., no space)
  - **Request Interview:** Additional assessment needed

**Step 4: If Approved**

- System creates transfer transaction:
  - Copies student profile to School B
  - Retains all historical data (grades, attendance from School A)
  - Updates student.current_school_id to School B
  - Creates new enrollment record for School B
  - Closes enrollment at School A (status: transferred, end_date: transfer date)

**Step 5: Data Migration**

- School B receives:
  - Full student profile
  - Parent linkages (same parent accounts, now show child at both schools if other siblings remain at A)
  - Medical records
  - Historical grades (read-only, marked as "from School A")
  - Attendance history
- School A retains:
  - All historical records (for alumni management, references)
  - Student marked as "transferred out"
  - Financial records of payments made while at School A

**Step 6: Class Assignment at School B**

- School B assigns student to class
- Generates new admission number (School B format)
- Student's previous admission number archived
- Orientation scheduled

**Financial Handling:**

- Outstanding fees at School A must be cleared before transfer
- Any prepaid fees:
  - Option A: Refunded to parent
  - Option B: Transferred as credit to School B account (network policy)
- School B invoices as new student (or continues term if mid-term transfer)

### Transfer from External School (Non-Network)

**Use Case:** Student joining from a school not in BrightPath system.

**Process:**

**Step 1: Admission Application**

- Treated as new application but marked "transfer_student"
- Requires:
  - Transfer certificate from previous school (official document)
  - Last two report cards
  - Reason for transfer

**Step 2: Document Verification**

- Admissions verifies transfer certificate authenticity
- Contacts previous school to confirm (if possible)
- Red flags:
  - Mid-year transfer without clear reason (could indicate disciplinary issue)
  - Poor conduct records

**Step 3: Grade Placement Assessment**

- May require placement test to confirm grade level
- Especially if transferring from different curriculum (e.g., British to Kenyan)
- Student may be placed in lower or higher grade based on competency

**Step 4: Enrollment**

- Once accepted, follows standard enrollment process
- Student profile created fresh in system
- Previous academic records entered manually from report cards
- Previous school name, dates recorded in student history

### Handling Transfer Out (Student Leaving)

**Process:**

**Step 1: Parent Notification**

- Parent informs school of intent to transfer student out
- Provides: target school name, reason, intended date
- Withdrawal notice period (typically 1 month required by schools)

**Step 2: Financial Clearance**

- Bursar checks: all fees paid up to withdrawal date
- Any outstanding: invoice parent
- Any overpayment: process refund
- Issue fee clearance certificate once settled

**Step 3: Document Preparation**

- Admin prepares transfer certificate:
  - Student details, admission number, dates attended
  - Grades for completed terms
  - Conduct summary
  - Reason for leaving
  - School stamp and signature
- Report cards for all terms attended provided
- Medical records returned to parent
- Library, textbook clearance verified

**Step 4: Student Exit Interview (Optional)**

- Guidance counselor or admin meets student, parent
- Exit survey: reason for leaving, feedback on school
- Data useful for retention improvement

**Step 5: System Update**

- Student status → "transferred_out"
- Enrollment end_date set to withdrawal date
- Student removed from active class roster
- Parent still retains access to historical records in portal
- Student data archived, not deleted (for reference requests, alumni)

---

## 7.5 Year-End Processing & Promotion

### Academic Year Review

**End-of-Year Tasks (Performed After Final Exams):**

**Step 1: Grade Finalization**

- All term 3 (or semester 2) grades locked
- Report cards generated
- Students with incomplete grades flagged
- Special cases reviewed (medical absence, etc.)

**Step 2: Promotion Criteria Evaluation**

**Automatic Promotion (Pass):**

- Criteria varies by school, examples:
  - Mean grade C- or above (Kenyan 8-4-4)
  - Passed in majority of subjects (60%+)
  - No failures in core subjects (Math, English, Science)
- Students meeting criteria automatically marked: "promoted"

**Conditional Promotion (Borderline):**

- Criteria examples:
  - Mean grade D+ to C- (just below threshold)
  - Failed 1-2 non-core subjects
- Student promoted but required to:
  - Attend remedial classes during holiday
  - Re-sit failed subjects
  - Progress monitored closely in new grade

**Repeat Year (Fail):**

- Criteria examples:
  - Mean grade D or below
  - Failed core subjects
  - Attendance below 75%
- Student must repeat current grade
- Parent notified, counseling session scheduled

**Step 3: Promotion Decisions Review**

- Academic committee reviews borderline cases
- Principal has final say on exceptions
- Decisions recorded in system with rationale

**Step 4: Parent Notification**

- Report cards distributed
- Include promotion status: promoted, conditional, repeat
- Parent meeting letters sent for repeat cases
- Appeal process available (parent requests review within 7 days)

### Promotion Workflow

**For Promoted Students:**

**Step 1: Class Assignment to Next Grade**

- System prepares next academic year's classes
- Admin defines: Grade 2A, Grade 2B, etc. for upcoming year
- Streaming logic (if applicable):
  - Performance-based: Top performers → A stream
  - Random/balanced: Equal distribution
  - Continuation: Keep same stream as previous year

**Step 2: Automated Promotion**

- Batch process runs after year-end
- For each promoted student:
  - Updates current_grade from "Grade 1" to "Grade 2"
  - Closes current enrollment (end_date = last day of term)
  - Creates new enrollment for next academic year
  - Assigns to new class in new grade
  - Status: "enrolled" (ready for new year)

**Step 3: Re-Enrollment Confirmation**

- Prior to new year start:
  - Notification sent to parents: "Confirm your child will return for 2025 academic year"
  - Parent logs in, confirms yes/no
  - If yes: Enrollment confirmed
  - If no: Status → "not_returning", admin follows up (transfer? graduation?)
  - No response: Reminder sent, after deadline assumed returning

**Step 4: New Year Invoicing**

- Once re-enrollment confirmed:
  - Generate term 1 invoice for new year
  - Send to parent
  - Fee payment expected before term starts

**For Repeat Students:**

**Step 1: Notification & Counseling**

- Letter to parent explaining decision, criteria
- Invitation to meeting with principal, guidance counselor
- Discussion: student's challenges, support plan for repeat year

**Step 2: Parent Consent**

- Parent can:
  - Accept repeat (student re-enrolls in same grade)
  - Decline and withdraw student (transfer elsewhere)

**Step 3: If Accepting Repeat:**

- Student's current_grade remains same
- Enrollment for new year created in SAME grade
- Often assigned to different class/teacher (fresh start)
- Support plan documented:
  - Extra tutoring in weak subjects
  - Regular progress check-ins
  - Counseling support

### Graduation Processing

**For Final Year Students:**

**Post-Final Exams:**

**Step 1: Results Compilation**

- National exam results (KCSE, IGCSE, etc.) received from examination body
- Entered into system
- Cross-reference with school-based assessments

**Step 2: Graduation Eligibility**

- Criteria met:
  - Completed all required coursework
  - Passed national exams (or met minimum threshold)
  - Fees fully paid (some schools withhold certificates if unpaid)
  - No outstanding library books, damages

**Step 3: Graduation List Preparation**

- List of graduating students compiled
- Check: all records complete, no blockers
- Rank students by performance:
  - Overall best student
  - Subject prizes (best in Math, English, etc.)
  - Special awards (most improved, leadership, etc.)

**Step 4: Graduation Ceremony**

- Date set, typically 2-3 months after exam results
- Invitations to parents, students, VIPs
- Certificates printed:
  - School completion certificate
  - Academic transcripts
  - National exam certificate (if received)
- Award winners announced

**Step 5: Student Status Update**

- After ceremony:
  - Student status → "graduated"
  - Graduation date recorded
  - Alumni flag set: is_alumni = true
  - Enrollment record closed (end_date = graduation date)

**Step 6: Alumni Transition**

- Student moved to alumni database
- Separate portal access (view historical records only)
- Alumni communication group
- Periodic surveys: college enrollment, career progress

---

## 7.6 Withdrawal & Dropout Management

### Voluntary Withdrawal

**Reasons (Tracked in System):**

- Family relocation
- Financial constraints (cannot afford fees)
- School not meeting expectations (academic, facilities, etc.)
- Student health issues
- Family issues (death, divorce, etc.)
- Transfer to day school from boarding (or vice versa)

**Process:**

**Step 1: Parent Gives Notice**

- Formal withdrawal letter submitted (email or written)
- Required notice: 1 month before intended exit date
- If not given, some schools charge penalty fee (1 term fees)

**Step 2: Reason Discussion**

- Admin/principal meets with parent
- Understand true reason (improve retention if fixable issue)
- If financial: Offer payment plan, bursary option
- If dissatisfaction: Address concerns, retain if possible

**Step 3: Financial Clearance**

- Bursar calculates final dues
- If mid-term: Pro-rated fees
- Charge for any school property not returned
- Process refund if overpaid
- Issue clearance certificate

**Step 4: Records & Documents**

- Prepare transfer certificate
- Print all report cards
- Return medical records to parent
- Provide confirmation of withdrawal letter (for next school)

**Step 5: System Update**

- Student status → "withdrawn"
- Withdrawal date, reason recorded
- Enrollment closed
- Removed from class roster
- Parent retains portal access to records

### Involuntary Withdrawal (Expulsion)

**Grounds for Expulsion:**

- Serious disciplinary issues (violence, drugs, theft)
- Repeated academic dishonesty (cheating, plagiarism)
- Chronic misconduct despite interventions
- Endangering other students

**Due Process:**

**Step 1: Incident Documentation**

- Full report of issue(s) leading to expulsion consideration
- Witness statements
- Previous warnings, interventions attempted

**Step 2: Disciplinary Hearing**

- Convene disciplinary committee (Principal, Deputy, HODs, Board rep)
- Student and parent invited to hearing
- Present case, allow student to respond
- Committee deliberates

**Step 3: Decision**

- Options:
  - Expulsion
  - Suspension (fixed term, with conditions for return)
  - Final warning
- Decision communicated in writing

**Step 4: If Expulsion Upheld**

- Parent given notice period (e.g., withdraw by end of term)
- Financial settlement as per withdrawal process
- Records note reason: "expelled - disciplinary"
- Transfer certificate may indicate behavioral issues (ethical debate: some schools omit, others include)

**Step 5: Appeal**

- Parent right to appeal to school board
- Board reviews case
- Final decision

### Dropout Tracking & Prevention

**Dropout Indicators:**

System flags at-risk students based on:

- Declining attendance (<75%)
- Grade drop over consecutive terms
- Frequent disciplinary issues
- Fee payment irregularity (parent struggling financially)
- Guidance counselor notes (family stress)

**Early Intervention:**

**Step 1: At-Risk Identification**

- Automated alerts when student meets risk criteria
- Guidance counselor assigned to case

**Step 2: Student Meeting**

- Counselor meets with student
- Assess: personal issues, motivation, academic struggles
- Develop support plan

**Step 3: Parent Engagement**

- Contact parent, discuss concerns
- Collaborate on solutions:
  - Tutoring for academic issues
  - Counseling for personal issues
  - Fee payment plan for financial issues

**Step 4: Monitoring**

- Track progress against plan
- Regular check-ins
- Adjust interventions as needed

**Step 5: Escalation if No Improvement**

- Meeting with principal
- Consider: grade repetition, alternative school, vocational training referral

**Tracking Dropout Rates:**

- Critical metric for school quality
- Regional benchmarks (compare to similar schools)
- Report to board, address high dropout rates

---

## 7.7 Disciplinary Management

### Disciplinary System Overview

**Purpose:** Maintain safe, conducive learning environment while supporting student growth.

**Levels of Infractions:**

**Minor Infractions (Level 1):**

- Late to class
- Incomplete homework
- Minor uniform violations
- Disrespect (talking back once)
- Littering

**Consequence:** Verbal warning, detention, extra duty

**Moderate Infractions (Level 2):**

- Repeated minor infractions
- Cheating on classwork
- Fighting (minor altercation)
- Bullying (name-calling, pushing)
- Skipping class

**Consequence:** Written warning, detention, parent notification, temporary privilege loss

**Serious Infractions (Level 3):**

- Cheating on exams
- Theft
- Vandalism
- Serious bullying (planned, repeated)
- Substance possession (cigarettes, alcohol)
- Fighting causing injury

**Consequence:** Suspension (1-5 days), parent meeting, counseling mandatory, behavioral contract

**Severe Infractions (Level 4):**

- Violence (assault)
- Drug dealing
- Sexual misconduct
- Weapons
- Threats against staff/students

**Consequence:** Long suspension or expulsion, police involvement (if criminal)

### Incident Reporting & Recording

**Incident Report:**

When infraction occurs:

**Step 1: Witness/Staff Reports Incident**

- Teacher, admin, or student witness reports
- Report includes:
  - Student(s) involved
  - Date, time, location
  - Description of incident
  - Witnesses
  - Immediate action taken

**Step 2: Investigation (For Level 2+)**

- Designated staff (Deputy Principal, Disciplinary Master) investigates
- Interview student(s) involved
- Interview witnesses
- Gather evidence (CCTV if available, physical evidence)
- Document findings

**Step 3: Classification**

- Determine infraction level (1-4)
- Check student's disciplinary history:
  - First offense?
  - Repeat offense? (escalate consequence)
  - Pattern of behavior?

**Step 4: Consequence Decision**

- Apply consequence per school policy
- Factors:
  - Severity
  - Student's history
  - Age/maturity level
  - Remorse shown

**Step 5: Notification**

- Student informed of consequence
- Parent notified (email + call for Level 2+)
- Incident recorded in student's file

**Step 6: Consequence Implementation**

- Detention: Student reports at assigned time, supervised activity
- Suspension: Student sent home, parent picks up, return date set
- Counseling: Referral to guidance counselor
- Restitution: If damage, student/parent pays for repair

**Step 7: Follow-Up**

- After consequence served:
  - Student meets with staff (reflection discussion)
  - Behavioral contract for serious offenses
  - Counseling sessions if needed
- Monitor: subsequent behavior

### Disciplinary Records in Student Profile

**Linked to Student Record:**

- All incidents viewable in student profile
- Filter by: date range, type, severity
- Statistics:
  - Total incidents this year
  - By category
  - Trend: improving, worsening

**Privacy:**

- Disciplinary records confidential
- Access limited to:
  - Principal, Deputy, Disciplinary committee
  - Guidance counselor
  - Class teacher (for context)
  - Parent (their child only)
- NOT visible to other students, unrelated staff

**Impact on Academic Records:**

- Conduct grade on report card reflects disciplinary history
- Serious infractions noted in transfer certificate (policy varies)
- Character reference letters consider behavior (for college applications)

---

## 7.8 Alumni Management

### Alumni Data

**Transition to Alumni Status:**

Upon graduation:

- Student record flagged: alumni = true
- Graduation year recorded
- Last class/grade noted

**Ongoing Data Collection:**

**Post-Graduation Survey (Sent Periodically):**

- Current activity:
  - Further education (university, college, vocational)
    - Institution name
    - Course/major
    - Expected graduation year
  - Employment
    - Job title
    - Employer
    - Industry
  - Entrepreneurship
    - Business description
- Contact info updates (new phone, email, address)
- Achievements to celebrate
- Feedback on school preparation for life after

**Alumni Profile Enhancements:**

- Career progression timeline
- Higher education qualifications earned
- Notable achievements (awards, publications, leadership roles)
- Current location (city, country)
- Willingness to mentor current students
- Willingness to participate in alumni events
- Donation history (if alumni giving program)

### Alumni Engagement

**Alumni Portal Access:**

- Separate portal from student portal
- View own historical records:
  - Report cards
  - Certificates
  - Class photos
- Access alumni directory (opt-in basis)
- Event registrations
- Donation portal

**Alumni Directory:**

- Searchable database of alumni (privacy-respected)
- Filter by:
  - Graduation year
  - Class/stream
  - Current location
  - Industry/career field
- Networking opportunities
- Privacy settings: each alumni controls what's visible

**Alumni Events:**

- Homecoming/reunion (annual or every 5 years)
- Alumni vs. current students sports matches
- Career talks by successful alumni
- Fundraising galas
- Event management in system:
  - Event creation, invitations
  - RSVP tracking
  - Attendance registration

**Mentorship Programs:**

- Alumni volunteer as mentors for current students
- Career guidance
- College application help
- Internship/job shadowing opportunities
- Tracked in system: mentor-mentee pairings, session logs

**Alumni Giving/Donations:**

- Fundraising campaigns targeted to alumni
- Donation portal:
  - One-time or recurring
  - Project-specific (new library, scholarship fund)
  - Tax-deductible receipts
- Donor recognition (honor roll, naming opportunities)
- Track donation history per alumni

### Alumni Success Stories

**Showcasing Alumni Achievements:**

- Alumni spotlight feature
- Published on school website, newsletters
- Inspires current students
- Attracts prospective parents (evidence of school's impact)
- Data captured:
  - Alumni name, graduation year
  - Achievement (career milestone, academic honor, community service)
  - Quote/testimonial
  - Photo

**Impact Metrics:**

- % alumni in higher education
- % employment within 1 year of graduation
- Average starting salary (if data available)
- Notable alumni (CEOs, politicians, artists, etc.)
- Used in school marketing, accreditation reports

---

## 7.9 Student Data Privacy & Security

### Consent Management

**Data Collection Consent:**

At enrollment, parent/guardian consents to:

- Collection of student personal, academic, medical data
- Use of data for educational purposes
- Data sharing with authorized staff
- Data retention policies

**Optional Consents:**

- Photography/video for school publications
- Sharing contact info in class directories
- Participation in research/surveys
- Alumni data sharing

**Consent Tracking:**

- Each consent type tracked individually
- Date given, by whom
- Withdrawal option: parent can revoke consent
- System respects withdrawal (e.g., student photos not published if consent revoked)

### Access Control

**Role-Based Access to Student Data:**

**Principal/Admin:** Full access to all students in school

**Teachers:** Access to students in their assigned classes

- View: profile, grades (their subject), attendance
- Edit: grades for their subject, attendance for their classes
- NOT accessible: other teachers' grades, financial records, detailed medical info

**Guidance Counselor:** Access to all students (for welfare support)

- View: profile, attendance, grades, disciplinary records
- Special: counseling notes (private,

not visible to others)

**School Nurse:** Access to all students (for health management)

- View: medical records, allergies, medications
- NOT accessible: grades (unless medically relevant)

**Bursar/Finance:** Access to all students

- View: financial records, fee payments
- NOT accessible: grades, disciplinary records

**Parents:** Access ONLY to their own children

- View: profile, grades, attendance, report cards, invoices
- Cannot view: other students, even classmates

**Students:** Access to own record only (secondary level)

- View: own grades, attendance, timetable, assignments
- Cannot edit

### Data Retention & Deletion

**Active Student Data:**

- Retained indefinitely while student is enrolled

**Graduated/Transferred Students:**

- Historical records retained for minimum period:
  - Academic records: 10 years (for reference letters, transcript requests)
  - Financial records: 7 years (tax/audit requirements)
  - Disciplinary: 5 years

**Deletion Requests:**

- Parent right to request data deletion (GDPR/POPIA compliance)
- School evaluates:
  - Legal obligation to retain (exam records, financial)
  - Legitimate interest (alumni relations)
- If no legal basis: data anonymized or deleted
- Process documented

### Data Breach Response

**In Event of Breach (Unauthorized Access, Data Leak):**

**Step 1: Detection & Containment**

- Identify breach source
- Stop further access
- Secure systems

**Step 2: Assessment**

- Determine data affected: which students, what fields
- Assess risk to individuals (identity theft, harm)

**Step 3: Notification**

- If high risk: Notify affected parents within 72 hours
- Inform data protection authority (regulatory requirement)
- Provide guidance: what parents should do (monitor accounts, etc.)

**Step 4: Remediation**

- Fix vulnerability
- Enhance security measures
- Audit all access logs

**Step 5: Documentation**

- Record incident, response, lessons learned
- Update security policies

---

# 8. Staff & HR Management

_This section covers complete staff lifecycle from recruitment through retirement, including performance management, leave administration, and payroll integration (optional)._

## 8.1 Staff Lifecycle Overview

### Lifecycle Stages

**1. Recruitment (Vacancy → Offer)**

- Position requisition and approval
- Job posting
- Application collection
- Screening and interviews
- Background checks
- Job offer and acceptance

**2. Onboarding (Hired → Active)**

- Contract signing
- Document collection
- Orientation and training
- System access provisioning
- Probation period

**3. Active Employment**

- Teaching/administrative duties
- Performance reviews
- Professional development
- Promotions, transfers

**4. Leave & Absences**

- Annual leave
- Sick leave
- Maternity/paternity
- Study leave
- Sabbatical

**5. Exit (Resignation, Retirement, Termination)**

- Notice period
- Exit interview
- Clearance process
- Final settlement
- Alumni/retired staff tracking

---

## 8.2 Recruitment & Hiring

### Position Requisition

**Initiating Hiring Need:**

**Triggers:**

- Staff resignation (replacement)
- School expansion (new classes, increased enrollment)
- New program launch (new subject, department)
- Performance issues (termination of underperforming staff)

**Requisition Process:**

**Step 1: Department Head Identifies Need**

- Submits requisition form to Principal
- Specifies:
  - Position title (e.g., Mathematics Teacher)
  - Department
  - Reason for hire
  - Qualifications required
  - Preferred start date
  - Full-time vs part-time
  - Salary range (if known)

**Step 2: Budget Approval**

- Principal reviews against budget
- For network schools: May require owner/board approval
- If approved: Requisition status → approved
- If denied: Reason provided

**Step 3: Job Description Creation**

- HR/Admin prepares detailed job description:
  - Responsibilities
  - Qualifications (degree, certifications, experience)
  - Skills required
  - Reporting structure
  - Salary range
  - Benefits

### Job Posting & Application Collection

**Posting Channels:**

- School website careers page
- Education job boards (TeachersServiceCommission in Kenya, etc.)
- Social media (LinkedIn, Facebook, Twitter)
- Internal announcements (for existing staff promotions)
- University career centers
- Referral programs (staff refer candidates)

**Application Form:**

**Required Information:**

- Personal details: name, contact, address
- Educational qualifications:
  - Degrees, institutions, graduation years
  - Teaching certificates (TSC registration number in Kenya)
  - Professional development courses
- Work experience:
  - Previous schools/organizations
  - Positions held, dates
  - Responsibilities, achievements
  - Reason for leaving
- References:
  - At least 2 professional references
  - Name, position, organization, contact
- Cover letter
- Resume/CV upload
- Certificates upload

**Application Workflow:**

**Step 1: Candidate Applies**

- Fills online application form
- Uploads documents
- Submits application

**Step 2: Initial Screening**

- HR reviews applications
- Filters by:
  - Minimum qualifications met
  - Relevant experience
  - Complete application
- Application status:
  - Qualified (proceed to interview)
  - Not qualified (auto-reject email sent)
  - On hold (review later if need arises)

### Interview Process

**Interview Stages:**

**Stage 1: Phone/Video Screening (Optional)**

- Brief 15-20 minute call
- Verify interest, availability
- Discuss salary expectations
- Quick Q&A
- Decision: Proceed to in-person interview or reject

**Stage 2: In-Person Interview**

- Panel interview (Principal, Deputy, HOD, HR)
- Questions assess:
  - Subject knowledge (for teachers)
  - Classroom management skills
  - Alignment with school values
  - Cultural fit
- Teaching demonstration (for teaching positions):
  - Candidate teaches sample lesson (20-30 min)
  - Panel observes teaching style, engagement
- Interview notes recorded in system
- Panel rates: strong_yes, yes, maybe, no, strong_no

**Stage 3: Reference Checks**

- For shortlisted candidates only
- Contact provided references
- Verify: employment dates, position, performance, reason for leaving
- Ask: Would you rehire? Any concerns?
- Red flags: Negative feedback, unreachable references

**Stage 4: Background Checks**

- Certificate verification (confirm degrees are genuine)
- TSC registration check (Kenya) or equivalent
- Criminal background check (required for working with children)
- Credit check (optional, for finance roles)
- Social media review (check for inappropriate content)

### Job Offer & Acceptance

**Offer Decision:**

- Interview panel meets, discusses candidates
- Consensus on top candidate
- Principal approves offer
- HR prepares offer letter

**Offer Letter Contents:**

- Position title
- Department/subjects to teach
- Start date
- Contract type: permanent, fixed-term (1-3 years), probationary period (3-6 months)
- Salary: Gross monthly salary, payment schedule
- Benefits:
  - Medical insurance (self, dependents)
  - Housing allowance (if applicable)
  - Transport allowance
  - Retirement contributions (pension, NSSF)
  - Leave entitlement (annual, sick)
  - Professional development support
- Working hours,

teaching load (e.g., 24 lessons/week)

- Reporting structure
- Terms and conditions
- Acceptance deadline (typically 7-14 days)

**Offer Acceptance:**

- Candidate reviews offer
- Negotiation (if applicable): Salary, start date adjustments
- If accepted:
  - Signs offer letter
  - Returns signed copy
  - Application status → offer_accepted
- If declined:
  - Reason requested (feedback)
  - Offer extended to next candidate

---

## 8.3 Onboarding & Initial Employment

### Pre-Arrival Preparation

**Between Offer Acceptance and Start Date:**

**HR Actions:**

- Create staff record in system
- Assign employee ID (e.g., EMP-2024-045)
- Request documents:
  - Signed contract
  - Copies of certificates
  - ID/passport copies
  - Tax PIN (KRA PIN in Kenya)
  - Bank account details (for salary)
  - NSSF, NHIF numbers (Kenya social security)
  - Emergency contact information
- Prepare employee file (physical or digital folder)

**IT/Access Setup:**

- Create email account: firstname.lastname@school.domain
- Set up system login credentials
- Assign role and permissions in BrightPath
- Prepare desk, computer (if applicable)

**Onboarding Schedule:**

- Plan first week schedule
- Assign mentor/buddy (experienced teacher to guide newcomer)
- Schedule orientation sessions

### First Day/Week Orientation

**Day 1: Welcome & Admin**

- Welcome by Principal/HR
- Office tour (staff room, classrooms, facilities)
- ID card issuance
- Key/access card distribution
- Handbook review:
  - School policies, code of conduct
  - Dress code
  - Attendance, punctuality expectations
  - Leave policies
  - Safeguarding & child protection policies
- Sign acknowledgment of policies

**Week 1: Role-Specific Training**

- Introduction to colleagues (department meeting)
- Class assignments revealed
- Textbook, curriculum materials provided
- Training on:
  - BrightPath platform (how to mark attendance, enter grades)
  - School management system
  - Classroom technology (projector, smartboards)
  - Safety protocols (fire drill, emergency procedures)
- Shadow experienced teacher (observe lessons)

**Week 2-4: Gradual Responsibility**

- Start teaching with mentor support
- Regular check-ins with HOD
- Feedback on initial performance

### Probation Period

**Duration:** Typically 3-6 months

**Purpose:** Assess if new staff meets expectations before confirming permanent employment

**Probation Workflow:**

**Month 1 Review:**

- HOD meets with new staff
- Discuss: settling in, challenges, support needed
- Informal feedback on performance
- Document meeting notes

**Month 3 Review (Mid-Probation):**

- Formal review meeting (HOD + Principal)
- Assess:
  - Teaching effectiveness (lesson observations)
  - Punctuality, attendance
  - Collegiality, teamwork
  - Adherence to policies
- Rating: on_track, needs_improvement, not_meeting_expectations
- If needs_improvement: Performance improvement plan initiated

**End of Probation Review:**

- Comprehensive evaluation
- Decision:
  - **Confirm Employment:** Permanent contract starts
  - **Extend Probation:** Additional 1-3 months if close to standard
  - **Terminate:** Did not meet expectations, employment ends
- Employee notified in writing
- If confirmed: Congratulations email, benefits fully activate

---

## 8.4 Performance Management

### Annual Performance Review Cycle

**Performance Review Periods:**

- Annual reviews (end of academic year)
- Optional: Mid-year check-ins

**Performance Criteria (Teaching Staff):**

**1. Instructional Quality (40%)**

- Lesson planning and preparation
- Teaching methods effectiveness
- Student engagement
- Assessment and feedback to students
- Use of technology, resources

**2. Student Outcomes (30%)**

- Class performance in exams (mean grade, pass rate)
- Student progress (improvement from prior years)
- Students' feedback (optional, for secondary level)

**3. Professional Conduct (20%)**

- Punctuality, attendance
- Adherence to policies
- Collegiality, teamwork
- Communication with parents
- Participation in school events

**4. Professional Development (10%)**

- Continuing education (courses, workshops attended)
- Sharing best practices with colleagues
- Innovation in teaching

**Performance Criteria (Non-Teaching Staff):**

- Job-specific KPIs (e.g., Bursar: financial accuracy, timely reporting)
- Professionalism, reliability
- Collaboration
- Initiative, problem-solving

### Performance Review Process

**Step 1: Self-Assessment**

- Staff member completes self-assessment form
- Reflects on achievements, challenges
- Sets goals for next year

**Step 2: Supervisor Evaluation**

- HOD (for teachers) or direct supervisor completes evaluation form
- Rates each criterion (1-5 scale: needs improvement to exceeds expectations)
- Provides examples, evidence

**Step 3: Lesson Observations (For Teachers)**

- HOD conducts formal lesson observations (2-3 per year)
- Observation notes:
  - Strengths observed
  - Areas for improvement
  - Recommendations
- Post-observation discussion with teacher

**Step 4: Review Meeting**

- Staff + Supervisor meet (30-60 minutes)
- Discuss evaluation, self-assessment
- Identify areas of agreement/disagreement
- Set goals for upcoming year (SMART goals)
- Discuss professional development needs
- Staff signs evaluation form (acknowledges receipt, may add comments)

**Step 5: Ratings Aggregation**

- Overall performance rating calculated:
  - Exceeds expectations (4.5-5.0)
  - Meets expectations (3.5-4.4)
  - Needs improvement (2.5-3.4)
  - Does not meet expectations (<2.5)

**Step 6: Consequences Based on Rating**

**Exceeds Expectations:**

- Commendation letter
- Salary increase (if budget allows)
- Bonus (performance bonus)
- Consideration for promotion/leadership roles
- First priority for professional development opportunities

**Meets Expectations:**

- Standard salary increment (annual)
- Continued employment

**Needs Improvement:**

- Performance Improvement Plan (PIP) initiated
- Specific goals, timeline (3-6 months)
- Regular check-ins
- Support provided (mentoring, training)
- Re-evaluation at end of PIP period
- If improved: Resume normal status
- If not improved: May lead to termination

**Does Not Meet Expectations:**

- Serious performance issues
- Immediate PIP or termination proceedings
- Contract non-renewal (if fixed-term)

### Performance Improvement Plan (PIP)

**PIP Structure:**

**Goals:** Specific, measurable objectives

- Example: "Improve student pass rate from 60% to 75% by end of term"
- Example: "Reduce late arrivals from 5/month to 0"

**Timeline:** 3-6 months

**Support:** Resources, training, mentoring provided

**Check-ins:** Weekly or bi-weekly progress meetings

**Documentation:** All meetings, progress notes recorded

**Outcome:**

- Success: Performance improved, PIP lifted
- Partial success: PIP extended
- Failure: Employment terminated for cause

---

## 8.5 Leave Management

### Leave Types

**Annual Leave (Vacation):**

- Entitlement: Typically 21-30 days per year (varies by country labor laws)
- Accrual: Monthly or all at start of year
- Use: Must be taken during school holidays (for teaching staff)
- Carry-over: Some schools allow 5-10 days carry-over to next year, rest forfeited
- Approval: HOD → Principal

**Sick Leave:**

- Entitlement: 7-14 days per year with pay
- Beyond entitlement: Unpaid or requires medical board certification
- Medical certificate required: For absences >2 consecutive days
- Emergency: Can take without prior approval, but must notify school and provide certificate later

**Maternity Leave:**

- Entitlement: 3 months (90 days) as per Kenya Employment Act (varies by country)
- Paid: Full salary or portion (depends on school policy, law)
- Application: Notify school at least 1 month before due date
- Certificate: Medical certificate with expected delivery date required
- Return: Can request unpaid extension (1-3 months additional)

**Paternity Leave:**

- Entitlement: 2 weeks (14 days) upon birth of child
- Paid: Full salary
- Application: Notify school, provide birth certificate

**Compassionate Leave:**

- Reason: Death of immediate family member (parent, spouse, child, sibling)
- Entitlement: 3-7 days
- Paid
- Application: Verbal notification, followed by written request + death certificate

**Study Leave:**

- Reason: Attend professional development, further education (Masters, PhD)
- Duration: Varies (short courses: few days; degrees: semester/year)
- Pay: Depends on agreement (paid, partially paid, unpaid)
- Terms: May require bond (staff commits to stay X years after funded study)
- Approval: Principal → Board

**Sabbatical Leave:**

- For long-serving staff (typically 7-10 years continuous service)
- Duration: 3-12 months
- Unpaid (unless special arrangement)
- Purpose: Rest, travel, personal projects, research
- Approval: Principal → Board

**Unpaid Leave:**

- For personal reasons not covered by other leave types
- Approval at school's discretion

### Leave Application Process

**Step 1: Staff Requests Leave**

- Logs into HRM system
- Navigates to "Request Leave"
- Selects leave type
- Specifies: Start date, end date, number of days
- Provides reason/justification
- For sick leave: Uploads medical certificate
- Submits request → status: pending

**Step 2: Approval Workflow**

**For teaching staff:**

- Request sent to HOD for review
- HOD checks:
  - Leave balance (sufficient days available?)
  - School calendar (exams, critical events)
  - Coverage: Who will cover classes?
- HOD can:
  - Approve → Forward to Principal
  - Reject → Provide reason
  - Request modification (change dates)

**Principal Reviews:**

- Final approval authority
- Approves or rejects
- Once approved: Leave request status → approved

**For non-teaching staff:**

- Direct supervisor approves

**Step 3: Notification**

- Staff receives email notification of approval/rejection
- Calendar updated (leave dates blocked)
- Leave balance deducted

**Step 4: Coverage Arrangement (For Teachers)**

- Substitute teacher assigned to cover classes
- Or: Lessons redistributed to other staff
- Timetable adjusted temporarily

**Step 5: Upon Return**

- Staff marks return in system
- For sick leave >3 days: Submits fitness-to-return certificate from doctor

### Leave Balance Tracking

**Leave Balances Displayed in Staff Profile:**

- Annual leave: 15 days remaining (out of 30)
- Sick leave: 10 days remaining
- Maternity/paternity: Eligible (yes/no based on recent usage)
- Carry-over days from previous year

**Automatic Accrual:**

- System automatically credits leave days per policy
- Example: 2.5 days per month for annual leave

**Expiry Warnings:**

- Notifications sent to staff:
  - "You have 10 days of leave expiring on Dec 31. Please plan your leave."

---

## 8.6 Payroll Management (Optional Module)

_Note: Payroll can be handled externally (accountant, payroll service). This section describes integration if done in-system._

### Salary Structure

**Components:**

**Basic Salary:**

- Core monthly salary
- Fixed amount per employment contract

**Allowances (Additions):**

- Housing allowance (if school doesn't provide housing)
- Transport allowance (commuting costs)
- Lunch allowance
- Responsibility allowance (for HODs, class teachers)
- Hardship allowance (for remote/difficult schools)

**Deductions:**

- **Statutory:**
  - Income tax (PAYE - Pay As You Earn)
  - Social security (NSSF in Kenya)
  - Health insurance (NHIF in Kenya)
- **Voluntary:**
  - Pension/retirement savings (beyond statutory)
  - Staff loan repayments (school may offer salary-advance loans)
  - SACCO contributions (savings cooperative)
  - Union dues

**Gross Pay:** Basic + All Allowances

**Net Pay:** Gross - All Deductions

### Payroll Processing Workflow

**Monthly Cycle:**

**Step 1: Attendance & Hours Verification (By Day 25)**

- HR reviews staff attendance for the month
- Absences, unpaid leave deducted
- Overtime calculated (if applicable, e.g., exam invigilation outside hours)

**Step 2: Payroll Calculation (Day 26)**

- System calculates gross pay for each staff member
- Applies deductions based on tax brackets, rates
- PAYE calculated using tax authority formula
- Net pay computed

**Step 3: Approval (Day 27)**

- Bursar/Finance reviews payroll report
- Validates: total cost within budget
- Principal approves payroll

**Step 4: Bank Transfer Initiation (Day 28-30)**

- Finance prepares bank transfer file
- Lists: Staff name, account number, net pay
- Submits to bank (bulk payment)

**Step 5: Payslip Generation (Day 30/1st)**

- System generates payslips for each staff
- Payslip shows: Gross, deductions breakdown, net pay
- Staff access via portal -> download PDF

**Step 6: Bank Transfer Execution (1st of Month)**

- Bank processes payments
- Staff receives salary in account

**Step 7: Statutory Remittances (By 9th)**

- School remits deducted taxes to tax authority (KRA in Kenya)
- Remits NSSF, NHIF to respective bodies
- Failure to remit on time: Penalties

### Payslip Contents

**Staff Details:**

- Name, employee ID
- Department, position

**Pay Period:** E.g., January 2025

**Earnings:**

- Basic salary: KES 50,000
- Housing allowance: KES 15,000
- Transport: KES 5,000
- Gross pay: KES 70,000

**Deductions:**

- PAYE: KES 8,500
- NSSF: KES 1,080
- NHIF: KES 1,700
- Staff loan repayment: KES 5,000
- Total deductions: KES 16,280

**Net Pay:** KES 53,720

**Bank Details:** Account number, bank name

### Salary Advances & Loans

**Staff Emergency Loan:**

- For unexpected expenses (medical, funeral, etc.)
- Maximum: Up to 50% of monthly salary or 2 months' salary
- Repayment: Deducted monthly over 3-12 months
- Interest: None or low (10-15% annual for extended repayment)

**Loan Application Process:**

- Staff submits request (amount, reason, repayment period)
- Principal approves
- Agreement signed
- Loan disbursed (deducted from next payroll)
- Repayment auto-deducted each month

**Loan Tracking:**

- Staff profile shows active loans, outstanding balance
- Loan repayment schedule

---

## 8.7 Professional Development

### PD Opportunities

**Internal Training:**

- Subject-specific workshops (e.g., new Math curriculum training)
- Pedagogy training (classroom management, differentiated instruction)
- Technology training (using smartboards, educational software)
- Safeguarding, child protection annual training

**External Courses:**

- Conferences (national education conferences)
- University courses (postgraduate certificates, diplomas)
- Online courses (Coursera, edX for teacher upskilling)

**Mentorship Programs:**

- New teachers paired with experienced mentors
- Peer observation (teachers observe each other, share feedback)

### PD Request & Approval

**Process:**

**Step 1: Staff Identifies Opportunity**

- Finds course/conference relevant to role
- Submits PD request:
  - Course name, provider
  - Dates, location
  - Cost breakdown (registration, travel, accommodation)
  - Relevance to role, expected benefit
  - Study leave required (if multi-day)

**Step 2: Supervisor Review**

- HOD recommends approve/reject
- Considers: budget, course relevance, staff performance

**Step 3: Budget Approval**

- Principal/Bursar checks: PD budget available?
- If yes: Approve
- If no: Defer or reject

**Step 4: Attendance**

- If approved: Staff attends course
- School pays fees (directly or reimburses staff)

**Step 5: Post-Training Report**

- Staff submits report: What was learned, how it applies to role
- May be asked to present key takeaways to colleagues

**PD Tracking:**

- All courses attended recorded in staff profile
- Certificates uploaded
- Counts toward performance review

---

## 8.8 Staff Exit Process

### Resignation

**Staff Resigns:**

**Step 1: Resignation Letter**

- Staff submits formal resignation letter
- Specifies: Last working day (after notice period)
- Reason (optional)
- Notice period: Typically 1-3 months (per contract)

**Step 2: Acceptance & Handover Plan**

- Principal accepts resignation
- Discusses: Handover process
- Identifies replacement need (start recruitment)

**Step 3: Exit Interview (Optional)**

- HR/Principal meets with resigning staff
- Asks: Reason for leaving (if not stated), feedback on school
- Data used to improve retention

**Step 4: Clearance Process**

- Staff must clear all obligations:
  - Return school property (laptop, keys, textbooks, ID card)
  - Complete grade entry if mid-year
  - Handover class to replacement or colleague
  - Clear any outstanding staff loans
- Departments sign clearance form:
  - Library: No outstanding books
  - ICT: Equipment returned
  - Finance: No debts

**Step 5: Final Settlement**

- Calculate final pay:
  - Salary up to last working day
  - Unused leave days payout (if policy allows)
  - Any bonuses due
- Deduct: Outstanding loans, advances
- Process final payment

**Step 6: Letter of Service/Reference**

- Upon request, school provides:
  - Certificate of service (dates employed, position)
  - Reference letter (performance, character)

**Step 7: System Update**

- Staff status → resigned
- End date recorded
- Access to systems revoked
- Staff moved to alumni database (for future networking)

### Retirement

**Voluntary Retirement:**

- Staff reaches retirement age (typically 60-65 years) or chooses early retirement

**Process:**

- Similar to resignation, but with:
  - Retirement benefits payout (pension, gratuity)
  - Retirement party/ceremony (appreciation of service)
  - Retiree may be given honorary title (e.g., Emeritus)

**System Update:**

- Status → retired
- Retained in alumni for reunions, events

### Termination (For Cause)

**Grounds:**

- Gross misconduct (theft, violence,inappropriate behavior)
- Poor performance (despite PIP)
- Breach of contract

**Process:**

- Investigation, disciplinary hearing
- Staff given opportunity to respond
- If termination upheld:
  - Notice period waived (dismissed immediately) or served
  - No reference letter (or neutral letter only confirming employment dates)
  - Final pay (no bonus, leave payout only if required by law)
- Status → terminated

---

## 8.9 Staff Records & Data Management

### Staff Master Record

**Personal Information:**

- Full legal name
- Employee ID
- Date of birth
- Gender
- Nationality, ID number
- Contact: phone, personal email, address
- Emergency contact: name, relationship, phone
- Photo

**Employment Details:**

- Position/job title
- Department
- Subjects taught (for teachers)
- Employment type: full-time, part-time, contract
- Contract start date
- Contract end date (if fixed-term)
- Employment status: probation, active, resigned, retired, terminated
- Reporting to (supervisor)
- Salary grade

**Qualifications:**

- Degrees, institutions, years
- Certifications, licenses (TSC number)
- Training courses completed

**Performance History:**

- Annual evaluation scores
- Lesson observation notes
- Commendations, warnings

**Leave History:**

- All leave requests (approved, dates, type)
- Current leave balances

**Financial:**

- Bank account details
- Tax PIN, NSSF, NHIF numbers
- Salary structure
- Active loans

**Documents:**

- Signed contract (PDF)
- Certificates, transcripts
- ID copies
- Clearance certificates

### Access Control

**Who can view staff records:**

**Principal/Owner:** Full access to all staff

**HR/Admin:** Full access for operational needs

**HOD:** View teachers in their department

- Access: performance reviews, leave requests
- Cannot view: salary details

**Staff (Self):** View own record only

- See: personal info, leave balance, payslips, performance reviews
- Edit: Limited (update phone, address only)

**Finance/Bursar:** View all staff

- Access: Salary, banking, deductions
- Cannot view: Performance reviews

---

## 8.8 Payroll Processing Workflow

_This subsection details the complete payroll processing workflow from salary calculation to disbursement._

### Payroll Overview

**Payroll Cycle:**

- Monthly payroll for permanent staff
- Bi-weekly or hourly for temporary/contract staff
- End-of-month processing deadline
- Salary payment: Last working day of month or 1st of next month

### Payroll Calculation Process

**Step 1: Salary Data Collection**

System aggregates for each staff member:

- Base salary (from `staff.salary` field)
- Allowances (housing, transport, lunch, etc.)
- Overtime hours (if applicable)
- Bonuses/commissions
- Advances to be recovered
- Loan repayments

**Step 2: Deductions Calculation**

**Statutory Deductions (Kenya Example):**

1. **PAYE (Pay As You Earn) - Income Tax:**

   - Progressive tax rates based on gross salary
   - Tax bands (example Kenya 2024):
     - 0 - KES 24,000: 10%
     - 24,001 - 32,333: 25%
     - 32,334+: 30%
   - Personal relief: KES 2,400/month deducted from tax
   - System calculates based on current tax tables

2. **NSSF (National Social Security Fund):**

   - Employee contribution: 6% of pensionable pay
   - Employer contribution: 6% (not deducted from salary)
   - Maximum pensionable pay: KES 18,000 (example)
   - Capped contribution

3. **NHIF (National Hospital Insurance Fund):**

   - Fixed amount based on salary band
   - Example: KES 6,000-7,999 salary = KES 300 contribution
   - Monthly deduction

4. **Housing Levy (if applicable):**
   - 1.5% of gross salary
   - Recent Kenya requirement

**Voluntary Deductions:**

- SACCO contributions
- Loan repayments
- Staff welfare fund
- Salary advances recovery
- Insurance premiums
- Pension top-ups

**Formula:**

```
Gross Pay = Base Salary + Allowances + Overtime + Bonuses
Taxable Income = Gross Pay - Non-taxable allowances
PAYE = (Tax on Taxable Income) - Personal Relief
Net Pay = Gross Pay - (PAYE + NSSF + NHIF + Housing Levy + Other Deductions)
```

**Step 3: Payslip Generation**

**Payslip Content:**

- Employee details: Name, ID, KRA PIN, NSSF No., Department
- Period: Month/Year
- Earnings breakdown:
  - Basic salary
  - Each allowance listed
  - Overtime
  - Bonuses
  - **Gross Pay total**
- Deductions breakdown:
  - PAYE
  - NSSF
  - NHIF
  - Housing levy
  - Loan repayments
  - Other deductions
  - **Total Deductions**
- **Net Pay** (amount to be paid)
- Payment method: Bank transfer, M-Pesa, Cash
- Year-to-date totals (cumulative)

**Format:** PDF generated from payroll data, sent via email and available for download in staff portal

### Payroll Approval Workflow

**Step 1: Payroll Officer Prepares**

1. Run payroll calculations
2. Generate draft payslips
3. Generate payroll summary report
4. Review for errors/anomalies

**Step 2: HOD/Principal Review**

1. Review payroll summary
2. Check for new staff, exits, salary changes
3. Verify deductions accuracy
4. Approve or request corrections

**Step 3: Final Approval**

1. School owner/finance committee approves
2. Digital signature on payroll report
3. Payroll locked (no further changes)

**Step 4: Disbursement Authorization**

- Payroll approved → Generate bank file
- Schedule payments

### Bank File Generation

**Purpose:** Automated bulk salary transfers to staff bank accounts

**File Format:**

- CSV or text file in bank-specific format
- Contains: Employee name, bank account number, bank code, amount
- One transaction per employee

**Example Bank File (CSV):**

```
Employee_Name,Account_Number,Bank_Code,Branch_Code,Amount
John Kamau,1234567890,01,001,85000.00
Mary Wanjiru,0987654321,11,023,62000.00
```

**Process:**

1. System generates bank file from approved payroll
2. Finance officer downloads file
3. Uploads to bank's online platform
4. Bank processes bulk transfer
5. Staff receive salaries same day/next day

**Alternative: M-Pesa Bulk Payment**

- For schools paying via mobile money
- Similar file format with phone numbers
- Daraja API B2C bulk transfer
- Cheaper for smaller amounts

### Payroll Reports

**Generated Monthly:**

1. **Payroll Summary Report:**

   - Total gross pay
   - Total deductions by type
   - Total net pay
   - Headcount
   - Comparison to previous month

2. **Statutory Remittances Report:**

   - Total PAYE to remit to KRA
   - Total NSSF to remit
   - Total NHIF to remit
   - Total Housing Levy
   - Due dates for each

3. **Cost Center Report:**

   - Payroll costs by department
   - Budget vs. actual
   - Variance analysis

4. **Individual Payslips:**
   - One PDF per employee
   - Emailed individually

### Statutory Compliance

**Monthly Remittances:**

Schools must remit deductions to government:

- **PAYE to KRA:** By 9th of following month
- **NSSF:** By 15th of following month
- **NHIF:** By 9th of following month
- **Housing Levy:** By 9th of following month

**System Features:**

- Automated reminders for payment deadlines
- Generate remittance statements
- Track payment status (paid/pending/overdue)
- Penalties calculated for late remissions

**Annual Reporting:**

- P9 forms (tax deduction certificates) for each employee
- Submitted to KRA annually
- Available for staff download (for personal tax returns)

### Edge Cases & Special Scenarios

**Mid-Month Joins:**

- Prorated salary calculation
- Example: Joined 15th of 30-day month = 15/30 \* monthly salary

**Mid-Month Exits:**

- Final settlement calculation
- Prorated salary + leave payout + gratuity (if applicable)
- Exit clearance required before final pay

**Unpaid Leave:**

- Deduct absent days from salary
- Formula: (Monthly salary / working days) \* absent days

**Salary Advances:**

- Record advance payment
- Recover via installments (e.g., KES 10,000 advance, recover KES 2,500/month for 4 months)
- Track in `advances` field

---

# 9. Finance & Payments

_This section covers the complete financial management system including fee structures, invoicing, payment processing, financial reporting, and accounting integration._

## 9.1 Finance Module Overview

### Core Financial Functions

The Finance module manages all monetary transactions and financial operations for the school:

**Revenue Management:**

- Fee structure definition & management
- Invoice generation & distribution
- Payment collection (multiple methods)
- Fee waivers & scholarships
- Discounts & promotions

**Expense Tracking:**

- Operating expenses
- Staff salaries (if payroll module enabled)
- Vendor payments
- Utility bills
- Maintenance costs

**Financial Reporting:**

- Fee collection reports
- Outstanding balances
- Cash flow statements
- Profit & loss statements
- Budget vs. actual analysis

**Key Stakeholders:**

- **Bursar/Finance Officer:** Primary user, manages all financial operations
- **Principal/Head:** Review financial reports, approve scholarships
- **Parents:** View invoices, make payments, check balances
- **Accountant:** Generate statutory reports, reconcile accounts

---

## 9.2 Fee Structure Management

### Fee Categories

Schools charge various fee categories. BrightPath supports flexible fee structuring:

**Common Fee Types:**

**1. Tuition Fees:**

- Core academic instruction fees
- Varies by grade level (primary vs. secondary)
- Can vary by curriculum (national vs. international programs like IGCSE)

**2. Boarding Fees (if applicable):**

- Accommodation charges
- Meals (breakfast, lunch, dinner)
- Boarding supplies (bedding, toiletries)

**3. Transport Fees:**

- School bus services
- Per...term or annual charge
- May vary by route/distance

**4. Activity Fees:**

- Sports, clubs, extracurricular activities
- Field trips, excursions
- Music/arts programs

**5. Examination Fees:**

- Internal school exams
- National exams (KCPE, KCSE registration fees)
- International exams (IGCSE, A-Level)

**6. Miscellaneous:**

- Uniforms
- Books & materials
- Technology fees (computer lab, internet)
- Library fees
- Medical insurance
- Security fees

### Fee Structure Configuration

**Admin Configuration Process:**

**Step 1: Create Fee Categories**

- Define fee types (Tuition, Boarding, Transport, etc.)
- Set whether fee is mandatory or optional
- Set whether fee is one-time or recurring

**Step 2: Set Amounts per Grade Level**

- Different grades can have different fee amounts
- Example:
  - Grade 1-3: Tuition KES 40,000 per term
  - Grade 4-6: Tuition KES 45,000 per term
  - Grade 7-9: Tuition KES 50,000 per term

**Step 3: Set Term/Annual Billing**

- Schools in Kenya typically bill per term (3 terms/year)
- Some schools offer annual payment with discounts
- BrightPath supports both models

**Step 4: Configure Discounts**

- Sibling discounts (e.g., 10% off for 2nd child, 15% for 3rd+)
- Early payment discounts (e.g., 5% off if paid before start of term)
- Bulk payment discounts (pay full year upfront)

**Example Fee Structure:**

**Grade 5 Annual Fees:**

- Tuition: KES 60,000 (KES 20,000 per term x 3)
- Boarding: KES 45,000 (KES 15,000 per term x 3)
- Transport: KES 18,000 (KES 6,000 per term x 3)
- Activity Fee: KES 6,000 (annual)
- **Total:** KES 129,000 per year

**With Sibling Discount (2nd child):**

- Total before discount: KES 129,000
- Discount: 10% (KES 12,900)
- **Final Amount:** KES 116,100

---

## 9.3 Invoicing System

### Invoice Generation

**Automated Invoice Creation:**

**Trigger:** Start of each term

**Process:**

**Step 1: Identify Students**

- System identifies all enrolled students for the upcoming term
- Filters by enrollment status (active students only)

**Step 2: Apply Fee Structure**

- Determines applicable fees based on student's grade
- Adds mandatory fees (tuition, boarding if applicable)
- Adds optional fees (if student registered for transport, activities)

**Step 3: Calculate Discounts**

- Applies sibling discounts if applicable
- Applies early payment discounts (if enabled for pre-term payments)
- Applies any custom discounts (scholarship, staff child)

**Step 4: Generate Invoice**

- Creates invoice record in database
- Assigns unique invoice number (e.g., INV-T2-2024-001)
- Sets due date (typically 2 weeks before term starts)

**Step 5: Distribute Invoice**

- Sends invoice to parents via:
  - Email (PDF attachment)
  - In-app notification with download link
  - SMS (summary + link to view full invoice)
- Parents can view invoice in parent portal

### Invoice Details

**Invoice Structure:**

**Header:**

- School name, logo, contact details
- Invoice number, date issued
- Due date
- Student name, admission number, grade

**Line Items:**

```
Description              Amount (KES)
-----------------------------------
Tuition - Term 2 2024      20,000
Boarding - Term 2 2024     15,000
Transport - Term 2 2024     6,000
Activity Fee - Term 2       2,000
-----------------------------------
Subtotal                   43,000
Discount (Sibling 10%)     (4,300)
-----------------------------------
Total Amount Due           38,700
```

**Previous Balance:**

- If student has outstanding balance from previous terms, it's added:

```
Current Term Charges       38,700
Previous Balance           12,000
-----------------------------------
Total Amount Due           50,700
```

**Payment Instructions:**

- M-Pesa Paybill number
- Bank account details
- Cash payment location & hours
- Payment reference (student admission number)

**Footer:**

- School policies (late payment penalties, refund policy)
- Contact for queries

---

## 9.4 Payment Processing

### Payment Methods

BrightPath supports multiple payment methods to accommodate different parent preferences:

**1. Mobile Money (M-Pesa, MTN MoMo, Airtel Money, etc.)**

Most common in Africa. See Section 12.1 for detailed M-Pesa integration.

**Payment Flow:**

- Parent initiates M-Pesa payment via Paybill or STK Push
- Payment notification received by BrightPath
- System auto-reconciles payment to student account
- Receipt generated & sent to parent

**2. Bank Transfer**

**Process:**

- Parent transfers money to school's bank account
- Includes student admission number in payment reference
- School receives bank statement (daily or weekly)
- Bursar manually reconciles payments or uses bank integration API
- Updates student account in BrightPath
- Issues receipt

**Reconciliation Challenges:**

- Parents forget to include reference → Manual matching required
- Names don't match exactly (parent's name vs. student name)
- BrightPath provides reconciliation dashboard showing unmatched payments

**3. Cash Payments**

**Process:**

- Parent visits school bursar's office
- Pays cash
- Bursar enters payment in BrightPath:
  - Selects student
  - Enters amount
  - Selects "Cash" as payment method
  - Generates receipt number
- System prints receipt (2 copies: parent + school)
- Cash stored in safe, deposited to bank regularly

**Security Measures:**

- Two-person cash handling (bursar + witness)
- Daily cash counts & reconciliation
- Regular bank deposits (minimize cash on-site)

**4. Cheque**

Less common but still used:

- Similar process to cash
- Cheque details recorded (cheque number, bank, date)
- Marked as "pending" until cleared
- Updated to "cleared" once bank confirms

**5. Card Payments (Optional)**

Via Stripe, Paystack, Flutterwave:

- Parent pays via credit/debit card through online portal
- PCI DSS compliant (BrightPath doesn't handle card details)
- Payment gateway processes, sends confirmation
- Auto-reconciled in BrightPath

### Payment Allocation

**How Payments Are Applied:**

**Scenario:** Student owes KES 50,700 (current term + previous balance)

Parent pays KES 30,000.

**Allocation Logic:**

**Option 1: Apply to Oldest Debt First (Default)**

- Previous balance: KES 12,000 → Fully paid
- Remaining KES 18,000 applied to current term
- New balance: KES 32,700 (current term partially paid)

**Option 2: Pro-Rata Across All Items**

- Payment split proportionally across all fee items
- Ensures all categories partially paid

**Option 3: Specific Allocation**

- Parent specifies what fee they're paying (e.g., "Tuition only")
- Applied to that specific fee category

**BrightPath Default:** Oldest debt first (industry standard)

**Admin Override:**

- Bursar can manually allocate payment differently if needed

---

## 9.5 Fee Collection Tracking

### Outstanding Balances

**Real-Time Balance Tracking:**

Every student has a running balance:

```
Total Invoiced: KES 129,000
Total Paid:     KES 80,000
----------------------------
Balance Due:    KES 49,000
```

**Overdue Detection:**

- Invoices have due dates
- If due date passes without full payment → Status: Overdue
- Triggers automated reminders

**Aging Report:**

Shows how long balances have been outstanding:

```
Student Name    Current   30 Days   60 Days   90+ Days   Total
---------------------------------------------------------------
Jane Doe        10,000    5,000     0         3,000      18,000
John Smith      0         0         12,000    0          12,000
```

Helps identify:

- Recent vs. chronic late payers
- Accounts requiring urgent follow-up

### Collection Strategies

**Automated Reminders:**

**Before Due Date:**

- 7 days before: Friendly reminder SMS
- 1 day before: Email reminder

**After Due Date:**

- Day after due date: Overdue notice (SMS + email)
- 1 week overdue: 2nd reminder + request to contact bursar
- 2 weeks overdue: Final notice (may include late fees)

**Manual Follow-Up:**

For persistent non-payment:

- Phone call from bursar
- In-person meeting with parent
- Payment plan negotiation

**Consequences (School Policy):**

Varies by school, but common policies:

- Late payment fees (e.g., 2% per month on overdue amount)
- Student excluded from exams until fees paid
- Report card withheld
- Suspension (last resort, controversial)

BrightPath tracks policy enforcement but doesn't automatically implement consequences (requires manual action to respect ethical considerations).

---

## 9.6 Refunds & Credit Notes

### Refund Scenarios

**When Refunds Occur:**

**1. Student Withdraws Mid-Term:**

- Parent paid full term fees
- Student leaves after 2 weeks
- School refunds unused portion (minus non-refundable fees)

**2. Overpayment:**

- Parent accidentally pays more than invoiced
- Excess amount refunded or applied as credit for next term

**3. Cancellation of Service:**

- Student opts out of transport mid-term
- Refund for unused transport fees

**4. Fee Adjustment:**

- Invoice error (overcharged)
- Correction via credit note

### Refund Processing

**Process:**

**Step 1: Refund Request**

- Parent submits refund request (via portal or in-person)
- Provides reason, documentation if needed

**Step 2: Review**

- Bursar reviews request
- Checks school refund policy
- Calculates refundable amount

**Step 3: Approval**

- Principal approves refunds over certain threshold (e.g., > KES 10,000)
- Auto-approved for small amounts

**Step 4: Refund Issuance**

- **M-Pesa:** Direct transfer to parent's mobile number
- **Bank Transfer:** Transfer to parent's bank account
- **Cheque:** Issue school cheque
- **Cash:** Rare, only for small amounts

**Step 5: Record in System**

- Create refund transaction
- Updates student account balance
- Generates refund receipt

### Credit Notes

**Alternative to Cash Refund:**

School issues credit note instead of cash refund:

- Credit amount sits in student's account
- Applied to future invoices
- Reduces next term's balance

**Example:**

- Refund due: KES 5,000
- School issues credit note
- Next term invoice: KES 40,000
- Credit applied: -KES 5,000
- **Amount due:** KES 35,000

---

## 9.7 Scholarships & Financial Aid

### Scholarship Management

**Types of Scholarships:**

**1. Merit-Based:**

- Awarded to top performers
- Criteria: Academic grades, performance in exams
- Renewable based on maintaining performance

**2. Need-Based:**

- For students from low-income families
- Requires financial documentation (parent income statements)
- Covers partial or full tuition

**3. Sports/Arts Scholarships:**

- For talented athletes, musicians, artists
- Encourages excellence in non-academic areas

**4. Staff Children:**

- Discounts for children of school staff
- Common benefit: 50-100% fee waiver

**5. Siblings:**

- Discounts for families with multiple children in school
- Applied automatically

### Scholarship Application Process

**Step 1: Application**

- Parent/student submits scholarship application
- Provides:
  - Academic records (for merit scholarships)
  - Financial information (for need-based)
  - Achievements (for sports/arts)

**Step 2: Review Committee**

- Scholarship committee reviews applications
- Scores applications based on criteria
- Recommends scholarship awards

**Step 3: Approval**

- Principal approves final list
- Notifies recipients

**Step 4: Implementation in BrightPath**

- Admin creates scholarship record:
  - Student
  - Scholarship type
  - Amount or percentage discount
  - Duration (one year, renewable, etc.)
  - Conditions (maintain grades, participate in sports)

**Step 5: Automatic Application**

- When invoice generated, system checks for active scholarships
- Applies discount automatically
- Invoice shows: "Scholarship Discount: KES 20,000"

**Step 6: Renewal Review**

- At renewal time (annually), system alerts admin
- Committee reviews student's continued eligibility
- Renews or discontinues scholarship

### Financial Aid Reporting

**Transparency & Compliance:**

Schools often required to report scholarships:

- Total scholarship value disbursed
- Number of recipients
- Breakdown by type
- Used for:
  - Board reporting
  - Donor reporting (if scholarships funded by donations)
  - Tax purposes (scholarships may be tax-deductible)

---

## 9.8 Financial Reporting

### Standard Financial Reports

**1. Fee Collection Summary**

**Purpose:** Overview of fee collection status

**Contents:**

```
Total Fee Invoiced:        KES 10,000,000
Total Collected:           KES  7,500,000
Outstanding:               KES  2,500,000
Collection Rate:           75%

Breakdown by Term:
Term 1: 95% collected
Term 2: 80% collected
Term 3: 50% collected (current term)
```

**Usage:** Monitor collection efficiency, identify trends

**2. Outstanding Balances Report**

Lists all students with unpaid balances:

```
Student           Grade   Total Due   Overdue   Status
---------------------------------------------------------
Jane Doe          5A      18,000      5,000     Overdue
John Smith        6B      12,000      12,000    Overdue
Mary Johnson      4A      2,000       0         Current
```

**Filters:** By grade, by amount, by overdue status

**Usage:** Identify accounts needing follow-up

**3. Daily Collection Report**

**Purpose:** Track daily cash flow

**Contents:**

```
Date: 2024-06-15

Payment Method         Count    Amount (KES)
---------------------------------------------
M-Pesa                 45       850,000
Bank Transfer          12       240,000
Cash                   8        95,000
Card                   3        45,000
---------------------------------------------
Total                  68       1,230,000
```

**Usage:** Daily reconciliation, monitor payment method trends

**4. Income Statement (Profit & Loss)**

**Purpose:** Financial performance overview

**Contents:**

```
Revenue:
  Fee Income                     10,000,000
  Other Income (events, etc.)    500,000
  ------------------------------------------
  Total Revenue                  10,500,000

Expenses:
  Staff Salaries                 4,000,000
  Utilities                      800,000
  Maintenance                    600,000
  Supplies                       400,000
  Marketing                      200,000
  Other                          500,000
  ------------------------------------------
  Total Expenses                 6,500,000

  ------------------------------------------
  Net Income (Profit)            4,000,000
```

**Period:** Monthly, Quarterly, Annual

**Usage:** Board reporting, financial planning

**5. Cash Flow Statement**

**Purpose:** Track cash inflows and outflows

Helps answer: "Do we have enough cash to operate?"

**6. Budget vs. Actual Report**

**Purpose:** Compare actual performance to budget

```
Category           Budget      Actual      Variance
---------------------------------------------------
Fee Collection     10,000,000  7,500,000   -2,500,000
Staff Salaries     4,000,000   4,200,000   -200,000
Utilities          800,000     750,000     +50,000
```

**Usage:** Identify areas exceeding/under budget, adjust plans

---

## 9.9 Parent Fee Portal

### Parent Self-Service Features

**Parents Access Finance Information Via Portal:**

**1. View Invoices**

- All current and past invoices
- Download as PDF
- See line-item breakdown

**2. Check Balance**

- Current outstanding balance
- Payment history
- Upcoming payment due dates

**3. Make Payment**

- Initiate M-Pesa STK Push
- View bank transfer instructions
- Save card for future payments (if card payment enabled)

**4. View Receipts**

- All receipts for payments made
- Download PDF receipts
- Email receipt to self

**5. View Fee Statement**

- Comprehensive statement showing:
  - All charges
  - All payments
  - Running balance
  - Similar to bank statement

**6. Set Payment Reminders**

- Parent can opt to receive reminders:
  - SMS/Push/Email
  - Custom timing (e.g., 10 days before due date)

**7. Request Payment Plan**

- If unable to pay full amount
- Submit payment plan proposal
- Admin reviews & approves/rejects

### Payment Plan Management

**Payment Plans Allow Parents to Pay in Installments:**

**Scenario:** Parent owes KES 50,000 but can't pay all at once.

**Process:**

**Step 1: Request**

- Parent submits payment plan request via portal
- Proposes plan: "KES 10,000 per week for 5 weeks"

**Step 2: Review**

- Bursar reviews request
- Checks parent's payment history (reliable payer?)
- May counter-propose: "KES 12,500 every 2 weeks"

**Step 3: Agreement**

- Once agreed, payment plan formalized
- Installment schedule created

**Step 4: Monitoring**

- System tracks installment payments
- Alerts if installment missed
- Parent sees progress: "2 of 4 installments paid"

**Default on Payment Plan:**

- If parent misses installments, plan may be terminated
- Outstanding balance immediately due

---

## 9.10 Accounting Integration

### Chart of Accounts

Schools using BrightPath may have separate accounting software (QuickBooks, Xero, Tally, Sage). BrightPath integrates to sync financial data.

**Chart of Accounts Mapping:**

BrightPath fee categories mapped to accounting GL codes:

```
BrightPath Category    GL Account
-----------------------------------
Tuition Fees           4000 - Revenue: Tuition
Boarding Fees          4100 - Revenue: Boarding
Transport Fees         4200 - Revenue: Transport
Scholarships           5000 - Expenses: Scholarships
```

### Integration Methods

**1. Manual Export/Import:**

- Export transaction data from BrightPath (CSV)
- Import into accounting software
- Frequency: Weekly or monthly

**2. API Integration (Advanced):**

- Real-time sync between BrightPath and accounting software
- Payments recorded in BrightPath auto-create accounting entries
- Requires custom integration or middleware (Zapier, Make.com)

**3. Accounting Software Webhooks:**

- BrightPath sends webhooks on payment events
- Accounting software receives, processes
- Updates ledgers automatically

### Journal Entries

**Example: Recording a Payment**

When parent pays KES 20,000 for tuition:

**BrightPath Records:**

- Payment received
- Student balance updated

**Accounting Entry (Double-Entry Bookkeeping):**

```
Debit:  Cash/M-Pesa Account      KES 20,000
Credit: Tuition Revenue           KES 20,000
```

BrightPath can optionally generate accounting journal entries for export.

---

## 9.11 Tax & Compliance

### VAT/Tax on Fees

**Tax on Education Services:**

- In many African countries, education services are VAT-exempt
- However, some ancillary services may attract VAT:
  - Transport (in some jurisdictions)
  - Boarding (in some cases)

**BrightPath Tax Handling:**

- Admin configures which fee categories are taxable
- For taxable items, system calculates tax:

  ```
  Transport Fee: KES 6,000
  VAT (16%):     KES   960
  Total:         KES 6,960
  ```

- Invoices show tax breakdown
- Tax collected tracked separately for remittance to tax authorities

### Financial Audits

**Annual Audit Requirements:**

Many schools require annual external audits.

**BrightPath Audit Support:**

**1. Audit Trail:**

- All financial transactions logged with timestamps, user who performed action
- Immutable records (can't delete, only reverse with offsetting entry)

**2. Transaction Reports:**

- Auditors can export:
  - All invoices for the year
  - All payments
  - All refunds
  - Journal entries

**3. Reconciliation Reports:**

- Bank reconciliation: Compare BrightPath records vs. bank statements
- Identify discrepancies

**4. User Access Logs:**

- Track who accessed financial data, when
- Ensures accountability

---

## 9.12 Bad Debt Management

### Writing Off Uncollectible Debts

**Scenario:** Student graduated but still owes KES 20,000. Parent non-responsive, untraceable.

**After Exhausting Collection Efforts:**

**Step 1: Bad Debt Approval**

- Bursar recommends write-off
- Principal/Board approves

**Step 2: Write-Off in BrightPath**

- Create "Bad Debt Write-Off" transaction
- Reduces outstanding balance to zero
- Marks account as "Written Off"

**Step 3: Accounting Impact**

```
Debit:  Bad Debt Expense          KES 20,000
Credit: Accounts Receivable       KES 20,000
```

**Step 4: Record Keeping**

- Maintain record of write-offs
- If parent later pays, record as "Recovery of Bad Debt" (income)

**Step 5: Prevent Re-Enrollment**

- Flag account: If family attempts to re-enroll student or enroll sibling, alert admin
- May require clearing old debt before re-admission

---

## 9.13 Scholarship & Financial Aid Management

_This subsection details the system for managing scholarships, bursaries, and financial aid for students._

### Overview

**Purpose:** Help students from financially constrained backgrounds access education through:

- Government bursaries (CDF, County bursaries in Kenya)
- NGO scholarships
- Corporate sponsorships
- School-funded scholarships
- Religious organization support
- Individual benefactors

### Scholarship Database Extension

**Add to existing data model:**

#### scholarships

**Purpose:** Define scholarship programs available.

**Fields:**

- `id` (UUID, Primary Key)
- `tenant_id`, `organization_id` (Foreign Keys)
- `scholarship_name` (String) - "County Bursary 2024", "ABC Corp Scholarship"
- `sponsor_type` (Enum) - 'government', 'ngo', 'corporate', 'school', 'individual', 'religious'
- `sponsor_name` (String) - "Kilifi County Government", "Safaricom Foundation"
- `fund_amount_total` (Decimal) - Total funds available
- `fund_amount_remaining` (Decimal) - Remaining balance
- `eligibility_criteria` (JSON) - `{"min_gpa": 3.0, "max_family_income": 50000, "location": "Kilifi"}`
- `application_open_date` (Date)
- `application_close_date` (Date)
- `status` (Enum) - 'open', 'closed', '

\_processing', 'disbursed'

#### scholarship_applications

**Purpose:** Student applications for scholarships.

**Fields:**

- `id`, `tenant_id`, `scholarship_id`, `student_id` (Foreign Keys)
- `application_date` (DateTime)
- `application_reason` (Text) - Why student needs scholarship
- `family_income` (Decimal, Optional) - Monthly household income
- `supporting_documents` (JSON) - URLs to uploaded docs (ID, fees statements, recommendation letters)
- `status` (Enum) - 'submitted', 'under_review', 'approved', 'rejected', 'disbursed'
- `reviewed_by` (UUID, FK to staff)
- `review_notes` (Text)
- `amount_awarded` (Decimal, NULL if not approved)

#### scholarship_disbursements

**Purpose:** Track scholarship payments.

**Fields:**

- `id`, `scholarship_application_id` (FK)
- `disbursement_date` (Date)
- `amount` (Decimal)
- `payment_method` (Enum) - 'fee_waiver' (direct to fees), 'bank_transfer' (to parent), 'm_pesa'
- `invoice_id` (FK, Optional) - If applied directly to student invoice
- `transaction_ref` (String) - Payment reference

### Scholarship Workflow

#### Application Process

**Step 1: Scholarship Announcement**

1. School announces available scholarships (via SMS, parent portal, notice board)
2. Eligibility criteria clearly stated
3. Application deadline communicated

**Step 2: Student/Parent Application**

1. Login to parent/student portal
2. Navigate to "Scholarships" section
3. View available scholarships
4. Select scholarship to apply for
5. Fill application form:
   - Reason for requesting scholarship
   - Family financial information (optional, depending on criteria)
   - Upload supporting documents (ID copy, fee statement, recommendation letter, death certificate if orphan, etc.)
6. Submit application

**Step 3: Review & Assessment**

1. Finance office/scholarship committee reviews applications
2. Verify eligibility against criteria
3. Check academic performance (grades, attendance)
4. May conduct home visits or interviews (for large scholarships)
5. Rank applications by need/merit
6. Decide on awards based on available funds

**Step 4: Approval**

1. Committee approves scholarship awards
2. Amount per student determined (full tuition, partial, specific amount)
3. Duration specified (one term, one year, full program)

**Step 5: Notification**

1. Successful applicants notified via SMS/email
2. Unsuccessful applicants also notified
3. Scholarship award letter generated (PDF)

**Step 6: Disbursement**

1. For fee waivers: Automatically applied to student's invoice
2. For direct payments: Transferred to parent's account or M-Pesa
3. Disbursement recorded in system

#### Automatic Fee Waiver Application

**Process:**

1. When scholarship approved with `payment_method = 'fee_waiver'`
2. System finds student's outstanding invoices
3. Creates automatic payment record
4. Reduces outstanding balance
5. Invoice status updated (partially_paid or paid)

**Example:**

- Student has KES 30,000 outstanding fees
- Awarded KES 20,000 scholarship
- System applies KES 20,000 to invoice
- New balance: KES 10,000

### Sponsor Management

**Purpose:** Track scholarship sponsors and their contributions.

**Sponsor Portal Features:**

1. View list of students they sponsor
2. See student progress (grades, attendance)
3. Receive periodic reports
4. Top-up scholarship funds
5. Renew sponsorships

**Sponsor Communication:**

- Automated thank you messages when scholarship awarded
- Quarterly progress reports on sponsored students
- End-of-year impact reports (e.g., "Your donation supported 15 students with 85% pass rate")

### Types of Scholarships

**Full Scholarship:**

- Covers 100% of tuition fees
- May also cover boarding, uniform, books

**Partial Scholarship:**

- Fixed percentage (e.g., 50% of tuition)
- Fixed amount (e.g., KES 10,000 per term)

**One-Time Bursary:**

- Emergency financial aid
- Not recurring

**Recurring Scholarship:**

- Renewed each term/year based on performance
- Conditions: Maintain GPA ≥ 3.0, attendance ≥ 85%

### Scholarship Reports

**Generated Reports:**

1. **Scholarship Utilization Report:**

   - Total funds available by scholarship
   - Total disbursed
   - Number of beneficiaries
   - Remaining funds

2. **Student Scholarship Report:**

   - List of all scholarship recipients
   - Amounts awarded
   - Academic performance of recipients
   - Attendance rates

3. **Sponsor Report:**
   - Sponsor-specific impact
   - Students sponsored
   - Total contribution
   - Student outcomes

### African Context Considerations

**Common Sponsors in Africa:**

- **Government:** County bursaries (Kenya), National scholarship boards
- **NGOs:** Plan International, World Vision, ActionAid
- **Corporates:** Safaricom Foundation, Equity Bank scholarships
- **Religious:** Church/mosque-funded scholarships
- **Community:** Harambee fundraising

**Documentation:**

- Death certificate (orphan scholarships)
- Poverty assessment forms
- Chief's letter (community verification)
- School head's recommendation

**Payment Modes:**

- Direct fee waiver (most common - reduces administrative burden)
- M-Pesa to parent (for book/uniform money)
- School account payment

### Integration with Fee Management

**Scholarship-Fee Linkage:**

1. Scholarship approved → Creates pending disbursement
2. Disbursement processed → Invoice reduced
3. Receipt generated showing "Scholarship Payment - [Scholarship Name]"
4. Student/parent can view scholarship contribution on fee statement

**Example Fee Statement:**

```
Total Fees: KES 50,000
Paid by Parent: KES 25,000
Paid by Scholarship: KES 20,000 (ABC Foundation)
Balance: KES 5,000
```

---

# 10. Communication System

_This section covers the comprehensive multi-channel communication infrastructure enabling effective information flow between school, staff, parents, and students._

## 10.1 Communication Overview

### Communication Needs in African Schools

Schools require robust, multi-channel communication to overcome infrastructure challenges and reach all stakeholders effectively.

**Key Requirements:**

- Reach parents with varying tech literacy
- Work in low-bandwidth environments
- Support multiple languages
- Cost-effective (SMS costs significant in Africa)
- Reliable delivery tracking

**Communication Channels Supported:**

1. **In-App Messaging:** Primary channel for app users
2. **SMS:** Universal fallback, works on basic phones
3. **Email:** For formal communications, detailed information
4. **WhatsApp:** Very popular in Africa, unofficial but effective
5. **Push Notifications:** For mobile app users
6. **Voice Calls:** For urgent matters, personal touch

### Communication Types

**1. Transactional Messages (Automated)**

- Fee payment confirmations
- Grade publication notifications
- Attendance alerts
- Event reminders

**2. Broadcast Messages (One-to-Many)**

- School announcements
- Emergency alerts
- Calendar updates
- General newsletters

**3. Direct Messages (One-to-One)**

- Parent-teacher conversations
- Admin-parent correspondence
- Student-teacher queries

**4. Group Messages**

- Class-specific communications
- Department announcements
- Parent committee discussions

---

## 10.2 In-App Messaging System

### Message Structure

**Message Entity Fields:**

- Unique message ID
- Sender (user ID, role)
- Subject line (for email-style messages)
- Body text (supports rich text, emojis)
- Attachments (PDFs, images, up to 5MB)
- Message type (direct, broadcast, announcement)
- Priority level (low, normal, high, urgent)
- Scheduled send time (if scheduled for future)
- Created timestamp
- Sent timestamp (when actually delivered)

**Recipient Entity:**

- Message ID reference
- Recipient user ID
- Recipient type (to, cc, bcc for formal messages)
- Delivery status (pending, sent, delivered, failed)
- Delivered timestamp
- Read timestamp (when user opens message)
- Read receipt requested (yes/no)

### Sending Messages

**Teacher → Parent Communication:**

**Use Case:** Teacher needs to inform parent about student's improved performance.

**Process:**

**Step 1: Compose Message**

- Teacher logs into system
- Navigates to student profile
- Clicks "Message Parent"
- System pre-selects parent(s) linked to student
- Teacher can select which parent (if multiple guardians)
- Writes message: Subject, Body
- Optional: Attach file (report card, assignment sample)
- Selects delivery channels:
  - In-app (default, always selected)
  - Also send via SMS (yes/no checkbox)
  - Also send via email (yes/no)
- Clicks "Send"

**Step 2: Message Processing**

- System creates message record
- Creates recipient records (one per parent selected)
- Queues message for delivery

**Step 3: Delivery**

- **In-app:** Message appears in parent's inbox immediately
- **Push notification:** If parent has mobile app, push sent: "New message from [Teacher Name]"
- **SMS:** If selected, SMS sent with truncated message + link to full message in app
- **Email:** If selected, full email sent

**Step 4: Tracking**

- Teacher can see delivery status:
  - SMS sent at 2:30 PM
  - Email delivered at 2:31 PM
  - Message read at 3:15 PM (if read receipts enabled)

**Parent → Teacher Communication:**

**Use Case:** Parent wants to notify teacher that student will be absent tomorrow.

**Process:**

**Step 1: Parent Accesses Messaging**

- Logs into parent portal
- Selects child (if multiple children)
- Navigates to "Messages" or "Contact Teacher"
- Selects teacher (Class teacher or subject teacher)

**Step 2: Compose**

- Writes message
- Clicks "Send"

**Step 3: Teacher Notification**

- Teacher receives in-app message
- Push notification on mobile
- Optional: Email notification (if teacher enabled email alerts for new messages)

**Step 4: Teacher Response**

- Teacher replies directly in message thread
- Parent notified of reply

### Broadcast Messages

**Admin → All Parents Announcement:**

**Use Case:** School closing early due to weather.

**Process:**

**Step 1: Create Announcement**

- Admin navigates to "Send Announcement"
- Selects audience:
  - All parents
  - Or: Filter by grade (e.g., only Form 1 parents)
  - Or: Filter by class
  - Or: All staff
  - Or: Custom list (upload CSV)
- Writes announcement
- Marks priority: Urgent
- Selects channels:
  - In-app
  - SMS (critical for urgent)
  -

Email

**Step 2: Review Recipient Count**

- System shows: "This will be sent to 450 parents"
- SMS cost estimate: "450 SMS × KES 1 = KES 450"
- Admin confirms budget available

**Step 3: Send**

- Admin clicks "Send Now" or "Schedule for Later"
- System processes bulk send:
  - Batches messages (100 at a time to avoid overwhelming SMS gateway)
  - Tracks delivery per recipient

**Step 4: Delivery Report**

- Admin views report:
  - 450 messages queued
  - 448 delivered
  - 2 failed (invalid phone numbers)
  - List of failed recipients for follow-up

### Message Threading & Conversations

**Threaded Conversations:**

- Messages between same participants grouped into threads
- Like email threads or WhatsApp conversations
- Parent sees entire conversation history with teacher

**Thread Display:**

- Most recent message at top (or bottom, configurable)
- Timestamps for each message
- Read status indicators
- Attachment icons

**Search & Filtering:**

- Parents/teachers can search messages:
  - By sender name
  - By subject/content keywords
  - By date range
  - Unread only
  - Starred/important messages

---

## 10.3 SMS Communication

### SMS Use Cases in African Context

SMS is CRITICAL in Africa because:

- Not all parents have smartphones
- Data is expensive; many use feature phones
- SMS works even in areas with poor internet
- Parents check SMS reliability

**When to Use SMS:**

- Urgent announcements (school closure, emergency)
- Fee payment reminders (high priority)
- Attendance alerts (parent unaware child absent)
- Exam schedules
- Critical individual messages

**When NOT to Use SMS (Save Costs):**

- Routine announcements (use in-app, email)
- Detailed information (use email, SMS with link)
- Non-urgent messages

### SMS Integration Architecture

**SMS Gateway Providers in Africa:**

- Africa's Talking (Kenya, Uganda, Tanzania, Nigeria, etc.)
- Twilio (global, expensive)
- Hubtel (Ghana)
- BulkSMS Nigeria, South Africa providers

**Integration Pattern:**

- BrightPath connects via REST API
- Sends SMS requests to gateway
- Gateway delivers to mobile networks
- Delivery receipts (DLRs) sent back via webhook

### SMS Message Composition

**Character Limits:**

- Standard SMS: 160 characters
- Unicode (for local languages, emojis): 70 characters
- Messages longer than limit split into multiple SMS (cost multiplies)

**Best Practices:**

- Keep messages concise
- Avoid special characters (increases cost)
- Include school name for context
- Provide call-to-action or link if more info needed

**Example SMS Templates:**

**Fee Reminder:**

```
[School Name]: Your Term 2 fee balance is KES 15,000. Due date: 15th May. Pay via M-Pesa Paybill [number]. Call 0700123456 for queries.
```

(145 characters, fits in 1 SMS)

**Attendance Alert:**

```
[School Name]: [Student Name] was absent today without notice. Please confirm via app or call school. -Admin
```

(105 characters)

**Emergency:**

```
URGENT: School closing at 12pm today due to weather. Please arrange early pick-up. -Principal
```

(95 characters)

### SMS Delivery Tracking

**Delivery Statuses:**

- **Queued:** Accepted by gateway, awaiting delivery
- **Sent:** Transmitted to mobile network
- **Delivered:** Confirmed received by recipient's phone (DLR received)
- **Failed:** Delivery failed (invalid number, phone off, network issue)
- **Rejected:** Gateway rejected (invalid format, blocked number)

**Failed SMS Handling:**

- System logs failure reason
- Admin alerted to review failed list
- Can resend or contact parent via alternate channel

**Cost Tracking:**

- Each SMS logged with cost
- Monthly report: Total SMS sent, total cost
- Budget alerts: "You've spent 80% of monthly SMS budget"

---

## 10.4 Email Communication

### Email Use Cases

**Formal Communications:**

- Admission offer letters
- Report cards (PDF attachment)
- Invoices and receipts
- Official notices, policy updates
- Newsletters

**Advantages:**

- Can send rich content (formatting, images, tables)
- Attach large files (up to 10MB)
- Professional, formal tone
- Archivable

**Limitations:**

- Not all parents check email regularly
- Spam folders can interfere
- Requires internet access

### Email Structure

**From Address:**

- `noreply@schooldomain.com` (for automated emails)
- `admin@schooldomain.com` (for admin-sent emails)
- `teacher.name@schooldomain.com` (for teacher emails)

**To, CC, BCC:**

- To: Primary recipients
- CC: Carbon copy (other stakeholders who should be aware)
- BCC: Blind carbon copy (mass emails to protect privacy, recipients don't see each other)

**Subject Line Best Practices:**

- Clear, descriptive
- Include student name (for parent-specific emails)
- Urgency indicator if needed
- Example: "[School Name] - Report Card for [Student Name] - Term 1 2024"

**Email Body:**

- Professional greeting
- Clear content with headings, bullet points for readability
- Call to action (if applicable)
- Contact information for queries
- School branding (logo, colors) in template

**Attachments:**

- Report cards (PDF)
- Event flyers
- Permission slips
- Newsletters

### Email Templates

**Pre-Built Templates:**

- Welcome email (new parents)
- Fee payment confirmation
- Event invitation
- Report card release
- Password reset

**Template Variables:**

- {{parent_name}}
- {{student_name}}
- {{school_name}}
- {{amount_due}}
- {{due_date}}

**Example Template: Fee Payment Confirmation**

```
Subject: Fee Payment Confirmation - {{student_name}}

Dear {{parent_name}},

We acknowledge receipt of your fee payment for {{student_name}}.

Payment Details:
- Amount: {{currency}} {{amount_paid}}
- Payment Method: {{payment_method}}
- Receipt Number: {{receipt_number}}
- Date: {{payment_date}}

New Balance: {{currency}} {{new_balance}}

Thank you for your prompt payment. You can view your full fee statement by logging into the parent portal at {{portal_url}}.

For any queries, please contact the Bursar at bursar@schooldomain.com or call 0700123456.

Warm regards,
{{school_name}} Finance Department
```

### Email Deliverability

**Challenges:**

- Emails marked as spam
- Bounced emails (invalid address, inbox full)
- Blacklisted IP addresses

**Mitigation:**

- Use reputable email service (SendGrid, Amazon SES)
- Configure SPF, DKIM, DMARC records (email authentication)
- Avoid spam trigger words (FREE, URGENT, $$$)
- Include unsubscribe link (for newsletters)
- Monitor bounce rates, remove invalid addresses

**Tracking:**

- Opened emails (tracking pixel)
- Clicked links (link tracking)
- Bounced emails
- Spam complaints

---

## 10.5 WhatsApp Integration (Optional)

### WhatsApp Popularity in Africa

WhatsApp is THE dominant messaging platform in Africa:

- Free to use (uses data, which is cheaper than SMS in some countries)
- Supports photos, videos, documents
- Group chats popular for parent committees
- Read receipts, delivery confirmation
- Voice messages (useful for low-literacy parents)

**Challenges:**

- WhatsApp API is expensive (Business API required for automation)
- Manual management (unofficial use) is time-consuming
- Privacy concerns (phone numbers exposed)

### Integration Options

**Option 1: WhatsApp Business API (Official, Automated)**

- Requires WhatsApp Business account verification
- Costs: Per-message fees (~0.5-1 US cents per message in Africa)
- Allows automated messages (payment confirmations, alerts)
- Limitations: Can't initiate conversations; user must message first (then 24-hour window to reply)

**Use Case:**

- Parent sends "Hi" to school's WhatsApp Business number
- School can now send automated replies, updates for 24 hours
- Common for fee payment confirmations

**Option 2: WhatsApp Groups (Manual, Unofficial)**

- Admin creates WhatsApp group for each class: "Form 1A Parents 2024"
- Adds all parents (requires collecting phone numbers, consent)
- Admin manually sends announcements to groups
- Parents can ask questions in group

**Advantages:**

- Free (no API costs)
- Easy to set up
- High engagement

**Disadvantages:**

- Manual effort (admin must type/forward messages)
- Privacy issues (all parents see each other's numbers)
- Can become chaotic (too many messages, off-topic discussions)
- Admin burden: Managing multiple groups (one per class)

**Best Practice:**

- Set group rules: "For school announcements only, please DM admin for personal queries"
- Mute after announcements
- Admin-only posting (restrict who can send messages)

### Unofficial Integration via BrightPath

BrightPath can assist with WhatsApp management:

**Feature: WhatsApp Quick Links**

- System generates pre-filled WhatsApp message links
- Example: Parent clicks "Message Teacher on WhatsApp" in app
- Opens WhatsApp with pre-filled message: "Hello [Teacher Name], I am [Parent Name], parent of [Student Name]. I would like to discuss..."
- Teacher receives personal WhatsApp (if teacher provided number)

**Feature: WhatsApp Group Management Dashboard**

- Admin lists all WhatsApp groups in system
- Stores group invite links
- Tracks which parents joined (manual entry)
- Provides message templates to copy-paste into groups

---

## 10.6 Push Notifications

### Mobile App Notifications

For parents/students using BrightPath mobile app, push notifications provide instant alerts.

**Notification Types:**

**1. Transactional Notifications (High Priority):**

- "Payment of KES 20,000 received. Thank you!"
- "New grade published for Mathematics"
- "[Student Name] marked absent today"

**2. Engagement Notifications (Normal Priority):**

- "New announcement from Principal"
- "Upcoming event: Sports Day on 25th May"
- "New message from [Teacher Name]"

**3. Marketing Notifications (Low Priority - Opt-in):**

- "Enroll in our holiday coding camp!"
- "Early bird discount for next term fees"

### Push Notification Best Practices

**Timing:**

- Send during reasonable hours (8am - 8pm)
- Avoid late night (parents sleeping)
- Consider timezone for multi-region schools

**Frequency:**

- Limit to important updates only
- Too many pushes → users disable notifications
- Batch related notifications (don't send 5 separate pushes for 5 new grades; send 1: "5 new grades available")

**Personalization:**

- Include student name: "Jane Doe marked absent"
- Not generic: "A student was absent"

**Action:**

- Notification should be tappable
- Takes user to relevant screen (e.g., tap "New grade published" → navigates to grades page)

**Opt-Out:**

- Users can disable notifications in settings
- Granular control: Disable payment notifs but keep attendance alerts

---

## 10.7 Voice Calls (Manual)

### When to Use Phone Calls

Despite digital tools, phone calls still essential for:

- Emergencies (student injured, immediate pick-up needed)
- Sensitive matters (disciplinary issues, poor performance discussion)
- Parents not responding to digital messages
- Personal touch (congratulations on achievement, condolences)

### Call Click-to-Call from BrightPath

**Feature:**

- Staff viewing parent profile sees phone number
- Click-to-call button (if using VoIP integration like Twilio)
- Or: Simply displays number for manual dial

**Call Logging:**

- After call, staff can log:
  - Call date/time
  - Duration
  - Purpose
  - Notes/outcome
- Useful for tracking parent engagement, follow-up reminders

---

## 10.8 Announcement & News System

### School Announcements

**Announcement Entity:**

- Title
- Content (rich text: headings, images, embedded videos)
- Author (admin user_id)
- Target audience:
  - All community
  - Parents only
  - Students only
  - Staff only
  - Specific grades/classes
- Publish date/time (can schedule future announcements)
- Expiry date (announcement removed after this date)
- Pinned (important announcements stay at top)
- Attachments (PDF flyers, images)

**Announcement Display:**

**In App:**

- Announcements board (like a bulletin board)
- Latest announcements at top
- Filter by: All, Pinned, My Class, My Department

**On Login:**

- Pop-up modal for urgent/pinned announcements (shown once per user)
- Ensures visibility

**Email Digest:**

- Weekly newsletter email: "This week's announcements"
- Summary of all announcements posted that week
- Links to view full in app

### Event Calendar

**Event Entity:**

- Event name
- Description
- Event type: holiday, exam, sports_day, parent_meeting, etc.
- Date (single day or date range)
- Time (start, end)
- Location (school hall, sports field, etc.)
- Target audience (who should attend)
- RSVP required (yes/no)
- Calendar color code (for visual distinction)

**Calendar Views:**

- Month view (traditional calendar grid)
- List view (chronological list)
- Filter by event type
- Personal calendar (user sees only events relevant to them)

**Event Reminders:**

- Automatic reminders sent:
  - 1 week before
  - 1 day before
  - On event day (morning)
- Channels: push notification, SMS (if critical), email

**RSVP Management:**

- For events like parent-teacher conferences:
  - Parent clicks "I will attend" or "Cannot attend"
  - System tracks attendance count
  - Helps school plan logistics (seating, refreshments)

---

## 10.9 Communication Channels Selection Logic

### How System Decides Which Channel to Use

**For Automated Transactional Messages:**

Logic:

- Always send in-app
- If message is urgent (payment overdue, attendance alert):
  - Also send SMS
- If parent opted in for email:
  - Also send email

**For Staff-Initiated Messages:**

Staff chooses:

- Checkboxes: SMS, Email, In-app
- System shows cost estimate if SMS selected
- Staff decides based on urgency, budget

**For Announcements:**

Admin configures per announcement:

- Low priority → In-app only
- Medium priority → In-app + Email
- High priority → In-app + Email + SMS

### Parent Communication Preferences

**Parent Settings:**

- Parent can set preferences in profile:
  - Preferred contact method: SMS, Email, In-app
  - Notifications I want to receive:
    - Fee reminders (yes/no)
    - Attendance alerts (yes/no)
    - Grade updates (yes/no)
    - General announcements (yes/no)
  - SMS language preference (English, Swahili, French, etc.)
  - Email digest frequency (daily, weekly, never)

**Respecting Preferences:**

- System honors preferences where possible
- Exception: Critical/emergency messages always sent via all channels

---

## 10.10 Message Delivery Queue & Reliability

### Asynchronous Message Processing

To handle bulk messages (e.g., 500 SMS to all parents), system uses queue:

**Queue Architecture:**

- Messages placed in queue (Redis-backed, BullMQ)
- Background workers process queue
- Retry logic if failure
- Dead letter queue for permanent failures

**Process:**

**Step 1: Admin Sends Bulk SMS**

- System creates 500 message jobs
- Adds to queue

**Step 2: Workers Process**

- 5 workers run in parallel
- Each worker picks a message from queue
- Sends via SMS gateway
- Reports success/failure

**Step 3: Retry Failed**

- If SMS fails (network issue), retry up to 3 times
- Exponential backoff (wait 1min, then 5min, then 15min before retry)
- After 3 failures: Move to dead letter queue

**Step 4: Admin Reviews**

- Dashboard shows:
  - 490 delivered
  - 8 failed permanently
  - Failed list available for manual follow-up

### Delivery Guarantees

**At-Least-Once Delivery:**

- Message may be delivered more than once (rare, if retry after success not confirmed)
- Idempotency: Recipient receiving duplicate won't cause issues

**Priority Queues:**

- Urgent messages (attendance alerts) processed before low-priority (newsletters)
- Ensures critical messages sent first

---

## 10.11 Communication Analytics & Reports

### Messaging Metrics

**System Tracks:**

- Total messages sent (per channel, per month)
- Delivery rates:
  - SMS: 98% delivered, 2% failed
  - Email: 85% delivered, 15% bounced/spam
  - Push: 70% delivered (students who have app installed)
- Read rates:
  - In-app messages: 60% read within 24 hours
  - Emails: 40% opened
- Response rates (for messages expecting reply)
- Cost per channel (SMS cost, email cost)

**Reports for Admin:**

**Monthly Communication Summary:**

- Total sent: 5,000 messages
- Breakdown by channel
- Total cost: KES 3,000 (mostly SMS)
- Most engaged parents (those who read/respond most)
- Least engaged (not opening messages - may need phone call)

**Campaign Performance (For Event Invitations):**

- Event: Parent-Teacher Conference
- Invitations sent: 300
- Opened: 250 (83%)
- RSVP Yes: 180
- RSVP No: 50
- No response: 70 (admin follows up via call)

**Parent Engagement Score:**

- Per parent, track:
  - Messages received
  - Messages opened
  - Messages responded to
  - App logins per month
- Low engagement → Flag for admin to reach out personally

---

## 10.12 Emergency Communication Protocols

### Emergency Scenarios

**Types of Emergencies:**

- Student injury/medical emergency
- School closure (fire, structural damage, weather)
- Security threat
- Public health (disease outbreak)
- Natural disaster (earthquake, flooding)

### Emergency Alert System

**Triggering Emergency Alert:**

**Step 1: Admin Declares Emergency**

- Clicks "Send Emergency Alert" (prominent button, restricted access)
- Selects emergency type from dropdown
- Writes alert message (pre-filled templates available)
- Selects who to notify:
  - All parents
  - All staff
  - Both

**Step 2: Multi-Channel Blast**

- System sends via ALL channels simultaneously:
  - In-app push notification (marked URGENT, bypasses "Do Not Disturb")
  - SMS to all phone numbers
  - Email
  - WhatsApp (if integrated)
  - Voice calls (if critical, e.g., bomb threat)

**Step 3: Acknowledgment Tracking**

- Parents/staff must acknowledge receipt
- Click "I have read this" button
- Admin sees: 280/300 parents acknowledged
- Follow up with unacknowledged (phone calls)

**Pre-Defined Emergency Templates:**

**School Closure:**

```
EMERGENCY ALERT: School is closed today (DATE) due to (REASON). All students should remain home. Updates will be sent via SMS. Do not come to school. Contact: (PHONE)
```

**Student Injury:**

```
URGENT: Your child (STUDENT NAME) has had an accident at school. Please come to (LOCATION) immediately or call (PHONE) for details. School nurse is attending.
```

**Security:**

```
ALERT: School is in lockdown due to security concern. All students are safe and accounted for. Do NOT come to school. Police are on site. Updates will follow.
```

### Emergency Notification Escalation

If parent doesn't acknowledge within 10 minutes:

- Send 2nd SMS
- Initiate voice call (automated or staff-assisted)
- Continue until parent responds or reached

---

## 10.13 Communication Compliance & Privacy

### Consent Management

**GDPR, POPIA, NDPR Compliance:**

- Schools must get consent before sending marketing messages (newsletters, event promotions)
- Transactional messages (fee reminders, grades) allowed without separate consent (covered by enrollment agreement)

**Consent Tracking:**

- Each parent has consent flags:
  - Marketing emails: Yes/No
  - SMS marketing: Yes/No
  - WhatsApp group: Yes/No
  - Photo/video sharing: Yes/No (if student appears in school media sent to parents)

**Opt-Out:**

- Every marketing email includes "Unsubscribe" link
- Parent can unsubscribe from specific types (keep fee reminders, stop newsletters)
- System honors opt-out immediately

### Data Privacy in Messaging

**Parent Phone Numbers:**

- Stored securely, encrypted at rest
- Not exposed in group chats (BCC for email, individual SMS vs. group)
- Staff cannot export parent contact lists (prevent misuse)

**Message Content:**

- Sensitive information (student medical, disciplinary) sent ONLY to involved parties
- Not included in broadcast announcements

**Data Retention:**

- Messages retained for 2 years (audit, dispute resolution)
- After 2 years: Archived or deleted per policy
- Parents can request deletion of their message history (GDPR right to erasure)

---

## 10.14 Multilingual Communication

### Language Support

African schools serve multilingual communities:

- Official languages (English, French, Portuguese)
- National languages (Swahili, Hausa, Zulu, Amharic, etc.)
- Local languages (hundreds across Africa)

**BrightPath Language Support:**

**System Interface:**

- UI available in major languages (English, French, Swahili initially)
- User selects preferred language in settings
- All menus, buttons, labels translated

**Message Content:**

- Automated messages (fee reminders, attendance alerts) translated
- Uses pre-defined templates in each language
- Parent receives message in their preferred language

**Manual Messages:**

- Teacher writes in their language
- Parent receives message in original language (no auto-translation - can be inaccurate and culturally inappropriate)
- For multi-lingual parents: Option to provide multiple language versions

**Example: Fee Reminder in Swahili:**

```
[Shule Name]: Deni lako la Ada ya Muhula wa 2 ni KES 15,000. Tarehe ya mwisho: 15 Mei. Lipia kupitia M-Pesa Paybill [number]. Piga simu 0700123456 kwa maswali.
```

---

# 11. Offline-First Architecture

_This section details the offline-first architectural approach that enables BrightPath to function reliably in low-connectivity environments common across Africa._

## 11.1 Offline-First Philosophy

### Why Offline-First for Africa

**Connectivity Challenges:**

African schools face unique internet connectivity issues:

- **Unreliable connections:** Frequent dropped connections, power outages affecting routers
- **Low bandwidth:** Many areas have 2G/3G only, slow speeds
- **High cost:** Internet expensive, schools/parents prioritize essential usage
- **Rural areas:** Limited or no connectivity in remote schools
- **Device limitations:** Budget smartphones, limited storage/processing power

**Offline-First Benefits:**

- **Uninterrupted workflow:** Teachers mark attendance, enter grades even without internet
- **Better user experience:** App loads instantly, no "connection error" frustration
- **Reduced data costs:** Cache content locally, sync only changes
- **Reliability:** Critical school operations continue during outages

### Offline-First vs. Online-First

**Online-First (Traditional):**

- App requires internet to function
- Every action requires server request
- Breaks completely when offline

**Offline-First (BrightPath):**

- App works without internet
- Data stored locally, synced when connection available
- Degrades gracefully: Full features online, read/limited write offline

---

## 11.2 Multi-Surface Offline Architecture

> **Important (v2.0):** BrightPath is now a multi-surface platform. Offline behavior differs by surface. See `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` Section 7 for the canonical offline architecture.

### Offline Support by Surface

| Surface | Offline Required | Implementation |
|---------|-----------------|----------------|
| Marketing Website | No | Static/SSR content, always online |
| Web Admin Portal | Optional | Cache reports/exports for offline viewing |
| Native Apps (Flutter) | **Yes — mandatory** | SQLite (Drift) + sync queue + conflict resolution |
| PWA Fallback | **Yes — mandatory** | Service Worker + IndexedDB + background sync |

### PWA Fundamentals (Web/PWA Fallback Surface)

The PWA remains a **fallback** distribution channel alongside truly native Flutter apps:

**Key PWA Features:**

**1. Installable:**

- Users can "install" to home screen (Android, iOS)
- Launches like native app (no browser chrome)
- No app store approval needed (instant updates)
- Serves as fallback when app store distribution is impractical

**2. Offline-Capable:**

- Service workers cache app shell, assets, data
- Works offline after first visit

**3. Fast:**

- Cache-first loading (instant app launch)
- Background sync minimizes wait times

**4. Responsive:**

- Adapts to any screen size (phone, tablet, desktop)

### Native App Offline (Flutter)

Flutter native apps implement offline-first using Dart-native packages (see `docs/architecture/NATIVE_APP_ARCHITECTURE.md` for full details):

- **Storage:** Drift (type-safe SQLite ORM) for structured data persistence
- **Network Detection:** `connectivity_plus` package (stream-based, reliable)
- **Background Sync:** `workmanager` package (platform-native background tasks)
- **Token Storage:** `flutter_secure_storage` (Keychain on iOS, Keystore on Android)
- **Sync Protocol:** Same queue/retry/conflict-resolution protocol as web, reimplemented in Dart

### Service Worker Strategy

**Service Worker = JavaScript running in background, separate from web page**

**Responsibilities:**

**1. Caching:**

- Cache app shell (HTML, CSS, JS)
- Cache static assets (images, fonts)
- Cache API responses (students, classes, grades)

**2. Offline Response:**

- Intercept network requests
- Serve cached version if offline
- Queue requests for later if write operation

**3. Background Sync:**

- Sync queued data when connection restored
- Update cache with fresh data

**4. Push Notifications:**

- Receive notifications even when app closed

### Cache Strategies

**Different strategies for different content types:**

**1. Cache First (Static Assets):**

- Check cache, use if available
- Fallback to network if not in cache
- **Use for:** App shell, CSS, JS, fonts
- **Why:** These change rarely, always available offline

**2. Network First, Cache Fallback (Dynamic Content):**

- Try network first
- If network fails, use cached version
- **Use for:** Student lists, class schedules, announcements
- **Why:** Want latest data, but fallback ensures availability

**3. Stale While Revalidate (Semi-Dynamic):**

- Serve cached version immediately
- Fetch fresh version in background, update cache
- **Use for:** Dashboard stats, recent messages
- **Why:** Instant load, fresh data arrives moments later

**4. Network Only (Critical Real-Time):**

- Always fetch from network, don't cache
- **Use for:** Financial transactions, grade submissions
- **Why:** Must ensure latest state, prevent stale data issues

---

## 11.3 Local Storage Architecture

### Client-Side Storage Technologies

**BrightPath uses multiple storage mechanisms:**

**1. IndexedDB (Primary Local Database):**

- **Purpose:** Store structured data (students, grades, attendance records)
- **Capacity:** Large (hundreds of MB)
- **Query:** Fast indexed searches
- **Use cases:**
  - Offline student list
  - Cached grades for offline viewing
  - Draft attendance records

**2. LocalStorage:**

- **Purpose:** Simple key-value storage
- **Capacity:** Small (5-10MB)
- **Use cases:**
  - User preferences (theme, language)
  - Auth tokens (web: encrypted localStorage via Supabase client; native: flutter_secure_storage via platform Keychain/Keystore)
  - App state

**3. Cache API (via Service Worker):**

- **Purpose:** Cache network responses
- **Capacity:** Large
- **Use cases:**
  - API responses
  - Static assets

**4. Session Storage:**

- **Purpose:** Temporary data for current session
- **Capacity:** Small
- **Use cases:**
  - Form draft data (auto-save as user types)
  - Multi-step wizard state

### Data Synchronization Strategy

**Local Database as Source of Truth (When Offline):**

**Flow:**

**Online Mode:**

1. User action (e.g., mark student present)
2. Update local IndexedDB immediately (optimistic UI)
3. Send to server in background
4. Server confirms → Update local with server-generated ID/timestamp
5. If server rejects → Rollback local change, show error

**Offline Mode:**

1. User action (e.g., mark student present)
2. Update local IndexedDB immediately
3. Add to sync queue (pending_sync table)
4. Show "Pending Sync" indicator
5. When connection restored → Background sync processes queue
6. Server confirms → Remove from queue, update local
7. Conflict resolution if server state changed

###Conflict Resolution

**Scenario:** Teacher marks attendance offline. Meanwhile, another teacher (online) marks same attendance differently.

**Conflict Resolution Strategies:**

**1. Last Write Wins (Default):**

- Latest timestamp wins
- Simple, but may lose data

**2. Server Wins:**

- Server version always authoritative
- Local changes discarded
- User warned of conflict

**3. Manual Merging:**

- Show user both versions
- User chooses which to keep or merges manually
- Used for critical data (grades)

**4. Field-Level Merging:**

- Merge non-conflicting fields
- Only conflict on same field changes
- Flag conflicting fields for review

**BrightPath Implementation:**

- **Attendance:** Last write wins (simpler, low risk)
- **Grades:** Manual merging (high stakes)
- **Messages:** No conflict (append-only)

---

## 11.4 Offline Workflows

### Attendance Marking Offline

**Scenario:** Teacher in classroom, no internet (common in morning rush when many devices active).

**Offline Flow:**

**Step 1: Load Class List**

- App loads class list from IndexedDB (cached from last sync)
- Shows students, previous attendance dates

**Step 2: Mark Attendance**

- Teacher marks each student: Present, Absent, Late
- Updates stored in IndexedDB immediately
- UI shows attendance recorded
- Badge/indicator shows "Offline - Will Sync"

**Step 3: Queued for Sync**

- Attendance record added to `pending_attendance` table in IndexedDB:
  ```
  {
    id: "local-uuid",
    classId: "class-uuid",
    date: "2024-06-15",
    records: [...],
    synced: false,
    timestamp: "2024-06-15T08:30:00Z"
  }
  ```

**Step 4: Connection Restored**

- Service worker detects online status
- Background sync triggered
- Sends `pending_attendance` records to server

**Step 5: Server Processing**

- Server validates attendance
- Saves to database
- Returns server-generated ID

**Step 6: Local Update**

- IndexedDB updated: `synced: true`, server ID stored
- Record removed from pending queue
- UI removes "Offline" indicator

**Failure Handling:**

- If server rejects (e.g., attendance already marked), show error
- Allow teacher to review conflict, resolve manually

### Grade Entry Offline

**More Complex Due to Validation:**

**Challenge:** Grades have business rules (max marks, grade boundaries). Need to validate offline.

**Solution:**

**Step 1: Cache Validation Rules**

- When online, download assessment configuration:
  - Max marks (e.g., 100)
  - Grading scale (e.g., A: 80-100, B: 70-79, etc.)
  - Store in IndexedDB

**Step 2: Offline Grade Entry**

- Teacher enters marks for each student
- Client-side validation using cached rules:
  - Marks \<= maxMarks?
  - Auto-calculate grade letter
- If invalid, show error immediately
- If valid, store in IndexedDB, queue for sync

**Step 3: Sync**

- Server receives queued grades
- Server re-validates (don't trust client)
- If conflict (rules changed), notify teacher

**Step 4: Publish Grades**

- Grades marked "draft" until teacher confirms online
- "Publish" action requires internet (too critical for offline)

### Viewing Reports Offline

**Parent wants to view child's report card:**

**Offline Access:**

**Prerequisite:**

- Parent accessed report card while online previously
- Report card PDF cached in service worker cache

**Offline Flow:**

1. Parent opens app (offline)
2. Navigates to "Report Cards"
3. Service worker serves cached list of report cards
4. Parent taps to open Term 1 report
5. Service worker serves cached PDF from cache
6. Report opens instantly

**Limitations:**

- Only previously viewed reports available offline
- If new report published while offline, parent won't see until online
- Show "Last updated: [timestamp]" to indicate cache age

---

## 11.5 Background Synchronization

### Background Sync API

**Purpose:** Retry failed network requests when connection restored.

**How It Works:**

**1. Register Sync Event:**

- When offline action occurs, register background sync task
- Example: `navigator.serviceWorker.ready.then(reg => reg.sync.register('sync-attendance'))`

**2. Sync Event Fires:**

- Browser triggers sync event when connection detected
- Service worker listens for sync event

**3. Process Queue:**

- Service worker fetches pending items from IndexedDB
- Sends each to server
- Removes from queue on success
- Retries later on failure (with exponential backoff)

**4. Notification:**

- Once sync completes, notify user: "All changes synced"

### Sync Queue Management

**Queue Structure:**

IndexedDB table: `sync_queue`

```
{
  id: "uuid",
  type: "attendance" | "grade" | "message" | "payment",
  action: "create" | "update" | "delete",
  data: { ... },
  retries: 0,
  lastAttempt: "timestamp",
  created: "timestamp"
}
```

**Sync Logic:**

**Step 1: Order by Priority**

- Critical items first (attendance, grades)
- Less critical later (messages, profile updates)
- Within category, chronological order

**Step 2: Batch Processing**

- Send multiple items in single request (reduce round trips)
- Server processes batch, returns status per item

**Step 3: Error Handling**

- **Success:** Remove from queue
- **Temporary error (500, timeout):** Retry with exponential backoff
  - Retry 1: After 30 seconds
  - Retry 2: After 2 minutes
  - Retry 3: After 10 minutes
  - Max 5 retries
- **Permanent error (400, 404):** Move to failed queue, alert user

**Step 4: User Notification**

- On sync completion: "Synced 15 pending items"
- On failure: "Some items failed to sync. Please check."

### Conflict Detection

**Server-Side Conflict Detection:**

When processing sync queue item, server checks:

1. **Timestamp:** Is local timestamp older than server's last update?
2. **Version:** Does local version match expected server version?

**If Conflict Detected:**

- Server returns `409 Conflict` status
- Payload includes both local and server versions
- Client alerts user, presents options:
  - Keep local
  - Keep server
  - Merge manually

---

## 11.6 Data Freshness & Expiry

### Cache Expiry Policies

**Challenge:** Avoid serving stale data indefinitely.

**Solution: Time-to-Live (TTL) per Data Type:**

**Short TTL (Frequent Updates):**

- **Dashboard stats:** 5 minutes
- **Unread message count:** 2 minutes
- **Real-time notifications:** no cache (network only)

**Medium TTL (Daily Changes):**

- **Class timetables:** 1 day
- **Student lists:** 1 day
- **Announcements:** 6 hours

**Long TTL (Rarely Change):**

- **Grade structures:** 1 week
- **School calendar:** 1 month
- **User profile:** 1 week

**Implementation:**

Cache responses with metadata:

```
{
  data: { students: [...] },
  cachedAt: "2024-06-15T08:00:00Z",
  expiresAt: "2024-06-16T08:00:00Z"
}
```

**Before Serving Cached Data:**

- Check current time vs. expiresAt
- If expired: Fetch fresh data ( network first)
- If not expired: Serve cache

### Force Refresh

**User-Initiated Refresh:**

Pull-to-refresh gesture (mobile) or refresh button:

- Bypasses cache
- Fetches latest data from server
- Updates cache

**Use Cases:**

- User suspects data is stale
- Waiting for expected update (new grades posted)

---

## 11.7 Offline Indicators & UX

### Network Status Display

**Always Show Connection Status:**

**UI Indicator:**

- **Online:** Green dot, "Online" text (small, unobtrusive)
- **Offline:** Red dot, "Offline - Changes will sync when online" banner (prominent)
- **Syncing:** Orange dot, "Syncing..." spinner

**Location:** Top of screen (header/navbar)

### Pending Sync Indicators

**Per-Item Indicators:**

When data awaiting sync, show badge:

- **Attendance List:** "Pending Sync (3)" badge next to today's date
- **Grade Entry:** Yellow dot next to unsaved grades
- **Messages:** "Queued for Sending" status

**Global Indicator:**

- Badge on sync icon showing total pending items: "5 pending"

### Error & Retry Feedback

**Sync Failures:**

**Toast Notification:**

- "Failed to sync attendance for Grade 5A. Tap to retry."
- Tapping opens dialog with details, manual retry button

**Persistent Alert:**

- If multiple failures, show alert banner: "Some items failed to sync. Review pending items."
- Links to review queue interface

---

## 11.8 Offline Limitations & Graceful Degradation

### Read-Only vs. Read-Write Offline

**Full Offline Support (Read-Write):**

- Attendance marking
- Viewing grades, students, schedules
- Drafting messages (send when online)
- Browsing announcements, documents

**Limited Offline Support (Read-Only):**

- Financial transactions (view only, no payments)
- User management (can't create users without server validation)
- Report generation (some reports require server processing)

**No Offline Support:**

- Real-time chat
- Video streaming (if any)
- Large file uploads

### Feature Gating

**Offline Mode UI Adaptations:**

**Disabled Actions:**

- Grayed out buttons that require server
- Tooltip: "This action requires internet connection"

**Hidden Features:**

- Hide features completely unavailable offline (e.g., "Generate PDF Report" if server-generated)

**Warnings:**

- Before offline action with implications: "You are offline. This will be submitted when connection restored."

---

## 11.9 Testing Offline Functionality

### Offline Simulation (Development)

**Chrome DevTools:**

- Network tab → Throttling → Offline mode
- Service Worker tab → Offline checkbox

**Testing Checklist:**

**Step 1: Go Offline**

- Enable offline mode in DevTools
- Refresh app

**Step 2: Test Read Operations**

- Navigate to students list: ✓ Loads from cache
- View student profile: ✓ Loads from cache
- Check error handling: ✓ Show offline indicator

**Step 3: Test Write Operations**

- Mark attendance: ✓ Saves locally, queued
- Enter grades: ✓ Saves locally, queued
- Send message: ✓ Queued for sending

**Step 4: Go Back Online**

- Disable offline mode
- Observe sync:
  - ✓ Pending items sync automatically
  - ✓ Success notifications appear
  - ✓ UI updates (removes "pending" indicators)

**Step 5: Test Conflicts**

- Create conflict (modify same data online and offline)
- Trigger sync
- ✓ Conflict resolution flow triggers
- ✓ User can resolve conflict

### Real-World Testing

**Field Testing in African Schools:**

**Test Scenarios:**

**1. Rural School (Intermittent Connectivity):**

- Use in morning (connection works)
- Disconnect router mid-day
- Continue using (offline mode)
- Reconnect in afternoon
- Verify sync completes correctly

**2. Urban School (Congestion):**

- Peak usage time (many devices)
- Slow/unstable connection
- App should handle gracefully (cache-first strategy prevents blocking)

**3. Mobile Data (Limited Bandwidth):**

- Use on mobile network (3G)
- Verify data usage minimized (compression, efficient sync)

---

## 11.10 Performance Monitoring

### Offline Metrics

**Track Offline Usage:**

**Metrics to Monitor:**

**1. Offline Session Duration:**

- How long users operate offline
- Histogram: Most sessions < 1 hour, some longer

**2. Sync Queue Size:**

- Average number of pending items
- Peak queue size (indicates heavy offline usage or sync issues)

**3. Sync Success Rate:**

- Percentage of queued items successfully synced
- Target: > 95%

**4. Sync Latency:**

- Time from reconnection to sync completion
- Target: < 30 seconds for typical queue

**5. Conflict Rate:**

- Percentage of syncs with conflicts
- High rate indicates workflow or architecture issues

**Analytics Implementation:**

Send metrics to backend when online:

```
{
  event: "offline_session",
  duration: 3600,  // seconds
  queueSize: 12,
  syncSuccess: true,
  conflictsDetected: 0
}
```

**Alerting:**

- Alert if sync success rate drops below 90%
- Alert if conflict rate exceeds 5%

---

## 11.11 Future Enhancements

### Peer-to-Peer Sync

**Vision:** Enable offline devices to sync with each other (no server).

**Use Case:**

- School entirely offline (power/internet outage)
- Multiple teachers need to collaborate
- Devices sync via local WiFi (no internet access) or Bluetooth

**Challenges:**

- Conflict resolution complexity
- Security (ensure only authorized devices sync)
- Not implemented in current version, but possible future feature

### Differential Sync

**Current:** Sync entire records (e.g., whole attendance object)

**Enhancement:** Sync only changed fields (delta sync)

**Benefits:**

- Reduced bandwidth
- Faster sync
- Lower conflict probability

**Implementation Complexity: High**

### Smart Pre-caching

**Current:** Cache data as accessed

**Enhancement:** Predictive caching based on usage patterns

**Example:**

- Teacher usually marks attendance for Grade 5A at 8:00 AM
- App pre-fetches Grade 5A student list at 7:50 AM
- Ensures fresh data available even if connection drops

**ML-Based:** Analyze usage patterns, predict needs

---

# 12. African Context Features

_This section details features and design considerations specific to the African educational landscape, including mobile money integration, low-bandwidth optimization, multilingual support, and local curriculum compliance._

## 12.1 Mobile Money Integration

### Overview of Mobile Money in Africa

Mobile money is the PRIMARY payment method for millions in Africa:

- **M-Pesa (Kenya, Tanzania, Uganda):** Most dominant, ~30M+ users in Kenya alone
- **MTN Mobile Money (Ghana, Uganda, Rwanda, etc.):** Pan-African presence
- **Orange Money (West Africa):** Francophone countries
- **Airtel Money (East & Central Africa)**
- **Tigo Pesa, Vodacom M-Pesa (Tanzania)**

**Why Mobile Money is Critical:**

- Bank account penetration low (30-40% in many African countries)
- Mobile phone penetration high (80%+)
- Parents prefer mobile money: instant, convenient, no bank visit needed
- Cash payments risky (theft, misplacement, reconciliation challenges)

### Fee Payment via Mobile Money

**Supported Payment Flows:**

**1. Paybill/Till Number Model (Kenya M-Pesa)**

School has M-Pesa Paybill or Till Number issued by Safaricom.

**Parent Payment Process:**

1. Parent opens M-Pesa menu on phone
2. Selects "Lipa na M-Pesa" → "Pay Bill"
3. Enters School's Paybill number (e.g., 247247)
4. Account number: Student's admission number (e.g., SMS/2024/125)
5. Amount: What they're paying (e.g., KES 20,000)
6. Enters M-Pesa PIN, confirms payment
7. Receives M-Pesa confirmation SMS with transaction code

**BrightPath Integration:**

- School receives payment notification from M-Pesa (via B2C API callback or SMS)
- System matches account number (admission number) to student
- Automatically records payment in student's fee account
- Sends receipt to parent via SMS + email
- Updates balance

**2. STK Push (M-Pesa Express)**

More seamless: School initiates payment request.

**Process:**

1. Parent logs into BrightPath parent portal
2. Views fee balance: KES 20,000 due
3. Clicks "Pay via M-Pesa"
4. Enters phone number (pre-filled if saved)
5. Clicks "Pay Now"
6. **System sends STK Push:**
   - M-Pesa prompt appears on parent's phone
   - Shows: "Pay KES 20,000 to [School Name]"
   - Parent enters M-Pesa PIN
7. Payment processed instantly
8. System receives callback, records payment
9. Confirmation displayed in app

**Advantages:**

- No manual entry of paybill, account number (error-prone)
- Faster, fewer steps
- Better user experience

**3. USSD for Feature Phones**

For parents without smartphones:

**Process:**

1. Parent dials USSD code (e.g., `*123*456#`)
2. Menu appears: "1. Check Balance, 2. Pay Fees, 3. Contact School"
3. Selects "2. Pay Fees"
4. Enters student admission number
5. Enters amount to pay
6. Confirms
7. M-Pesa payment initiated
8. Receives SMS confirmation

**BrightPath Support:**

- School registers USSD shortcode with mobile operator (expensive, optional)
- Alternative: Use generic USSD aggregator service

### Mobile Money Payment Reconciliation

**Automated Reconciliation:**

**Challenge:**

- Payments come from M-Pesa, but need to match to correct student
- Account number may be entered wrong by parent (typo)
- Multiple students, same surname (confusion)

**Solution:**

**Step 1: Payment Notification Received**

- M-Pesa sends transaction details:
  - Transaction ID: ABC123XYZ
  - Phone number: 0722123456
  - Amount: KES 20,000
  - Account number: SMS2024125 (as entered by parent)
  - Timestamp

**Step 2: Auto-Matching**

- System searches for student with admission number "SMS/2024/125" or "SMS2024125" (flexible format)
- If found → Auto-record payment, send confirmation
- If not found → Flag as "Unreconciled Payment"

**Step 3: Manual Reconciliation (For Unmatched)**

- Bursar sees unreconciled list
- Uses phone number to search parent records
- Identifies correct student
- Manually assigns payment
- Confirms, sends receipt

**Payment Confirmation Automation:**

- Once reconciled:
  - Receipt auto-generated (PDF)
  - Emailed to parent
  - SMS sent: "Payment of KES 20,000 received. New balance: KES 30,000. Receipt: [link]"
  - In-app notification

### Mobile Money API Integration

**API Providers:**

**M-Pesa (Safaricom - Kenya):**

- Daraja API (official M-Pesa API)
- Requires registration, credentials (Consumer Key, Secret)
- Sandbox for testing
- Production approval process (KYC, business verification)

**MTN Mobile Money:**

- MTN MoMo API
- Available in multiple countries
- Similar OAuth-based authentication

**Africa's Talking (Aggregator):**

- Supports M-Pesa, Airtel Money, Tigo Pesa
- Single API for multiple mobile money providers
- Simplifies integration (one codebase, multiple countries)

**Integration Architecture:**

**BrightPath → Mobile Money Gateway:**

- REST API calls
- HTTPS, secure (API keys, tokens)
- Webhook callbacks for payment status

**Key Endpoints:**

**1. STK Push (Initiate Payment):**

- Request: Phone number, amount, reference
- Response: Transaction ID, status (pending)

**2. Payment Status Query:**

- Request: Transaction ID
- Response: Success/Failed, detailed status

**3. Webhook/Callback (Payment Confirmation):**

- Mobile money provider calls BrightPath's webhook URL
- Payload: Transaction details, success/fail
- BrightPath validates, processes payment

**Security:**

- API keys stored securely (environment variables, encrypted)
- Webhook authentication (signature verification)
- IP whitelisting (only accept callbacks from trusted IPs)

### Handling Payment Failures

**Common Failure Reasons:**

- Insufficient M-Pesa balance
- Wrong PIN entered (too many attempts, account locked)
- Network timeout
- M-Pesa system downtime

**Failure Handling:**

**Step 1: Immediate Feedback**

- User sees error message: "Payment failed: Insufficient balance. Please top up and try again."

**Step 2: Retry Option**

- "Retry Payment" button available
- User can try again immediately

**Step 3: Admin Notification**

- If payment fails after 3 attempts → Admin alerted
- May indicate system issue vs. user issue

**Step 4: Alternative Payment Methods**

- Offer bank transfer, cash deposit instructions
- Some schools maintain backup payment options

### Mobile Money Transaction Fees

**Who Pays Fees:**

- M-Pesa charges transaction fees (varies by amount)
- Schools decide:
  - **Option A:** School absorbs fee (better UX, but costly)
  - **Option B:** Pass fee to parent (parent pays slightly more)

**Example:**

- Fee due: KES 20,000
- M-Pesa fee: KES 50
- **Option A:** Parent pays KES 20,000, school receives KES 19,950
- **Option B:** Parent pays KES 20,050, school receives KES 20,000

**BrightPath Configuration:**

- Admin sets policy in system
- Fee calculator: Shows parent total amount including fees before payment

### Withdrawal/Disbursement (Optional)

Some schools use mobile money to pay:

- Staff salaries (bulk payments to many mobile money accounts)
- Supplier payments
- Petty cash disbursements

**B2C (Business to Customer) Transfers:**

- School initiates payment from M-Pesa business account to recipient's phone
- API-driven bulk payments
- Recipient receives money instantly

---

## 12.2 Low-Bandwidth Optimization

### Internet Connectivity Challenges in Africa

**Reality:**

- Many schools in rural areas have slow, unreliable internet
- 2G/3G networks common (4G limited to cities)
- Data expensive for parents (mobile data $5-10 per GB in some countries)
- Power outages affect internet infrastructure

**BrightPath Design Principles:**

- App must work on slow connections
- Minimize data usage
- Graceful degradation (core features work offline)

### Multi-Surface Distribution Architecture

> **Updated (v2.0):** BrightPath distributes via multiple surfaces. Native Flutter apps are the primary installable experience on phones. The portal/PWA serves desktop users and remains the supplemental installable fallback.

**Distribution Channels:**

| Channel | Target Users | Offline | Update Model |
|---------|-------------|---------|-------------|
| **PWA (Web)** | All users, universal access | Service worker caching | Auto-update on reload |
| **Android APK / Play Store** | Teachers, parents, students | Flutter + SQLite (Drift) | In-app update prompts |
| **iOS App Store** | Teachers, parents, students | Flutter + SQLite (Drift) | App Store updates |
| **Web portal / PWA (Desktop)** | Finance, admin staff | Service worker caching | Auto-update on reload |

**PWA remains important because:**

- Works offline (service worker caching)
- Installable on mobile home screen (no app store needed, saves data)
- Lightweight compared to native apps
- Auto-updates (no manual updates consuming data)
- Bypasses app store approval delays
- Works on managed/locked-down devices

**Native apps (Flutter) add:**

- App store discoverability
- Push notifications (FCM/APNs — more reliable than web push)
- Secure token storage (Keychain/Keystore)
- Native network detection
- Camera, file system, biometric auth access

**Caching Strategy (applies to both PWA and native):**

- **Static assets (HTML, CSS, JS):** Cached on first load, served from cache on subsequent visits (no data used)
- **API responses (student data, grades):** Cache-first, then background sync update
- **Images:** Compressed, lazy-loaded, cached

**Offline Functionality:**

- Parent can view cached data (last grades, fee balance) even offline
- Actions (mark attendance, send message) queued, synced when online
- Conflict resolution: last-write-wins (default), server-wins for financial data, manual for complex conflicts

### Data Usage Minimization

**Techniques:**

**1. Response Compression:**

- Server compresses API responses (gzip, brotli)
- Reduces data transfer by 70-80%
- Example: 100KB JSON → 20KB compressed

**2. Pagination & Lazy Loading:**

- Don't load all data at once
- Load 20 students at a time, "Load More" button for next 20
- Infinite scroll (loads as user scrolls)

**3. Incremental Sync:**

- Only sync changed data since last sync
- Example: Grade entry - only send new/updated grades, not entire dataset
- Delta sync: "Last synced: 2 days ago, sending changes since then"

**4. Image Optimization:**

- Compress images (WebP format, smaller than JPEG/PNG)
- Serve different sizes based on device (mobile gets smaller images)
- Student photos: 150x150px thumbnail (10KB), not full resolution

**5. Avoid Heavy Libraries:**

- Minimize JavaScript bundle size
- Tree-shaking (remove unused code)
- Code splitting (load only what's needed for current page)

**6. Text-Only Mode (Optional):**

- User can enable "Low Bandwidth Mode" in settings
- Disables images, uses text-only interface
- Extreme data saving for very slow connections

### Bandwidth Monitoring & Alerts

**In-App Data Usage Display:**

- Shows user: "You've used 5MB of data this session"
- Allows conscious monitoring

**School-Side Bandwidth Dashboard:**

- Admin sees: Network usage by BrightPath
- Alerts if excessive (may indicate inefficient queries, data leaks)

---

## 12.3 Multilingual & Localization Support

### Language Diversity in Africa

**Linguistic Reality:**

- **Colonial languages:** English, French, Portuguese (official in most countries)
- **National languages:** Swahili (East Africa), Hausa (West Africa), Arabic (North Africa), Zulu, Amharic, etc.
- **Local languages:** Hundreds of ethnic languages

**BrightPath's Approach:**

- UI available in major languages
- User selects preferred language
- Content (messages, reports) respect language choice

### Supported Languages (Initial)

**Phase 1:**

- English
- French (Francophone Africa: Senegal, Côte d'Ivoire, Cameroon, DRC, etc.)
- Swahili (Kenya, Tanzania, Uganda)

**Phase 2 (Planned):**

- Arabic (North Africa)
- Portuguese (Angola, Mozambique)
- Hausa, Yoruba, Igbo (Nigeria)
- Amharic (Ethiopia)
- Zulu, Afrikaans (South Africa)

### Translation Management

**Translation Workflow:**

**Step 1: String Extraction**

- All UI text stored in language files (JSON, YAML)
- Example key-value pairs:
  - `"login.button": "Login"` (English)
  - `"login.button": "Connexion"` (French)
  - `"login.button": "Ingia"` (Swahili)

**Step 2: Professional Translation**

- Native speakers translate strings
- Context provided (screenshots, usage notes)
- Cultural adaptation (not just literal translation)

**Step 3: Integration**

- Translated files uploaded to system
- Language selector in app (dropdown: EN, FR, SW)
- User preference saved

**Step 4: Continuous Updates**

- New features → New strings added
- Translation queue sent to translators
- Regular updates

### Localization Beyond Language

**Date Formats:**

- US: MM/DD/YYYY
- Most of world: DD/MM/YYYY
- ISO: YYYY-MM-DD
- BrightPath adapts to locale

**Number Formats:**

- Decimal separator: `.` (English) vs `,` (French)
- Thousand separator: `,` (English) vs ` ` (French)
- Currency: KES 1,000.50 vs 1 000,50 KES

**Time Formats:**

- 12-hour (8:30 AM) vs 24-hour (08:30)
- Based on locale preference

**Currency Support:**

- Kenyan Shilling (KES)
- Nigerian Naira (NGN)
- South African Rand (ZAR)
- Ugandan Shilling (UGX)
- Ghanaian Cedi (GHS)
- etc.
- Admin selects school's currency in settings

### Right-to-Left (RTL) Support (For Arabic)

**Arabic Language Requirements:**

- Text flows right-to-left
- UI elements mirrored (menu on right, content flows RTL)

**Implementation:**

- CSS directional properties (flexbox, grid adapt automatically)
- Arabic-specific fonts
- Thoroughly tested for RTL layouts

---

## 12.4 Local Curriculum Compliance

### Curriculum Systems in Africa

**Major Curricula:**

**1. Kenyan Education System:**

- 8-4-4 (being phased out): 8 years primary, 4 years secondary, 4 years university
- Competency-Based Curriculum (CBC) - new system: Grade 1-12
- National exams: KCPE (Primary), KCSE (Secondary)
- Grading: A (80-100), A- (75-79), B+ (70-74), ..., E (0-39)

**2. Tanzanian Education System:**

- 7-4-2-3: Primary, O-Level, A-Level, University
- National exams: PSLE, CSEE, ACSEE
- Grading: Division I, II, III, IV, 0 (fail)

**3. Nigerian Education System:**

- 6-3-3-4: Primary, Junior Secondary, Senior Secondary, Tertiary
- WAEC, NECO exams
- Grading: A1-F9 scale

**4. South African Education System:**

- Grade R-12
- National Senior Certificate (NSC) exams
- Grading: 7 levels (80%+ = Level 7)

**5. International Curricula (Common in Private Schools):**

- British (IGCSE, A-Levels)
- American (High School Diploma, AP)
- International Baccalaureate (IB)
- Cambridge, Edexcel examination boards

### BrightPath Curriculum Flexibility

**Multi-Curriculum Support:**

School selects curriculum during onboarding:

- Dropdown: Kenyan CBC, Tanzanian, Nigerian, IGCSE, IB, etc.

**System Adapts:**

**Grading Scale:**

- Kenyan: A, A-, B+, B, B-, C+, C, C-, D+, D, D-, E
- Nigerian: A1, B2, B3, C4, C5, C6, D7, E8, F9
- American: A (90-100), B (80-89), C (70-79), D (60-69), F (<60)
- Each with associated GPA equivalents

**Grade Levels:**

- Kenyan CBC: PP1, PP2, Grade 1-12
- British: Year 1-13
- American: K-12
- System uses flexible nomenclature

**Subject Lists:**

- Pre-configured subject lists per curriculum
- Kenyan Primary: Math, English, Kiswahili, Science, Social Studies, CRE/IRE, Creative Arts, etc.
- IGCSE: Mathematics, English Language, Sciences, Humanities, Languages (many optional combinations)

**Report Card Templates:**

- Different layouts per curriculum
- Kenyan: Subject, grade, points, remarks
- IGCSE: Subject, percentage, grade, comments
- System generates appropriate template

### National Exam Integration

**Exam Registration Management:**

Schools register students for national exams (KCSE, IGCSE, etc.) - BrightPath assists:

**Step 1: Candidate List Preparation**

- System generates list of eligible students (e.g., all Form 4 students)
- Includes: Name, admission number, subjects registered for

**Step 2: Export to Examination Body Format**

- Each exam body has specific format (CSV, Excel template)
- BrightPath exports in required format
- Example: KNEC (Kenya) requires specific columns, codes

**Step 3: Fee Collection**

- Exam fees added to student accounts
- Payment tracking

**Step 4: Results Import**

- Once results released, school receives data
- BrightPath can import results (CSV)
- Automatically updates student records with national exam grades

### Curriculum-Specific Features

**Kenyan CBC Assessment:**

- Competency-based (not just exams)
- Formative assessments tracked
- Learning areas, sub-strands
- Rubrics for competency levels: Exceeding, Meeting, Approaching, Below Expectations

**IGCSE/A-Level Predicted Grades:**

- Teachers enter predicted grades (used for university applications)
- Tracked separately from actual grades

**IB Extended Essay, CAS Tracking:**

- IB-specific requirements
- System supports EE topic registration, progress tracking
- CAS (Creativity, Activity, Service) hours logging

---

## 12.5 African School Calendar & Term Structure

### Academic Year Variations

**Calendar Structures:**

**Kenya:**

- 3 terms per year
- Term 1: January - April
- Term 2: May - August
- Term 3: September - December
- Holidays between terms (1-2 weeks), long holiday Dec-Jan

**Nigeria:**

- 3 terms
- 1st Term: September - December
- 2nd Term: January - April
- 3rd Term: April - July
- Long holiday: July - September

**South Africa:**

- 4 terms/quarters
- Aligns with calendar year

**BrightPath Flexibility:**

- Admin defines term structure for school
- Sets term start/end dates
- Public holidays configured per country

### Public Holidays & School-Specific Events

**Pre-Loaded Public Holidays (Per Country):**

- Kenya: Madaraka Day, Mashujaa Day, Jamhuri Day
- Nigeria: Independence Day, Democracy Day
- South Africa: Freedom Day, Heritage Day
- Islamic holidays: Eid al-Fitr, Eid al-Adha (dates vary by lunar calendar)
- Christian holidays: Easter, Christmas

**School-Specific Holidays:**

- Founder's Day
- Patron Saint Day (Catholic schools)
- Sports Day, Cultural Day

**Calendar Management:**

- School admin can add custom events
- Mark days as: School day, Holiday, Half-day, Exam day
- Affects attendance tracking (no attendance taken on holidays)

---

## 12.6 Boarding School Features

### Boarding Management in African Schools

Many African schools, especially secondary, offer boarding (students live on campus).

**Boarding-Specific Needs:**

- Hostel/dormitory assignment
- Bed allocation
- Boarding fees (separate from tuition)
- Weekend leave management
- Boarding staff (matrons, wardens)
- Meals, supplies management

### Dormitory Assignment

**Dormitory Structure:**

**School Has Multiple Dormitories:**

- Boys' dorms (e.g., "Alpha House", "Beta House")
- Girls' dorms (e.g., "Rose House", "Lily House")
- Each dorm has capacity (e.g., 50 beds)

**Bed/Room Assignment:**

- Admin assigns student to dorm and specific bed/room number
- System tracks occupancy: "Alpha House: 48/50 beds occupied"

**Hostel Fees:**

- Additional fee for boarding students
- Billed per term
- Covers accommodation, meals

### Leave/Exeat Management

**Weekend Leave (Exeat):**

- Students allowed to leave school campus over weekends
- Requires parent permission

**Process:**

**Step 1: Parent Requests Leave**

- Logs into portal
- Submits exeat request:
  - Leave dates (Friday evening to Sunday evening)
  - Reason (visiting home, family event)
  - Who will pick up student

**Step 2: Approval**

- Hostel master/matron reviews request
- Approves or rejects
- If approved: Exeat pass issued (printed or digital)

**Step 3: Sign-Out/Sign-In**

- Student signs out on Friday (records time, person picking them up)
- Signs back in on Sunday (verifies return)
- Late return flagged

**Tracking:**

- System shows: "15 students on exeat this weekend"
- Helps boarding staff plan meals, supervision

### Boarding Discipline & Curfew

**Curfew Enforcement:**

- Boarding students must be in dorms by certain time (e.g., 9 PM)
- Roll call at night to ensure all accounted for
- Absences without leave → Disciplinary action

**Infractions Specific to Boarding:**

- Sneaking out after curfew
- Unauthorized visitors
- Contraband (phones if banned, etc.)

---

## 12.7 Data Residency & Sovereignty

### African Data Protection Laws

**Regional & National Regulations:**

**GDPR Influence:**

- Though European, many African laws inspired by GDPR

**POPIA (South Africa):**

- Protection of Personal Information Act
- Requires consent, data minimization, security measures
- Fines for breaches

**NDPR (Nigeria):**

- Nigeria Data Protection Regulation
- Requires data localization (data must be stored in Nigeria or with adequate protection)

**Kenya Data Protection Act 2019:**

- Mandates data protection officer for organizations processing large amounts of personal data
- Parental consent for children's data

**Other Countries:**

- Many have draft or emerging data protection laws

### Data Localization Requirements

**Concept:**

- Some countries require that citizen data be stored within national borders
- Affects where BrightPath hosts data

**BrightPath Strategy:**

**Option 1: Regional Data Centers:**

- East Africa region: Server in Kenya (for Kenyan, Ugandan, Tanzanian schools)
- West Africa region: Server in Nigeria
- Southern Africa: Server in South Africa

**Option 2: Cloud Provider with Local Presence:**

- AWS, Google Cloud, Azure have African data centers (e.g., AWS Cape Town, Lagos coming)
- Deploy BrightPath on African cloud regions

**School Data Tenant Isolation:**

- Each school's data in separate logical database
- Physical location determined by school's country
- Cross-border data transfer restricted (unless school network spans countries)

### Compliance Features

**Consent Management:**

- Track consent for data collection, processing
- Parent can withdraw consent (triggers data deletion workflow)

**Data Access Requests:**

- Parent can request copy of all data held about their child (GDPR Article 15 equivalent)
- BrightPath generates report with all student/parent data
- Delivered securely within 30 days

**Data Deletion (Right to Erasure):**

- Parent requests data deletion
- System evaluates: Legal obligation to retain (e.g., financial records for tax)?
- If no obligation: Data anonymized or deleted
- Audit log of deletion maintained

---

## 12.8 Payment via Bank Transfer & Cash

### Bank Transfer Payments

**Process:**

**Step 1: Parent Requests Payment Instructions**

- Logs into portal
- Clicks "Pay via Bank Transfer"
- System displays school's bank account details:
  - Bank name
  - Account number
  - Account name
  - Branch
  - SWIFT code (for international transfers)
- Reference/Narration to include: Student admission number

**Step 2: Parent Makes Transfer**

- Uses online banking or visits bank branch
- Transfers amount
- Includes student ID in reference

**Step 3: School Receives Payment**

- Bank statement shows transaction
- Bursar manually reconciles:
  - Checks reference for student ID
  - Matches to student account
  - Records payment in BrightPath

**Challenges:**

- Manual reconciliation (time-consuming)
- Parent forgets reference (harder to match)

**Automation (Advanced):**

- Bank integration API (some African banks offer)
- Automatically fetch transactions, parse references
- Auto-post payments

### Cash Payments

**Still Common:**

- Many parents prefer cash
- Walk to school, pay at bursar's office

**Process:**

**Step 1: Parent Visits School**

- Brings cash
- Bursar counts, verifies amount

**Step 2: Receipt Issuance**

- Bursar opens BrightPath
- Records payment:
  - Student
  - Amount
  - Payment method: Cash
  - Receipt number auto-generated

**Step 3: Print Receipt**

- System prints receipt (2 copies)
- Parent receives original
- School retains duplicate

**Step 4: Cash Handling**

- Cash stored in safe
- Banked daily/weekly
- Reconciliation: Cash receipts vs. bank deposit

**Security:**

- Cash payment requires two-person verification (bursar + witness)
- Audit trail: All cash receipts logged

---

## 12.9 SMS-Based Attendance Alerts

### Parental Notification of Absences

**Critical in Africa:**

- Parents may not know child skipped school
- Safety concern (where is the child if not in school?)

**Automated Attendance Alerts:**

**Process:**

**Step 1: Teacher Marks Attendance**

- Morning roll call
- Marks students: Present, Absent, Late

**Step 2: System Identifies Absences**

- Finds students marked absent (no prior sick leave request or exeat)

**Step 3: SMS Alert Sent (Within 1 Hour)**

- SMS to parent's phone:
  ```
  [School Name]: [Student Name] is absent from school today (Date). If this is an error or you have concerns, please contact school at 0700123456.
  ```

**Step 4: Parent Response**

- Parent can:
  - Reply via SMS (if two-way SMS enabled): "Sick at home, will bring medical cert"
  - Call school
  - Ignore (if aware, child on authorized leave)

**Benefits:**

- Reduces truancy
- Early alert system for safety
- Parents appreciate transparency

---

## 12.10 Parental Engagement in African Schools

### Parent-Teacher Associations (PTA)

**PTA Role:**

- Fundraising for school projects
- Community engagement
- Feedback channel for parents

**BrightPath PTA Features:**

**PTA Member Management:**

- Elected PTA officials (Chairperson, Secretary, Treasurer) recorded in system
- Parent committee memberships tracked

**PTA Meeting Scheduling:**

- Admin schedules PTA meetings
- Invitations sent to all parents (SMS, email, in-app)
- RSVP tracking

**PTA Communications:**

- Dedicated announcement channel for PTA
- PTA can send messages to all parents (with school approval)

### Parent-Teacher Conferences

**Scheduled Conferences:**

- Typically 1-2 per year
- Parents meet with teachers to discuss student's progress

**Conference Management:**

**Step 1: Schedule Creation**

- Admin creates conference event
- Sets dates, time slots (e.g., 10-minute slots, 8 AM - 4 PM)

**Step 2: Parent Booking**

- Parents log in, see available teacher time slots
- Book preferred time
- Receive confirmation

**Step 3: Teacher View**

- Teacher sees schedule: Which parents at what times
- Prepares student progress notes

**Step 4: Check-In on Day**

- Parents check in at reception
- Directed to teacher's station

**Step 5: Post-Conference Notes**

- Teacher logs: Topics discussed, action items
- Notes visible to parent in portal

---

## 12.11 African School Infrastructure Challenges

### Power Supply Issues

**Frequent Power Outages:**

- Common in many African countries
- Can last hours or days

**BrightPath Solutions:**

**Offline-First Design:**

- App works without internet (service worker, local storage)
- Works without power at home (parents access on phones, which have battery)

**School Server Backup:**

- Schools advised to have UPS (Uninterruptible Power Supply) or generator
- Keeps local server running during outages

**Cloud Hosting:**

- Primary hosting in cloud (AWS, Azure) - highly reliable power
- School's local internet may go down, but cloud stays up
- Once power restored, sync resumes

### Limited IT Infrastructure in Schools

**Reality:**

- Some schools have 1-2 computers, shared among admin staff
- No dedicated IT department

**BrightPath Approach:**

**Minimal On-Premise Requirements:**

- All processing in cloud
- School needs: Internet connection + device (computer, tablet)
- No local servers required (cloud-based SaaS model)

**Support & Training:**

- Remote support via phone, video call
- Step-by-step guides, videos
- Local support partners in major cities (field technicians for serious issues)

**Simplicity:**

- Intuitive UI (minimal training needed)
- Guided workflows (wizards for complex tasks)

---

# 13. UI/UX Specifications

_This section defines the user interface and user experience design principles, patterns, and specifications for BrightPath across web and mobile platforms._

## 13.1 Design Philosophy & Principles

> **Multi-Surface Context (v2.0):** BrightPath's UI/UX must now consider four delivery surfaces. The design system (MUI v7) and design tokens are shared, but layout patterns and navigation differ by surface. See `docs/architecture/guardrails/SURFACE_GUARDRAILS.md` for per-surface rules.

### Core Design Principles

**1. Simplicity & Clarity**

- Interface should be intuitive, requiring minimal training
- Clear information hierarchy
- Avoid overwhelming users with too many options
- Progressive disclosure: Show most common actions first, advanced features hidden behind "More" menus

**2. African Context First**

- Design for low-bandwidth (lightweight pages, optimized images)
- Work on small screens (many African users access via budget smartphones)
- Support offline use (service workers for PWA, SQLite/Drift for Flutter native apps)
- Multilingual from ground-up (not an afterthought)
- Target devices: entry-level Android (Samsung Galaxy A03, 2GB RAM)

**3. Accessibility**

- WCAG 2.1 AA compliance minimum
- Keyboard navigation support
- Screen reader compatible
- High contrast mode for vision impairment
- Touch-friendly (minimum 48x48px touch targets — MUI default)

**4. Consistency Across Surfaces**

- Unified design language across all surfaces via shared design tokens (`@brightpath/shared/tokens`)
- MUI v7 as sole component library for all web surfaces (marketing, portal, apps, PWA)
- Reusable components (buttons, forms, cards)
- Predictable navigation patterns (surface-appropriate)

**5. Surface-Appropriate Design**

- **Marketing site:** Content-focused, minimal JS, fast LCP, SEO-optimized
- **Admin portal:** Desktop-optimized with sidebar navigation, data-dense layouts, DataGrid tables
- **Installable app / PWA:** Mobile-first with bottom navigation, single-column layouts, large touch targets
- **Platform admin:** Desktop-only, maximum information density

**6. Layout Strategy**

| Surface | Layout | Navigation | Target Viewport |
|---------|--------|-----------|----------------|
| Marketing | Full-width content pages | Top navbar | Any |
| Admin Portal | `PortalLayout` — sidebar + header | Side navigation (collapsible) | Desktop (1024px+) |
| Installable App | `AppLayout` — bottom nav + compact header | MUI `BottomNavigation` | Mobile (375px+) |
| Platform Admin | `PlatformLayout` — sidebar + header | Side navigation | Desktop (1280px+) |

---

## 13.2 Design System & Component Library

### Design Language
**Material UI (MUI) v7+** is the sole UI framework for BrightPath across ALL web surfaces (marketing, portal, apps, PWA), implementing **Material Design 3 (Material You)** principles. It is the single source of truth for all UI components, theming, and design tokens. No other component libraries (shadcn/ui, Radix UI, Chakra UI, etc.) shall be used alongside MUI.

**Key principles:**
- All components must use MUI primitives (`Button`, `TextField`, `Card`, `Dialog`, `DataGrid`, etc.)
- Theming via MUI's `createTheme()` with CSS variables enabled for dynamic color switching
- Tenant branding supported through MUI theme overrides
- Dark/light mode via MUI palette modes
- Typography, spacing, and elevation follow Material Design 3 specs
- No Tailwind CSS utility classes for layout or styling — use MUI's `sx` prop, `styled()`, or theme tokens
- Tailwind CSS may be retained only for one-off utility needs during migration, but the target state is pure MUI
- Design tokens are defined in `packages/shared/src/tokens/` and consumed by all surfaces
- Marketing site uses `@mui/material-nextjs` for SSR compatibility

### Design Token Sharing (Multi-Surface)

All surfaces derive their theme from shared tokens in `@brightpath/shared/tokens`:

```
packages/shared/src/tokens/
├── colors.ts       # Brand palette, semantic colors
├── typography.ts   # Font families, sizes, weights
├── spacing.ts      # Spacing scale (4px base)
├── breakpoints.ts  # Screen size breakpoints
├── shadows.ts      # Elevation shadows
└── index.ts        # Aggregated export
```

Each surface creates its MUI theme by consuming these tokens:
- **Portal:** `apps/portal/src/theme/muiTheme.ts` → `createTheme({ palette: { primary: tokens.colors.primary } })`
- **Marketing:** `apps/marketing/src/theme.ts` → Same tokens, SSR-compatible theme
- **Native App (Flutter):** Flutter `ThemeData` derived from same shared design tokens — truly native Material 3 rendering, not WebView

### Design Tokens

**Color Palette:**

**Primary Colors:**

- **Brand Blue:** `#0066CC` - Primary actions, links, headers
- **Brand Dark Blue:** `#004A99` - Hover states, emphasis

**Secondary Colors:**

- **Success Green:** `#00A86B` - Confirmations, positive actions, success messages
- **Warning Orange:** `#FF8C00` - Warnings, pending states
- **Error Red:** `#DC143C` - Errors, destructive actions, alerts
- **Info Blue:** `#4169E1` - Informational messages

**Neutral Colors:**

- **Text Primary:** `#1A1A1A` - Main text
- **Text Secondary:** `#6B7280` - Supporting text, labels
- **Background:** `#FFFFFF` - Main background
- **Background Secondary:** `#F3F4F6` - Cards, sections
- **Border:** `#D1D5DB` - Dividers, borders

**Status Colors:**

- **Paid:** Green
- **Pending:** Orange
- **Overdue:** Red
- **Absent:** Red
- **Present:** Green
- **Late:** Orange

**Typography:**

**Font Family:**

- **Primary:** Inter (web-safe fallback: system-ui, sans-serif)
- **Accessible, modern, supports many languages**
- **Monospace:** Consolas,Monaco (for codes, admission numbers)

**Font Sizes:**

- **Heading 1:** 32px (mobile: 24px)
- **Heading 2:** 24px (mobile: 20px)
- **Heading 3:** 20px (mobile: 18px)
- **Body:** 16px
- **Small:** 14px
- **Tiny:** 12px

**Font Weights:**

- **Regular:** 400
- **Medium:** 500
- **Semibold:** 600
- **Bold:** 700

**Spacing Scale:**

- **xs:** 4px
- **sm:** 8px
- **md:** 16px
- **lg:** 24px
- **xl:** 32px
- **2xl:** 48px
- **3xl:** 64px

**Border Radius:**

- **Small:** 4px (buttons, inputs)
- **Medium:** 8px (cards)
- **Large:** 12px (modals)
- **Full:** 9999px (pills, avatars)

**Shadows:**

- **Small:** `0 1px 2px rgba(0,0,0,0.05)` - Subtle elevation
- **Medium:** `0 4px 6px rgba(0,0,0,0.1)` - Cards
- **Large:** `0 10px 15px rgba(0,0,0,0.1)` - Modals, dropdowns

### Core Components

**Button:**

**Variants:**

- **Primary:** Blue background, white text (main actions)
- **Secondary:** White background, blue border, blue text (secondary actions)
- **Danger:** Red background, white text (destructive actions like delete)
- **Ghost:** Transparent background, blue text (tertiary actions)

**States:**

- Default
- Hover (slightly darker background)
- Active/Pressed (even darker)
- Disabled (grayed out, not clickable)
- Loading (spinner inside button)

**Sizes:**

- Small: 32px height
- Medium: 40px height (default)
- Large: 48px height

**Input Fields:**

**Types:**

- Text input
- Number input
- Email input
- Phone number input (with country code selector)
- Password input (with show/hide toggle)
- Textarea (multiline)
- Select dropdown
- Multi-select
- Date picker
- Time picker
- File upload

**States:**

- Default
- Focus (blue border, box-shadow)
- Error (red border, error message below)
- Disabled (grayed out)
- Success (green border, checkmark icon)

**Validation:**

- Real-time validation (as user types)
- Error messages below field
- Required fields marked with asterisk (\*)

**Card:**

Rectangular container with:

- White background
- Medium shadow
- Medium border radius
- Padding: 16-24px

Used for: Student profiles, announcements, summary stats

**Table:**

**Features:**

- Striped rows (alternating background colors for readability)
- Sortable columns (click header to sort)
- Pagination (show 10/20/50/100 rows per page)
- Row selection (checkboxes)
- Actions column (icons for edit, delete, view)
- Responsive: On mobile, convert to card list

**Modal/Dialog:**

**Structure:**

- Overlay (dark semi-transparent background)
- Content box (centered, white, large border radius)
- Close button (X in top-right corner)
- Header (title)
- Body (content)
- Footer (action buttons: Cancel, Confirm)

**Sizes:**

- Small: 400px width
- Medium: 600px width (default)
- Large: 800px width
- Full: 90% viewport width (for complex forms)

**Toast Notifications:**

Temporary messages appearing at top-right corner:

- Success: Green background, checkmark icon
- Error: Red background, X icon
- Warning: Orange background, exclamation icon
- Info: Blue background, info icon

Auto-dismiss after 5 seconds (user can also manually dismiss)

**Avatar:**

Circular image representing user:

- Default: User's photo
- Fallback: Initials (first letter of first name + last name) in colored circle
- Sizes: Small (32px), Medium (48px), Large (64px)

**Badge:**

Smallnumerical indicator:

- Used for unread message count, notification count
- Red circle with white number
- Positioned top-right of icon

**Progress Bar:**

Horizontal bar showing completion:

- Used for: Fee payment progress, file upload progress, profile completion
- Shows percentage (text + visual bar)

---

## 13.3 Layout & Navigation

### Responsive Grid System

**Breakpoints:**

- **Mobile (xs):** < 640px
- **Tablet (sm):** 640px - 1024px
- **Desktop (md):** 1024px - 1280px
- **Large Desktop (lg):** > 1280px

**Grid:**

- 12-column grid
- Gutter: 16px (mobile), 24px (desktop)
- Max width: 1440px (content doesn't extend infinitely on ultra-wide screens)

**Column Layouts:**

- **Mobile:** Single column (full width)
- **Tablet:** 2 columns for lists, single column for forms
- **Desktop:** 2-3 columns for dashboards, single column for focused tasks

### Navigation Patterns

**Top Navigation Bar:**

**Structure:**

- School logo (left)
- Navigation links (center or left)
- User menu (right): Notifications icon, Avatar with dropdown

**Admin/Teacher Navigation:**

- Dashboard
- Students
- Classes
- Attendance
- Grades
- Finance (if authorized)
- Messages
- Reports

**Parent Navigation:**

- Dashboard
- My Children (if multiple)
- Grades
- Attendance
- Fees
- Messages
- Calendar

**Mobile Navigation:**

- Hamburger menu icon (top-left)
- Tapping opens slide-out drawer with navigation links
- Close drawer: Tap X or tap outside drawer

**Sidebar Navigation (Desktop):**

Optional alternative to top nav:

- Fixed sidebar on left (200-250px width)
- Collapsible (toggle to icon-only mode for more screen space)
- Nested menus (e.g., Students → View All, Add New, Class Lists)

**Breadcrumbs:**

Show user's location in hierarchy:

- Example: `Dashboard > Students > Grade 5A > John Doe`
- Each level clickable to navigate back

**Tabs:**

For organizing related content:

- Example: Student profile has tabs: Overview, Grades, Attendance, Fees, Documents
- Horizontal tabs (desktop), dropdown selector (mobile)

---

## 13.4 Dashboard Designs

### Admin Dashboard

**Layout:**

**Top Section: Key Metrics (4 Cards in a Row)**

- Total Students (number, +/- change from last term)
- Total Staff
- Fee Collection Rate (percentage, progress bar)
- Attendance Today (percentage)

**Middle Section: Charts (2 Columns)**

- **Left:** Enrollment trend (line chart, last 12 months)
- **Right:** Fee payment status (pie chart: Paid, Pending, Overdue)

**Bottom Section: Recent Activity (Full Width)**

- Table: Recent registrations, payments, messages
- "View All" link to detailed pages

**Quick Actions (Floating Action Button or Sidebar):**

- Add New Student
- Record Payment
- Send Announcement
- View Reports

### Teacher Dashboard

**Top Section: Today's Schedule**

- Card showing classes today with time, subject, class name
- Clickable to mark attendance or view class details

**Middle Section: Stats**

- My Classes (total count)
- Attendance Today (across all my classes, percentage)
- Assignments Due for Review (count)

**Bottom Section: Notices & Messages**

- School announcements
- Unread messages from parents

### Parent Dashboard

**Top Section: Children Quick View (if multiple children)**

- Card per child: Photo, name, grade, class
- Key stats: Attendance this week, Outstanding fees

**For Selected Child:**

**Attendance This Week:**

- Calendar view (Mon-Fri)
- Green check (present), Red X (absent), Orange clock (late)

**Recent Grades:**

- List of latest 5 subjects with grades

**Fee Balance:**

- Amount due, due date
- "Pay Now" button (prominent)

**Upcoming Events:**

- List of events relevant to child's grade

**Quick Actions:**

- View Full Report Card
- Message Teacher
- Check Timetable

### Student Dashboard (Secondary Level)

**Top Section: Quick Stats**

- My Attendance (percentage)
- Upcoming Assignments (count)
- Unread Announcements

**Middle Section: Timetable**

- Current week's class schedule
- Highlights today's classes

**Bottom Section: Grades**

- Latest grades posted

---

## 13.5 Forms & Data Entry

### Form Design Principles

**1. Logical Grouping:**

- Group related fields (e.g., Personal Info, Contact Info, Medical Info)
- Use headings to separate sections

**2. Smart Defaults:**

- Pre-fill known data (editing student: pre-fill existing values)
- Default to most common choice (e.g., Country: Kenya for Kenyan schools)

**3. Inline Validation:**

- Validate as user moves to next field
- Show green checkmark for valid, red error message for invalid
- Don't wait for form submission to show errors

**4. Clear Labels:**

- Label above or to left of field
- Include examples in placeholder text (e.g., "e.g., 0722123456" for phone number)

**5. Required vs Optional:**

- Mark required fields with red asterisk (\*) next to label
- Explicitly mark optional fields if most fields are required

**6. Help Text:**

- Brief instruction below field when needed
- Example: "Password must be at least 8 characters with 1 number and 1 special character"

**7. Progress Indicator (Multi-Step Forms):**

- Show steps: "Step 1 of 4: Student Information"
- Progress bar at top

**8. Save Draft:**

- For long forms, allow saving draft
- Resume later

### Common Forms

**Student Registration Form:**

**Step 1: Student Information**

- Full Name \*
- Preferred Name
- Date of Birth \* (date picker)
- Gender \* (dropdown: Male, Female, Other)
- Grade Applying For \* (dropdown)
- Photo upload (optional)

**Step 2: Parent/Guardian Information**

- Add Parent/Guardian button (can add multiple)
- For each:
  - Full Name \*
  - Relationship \* (dropdown: Father, Mother, Guardian, Other)
  - Phone Number \*
  - Email
  - Physical Address
  - Is Primary Contact? (checkbox)

**Step 3: Medical Information**

- Blood Group (dropdown)
- Genotype (dropdown)
- Known Allergies (textarea)
- Current Medications (textarea)
- Medical Insurance Provider
- Policy Number

**Step 4: Previous Education**

- Previous School Name
- Dates Attended
- Upload Transfer Certificate

**Step 5: Review & Submit**

- Summary of all entered info
- Edit buttons per section
- Agree to Terms checkbox \*
- Submit button

**Fee Payment Form:**

- Student Selection (dropdown or search)
- Amount Paying (number input, shows balance due)
- Payment Method (radio buttons: M-Pesa, Cash, Bank Transfer)
- If M-Pesa: Phone Number inputauto-triggers STK Push
- If Cash: Receipt Number auto-generated
- If Bank Transfer: Reference Number
- Notes (textarea, optional)
- Submit Payment button

**Grade Entry Form (Batch Entry):**

- Select Class \* (dropdown)
- Select Subject \* (dropdown)
- Select Assessment/Exam \* (dropdown: CAT 1, Mid-Term, Final Exam, etc.)
- Table:
  - Column 1: Student Name (read-only)
  - Column 2: Marks Obtained (number input, 0-100)
  - Column 3: Grade (auto-calculated based on marks)
  - Column 4: Remarks (text input, optional)
- Save Grades button
- "Marks out of" field (default 100, adjustable)

---

## 13.6 Responsive Design Patterns

### Mobile-First Strategy

**Design for Mobile First:**

- Start with mobile layout (single column, stacked elements)
- Progressively enhance for larger screens (add columns, sidebars)

**Mobile-Specific Considerations:**

**Touch Targets:**

- Minimum 44x44px for buttons, links, form fields
- Adequate spacing between touch targets (8px minimum)

**Gestures:**

- Swipe to refresh (pull down to reload lists)
- Swipe to delete (swipe left on list item to reveal delete button)
- Pinch to zoom (on images)

**Thumb-Friendly Navigation:**

- Place primary actions at bottom of screen (easier to reach with thumb on large phones)
- Avoid critical actions in top corners

**Reduced Clutter:**

- Show fewer fields per screen (use multi-step forms instead of long single-page forms)
- Hide advanced options behind "More" or "Advanced" toggles

**Adaptive Content:**

- On mobile: Show summary, "View More" button for full details
- On desktop: Show full details immediately

### Responsive Navigation

**Desktop:**

- Full horizontal navigation bar with all links visible

**Tablet:**

- Hybrid: Some links visible, others in "More" dropdown

**Mobile:**

- Hamburger menu (slide-out drawer navigation)

**Bottom Tab Bar (Mobile App):**

- 4-5 primary sections as tabs at bottom (Home, Messages, Calendar, Profile)
- Active tab highlighted

### Responsive Tables

**Desktop:**

- Full table with all columns

**Tablet:**

- Hide less important columns, show "View Details" link per row

**Mobile:**

- Convert table to card list:
  - Each row becomes a card
  - Show key fields, hide others behind "Expand" button

---

## 13.7 Accessibility (A11y)

### WCAG 2.1 AA Compliance

**Perceivable:**

**Text Alternatives:**

- All images have descriptive alt text
- Icons have aria-labels (for screen readers)

**Color Contrast:**

- Minimum 4.5:1 contrast ratio for normal text
- 3:1 for large text (18px+)
- Don't rely solely on color to convey information (use icons, text labels too)

**Resizable Text:**

- User can zoom to 200% without breaking layout

**Operable:**

**Keyboard Navigation:**

- All interactive elements accessible via keyboard (Tab to navigate, Enter to activate)
- Visible focus indicator (blue outline on focused element)
- Logical tab order (follows visual flow)

**No Keyboard Traps:**

- User can navigate away from any element using keyboard

**Timing:**

- No auto-advancing content that user can't control
- Adequate time to read notifications before auto-dismiss (5 seconds minimum, or user can disable auto-dismiss)

**Understandable:**

**Clear Labels:**

- Form fields have associated labels (not just placeholder text)
- Buttons have descriptive text (not just icons)

**Error Identification:**

- Clear error messages (not just "Invalid input", but "Phone number must be 10 digits")
- Error summaries at top of form listing all errors

**Consistent Navigation:**

- Navigation menus in same location across all pages

**Robust:**

**Semantic HTML:**

- Use proper HTML elements (`<button>` for buttons, not `<div>` styled as button)
- Headings in logical order (H1 → H2 → H3, not H1 → H3)
- Lists use `<ul>`, `<ol>`, `<li>` tags

**ARIA Labels:**

- Use ARIA attributes when native HTML insufficient
- Example: `aria-label`, `aria-describedby`, `role` attributes

### Screen Reader Support

**Announcements:**

- Use `aria-live` regions for dynamic content updates
- Example: When new message arrives, screen reader announces "New message from John Doe"

**Landmarks:**

- Use semantic landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`
- Helps screen reader users navigate page structure

**Skip Links:**

- "Skip to main content" link at top (hidden visually, visible to screen readers and keyboard users)
- Allows skipping repetitive navigation

---

## 13.8 Dark Mode (Optional)

### Dark Theme

**Color Adjustments:**

- **Background:** `#1A1A1A` (dark gray, not pure black to reduce eye strain)
- **Background Secondary:** `#2D2D2D`
- **Text Primary:** `#FFFFFF`
- **Text Secondary:** `#B0B0B0`
- **Border:** `#404040`

**Contrast Considerations:**

- Ensure adequate contrast in dark mode (colors that work in light mode may not work in dark)
- Test all colors for WCAG compliance in dark mode

**Images & Media:**

- Reduce image brightness/opacity slightly in dark mode (prevent glare)

**Toggle:**

- Switch in user settings: Light / Dark / System (follows OS preference)

---

## 13.9 Loading States & Empty States

### Loading Indicators

**Types:**

**1. Full-Page Loader:**

- Used when entire page loading (initial app load, page navigation)
- Spinner in center of screen
- Optional: Loading message ("Loading students...")

**2. Component Loader:**

- Used when specific section loading (e.g., loading grades table)
- Spinner or skeleton loader within that component

**3. Skeleton Loader:**

- Placeholder UI that mimics final content structure
- Gray animated rectangles in shapes of cards, text lines
- Better UX than blank screen or spinner (user sees SOMETHING)

**4. Progress Bar:**

- For tasks with known duration/progress (file upload, batch import)
- Shows percentage

**5. Button Loading State:**

- When button clicked, show spinner inside button
- Button disabled during loading
- Example: "Pay Now" button shows spinner while processing payment

### Empty States

**Use Cases:**

- No students in class yet
- No messages in inbox
- No grades published yet
- Search returned no results

**Design:**

- Icon or illustration (relevant to context)
- Clear message: "No students in this class yet"
- Call to action: "Add Student" button (if user has permission)
- Help text optional: "Students will appear here once you add them"

**Examples:**

**Empty Inbox:**

- Envelope icon
- "Your inbox is empty"
- "Messages from teachers and admin will appear here"

**No Search Results:**

- Magnifying glass icon with X
- "No results found for '[search term]'"
- Suggestions: "Try different keywords" or "Check spelling"

---

## 13.10 Error Handling & Feedback

### Error Messages

**Principles:**

**1. Be Specific:**

- Bad: "Error occurred"
- Good: "Failed to save student: Phone number format invalid"

**2. Be Helpful:**

- Explain what went wrong AND how to fix it
- Example: "Password must be at least 8 characters. Please try again."

**3. Be Kind:**

- Avoid blaming user
- Bad: "You entered the wrong email"
- Good: "Email address not found. Please check and try again."

**Types:**

**Validation Errors (Form Fields):**

- Appear below field in red text
- Icon: Red X or exclamation mark
- Example: "Email address is required"

**System Errors (API Failures):**

- Toast notification (red background)
- Example: "Failed to load students. Please try again."
- Provide retry button if action can be retried

**Permission Errors:**

- Modal or alert: "You don't have permission to delete students. Contact your admin."

**Network Errors:**

- Distinct message: "No internet connection. Please check your connection and try again."
- Offline indicator at top of screen

### Success Feedback

**Confirmations:**

**Toast Notifications:**

- Green background, checkmark icon
- Example: "Student added successfully"
- Auto-dismiss after 3-5 seconds

**In-Page Alerts:**

- Green banner at top of page
- Example: "Payment processed. Receipt sent to parent@email.com"
- User can dismiss manually

**Visual Feedback:**

- Updated data appears immediately (optimistic UI)
- Example: After marking student present, attendance list updates instantly

**Undo Option:**

- For destructive actions, offer undo
- Example: "Student deleted. Undo" (3-second window to undo)

---

## 13.11 Internationalization (i18n)

### Multi-Language Support

**Language Switching:**

- Language selector in top navigation or user settings
- Dropdown: Flag icon + language name
- Options: English, Français, Kiswahili, etc.
- Preference saved per user

**Text Direction:**

- LTR (Left-to-Right): English, French, Swahili
- RTL (Right-to-Left): Arabic
- UI components adapt automatically

**Date & Time Localization:**

- Format dates per locale
- Example: US (MM/DD/YYYY) vs UK (DD/MM/YYYY)
- Display timezone-aware times

**Number & Currency:**

- Decimal separator adapts (. vs ,)
- Currency symbol per locale (KES, NGN, ZAR)

**Translation Keys:**

- All UI text stored in translation files (JSON)
- Example key: `"dashboard.welcome": "Welcome, {{name}}"`
- Variables ({{name}}) replaced at runtime

**Pluralization:**

- Handle plural forms correctly per language
- English: "1 student", "2 students"
- Some languages have more complex plural rules (Arabic has 6 plural forms)

---

## 13.12 Performance Optimization

### Frontend Performance

**Code Splitting:**

- Split JS bundles by route (load only code needed for current page)
- Lazy load components not immediately visible

**Image Optimization:**

- Use modern formats (WebP)
- Responsive images (serve smaller sizes to mobile)
- Lazy load images (load as user scrolls to them)

**Caching:**

- Service worker caches static assets
- API responses cached when appropriate (cache-first for student data, network-first for real-time like grades)

**Minimize Render Blocking:**

- Inline critical CSS
- Defer non-critical scripts

**Debouncing & Throttling:**

- Debounce search input (wait 300ms after user stops typing before searching)
- Throttle scroll events (don't fire event on every single scroll pixel)

**Virtual Scrolling:**

- For very long lists (1000+ students), render only visible rows
- Dynamically render as user scrolls

---

## 13.13 Print Styles

### Printable Documents

**Report Cards, Invoices, Receipts:**

**Print-Specific Styles:**

- Hide navigation, footers, and interactive elements (buttons) when printing
- Include print-specific header (school logo, name, document title)
- Page breaks: Ensure content doesn't awkwardly break mid-section
- Black-and-white optimized (many users print in B&W)

**Page Layout:**

- A4 size (international standard)
- Margins: 2cm all sides
- Font size: 10-12pt for print

**Print Button:**

- "Print" button on report cards, invoices
- Opens browser print dialog

---

## 13.9 Student Portal & Self-Service Features

**Student Dashboard Widgets:**

- Upcoming classes/timetable (today + week view)
- Pending assignments & deadlines
- Grade summary (current term/semester)
- Fee balance & payment history
- Library books borrowed (due dates)
- Announcements & notifications

**Self-Service Features:**

**Academic:**

- View timetable (daily, weekly)
- Download class materials/notes
- Submit assignments online
- View grades & transcripts
- Request academic documents (transcripts, certificates)
- Course registration (tertiary)

**Financial:**

- View fee invoices & balances
- Payment history & receipts
- Apply for scholarships
- Generate fee statements

**Administrative:**

- Update contact information (email, phone)
- Upload profile photo
- View attendance record
- Download ID card
- Request leave of absence (tertiary)

**Communication:**

- Inbox for school announcements
- Direct messaging to teachers/lecturers
- View event calendar
- Parent portal link (for K-12)

**LMS Access:**

- Course materials library
- Assignment submission portal
- Online quizzes/tests
- Discussion forums
- Grades & feedback

**Mobile App Features:**

- Offline access to timetable
- Push notifications
- Biometric login
- Quick fee payment via M-Pesa
- QR code attendance check-in

---

# 14. API Patterns & Endpoints

_This section defines the RESTful API architecture, endpoint patterns, request/response formats, and backend integration specifications for BrightPath._

## 14.1 API Architecture Overview

### REST API Design Principles

**RESTful Architecture:**

- Resource-based URLs (nouns, not verbs)
- HTTP methods define actions: GET (read), POST (create), PUT/PATCH (update), DELETE (remove)
- Stateless requests (no server-side session storage, use JWT for auth)
- Standard HTTP status codes

**API Versioning:**

- URL-based versioning: `/api/v1/students`, `/api/v2/students`
- Allows breaking changes in new versions without affecting existing clients
- Current version: v1
- Future versions increment as needed

**Base URL:**

- Production: `https://brightpath-backend-delta.vercel.app/v1`
- Staging: `https://brightpath-backend-delta.vercel.app/v1`
- Development: `http://localhost:3000/api/v1`

### Request/Response Format

**Content Type:**

- JSON for all requests and responses
- Header: `Content-Type: application/json`

**Request Structure:**

**Authentication Header:**

```
Authorization: Bearer <JWT_ACCESS_TOKEN>
```

**Request Body (POST/PUT/PATCH):**
JSON object with data

**Response Structure:**

**Success Response:**

```
{
  "success": true,
  "data": { ... },  // Actual data returned
  "message": "Student created successfully",  // Optional human-readable message
  "meta": {  // Pagination metadata (for list endpoints)
    "page": 1,
    "perPage": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

**Error Response:**

```
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",  // Machine-readable error code
    "message": "Validation failed",  // Human-readable error
    "details": [  // Field-specific errors
      {"field": "email", "message": "Email is required"},
      {"field": "phone", "message": "Phone number must be 10 digits"}
    ]
  }
}
```

### HTTP Status Codes

**Success Codes:**

- **200 OK:** Successful GET, PUT, PATCH, DELETE
- **201 Created:** Successful POST (resource created)
- **204 No Content:** Successful DELETE (no response body)

**Client Error Codes:**

- **400 Bad Request:** Invalid request data (validation errors)
- **401 Unauthorized:** Missing or invalid auth token
- **403 Forbidden:** Authenticated but no permission for resource
- **404 Not Found:** Resource doesn't exist
- **409 Conflict:** Request conflicts with current state (e.g., duplicate email)
- **422 Unprocessable Entity:** Semantic errors

**Server Error Codes:**

- **500 Internal Server Error:** Unexpected server error
- **503 Service Unavailable:** Server temporarily down (maintenance)

---

## 14.2 Authentication Endpoints

**POST /auth/register**

Register new user (school owner during onboarding, or staff/parent via invitation).

Request:

```
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "role": "school_owner",  // or "parent", "teacher", etc.
  "invitationToken": "abc123xyz"  // If registering via invitation
}
```

Response (201):

```
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "school_owner"
    },
    "accessToken": "jwt_access_token",
    "refreshToken": "jwt_refresh_token"
  },
  "message": "Registration successful"
}
```

**POST /auth/login**

Login existing user.

Request:

```
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

Response (200):

```
{
  "success": true,
  "data": {
    "user": { ... },
    "accessToken": "jwt_access_token",
    "refreshToken": "jwt_refresh_token",
    "tenant": {  // If user belongs to tenant
      "id": "tenant_uuid",
      "name": "St. Mary's School",
      "type": "standalone"
    }
  }
}
```

**POST /auth/refresh**

Refresh access token using refresh token.

Request:

```
{
  "refreshToken": "jwt_refresh_token"
}
```

Response (200):

```
{
  "success": true,
  "data": {
    "accessToken": "new_jwt_access_token"
  }
}
```

**POST /auth/logout**

Logout (invalidate tokens).

Request: None (token in header)

Response (200):

```
{
  "success": true,
  "message": "Logged out successfully"
}
```

**POST /auth/forgot-password**

Request password reset.

Request:

```
{
  "email": "user@example.com"
}
```

Response (200):

```
{
  "success": true,
  "message": "Password reset link sent to email"
}
```

**POST /auth/reset-password**

Reset password using token from email.

Request:

```
{
  "token": "reset_token_from_email",
  "newPassword": "NewSecurePass123!"
}
```

Response (200):

```
{
  "success": true,
  "message": "Password reset successful"
}
```

---

## 14.3 Student Endpoints

**GET /students**

List all students (with filters, pagination).

Query Parameters:

- `page` (default: 1)
- `perPage` (default: 20, max: 100)
- `grade` (filter by grade)
- `class` (filter by class)
- `status` (filter: enrolled, graduated, withdrawn)
- `search` (search by name, admission number)
- `sort` (field to sort by: name, admissionNumber, dateOfBirth)
- `order` (asc or desc)

Response (200):

```
{
  "success": true,
  "data": [
    {
      "id": "student_uuid",
      "admissionNumber": "SMS/2024/001",
      "firstName": "Jane",
      "lastName": "Doe",
      "dateOfBirth": "2010-05-15",
      "gender": "female",
      "currentGrade": "Grade 5",
      "currentClass": "5A",
      "status": "enrolled",
      "photo": "url_to_photo"
    },
    // ... more students
  ],
  "meta": {
    "page": 1,
    "perPage": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

**GET /students/:id**

Get single student details.

Response (200):

```
{
  "success": true,
  "data": {
    "id": "student_uuid",
    "admissionNumber": "SMS/2024/001",
    "firstName": "Jane",
    "lastName": "Doe",
    "preferredName": "Janey",
    "dateOf Birth": "2010-05-15",
    "gender": "female",
    "currentGrade": "Grade 5",
    "currentClass": "5A",
    "status": "enrolled",
    "photo": "url",
    "parents": [
      {
        "id": "parent_uuid",
        "name": "John Doe",
        "relationship": "father",
        "phone": "+254722123456",
        "email": "john@example.com",
        "isPrimaryContact": true
      }
    ],
    "medicalInfo": {
      "bloodGroup": "A+",
      "allergies": "Peanuts",
      // ...
    },
    "enrollmentHistory": [ ... ],
    "createdAt": "2024-01-15T10:00:00Z",
    "updatedAt": "2024-06-20T14:30:00Z"
  }
}
```

**POST /students**

Create new student.

Request:

```
{
  "firstName": "Jane",
  "lastName": "Doe",
  "dateOfBirth": "2010-05-15",
  "gender": "female",
  "currentGrade": "Grade 5",
  "currentClass": "5A",
  "parents": [
    {
      "name": "John Doe",
      "relationship": "father",
      "phone": "+254722123456",
      "email": "john@example.com",
      "isPrimaryContact": true
    }
  ],
  "medicalInfo": { ... }
}
```

Response (201):

```
{
  "success": true,
  "data": { /* created student object */ },
  "message": "Student created successfully"
}
```

**PUT /students/:id**

Update student (full replacement).

**PATCH /students/:id**

Update student (partial update).

Request:

```
{
  "currentClass": "5B",  // Only updating class
  "photo": "new_photo_url"
}
```

Response (200):

```
{
  "success": true,
  "data": { /* updated student */ },
  "message": "Student updated successfully"
}
```

**DELETE /students/:id**

Delete student (soft delete - marks as deleted, doesn't remove from database).

Response (200):

```
{
  "success": true,
  "message": "Student deleted successfully"
}
```

---

## 14.4 Class & Grade Endpoints

**GET /classes**

List all classes.

Response (200):

```
{
  "success": true,
  "data": [
    {
      "id": "class_uuid",
      "name": "5A",
      "grade": "Grade 5",
      "classTeacher": {
        "id": "teacher_uuid",
        "name": "Mary Smith"
      },
      "studentCount": 30,
      "capacity": 35
    },
    // ...
  ]
}
```

**GET /classes/:id/students**

List students in a class.

**POST /classes**

Create new class.

**GET /grades**

List grade levels (PP1, PP2, Grade 1-12, etc.) configured for school.

---

## 14.5 Attendance Endpoints

**GET /attendance**

Get attendance records.

Query Parameters:

- `classId` (required filter)
- `date` (specific date, default: today)
- `dateFrom`, `dateTo` (date range)

Response (200):

```
{
  "success": true,
  "data": {
    "date": "2024-06-15",
    "class": { "id": "...", "name": "5A" },
    "records": [
      {
        "studentId": "...",
        "studentName": "Jane Doe",
        "status": "present",  // present, absent, late
        "markedAt": "2024-06-15T08:30:00Z",
        "markedBy": "teacher_uuid"
      },
      // ...
    ],
    "summary": {
      "total": 30,
      "present": 28,
      "absent": 1,
      "late": 1,
      "attendanceRate": 93.3
    }
  }
}
```

**POST /attendance**

Mark attendance for a class.

Request:

```
{
  "classId": "class_uuid",
  "date": "2024-06-15",
  "records": [
    {"studentId": "student1_uuid", "status": "present"},
    {"studentId": "student2_uuid", "status": "absent"},
    {"studentId": "student3_uuid", "status": "late"}
  ]
}
```

Response (201):

```
{
  "success": true,
  "message": "Attendance marked successfully",
  "data": {
    "totalMarked": 30,
    "absentCount": 1  // Triggers SMS alerts
  }
}
```

**GET /students/:id/attendance**

Get attendance history for specific student.

Query Parameters:

- `termId`, `dateFrom`, `dateTo`

Response:

```
{
  "success": true,
  "data": {
    "student": { ... },
    "records": [ ... ],
    "summary": {
      "totalDays": 60,
      "presentDays": 57,
      "absentDays": 2,
      "lateDays": 1,
      "attendanceRate": 95.0
    }
  }
}
```

---

## 14.6 Grading Endpoints

**GET /grades**

Get grades.

Query Parameters:

- `studentId`, `classId`, `subjectId`, `termId`, `assessmentType`

Response (200):

```
{
  "success": true,
  "data": [
    {
      "id": "grade_uuid",
      "student": { "id": "...", "name": "Jane Doe" },
      "subject": { "id": "...", "name": "Mathematics" },
      "term": "Term 1 2024",
      "assessmentType": "Final Exam",
      "marks": 85,
      "maxMarks": 100,
      "grade": "A",
      "remarks": "Excellent work",
      "enteredBy": { "id": "...", "name": "Teacher Name" },
      "enteredAt": "2024-04-20T15:00:00Z"
    },
    // ...
  ]
}
```

**POST /grades/batch**

Batch create/update grades (for grade entry form).

Request:

```
{
  "classId": "class_uuid",
  "subjectId": "subject_uuid",
  "termId": "term_uuid",
  "assessmentType": "CAT 1",
  "maxMarks": 100,
  "grades": [
    {"studentId": "student1_uuid", "marks": 85, "remarks": "Good"},
    {"studentId": "student2_uuid", "marks": 72, "remarks": "Well done"},
    // ...
  ]
}
```

Response (201):

```
{
  "success": true,
  "message": "Grades saved successfully",
  "data": {
    "total": 30,
    "created": 25,
    "updated": 5
  }
}
```

**GET /students/:id/report-card**

Generate report card for student.

Query Parameters:

- `termId` (required)

Response (200):

```
{
  "success": true,
  "data": {
    "student": { ... },
    "term": { ... },
    "subjects": [
      {
        "subjectName": "Mathematics",
        "grades": [
          {"type": "CAT 1", "marks": 20, "maxMarks": 30},
          {"type": "CAT 2", "marks": 25, "maxMarks": 30},
          {"type": "Final Exam", "marks": 85, "maxMarks": 100}
        ],
        "averageMarks": 75.5,
        "grade": "B+",
        "points": 10,
        "teacherRemarks": "Good progress"
      },
      // ... more subjects
    ],
    "overallMean": 72.3,
    "overallGrade": "B",
    "totalPoints": 315,
    "classPosition": 5,
    "totalStudents": 30,
    "classTeacherRemarks": "Jane is a dedicated student...",
    "principalRemarks": "Keep up the good work",
    "pdfUrl": "url_to_generated_pdf"
  }
}
```

---

## 14.7 Fee & Payment Endpoints

**GET /fees/invoices**

Get fee invoices.

Query Parameters:

- `studentId`, `status` (paid, pending, overdue), `termId`

Response (200):

```
{
  "success": true,
  "data": [
    {
      "id": "invoice_uuid",
      "invoiceNumber": "INV-2024-001",
      "student": { ... },
      "term": "Term 1 2024",
      "items": [
        {"description": "Tuition", "amount": 50000},
        {"description": "Boarding", "amount": 30000},
        {"description": "Transport", "amount": 10000}
      ],
      "subtotal": 90000,
      "discount": 5000,
      "totalAmount": 85000,
      "amountPaid": 50000,
      "balance": 35000,
      "status": "pending",
      "dueDate": "2024-02-15",
      "createdAt": "2024-01-10T10:00:00Z"
    },
    // ...
  ]
}
```

**POST /fees/payments**

Record a payment.

Request:

```
{
  "studentId": "student_uuid",
  "amount": 20000,
  "paymentMethod": "mpesa",  // mpesa, cash, bank_transfer, card
  "reference": "ABC123XYZ",  // M-Pesa transaction ID, receipt number, etc.
  "phoneNumber": "+254722123456",  // For M-Pesa
  "notes": "Partial payment for Term 1"
}
```

Response (201):

```
{
  "success": true,
  "data": {
    "payment": {
      "id": "payment_uuid",
      "receiptNumber": "RCT-2024-0123",
      "amount": 20000,
      "paymentMethod": "mpesa",
      "reference": "ABC123XYZ",
      "processedAt": "2024-02-01T14:30:00Z"
    },
    "updatedBalance": {
      "previousBalance": 35000,
      "amountPaid": 20000,
      "newBalance": 15000
    }
  },
  "message": "Payment recorded successfully"
}
```

**POST /fees/mpesa/stk-push**

Initiate M-Pesa STK Push payment.

Request:

```
{
  "studentId": "student_uuid",
  "amount": 20000,
  "phoneNumber": "+254722123456"
}
```

Response (200):

```
{
  "success": true,
  "data": {
    "checkoutRequestId": "ws_co_123456789",
    "merchantRequestId": "12345-67890",
    "responseDescription": "Success. Request accepted for processing",
    "status": "pending"
  },
  "message": "Payment request sent to phone. Please enter M-Pesa PIN."
}
```

**GET /fees/payments/:id/receipt**

Get payment receipt (PDF).

Response: PDF file download

---

## 14.8 Communication Endpoints

**GET /messages**

Get messages.

Query Parameters:

- `folder` (inbox, sent, archived)
- `unreadOnly` (boolean)
- `search`

Response (200):

```
{
  "success": true,
  "data": [
    {
      "id": "message_uuid",
      "subject": "Meeting Request",
      "body": "I would like to discuss...",
      "sender": {
        "id": "user_uuid",
        "name": "Teacher Name",
        "role": "teacher"
      },
      "recipients": [
        {"id": "...", "name": "Parent Name", "readAt": null}
      ],
      "attachments": [],
      "sentAt": "2024-06-15T10:00:00Z",
      "isRead": false
    },
    // ...
  ]
}
```

**POST /messages**

Send message.

Request:

```
{
  "recipientIds": ["user1_uuid", "user2_uuid"],
  "subject": "Grade Update",
  "body": "Your child's grades have been published...",
  "attachments": ["file_uuid1", "file_uuid2"],  // Pre-uploaded files
  "channels": ["in_app", "email", "sms"]  // Delivery channels
}
```

Response (201):

```
{
  "success": true,
  "data": {
    "messageId": "message_uuid",
    "recipientCount": 2,
    "deliveryStatus": {
      "inApp": "delivered",
      "email": "queued",
      "sms": "queued"
    }
  },
  "message": "Message sent successfully"
}
```

**POST /announcements**

Create announcement.

Request:

```
{
  "title": "School Closure",
  "content": "School will be closed tomorrow...",
  "targetAudience": "all_parents",  // all_parents, all_staff, grade_5, class_5a, custom
  "priority": "urgent",
  "channels": ["in_app", "email", "sms"],
  "publishAt": "2024-06-15T08:00:00Z",  // Schedule for future
  "expiresAt": "2024-06-16T18:00:00Z"
}
```

Response (201):

```
{
  "success": true,
  "data": {
    "announcementId": "announcement_uuid",
    "estimatedRecipients": 450,
    "estimatedCost": {
      "sms": 450,  // KES
      "total": 450
    }
  },
  "message": "Announcement scheduled successfully"
}
```

---

## 14.9 File Upload Endpoints

**POST /files/upload**

Upload file (multipart/form-data).

Request:

- Form field: `file` (the file)
- Form field: `category` (student_photo, document, attachment, etc.)
- Form field: `metadata` (JSON string with additional info)

Response (201):

```
{
  "success": true,
  "data": {
    "id": "file_uuid",
    "filename": "report_card.pdf",
    "originalFilename": "Jane_Doe_Term1_Report.pdf",
    "mimeType": "application/pdf",
    "size": 245678,  // bytes
    "url": "https://cdn.marketing-plum-sigma.vercel.app/files/file_uuid.pdf",
    "thumbnailUrl": "...",  // For images
    "uploadedAt": "2024-06-15T10:30:00Z"
  },
  "message": "File uploaded successfully"
}
```

**GET /files/:id**

Download file.

Response: File download (with appropriate Content-Type header)

**DELETE /files/:id**

Delete file.

---

## 14.10 Report Endpoints

**GET /reports/attendance**

Attendance report.

Query Parameters:

- `classId`, `gradeId`, `dateFrom`, `dateTo`, `format` (json, csv, pdf)

Response (200 - JSON):

```
{
  "success": true,
  "data": {
    "reportTitle": "Attendance Report",
    "period": {"from": "2024-06-01", "to": "2024-06-15"},
    "class": { ... },
    "students": [
      {
        "name": "Jane Doe",
        "totalDays": 10,
        "presentDays": 9,
        "absentDays": 1,
        "lateDays": 0,
        "attendanceRate": 90.0
      },
      // ...
    ],
    "summary": {
      "averageAttendanceRate": 94.5,
      "totalStudents": 30,
      "perfectAttendance": 15
    }
  }
}
```

Or if `format=pdf`: Returns PDF file

**GET /reports/fees**

Fee collection report.

**GET /reports/academic**

Academic performance report.

---

## 14.11 Error Codes Reference

**Authentication/Authorization:**

- `AUTH_TOKEN_MISSING`: No authorization header
- `AUTH_TOKEN_INVALID`: Invalid/expired token
- `AUTH_TOKEN_EXPIRED`: Token expired (client should refresh)
- `AUTH_INSUFFICIENT_PERMISSIONS`: User doesn't have permission
- `AUTH_USER_DISABLED`: User account disabled
- `AUTH_TENANT_SUSPENDED`: Tenant suspended (subscription issue)

**Validation:**

- `VALIDATION_ERROR`: General validation failure
- `REQUIRED_FIELD_MISSING`: Required field not provided
- `INVALID_FORMAT`: Field format incorrect (email, phone, date, etc.)
- `VALUE_OUT_OF_RANGE`: Number too large/small
- `INVALID_ENUM_VALUE`: Value not in allowed list

**Resource:**

- `RESOURCE_NOT_FOUND`: Requested resource doesn't exist
- `RESOURCE_ALREADY_EXISTS`: Duplicate (e.g., email already registered)
- `RESOURCE_CONFLICT`: Operation conflicts with current state

**Business Logic:**

- `INSUFFICIENT_QUOTA`: Exceeded plan limits (max students, storage)
- `PAYMENT_FAILED`: Payment processing failed
- `GRADE_ENTRY_LOCKED`: Grades locked, can't edit
- `STUDENT_NOT_ENROLLED`: Student not enrolled in class
- `ATTENDANCE_ALREADY_MARKED`: Attendance already marked for date
- `INVALID_OPERATION`: Operation not allowed (e.g., can't delete student with fees owed)

**System:**

- `INTERNAL_ERROR`: Server error
- `SERVICE_UNAVAILABLE`: Temporary unavailability
- `RATE_LIMIT_EXCEEDED`: Too many requests (implement rate limiting)

---

## 14.12 Pagination & Filtering

**Pagination:**

All list endpoints support pagination via query parameters:

- `page`: Page number (1-indexed)
- `perPage`: Items per page (default 20, max 100)

**Response includes `meta` object:**

```
"meta": {
  "page": 2,
  "perPage": 20,
  "total": 150,
  "totalPages": 8,
  "hasNextPage": true,
  "hasPreviousPage": true
}
```

**Filtering:**

Endpoints support filtering via query parameters. Common filters:

- Exact match: `?grade=Grade5`
- Multiple values: `?status=enrolled,promoted` (OR logic)
- Date range: `?dateFrom=2024-01-01&dateTo=2024-06-30`
- Search: `?search=john` (fuzzy search across relevant fields)

**Sorting:**

- `sort`: Field to sort by (e.g., `name`, `createdAt`)
- `order`: `asc` or `desc`

Example: `GET /students?sort=name&order=asc`

---

## 14.13 Webhooks

**Outgoing Webhooks:**

BrightPath can send webhooks to external systems when certain events occur.

**Configuration:**

Admin configures webhook URLs in settings per event type.

**Supported Events:**

- `student.created`
- `student.updated`
- `student.graduated`
- `payment.received`
- `fee.overdue` -`attendance.absent`
- `grade.published`
- `message.received`

**Webhook Payload:**

```
POST <configured_webhook_url>
Content-Type: application/json
X-Brightpath-Signature: sha256_hmac_signature

{
  "event": "payment.received",
  "timestamp": "2024-06-15T10:30:00Z",
  "data": {
    "paymentId": "payment_uuid",
    "studentId": "student_uuid",
    "amount": 20000,
    "paymentMethod": "mpesa",
    "reference": "ABC123"
  }
}
```

**Security:**

- `X-Brightpath-Signature` header contains HMAC signature of payload
- Receiver verifies signature using shared secret
- Ensures webhook came from BrightPath, not spoofed

**Retry Logic:**

- If webhook delivery fails (timeout, 5xx error), retry:
  - Attempt 1: Immediate
  - Attempt 2: After 1 minute
  - Attempt 3: After 5 minutes
  - Attempt 4: After 30 minutes
- After 4 failures: Mark as failed, admin alerted

---

# 15. Security & Compliance

_This section covers security measures, data protection, compliance with regulations, and secure coding practices for BrightPath._

## 15.1 Security Architecture Overview

### Defense in Depth

**Multiple Layers of Security:**

**1. Network Security:**

- HTTPS only (TLS 1.3)
- DDoS protection (Cloudflare or AWS Shield)
- Firewall rules (restrict database access to application servers only)

**2. Application Security:**

- Input validation & sanitization
- SQL injection prevention (parameterized queries, ORM)
- XSS prevention (escape output, Content Security Policy)
- CSRF protection (CSRF tokens)
- Authentication & authorization (JWT, RBAC)

**3. Data Security:**

- Encryption at rest (database encryption)
- Encryption in transit (TLS)
- Sensitive data hashing (passwords with bcrypt)
- Data masking in logs (don't log passwords, tokens)

**4. Operational Security:**

- Security monitoring & logging
- Incident response plan
- Regular security audits
- Dependency vulnerability scanning

---

## 15.2 Authentication Security

### Password Security

**Password Requirements:**

- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character
- Maximum 128 characters (prevent DoS via huge passwords in bcrypt)

**Password Hashing:**

- Bcrypt with salt (cost factor 12)
- Never store plaintext passwords
- One-way hashing (can't decrypt to get original password)

**Password Reset:**

- Time-limited tokens (valid for 1 hour)
- Single-use tokens (invalidated after use)
- Sent to registered email only
- Token stored hashed in database

**Account Lockout:**

- After 5 failed login attempts: Account locked for 15 minutes
- Email notification to user about lockout
- Option to unlock via email link

### JWT Security

**Token Structure:**

- Access token: Short-lived (15 minutes)
- Refresh token: Long-lived (7 days)

**Token Storage:**

- **Access Token:** Memory (not localStorage, to prevent XSS attacks)
- **Refresh Token:** HTTP-only secure cookie (not accessible via JavaScript)

**Token Validation:**

- Verify signature (using secret key)
- Check expiration
- Validate issuer, audience claims

**Token Revocation:**

- Maintain blacklist in Redis (for logout, compromised tokens)
- Check blacklist on each request
- Tokens expire from blacklist after their original expiry time

### Multi-Factor Authentication (Optional)

**TOTP (Time-Based OTP):**

- Google Authenticator, Authy compatible
- 6-digit codes, valid for 30 seconds
- Backup codes (10 single-use codes) for account recovery

**SMS OTP:**

- 6-digit code sent via SMS
- Valid for 5 minutes
- Cost consideration (SMS fees)

**Email OTP:**

- 6-digit code sent via email
- Valid for 5 minutes

**Enforcement:**

- Optional for most users
- Mandatory for admins, finance staff (configurable)

---

## 15.3 Authorization Security

### Role-Based Access Control (RBAC)

**Principle of Least Privilege:**

- Users granted minimum permissions needed for their role
- No default admin access

**Permission Checks:**

- Every API endpoint checks permissions before processing
- Frontend checks guide UI (hide actions user can't perform)
- Backend is source of truth (never trust frontend alone)

**Middleware:**

- `@RequireAuth()` decorator: Ensures user logged in
- `@RequirePermission('resource.action')` decorator: Checks specific permission
- `@RequireTenant()` decorator: Ensures tenant context set

### Tenant Isolation

**Row-Level Security (RLS):**

- PostgreSQL RLS policies enforce tenant isolation at database level
- Every query automatically filtered by tenant_id
- Even if application logic fails, database prevents cross-tenant access

**Application-Level Checks:**

- Tenant ID extracted from JWT payload
- Injected into all database queries via ORM middleware
- Explicit checks in business logic when tenant changes (e.g., transfers)

**Admin Bypass:**

- Platform admins can impersonate tenants for support
- Requires explicit authorization + audit logging
- Time-limited impersonation sessions

---

##15.4 Input Validation & Data Sanitization

### Validation Layers

**1. Frontend Validation:**

- Immediate user feedback (better UX)
- Not trusted for security (can be bypassed)

**2. Backend Validation:**

- Source of truth
- Validates all incoming data
- Uses validation library (class-validator, Joi)

**Validation Rules:**

**Email:**

- Format: RFC 5322 compliant
- Length: Max 254 characters
- Normalize: Lowercase, trim whitespace

**Phone Number:**

- Format: E.164 international format (+254722123456)
- Validation: Length, numeric (except +)
- Sanitize: Remove spaces, dashes

**Dates:**

- Format: ISO 8601 (YYYY-MM-DD)
- Range checks: Birth date not in future, not more than 120 years ago

**Text Fields:**

- Length limits: Enforce max lengths
- Character whitelist: Allow only safe characters for names, addresses
- No script tags, SQL keywords in free text

**Numeric Fields:**

- Type check: Ensure actually numeric
- Range: Min/max bounds (e.g., age 3-25 for students)

### SQL Injection Prevention

**Parameterized Queries:**

- Always use parameterized queries or ORM
- Never concatenate user input into SQL strings

**Bad (Vulnerable):**

```
SELECT * FROM students WHERE name = '${userInput}'
```

**Good (Safe):**

```
SELECT * FROM students WHERE name = ?
```

(with userInput passed as parameter)

**ORM Usage:**

- TypeORM, Sequelize, Prisma automatically handle parameterization
- Still validate input before passing to ORM

### XSS Prevention

**Output Encoding:**

- Encode all user-generated content before rendering in HTML
- React automatically escapes JSX (but be careful with `dangerouslySetInnerHTML`)
- Use DOMPurify for sanitizing rich text (if allowing HTML in user input)

**Content Security Policy (CSP):**

- HTTP header that restricts what resources can load
- Prevents inline scripts (mitigates XSS)
- Example CSP:
  ```
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https://cdn.marketing-plum-sigma.vercel.app
  ```

### CSRF Protection

**CSRF Tokens:**

- Generate random token per session
- Include token in forms (hidden field) or AJAX requests (custom header)
- Server validates token on state-changing requests (POST, PUT, DELETE)

**SameSite Cookies:**

- Set `SameSite=Lax` or `SameSite=Strict` on cookies
- Prevents cookies from being sent in cross-site requests

---

## 15.4 Data Encryption

### Encryption at Rest

**Database Encryption:**

- PostgreSQL Transparent Data Encryption (TDE) or
- AWS RDS encryption (if using AWS)
- Encrypts entire database at storage level
- Keys managed by AWS KMS or similar key management service

**Sensitive Field Encryption:**

- PII (Personally Identifiable Information) encrypted at field level
- Examples: ID numbers, medical data
- Encryption before saving to database
- Decryption when reading (transparent to application logic)
- AES-256 encryption

**File Storage Encryption:**

- S3 Server-Side Encryption (SSE-S3 or SSE-KMS)
- Uploaded files encrypted automatically

### Encryption in Transit

**HTTPS (TLS 1.3):**

- All API communication over HTTPS
- TLS certificates from Let's Encrypt (auto-renewing)
- Redirect HTTP to HTTPS
- HSTS header (HTTP Strict Transport Security) to force HTTPS

**Database Connections:**

- SSL/TLS for database connections (from app server to database)

**Third-Party Integrations:**

- All APIs (M-Pesa, SMS gateway, etc.) called over HTTPS

---

## 15.5 Logging & Monitoring

### Security Logging

**What to Log:**

-**Authentication Events:**

- Login attempts (success/failure)
- Password resets
- Account lockouts
- MFA challenges

**Authorization Events:**

- Permission denials
- Tenant access attempts
- Admin impersonation sessions

**Data Access:**

- Sensitive data access (student medical records, financial data)
- Data exports
- Bulk operations

**System Events:**

- Application errors
- Security-relevant errors (e.g., invalid JWT signature)

**Log Format:**

```
{
  "timestamp": "2024-06-15T10:30:00Z",
  "level": "info | warn | error",
  "event": "auth.login_success",
  "userId": "user_uuid",
  "tenantId": "tenant_uuid",
  "ipAddress": "192.168.1.1",
  "userAgent": "Mozilla/5.0...",
  "details": {
    "method": "password",
    "sessionId": "session_uuid"
  }
}
```

**What NOT to Log:**

- Passwords (even hashed)
- Full credit card numbers
- JWT tokens
- API keys, secrets

**Log Storage:**

- Centralized logging (e.g., AWS CloudWatch, ELK Stack)
- Retention: 90 days minimum (compliance requirement)
- Access restricted to authorized personnel

### Monitoring & Alerts

**Security Monitoring:**

**Automated Alerts for:**

- High number of failed login attempts from single IP (potential brute force)
- Multiple failed permission checks (potential unauthorized access attempt)
- Unusual data access patterns (accessing 1000s of student records in minutes)
- Application errors spiking

**Metrics Dashboard:**

- Failed login rate
- API error rate by endpoint
- Response time percentiles (detect performance attacks)

---

## 15.6 Vulnerability Management

### Dependency Scanning

**Automated Tools:**

- npm audit (for Node.js dependencies)
- Snyk, Dependabot (GitHub integration)
- Runs on every commit/pull request

**Process:**

- Weekly automated scans
- Critical vulnerabilities: Fix within 24 hours
- High: Within 7 days
- Medium/Low: Within 30 days or next release

### Code Security Review

**Static Analysis:**

- ESLint with security plugins (eslint-plugin-security)
- S astAnalysis
- SAST (Static Application Security Testing) tools: SonarQube

**Manual Code Review:**

- Security-focused review for authentication, authorization, payment logic
- Peer review before merging security-relevant code

### Penetration Testing

**Annual Pen Test:**

- Hire external security firm
- Test for OWASP Top 10 vulnerabilities
- Remediate findings within 30 days

**Bug Bounty (Optional):**

- Public or private bug bounty program
- Reward security researchers for finding vulnerabilities

---

## 15.7 Data Protection & Privacy

### GDPR, POPIA, NDPR Compliance

**Data Protection Principles:**

**1. Lawfulness, Fairness, Transparency:**

- Inform users what data collected and why (privacy policy)
- Obtain consent for data processing

**2. Purpose Limitation:**

- Use data only for stated purpose (school management)
- Don't repurpose student data for marketing

**3. Data Minimization:**

- Collect only necessary data
- Don't ask for unnecessary information

**4. Accuracy:**

- Allow users to update their information
- Correct inaccurate data promptly

**5. Storage Limitation:**

- Retain data only as long as needed
- Delete/anonymize data after retention period (see Section 7.9)

**6. Integrity & Confidentiality:**

- Secure data (encryption, access controls)
- Prevent unauthorized access, loss

**7. Accountability:**

- Document compliance measures
- Appoint Data Protection Officer (DPO) if required

### User Rights

**Right to Access:**

- Users can request copy of their data
- Provide data in portable format (CSV, JSON) within 30 days

**Right to Rectification:**

- Users can correct inaccurate data
- Update profile, contact info, etc.

**Right to Erasure ("Right to be Forgotten"):**

- Users can request data deletion
- Evaluate legal obligations to retain (financial records, academic transcripts)
- If no obligation: Delete within 30 days
- If obligation: Explain why retention necessary

**Right to Object:**

- Users can object to data processing (e.g., marketing communications)
- Honor objection within 30 days

**Right to Data Portability:**

- Provide data in machine-readable format
- Allow transfer to another school/system

### Data Breach Response

**Breach Detection:**

- Monitoring systems detect anomalies
- Staff trained to report suspected breaches

**Incident Response Plan:**

**Step 1: Containment (Within 24 hours)**

- Identify breach scope (what data, how many users)
- Stop breach (patch vulnerability, revoke access)
- Preserve evidence for investigation

**Step 2: Assessment (Within 72 hours)**

- Assess risk to individuals
- Determine regulatory notification requirements

**Step 3: Notification (Within 72 hours of detection, if high risk)**

- Notify data protection authority (GDPR/POPIA requirement)
- Notify affected users (email, in-app notification)
- Provide: What happened, what data affected, what actions taking, what users should do

**Step 4: Remediation**

- Fix vulnerability
- Enhance security measures
- Conduct post-mortem, update incident response plan

**Step 5: Documentation**

- Document entire incident (timeline, actions, communications)
- Required for regulatory compliance, future reference

---

## 15.8 Secure Coding Practices

### Code Review Checklist

**For every security-relevant code change:**

- [ ] Input validated on backend
- [ ] Output encoded (XSS prevention)
- [ ] SQL queries parameterized
- [ ] Authentication required for protected endpoints
- [ ] Authorization checked (user has permission for action)
- [ ] Tenant isolation enforced (RLS, application-level checks)
- [ ] Errors don't leak sensitive info (stack traces) to client
- [ ] Secrets not hardcoded (use environment variables)
- [ ] Sensitive data not logged
- [ ] Dependencies up-to-date, no known vulnerabilities

### Secrets Management

**Never Commit Secrets:**

- .gitignore for `.env` files
- Use environment variables for secrets (API keys, database passwords, JWT secrets)

**Secret Storage:**

- Development: `.env` file (local only, not committed)
- Production: AWS Secrets Manager, Azure Key Vault, or similar
- Rotate secrets periodically (every 90 days for critical secrets)

**Access Control:**

- Limit who can access production secrets
- Audit secret access

---

# 16. Integration Points

_This section describes integrations with external systems and services that BrightPath connects to._

## 16.1 Mobile Money Integrations

### M-Pesa (Kenya, Tanzania, Uganda)

**Provider:** Safaricom (Kenya), Vodacom (Tanzania)

**API:** Daraja API

**Authentication:**

- Consumer Key & Consumer Secret (OAuth 2.0)
- Access token generated via OAuth endpoint
- Token valid for 1 hour, then regenerate

**Key Operations:**

**1. STK Push (Lipa Na M-Pesa Online):**

- Endpoint: `/mpesa/stkpush/v1/processrequest`
- Purpose: Initiate payment from customer's phone
- BrightPath sends push, user enters PIN, payment processed

**2. B2C (Business to Customer):**

- For salary disbursements (optional feature)
- Transfer money from business account to individual M-Pesa accounts

**3. Transaction Status Query:**

- Check payment status if callback not received

**Callback Handling:**

- M-Pesa calls BrightPath webhook with payment result
- BrightPath validates, processes payment

**Error Handling:**

- Common errors: Insufficient balance, wrong PIN, timeout
- Retry logic for transient errors
- User-friendly error messages

### MTN Mobile Money (Ghana, Uganda, Rwanda, etc.)

**API:** MTN MoMo API

**Similar flow to M-Pesa:**

- OAuth authentication
- Request payment
- Callback confirmation

### Orange Money, Airtel Money

**APIs vary by provider:**

- Integration via aggregator (Africa's Talking) simplifies multi-provider support

---

## 16.2 SMS Gateway Integrations

### Africa's Talking

**Services:**

- SMS (send & receive)
- Voice calls
- USSD
- Airtime

**SMS Sending:**

- API Endpoint: `/messaging`
- Authentication: API Key in header
- Request: Phone numbers (array), message text
- Response: Message IDs, cost

**Delivery Reports:**

- Webhook callback with delivery status per message
- Statuses: Sent, Delivered, Failed

**Cost Tracking:**

- Each SMS deducted from prepaid account
- BrightPath tracks costs, alerts when balance low

### Twilio (Global)

**More expensive but reliable globally:**

- Similar API to Africa's Talking
- Used as fallback or for international schools

---

## 16.3 Email Service Integrations

### SendGrid

**Transactional Emails:**

- Password reset, receipts, notifications

**API Endpoint:** `/v3/mail/send`

**Features:**

- Email templates
- Open/click tracking
- Bounce/spam handling

**Authentication:** API Key

### Amazon SES (Simple Email Service)

**Cost-effective alternative:**

- Lower cost per email
- Requires domain verification

---

## 16.4 Cloud Storage Integrations

### AWS S3

**Purpose:**

- Store user-uploaded files (student photos, documents, attachments)

**Operations:**

**Upload:**

- Generate pre-signed URL (secure, time-limited)
- Client uploads directly to S3
- BrightPath receives notification, records file metadata

**Download:**

- Pre-signed URLs for secure access
- URLs expire after set time (e.g., 15 minutes)

**Security:**

- Bucket policy: Block public access
- Access via pre-signed URLs only
- Encryption at rest (SSE-S3)

### CloudFlare R2 (Alternative)

**S3-compatible API:**

- No egress fees (cost savings)

---

## 16.5 Payment Gateway Integrations (Card Payments)

### Stripe (Optional)

**For international payments, card payments:**

**Operations:**

**1. Payment Intent:**

- Create payment intent (amount, currency)
- Client-side Stripe.js collects card details securely (PCI compliance)
- Payment processed

**2. Webhooks:**

- Payment success/failure notifications

**Security:**

- BrightPath never handles raw card numbers (Stripe does)
- PCI DSS compliance handled by Stripe

### Paystack (Africa-focused)

**Alternative payment gateway popular in Nigeria:**

- Credit/debit cards
- Bank transfers
- Mobile money (M-Pesa integration)

---

## 16.6 Examination Body Integrations

### KNEC (Kenya National Examinations Council)

**Purpose:**

- Register students for national exams (KCPE, KCSE)
- Import exam results

**Integration:**

- File-based (CSV/Excel export/import)
- No real-time API (as of current)
- BrightPath exports candidate list in KNEC format
- School submits to KNEC
- Results imported back into BrightPath

### Cambridge, Edexcel (IGCSE/A-Level)

**Registration:**

- Schools upload candidate data to examination portal
- BrightPath assists with data export

---

## 16.7 Government/Regulatory Integrations

### TSC (Teachers Service Commission - Kenya)

**Teacher Verification:**

- Verify teacher TSC registration number
- Manual process currently (check TSC website/database)
- Future: API integration if available

### NSSF, NHIF (Social Security - Kenya)

**Payroll Integration:**

- Generate statutory deduction reports
- Submit to NSSF, NHIF
- File-based submission currently
- Future: API integrations

---

## 16.8 Third-Party Authentication (OAuth)

###Google OAuth

**Social Login:**

- Users can sign up/log in with Google account

**OAuth Flow:**

1. User clicks "Sign in with Google"
2. Redirected to Google consent screen
3. User grants permission
4. Google redirects back with authorization code
5. BrightPath exchanges code for user info (email, name, photo)
6. Create/link account, issue JWT

**Scopes:** `profile`, `email`

### Microsoft OAuth

**For schools using Office 365:**

- Similar flow to Google
- Allows SSO (Single Sign-On)

---

## 16.9 Analytics & Monitoring Integrations

### Google Analytics (Optional)

**Usage Analytics:**

- Track page views, user flows
- Anonymize IP addresses (privacy)

### Sentry (Error Tracking)

**Frontend & Backend Error Monitoring:**

- Captures exceptions
- Stack traces, breadcrumbs
- Alerts on new errors

### LogRocket (Session Replay - Optional)

**Understand user issues:**

- Record user sessions (anonymize sensitive data)
- Replay sessions with errors

---

## 16.10 Webhook Capabilities

**BrightPath Sends Webhooks to External Systems:**

**Use Cases:**

- Integrate with school's existing ERP
- Trigger custom workflows (Zapier, Make.com)
- Sync data to other systems

**Available Webhooks:**

- Student enrolled
- Payment received
- Grade published
- Attendance absent

**Configuration:**

- Admin sets webhook URLs in settings
- Selects which events to send

---

## 16.11 Tertiary Regulatory & Accreditation Bodies

**Kenya Regulatory Bodies:**

**Commission for University Education (CUE):**

- Program accreditation status reporting
- Student enrollment data submission (annually)
- Graduate statistics tracking
- Quality assurance compliance
- Staff qualifications reporting

**Technical and Vocational Education and Training Authority (TVETA):**

- TVET institution registration
- Competency-based assessment reporting
- Industry attachment tracking
- NITA (National Industrial Training Authority) levy compliance

**Uganda:**

**National Council for Higher Education (NCHE):**

- University licensing & accreditation
- Annual enrollment statistics
- Staff qualifications verification
- Infrastructure compliance
- Quality assurance audits

**Nigeria:**

**National Universities Commission (NUC):**

- Accreditation status reporting
- Student admission caps compliance
- Academic staff qualifications
- Minimum academic standards compliance

**Tanzania:**

**Tanzania Commission for Universities (TCU):**

- University registration
- Program accreditation
- Graduate tracking

**Common Data Requirements:**

- Total enrollment (by program, level, gender)
- Staff count & qualifications
- Graduation rates
- Student-faculty ratios
- Infrastructure (classrooms, labs, libraries)
- Financial statements
- Research output

**Integration Approach:**

1. Generate required reports from system data
2. Export in required format (Excel, PDF, CSV)
3. Upload to regulatory body portal
4. Track submission deadlines
5. Future: API integration where available

**Compliance Dashboard:**

- Accreditation status per program
- Renewal dates & deadlines
- Document repository
- Auto-generated compliance reports

---

# 17. Workflows & State Machines

_This section describes key business process workflows and state machines that govern transitions between statuses._

## 17.1 Student Enrollment Workflow

**States:**

- Inquiry → Applicant → Accepted → Enrolled

**Transitions:**

**Inquiry → Applicant:**

- Trigger: Parent submits application form + payment
- Actions: Create application record, send confirmation email

**Applicant → Accepted:**

- Trigger: Admissions committee approves application
- Actions: Send offer letter, set acceptance deadline

**Accepted → Enrolled:**

- Trigger: Parent accepts offer, pays admission fee
- Actions: Create student record, assign class, send welcome email

**Accepted → Declined (Alternative Path):**

- Trigger: Parent declines offer OR deadline passes without response
- Actions: Free up spot, offer to waitlist

**State Machine Logic:**

- Application cannot move from Applicant to Enrolled without passing through Accepted
- Once Enrolled, cannot revert to Applicant

---

## 17.2 Student Academic Year Workflow

**States:**

- Enrolled (Current Year) → Promoted/Repeat/Graduated/Withdrawn

**End of Year Processing:**

**If Passed Promotion Criteria:**

- Status: Promoted
- Actions: Create enrollment record for next grade, invoice next year fees

**If Failed:**

- Status: Repeat
- Actions: Create enrollment for same grade next year

**If Final Year & Passed:**

- Status: Graduated
- Actions: Mark as alumni, prepare certificates

**If Withdrawing:**

- Status: Withdrawn
- Actions: Close enrollment, financial clearance

**Year-End Batch Job:**

- Runs after final grades entered
- Processes all students in final year classes
- Auto-determines promotion/repeat based on rules
- Generates reports for manual review of edge cases

---

## 17.3 Fee Payment Workflow

**Invoice States:**

- Draft → Issued → Partially Paid → Paid → Overdue

**Transitions:**

**Draft → Issued:**

- Trigger: Admin finalizes invoice, sends to parent
- Actions: Set due date, send invoice email

**Issued → Partially Paid:**

- Trigger: Parent makes partial payment (amount < total due)
- Actions: Record payment, update balance, send receipt

**Partial/Issued → Paid:**

- Trigger: Full payment received
- Actions: Mark status Paid, send final receipt

**Issued → Overdue:**

- Trigger: Due date passes without full payment
- Actions: Mark Overdue, send reminder, may trigger penalties

**Automated Actions:**

- 7 days before due date: Reminder SMS
- On due date: Reminder email
- 3 days after due date: Overdue notice
- Weekly reminders while overdue

---

## 17.4 Grade Publication Workflow

**States:**

- Draft → Submitted for Review → Approved → Published

**For Schools with Grade Approval Process:**

**Draft → Submitted:**

- Trigger: Teacher finishes entering grades, clicks "Submit"
- Actions: Lock teacher's edit access, notify HOD

**Submitted → Approved:**

- Trigger: HOD reviews, approves
- Actions: Forward to Principal for final approval (or auto-approve based on policy)

**Approved → Published:**

- Trigger: Principal approves
- Actions: Visible to students/parents, send notifications

**For Schools Without Approval (Direct Publish):**

- Draft → Published (Teacher publishes directly)

**Rollback:**

- If error found after publish, can unpublish (revert to Draft)
- Notifications sent about correction

---

## 17.5 Leave Request Workflow (Staff)

**States:**

- Pending → Approved → Taken / Rejected

**Pending → Approved:**

- Trigger: Supervisor approves leave request
- Actions: Deduct from leave balance, update calendar, notify requester

**Pending → Rejected:**

- Trigger: Supervisor rejects
- Actions: Notify requester with reason, leave balance unchanged

**Approved → Taken:**

- Trigger: Leave dates pass
- Actions: Mark leave as completed, verify staff returned

**Cancellation:**

- Staff can cancel Approved leave (before start date)
- Leave days credited back

---

## 17.6 Message Delivery Workflow

**States:**

- Draft → Queued → Sending → Delivered / Failed

**Draft → Queued:**

- Trigger: Sender clicks "Send"
- Actions: Validate recipients, add to message queue

**Queued → Sending:**

- Trigger: Background worker picks up message
- Actions: Send via selected channels (in-app, email, SMS)

**Sending → Delivered:**

- Trigger: All channels report success
- Actions: Update status, log delivery

**Sending → Failed:**

- Trigger: Delivery fails (invalid email, SMS gateway error)
- Actions: Log error, retry (up to 3 attempts), notify sender of failure

**Retry Logic:**

- Exponential backoff (1 min, 5 min, 15 min delays)
- After 3 failures: Move to dead letter queue, admin review needed

---

## 17.7 Subscription Lifecycle Workflow

**States:**

- Trial → Active → Past Due → Canceled → Suspended

**Trial → Active:**

- Trigger: Payment successful
- Actions: Enable all plan features, set renewal date

**Active → Past Due:**

- Trigger: Renewal payment fails (card declined, M-Pesa insufficient balance)
- Actions: Send payment failed notice, grace period (7 days to pay)

**Past Due → Active:**

- Trigger: Payment received during grace period
- Actions: Resume normal service

**Past Due → Suspended:**

- Trigger: Grace period expires without payment
- Actions: Disable non-essential features, reduce access (view-only mode)

**Suspended → Active:**

- Trigger: Payment received
- Actions: Restore full access

**Active → Canceled:**

- Trigger: School owner cancels subscription
- Actions: Mark canceled, set end date (end of current billing period)

**Canceled → Suspended (End of Period):**

- Data retained but access restricted (read-only for 30 days)

**Suspended → Deleted:**

- After 30 days of suspension: Initiate data deletion process
- Tenant data archived or deleted per policy

---

## 17.8 Attendance Marking Workflow

**Daily Workflow:**

**Morning:**

1. Teachers receive reminder notification (8:00 AM)
2. Teachers mark attendance before first lesson
3. System auto-marks absent for unmarked students after cutoff time (10:00 AM)
4. Send absence alerts to parents of absent students

**Corrections:**

- Teachers can edit attendance same day (before midnight)
- Next day: Requires admin approval to change
- Prevents tampering with historical records

**Automated Alerts:**

- Student absent without prior leave request → SMS to parent
- Student late → In-app notification to parent
- Student absent 3 consecutive days → Escalate to principal (possible dropout risk)

---

## 17.9 Report Card Generation Workflow

**Trigger:** Term ends, all grades finalized

**Process:**

**Step 1: Grades Locked**

- Admin locks grade entry (prevents further edits)

**Step 2: Report Card Generation**

- Batch job processes all students
- For each student:
  - Fetch all grades for term
  - Calculate averages, positions
  - Generate PDF report card
  - Store PDF in cloud storage

**Step 3: Review (Optional)**

- Sample report cards reviewed by principal
- If errors found: Unlock grades, correct, regenerate

**Step 4: Publication**

- Admin clicks "Publish Report Cards"
- Parents/students can download
- Notifications sent: "Term 1 Report Card available"

**Step 5: Distribution:**

- Digital: Download PDF from portal
- Physical: Print at school, hand to students

---

## 17.10 Event-Driven Architecture

**BrightPath Uses Event-Driven Patterns:**

**Events Emitted:**

Examples:

- `StudentEnrolled`
- `PaymentReceived`
- `GradePublished`
- `AttendanceMarked`
- `MessageSent`

**Event Listeners:**

Different parts of system listen to events and react:

**Event: PaymentReceived**

Listeners:

- **Finance Module:** Update student account balance
- **Notification Module:** Send receipt to parent (email, SMS)
- **Analytics Module:** Update fee collection stats
- **Webhook Module:** Send webhook to external systems (if configured)

**Event Bus:**

- In-memory event emitter (EventEmitter2, Nest JS Events)
- For scale: Use message queue (RabbitMQ, AWS SQS)

**Benefits:**

- Decoupling (modules don't directly call each other)
- Scalability (listeners can process events async)
- Extensibility (easy to add new listeners)

---

## 17.11 Background Jobs & Cron Schedules

**Scheduled Jobs:**

**Daily:**

- **06:00:** Generate daily reports (attendance summary, pending fee emails)
- **08:00:** Send teacher attendance reminders
- **10:00:** Auto-mark absent for unmarked students
- **10:30:** Send absence SMS alerts to parents
- **23:00:** Backup database

**Weekly:**

- **Sunday 02:00:** Weekly fee reminders to parents with outstanding balances
- **Monday 06:00:** Generate weekly attendance reports for admin

**Monthly:**

- **1st, 06:00:** Generate monthly invoices for current students
- **5th:** Fee overdue notices (if invoices from 1st unpaid)
- **15th:** Staff payroll processing (if payroll module used)
- **Last day:** Month-end financial reports

**Term/Year-End:**

- End of term: Grade finalization reminders
- After final grades: Promotion/repeat processing
- Beginning of year: New year setup (create terms, classes)

**Queue Workers:**

- Continuous: Process message delivery queue
- Continuous: Process file upload jobs (image compression, thumbnail generation)
- Continuous: Process webhook delivery queue

---

## 17.12 Visual Workflow Diagrams

This subsection provides mermaid flowchart diagrams for key workflows described above, offering visual representation of state transitions and process flows.

### Student Enrollment Workflow Diagram

```mermaid
stateDiagram-v2
    [*] --> Inquiry
    Inquiry --> Applicant: Submit Application + Payment
    Applicant --> Accepted: Admin Approves
    Applicant --> Rejected: Admin Rejects
    Accepted --> Enrolled: Accept Offer & Pay Fee
    Accepted --> Declined: Deadline Passes
    Enrolled --> [*]
    Rejected --> [*]
    Declined --> [*]

    note right of Inquiry
        Parent shows interest
        Collects information
    end note

    note right of Applicant
        Application under review
        Documents verified
    end note

    note right of Accepted
        Offer letter sent
        Awaiting response
    end note

    note right of Enrolled
        Active student
        Class & admission number assigned
    end note
```

### Fee Payment Workflow Diagram

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Issued: Admin Finalizes & Sends
    Issued --> PartiallyPaid: Partial Payment Received
    Issued --> Paid: Full Payment Received
    PartiallyPaid --> Paid: Remaining Balance Paid
    Issued --> Overdue: Due Date Passes
    PartiallyPaid --> Overdue: Due Date Passes
    Overdue --> Paid: Late Payment Received
    Paid --> [*]

    note right of Draft
        Invoice being prepared
        Line items added
    end note

    note right of Issued
        Sent to parent
        Due date set
    end note

    note right of PartiallyPaid
        Some payment received
        Balance remaining
    end note

    note right of Overdue
        Past due date
        Reminders sent
        Late fees may apply
    end note

    note right of Paid
        Fully settled
        Receipt issued
    end note
```

### Grade Publication Workflow Diagram

```mermaid
flowchart TD
    A[Teacher Enters Grades] --> B{All Grades Entered?}
    B -->|No| A
    B -->|Yes| C[Teacher Submits for Approval]
    C --> D{HOD Reviews}
    D -->|Requires Changes| E[Send Back to Teacher]
    E --> A
    D -->|Approves| F[HOD Approves]
    F --> G{Principal Reviews}
    G -->|Requires Changes| E
    G -->|Approves| H[Principal Approves - Grades Published]
    H --> I[Grades Visible to Students & Parents]
    I --> J[Trigger Notifications]
    J --> K[Generate Report Cards]
    K --> L[End]

    style H fill:#90EE90
    style I fill:#87CEEB
    style A fill:#FFE4B5
```

### Attendance Marking Daily Workflow Diagram

```mermaid
flowchart LR
    A[7:00 AM - Reminder Sent to Teachers] --> B[8:00 AM - Classes Start]
    B --> C[Teacher Marks Attendance]
    C --> D{All Students Marked?}
    D -->|No| E[System Shows Unmarked]
    E --> C
    D -->|Yes| F[Teacher Submits Attendance]
    F --> G[System Auto-Identifies Absences]
    G --> H[Send SMS to Parents of Absent Students]
    H --> I[10:00 AM - Check Unmarked Classes]
    I --> J{Classes Unmarked?}
    J -->|Yes| K[Send Reminder to Teachers]
    K --> L[12:00 PM - Final Check]
    J -->|No| M[Attendance Complete]
    L --> N{Still Unmarked?}
    N -->|Yes| O[Notify Admin]
    N -->|No| M
    M --> P[Allow Corrections Until 5:00 PM]
    P --> Q[Lock Attendance for the Day]

    style G fill:#FFE4B5
    style H fill:#90EE90
    style Q fill:#FF6B6B
```

### Academic Year Progression Workflow Diagram

```mermaid
stateDiagram-v2
    [*] --> Enrolled
    Enrolled --> UnderReview: Term Ends - Performance Evaluated
    UnderReview --> Promoted: Meets Criteria
    UnderReview --> Repeated: Fails Criteria
    UnderReview --> Graduated: Final Year & Passes
    Promoted --> Enrolled: New Academic Year Starts
    Repeated --> Enrolled: Repeat Same Grade
    Graduated --> Alumni: Left School

    Enrolled --> Withdrawn: Parent Withdraws
    Enrolled --> Transferred: Inter-School Transfer

    Withdrawn --> [*]
    Transferred --> [*]
    Alumni --> [*]

    note right of UnderReview
        Grades reviewed
        Attendance checked
        Conduct assessed
    end note

    note right of Promoted
        Advances to next grade
        New class assigned
    end note

    note right of Graduated
        Completed final year
        Certificate issued
    end note
```

### Message Delivery Workflow Diagram

```mermaid
flowchart TD
    A[User Composes Message] --> B[Select Recipients]
    B --> C[Choose Channels: SMS/Email/App]
    C --> D[User Sends Message]
    D --> E[Queue for Delivery]
    E --> F{Channel?}

    F -->|In-App| G[Store in DB]
    G --> H[Push Notification]
    H --> I[Mark as Delivered]

    F -->|SMS| J[Send to SMS Gateway]
    J --> K{Delivery Status?}
    K -->|Success| I
    K -->|Failed| L[Retry Logic - 3 Attempts]
    L --> M{Retry Successful?}
    M -->|Yes| I
    M -->|No| N[Mark as Failed - Alert Admin]

    F -->|Email| O[Send via Email Service]
    O --> P{Delivery Status?}
    P -->|Success| I
    P -->|Failed| L

    I --> Q[Log Delivery]
    N --> Q
    Q --> R[End]

    style I fill:#90EE90
    style N fill:#FF6B6B
    style Q fill:#87CEEB
```

### Student Lifecycle Complete Flow Diagram

```mermaid
flowchart TD
    A[Inquiry] --> B[Application Submitted]
    B --> C{Admission Decision}
    C -->|Rejected| D[Notify Parent - End]
    C -->|Accepted| E[Offer Letter Sent]
    E --> F{Parent Response}
    F -->|Declines| D
    F -->|Accepts & Pays| G[Student Enrolled]
    G --> H[Assigned to Class]
    H --> I[Academic Year Begins]
    I --> J[Daily School Operations: Attendance, Grading, Fees]
    J --> K[Term Ends]
    K --> L{More Terms?}
    L -->|Yes| I
    L -->|No - Year End| M[Performance Review]
    M --> N{Pass Criteria?}
    N -->|Yes - Not Final Year| O[Promoted to Next Grade]
    O --> I
    N -->|No| P[Repeated]
    P --> I
    N -->|Yes - Final Year| Q[Graduated]
    Q --> R[Alumni Status]

    G --> S{Withdrawal Request?}
    S -->|Yes| T[Process Withdrawal]
    S -->|No| I
    T --> U[Update Status - End]

    style G fill:#90EE90
    style Q fill:#FFD700
    style D fill:#FF6B6B
```

### M-Pesa Payment Integration Flow Diagram

```mermaid
sequenceDiagram
    participant Parent
    participant BrightPath
    participant MPesa as M-Pesa API

    Parent->>BrightPath: Initiates Payment
    BrightPath->>Parent: Enter Phone Number
    Parent->>BrightPath: Submits Phone (254722...)

    BrightPath->>MPesa: STK Push Request
    Note over MPesa: Generates transaction ID
    MPesa-->>BrightPath: Request ID & Status

    MPesa-)Parent: Push Notification on Phone
    Note over Parent: Enters M-Pesa PIN
    Parent->>MPesa: Confirms Payment

    alt Payment Successful
        MPesa->>BrightPath: Callback - Success
        BrightPath->>BrightPath: Record Payment
        BrightPath->>BrightPath: Update Invoice Status
        BrightPath->>Parent: SMS Receipt + In-App Notification
    else Payment Failed
        MPesa->>BrightPath: Callback - Failed
        BrightPath->>Parent: Error Message (Insufficient Balance/Wrong PIN)
    end

    Note over BrightPath: Timeout if no response after 60s
    BrightPath->>MPesa: Query Transaction Status
    MPesa-->>BrightPath: Final Status
```

---

## 17.13 Student Transfer Workflow

**Types of Transfers:** Inter-school, External, Class transfers

**Inter-School Transfer Process:**

**Initiation:** Parent requests transfer with reason documented

**Current School:** Principal approves → Generate transfer certificate → Compile records (grades, attendance) → Verify fee clearance → Include discipline/medical records → Library/property clearance

**Receiving School:** Review documents → Check space → Placement test (optional) → Approve → Create/link student record → Assign class

**Data Migration (Same Tenant):** Student status `transferred_out` → New enrollment at new school → Historical data linked → Continuous student_id

**Transfer Certificate:** Official document with student details, attendance dates, last grade, conduct summary, reason, stamps

**External Transfer:** Generate complete transcript → Print certificate → Email digital copy → Archive student record

---

# 18. Tertiary Education Institution Models

_This section describes how BrightPath supports universities, TVETs, polytechnics, colleges, and other tertiary institutions alongside K-12 schools in a unified platform._

## 18.1 Institution Type Framework

### Unified Platform Architecture

**Single Platform, Multiple Education Levels:**

BrightPath serves ALL learning institutions from a single codebase and database:

**K-12 Institutions:**

- Kindergarten/Pre-Primary
- Primary Schools
- Secondary Schools
- Blended Schools (Primary + Secondary)

**Tertiary Institutions:**

- Universities (Public & Private)
- Technical and Vocational Education Training (TVETs)
- Polytechnics
- Colleges (Teacher Training, Medical, Business)
- Specialized Institutes

### Institution Type Determination

**Organization-Level Configuration:**

When creating an organization, the `organizations.type` field determines features:

**Type Values:**

- `kindergarten` - Pre-primary features
- `primary` - Primary school features
- `secondary` - Secondary school features
- `blended` - Mixed primary + secondary
- `university` - Full university features
- `tvet` - Technical/vocational training features
- `polytechnic` - Polytechnic features
- `college` - College features

**Feature Activation Logic:**

System checks organization type and activates relevant modules:

```
IF organization.type IN ('university', 'tvet', 'polytechnic', 'college'):
    - Enable course registration system
    - Enable program/faculty structure
    - Enable semester calendar
    - Enable transcript generation
    - Hide: Daily attendance (not applicable for tertiary)
    - Hide: Parent portal (students are adults)

IF organization.type IN ('kindergarten', 'primary', 'secondary', 'blended'):
    - Enable class-based structure
    - Enable daily attendance
    - Enable term-based calendar
    - Enable report cards
    - Enable parent portal
    - Hide: Course registration
    - Hide: Faculty structure
```

---

## 18.2 University Model

### Structure

**Hierarchical Organization:**

**University (Organization)**
├── Faculties (School of Science, School of Engineering)
│ └── Departments (Computer Science, Mechanical Engineering)
│ └── Programs (BSc CS, MSc CS, PhD CS)
│ └── Courses (CS101, CS201, CS301)

### Key Features

**Academic Structure:**

- Faculties with Deans
- Departments with HODs
- Undergraduate & Postgraduate programs
- Course catalog with prerequisites
- Semester-based calendar

**Student Management:**

- Student enrollment in degree programs
- Course registration per semester
- Credit hour tracking
- GPA calculation
- Academic transcripts
- Graduation requirements verification

**Staff:**

- Lecturers assigned to courses
- Research supervisors
- Departmental administration

**Research:**

- Thesis/dissertation tracking
- Supervisor assignment
- Defense scheduling
- Publication records

**Assessment:**

- Continuous Assessment + Final Exam weights
- Per-course grading
- Semester GPA calculation
- Cumulative GPA tracking

---

## 18.3 TVET Model (Technical & Vocational)

### Structure

**Institution (Organization)**
└── Departments/Trades
└── Programs (Certificates, Diplomas)
└── Competency Units
└── Learning Outcomes

### Key Features

**Competency-Based Training (CBT):**

- Programs divided into modular competencies
- Each competency has theory & practical components
- Assessment: Competent / Not Yet Competent
- No traditional grading (A, B, C)

**Learning Delivery:**

- Block release (students attend in blocks, work in between)
- In-person practical training
- Workshop/lab time tracking

**Industry Attachments:**

- Mandatory internships/industrial attachments
- Company placement tracking
- Logbook management
- Industry supervisor evaluation

**Accreditation:**

- NITA (Kenya) compliance
- Industry-recognized certification
- Competency verification

**Assessment:**

- Theory assessment
- Practical assessment
- Both must be "Competent" to pass

---

## 18.4 Polytechnic Model

### Structure

Similar to TVET but with more academic structure:

**Polytechnic (Organization)**
└── Schools/Faculties
└── Departments
└── Programs (Certificates, Diplomas, Higher Diplomas)
└── Courses (mix of theory & practical)

### Key Features

**Hybrid Approach:**

- Mix of competency-based (TVET) and credit-based (University)
- Practical-focused with theoretical foundation
- Diploma programs (2-3 years)
- Potential progression to university (diploma → degree)

**Assessment:**

- Traditional grading (A-F)
- But heavy emphasis on practical skills
- Industry attachments required

---

## 18.5 College Model (Teacher Training, Medical, Business)

### Structure

**College (Organization)**
└── Departments
└── Programs (Certificates, Diplomas)
└── Courses

### Types of Colleges

**Teacher Training Colleges:**

- Diploma in Primary Education
- Diploma in Early Childhood Education
- Teaching practice tracking
- TSC registration preparation

**Medical Training Colleges:**

- Nursing diplomas
- Clinical medicine
- Lab technology
- Clinical placements tracking

**Business Colleges:**

- Business diplomas
- Accounting certifications
- Marketing courses

### Key Features

**Program Structure:**

- 2-3 year diploma programs
- Professional certification focus
- Internship/placement requirements
- Professional body registration

---

## 18.6 Mixed Institution Networks

### Use Case: Education Group with Multiple Institution Types

**Example: ABC Education Group**

**Tenant:** ABC Education Group (type: `network`)

**Organizations:**

1. ABC Primary School (type: `primary`)
2. ABC Secondary School (type: `secondary`)
3. ABC Technical College (type: `tvet`)
4. ABC Business School (type: `college`)

**Unified Management:**

- Single admin panel for network administrator
- Consolidated financial reports across all institutions
- Shared user directory (staff can teach at multiple levels)
- Cross-institution transfers (secondary graduate → technical college)
- Single payment gateway for all institutions
- Network-wide communication system

**Institution Isolation:**

- Each institution has its own data
- Organization-scoped permissions
- Institution-specific features based on type

---

# 19. Course Registration & Management

_This section describes the course registration system for tertiary institutions._

## 19.1 Academic Calendar (Tertiary)

### Semester Structure

**K-12 uses Terms, Tertiary uses Semesters:**

**Semester Fields:**

- Registration period (add/drop courses)
- Add/drop deadline
- Mid-semester break
- Exam period
- Results publication date

**Common Structures:**

- **Two Semesters:** Semester 1 (Sep-Dec), Semester 2 (Jan-May)
- **Three Semesters/Trimester:** Each 12-14 weeks
- **Block Release (TVET):** Alternating study & work periods

### Registration Periods

**Timeline example:**

- **Week 1-2:** Registration period (students select courses)
- **Week 3:** Add/drop deadline
- **Week 4-14:** Regular classes
- **Week 15:** Study week
- **Week 16-17:** Exams
- **Week 18:** Break / Results processing

---

## 19.2 Course Registration Workflow

### Prerequisites Check

**Before Registration:**

System validates:

1. Student is in active program
2. Student meets course prerequisites
3. Course has available slots
4. No timetable conflicts
5. Student not exceeding credit hour limit (e.g., max 21 credits/semester)

**Prerequisite Validation:**

```
Example:
Student wants to register for "CS201 - Data Structures"
Prerequisites: ["CS101 - Intro to Programming"]

System checks:
- student_course_registrations WHERE student_id = X AND course.code = 'CS101'
- status = 'completed' AND grade NOT IN ('F', 'E')
- IF found: Allow registration
- IF NOT found: Block with error "Prerequisite CS101 required"
```

### Registration Process

**Student Flow:**

1. **Login** during registration period
2. **View** available courses for their program
3. **Filter** by:
   - Core courses (required)
   - Elective courses (optional)
   - GE courses (general education)
   - Year level (100, 200, 300, 400)
4. **Select** courses (up to credit limit)
5. **Check conflicts** (system validates timetable)
6. **Submit** registration
7. **Confirmation** email sent with course list

**System Actions:**

- Create `student_course_registrations` records
- Increment `course_offerings.enrolled_count`
- Check capacity: If enrolled_count >= max_capacity, close course
- Generate registration invoice (if applicable)
- Send confirmation email/SMS

### Add/Drop Period

**Before Deadline:**

Students can:

- Add additional courses (if space & credits allow)
- Drop courses without penalty
- Swap sections (if available)

**After Deadline:**

- Add: Blocked
- Drop: Requires special permission + may incur penalty
- Change in `student_course_registrations.status` to 'withdrawn'
- Partial refund based on institution policy

### Waitlists (Optional Feature)

If course full enrollment, students can join waitlist. When spot opens (dropout), first on waitlist notified automatically.

---

## 19.3 Course Offering Management

### Lecturer Assignment

**Departmental Coordinator:**

- Creates course offerings each semester
- Assigns lecturers to courses
- Sets maximum capacity
- Defines schedule (day, time, room)
- Specifies delivery mode (in-person, online, hybrid)

**Workload Management:**

System tracks lecturer teaching load:

- Total courses assigned
- Total credit hours teaching
- Contact hours per week
- Can set limits (e.g., max 4 courses or 12 credit hours)

### Section Management

**Multiple Sections:**

Popular courses offered in multiple sections:

Example:

- CS101 Section A - Morning (9-11am) - Dr. Kamau - Capacity: 50
- CS101 Section B - Afternoon (2-4pm) - Dr. Wanjiru - Capacity: 50

Students register for specific section based on timetable preference.

---

## 19.4 Timetable Generation (Tertiary)

### Personal Timetables

**Unlike K-12 (class-based), Tertiary is student-based:**

Each student has unique timetable based on registered courses.

**Timetable View:**

Student logs in, sees:

- Monday: CS201 (9-11am, LH3), MTH201 (2-4pm, LH1)
- Tuesday: ENG101 (10-12pm, Room 5)
- Wednesday: CS201 Lab (2-5pm, Lab 2)
- Etc.

**Conflict Detection:**

System prevents registration if new course overlaps with already-registered course.

### Lecture Hall Management

**Room Allocation:**

- Course offerings assigned to specific rooms
- System prevents double-booking
- Records room usage statistics
- Supports room change notifications

---

## 19.5 Tertiary Attendance Management

_This subsection covers attendance tracking for university courses, which differs significantly from K-12 class-level attendance._

### Attendance Model for Tertiary

**Key Differences from K-12:**

- Attendance tracked PER COURSE, not per class
- Each course has different lecture/tutorial/lab schedules
- Students attend different lectures (not fixed classroom)
- Minimum attendance often required for exam eligibility (e.g., 75%)

### Attendance Database Extension

**Add to existing data model:**

#### course_sessions

**Purpose:** Record individual lecture/tutorial/lab sessions for a course.

**Fields:**

- `id`, `tenant_id`, `course_offering_id` (Foreign Keys)
- `session_date` (Date)
- `session_time` (Time)
- `session_type` (Enum) - 'lecture', 'tutorial', 'lab', 'seminar'
- `duration_minutes` (Integer) - 60, 90, 120, etc.
- `lecture_hall` (String) - "LH1", "Lab 3"
- `lecturer_id` (UUID, FK to staff)
- `status` (Enum) - 'scheduled', 'completed', 'canceled'

#### course_attendance

**Purpose:** Track student attendance for each course session.

**Fields:**

- `id`, `course_session_id`, `student_course_registration_id` (FKs)
- `attendance_status` (Enum) - 'present', 'absent', 'late', 'excused'
- `check_in_time` (DateTime, Optional)
- `check_in_method` (Enum) - 'manual' (lecturer marks), 'biometric', 'qr_code', 'nfc_card'
- `remarks` (Text, Optional)

### Attendance Workflows

#### Session Creation

1. Lecturer/admin creates course sessions for semester
2. Links to course timetable
3. Sessions appear in student/lecturer schedules

#### Marking Attendance

**Method 1: Lecturer Manual Entry**

1. Lecturer opens session on mobile/web
2. Views list of registered students
3. Marks present/absent/late
4. Submits attendance

**Method 2: Biometric (Fingerprint/Face Recognition)**

1. Students scan fingerprint/face at lecture hall entrance
2. System matches to enrolled students for that course
3. Time-stamped check-in recorded
4. Automatic marking

**Method 3: QR Code Scanning**

1. Lecturer displays unique QR code for session
2. Students scan QR via mobile app
3. QR code valid only during lecture time
4. System records attendance

**Method 4: NFC Card Tapping**

1. Students tap student ID card on NFC reader
2. Reader connected to system
3. Validates student enrolled in course
4. Records attendance

### Attendance Percentage Calculation

**Per Course:**

```
Attendance % = (Sessions Attended / Total Sessions) * 100
```

**Example:**

- Course has 30 lectures in semester
- Student attended 24
- Attendance: 24/30 \* 100 = 80%

**Status:**

- ≥75%: Eligible for exam
- <75%: Warning, may be barred from exam

### Attendance Warnings & Enforcement

**Automatic Warnings:**

**At 85% (Early Warning):**

- SMS to student: "Your attendance in [Course Name] is 85%. Minimum 75% required. You have attended X/Y sessions."
- Email to student with attendance report

**At 78% (Critical Warning):**

- SMS + Email to student AND parent
- In-app notification
- "URGENT: Your attendance is approaching minimum threshold"

**Below 75% (Barred from Exam):**

- Student status for course: `barred_from_exam`
- Cannot register for exam
- Must apply for special consideration or retake course

### Special Considerations

**Excused Absences:**

- Medical reasons (doctor's note)
- Bereavement
- Official university activities (sports, conferences)
- Student submits documentation
- Lecturer/HOD approves
- Absence marked as `excused` (doesn't count against attendance %)

**Late Arrivals:**

- Arrive >15 minutes after start: Marked `late`
- 3 late arrivals = 1 absence (configurable rule)

### Attendance Reports

**For Students:**

- View attendance per course
- See percentage, sessions attended/total
- Warnings if below threshold
- Historical attendance data

**For Lecturers:**

- Class attendance list per session
- Overall course attendance statistics
- Identify at-risk students
- Export attendance registers

**For Admin:**

- University-wide attendance rates
- Course-level analysis
- Student engagement tracking
- Attendance trends over semesters

### Integration with Exam Registration

**Validation Check:**

1. Student attempts to register for exam
2. System checks `course_attendance` records
3. Calculates attendance percentage
4. If <75%: Registration blocked with message
5. If ≥75%: Registration proceeds

**Override Mechanism:**

- Dean/HOD can override for special cases
- Requires documented justification
- Logged for audit purposes

### African Context

**Low-Bandwidth Solution:**

- SMS-based attendance (student texts code to register attendance)
- USSD menu for lecturers to mark attendance
- Offline mobile app syncs when online

**Biometric Systems:**

- Common in Nigerian, Kenyan universities
- Reduces proxy attendance (friend signing for absent student)
- Hardware cost considerations

---

# 20. Student Academic Lifecycle (Tertiary)

_This section describes the student journey in tertiary institutions._

## 20.1 Admission & Program Enrollment

### Application Process

**Similar to K-12 but with differences:**

**Stages:**

1. **Inquiry** - Prospective student browses programs
2. **Application** - Submits application with:
   - Personal details
   - Academic history (KCSE/A-Level/Diploma results)
   - Program choice (1st, 2nd, 3rd preference)
   - Supporting documents
3. **Review** - Admissions committee reviews
   - Checks minimum requirements
   - Verifies certificates
   - Interviews (if required)
4. **Offer** - Acceptance letter sent
5. **Registration** - Student accepts, pays fees, assigned admission number

**Entry Requirements:**

Example - BSc Computer Science:

- Minimum KCSE: C+ overall
- Required subjects: Math (C+), English (C+), any Science (C)
- Or equivalent: A-Level with 2 principal passes
- Or Diploma in related field

**Admission Number Format:**

Universities use structured admission numbers:

- Format: `UON/SCI/CS/2024/001`
- Breakdown: Institution/Faculty/Department/Year/Sequence

---

## 20.2 Program Progression

### Year Advancement

**Unlike K-12 (automatic promotion), Tertiary requires credit completion:**

**Progression Criteria:**

Example - 4-Year Bachelor's Program:

- Year 1 → Year 2: Must pass at least 70% of Year 1 credits
- Year 2 → Year 3: Must pass at least 70% of Year 2 credits
- Year 3 → Year 4: Must pass at least 70% of Year 3 credits
- Graduation: Must complete ALL required credits + minimum GPA

**Academic Probation:**

If GPA < 2.0:

- Student placed on academic probation
- Given one semester to improve
- Must meet with academic advisor
- If GPA remains < 2.0 after probation, may be discontinued

**Deferred Studies:**

Students can defer (pause) studies:

- Medical reasons
- Financial hardship
- Personal circumstances
- Maximum deferral: Usually 2 years
- `student_programs.program_status = 'deferred'`

---

## 20.3 Graduation Requirements

### Requirements Checking

**System validates before graduation:**

1. **Credit Hours:** Total >= program.credit_hours_required (e.g., 120 credits)
2. **Core Courses:** All required courses passed
3. **GPA:** Cumulative GPA >= minimum (usually 2.0)
4. **Financial Clearance:** No outstanding fees
5. **Library Clearance:** All books returned
6. **Research (if applicable):** Thesis approved

**Degree Classification (Universities):**

Based on cumulative GPA:

- **First Class Honours:** GPA 3.6 - 4.0
- **Second Class Honours (Upper):** GPA 3.0 - 3.59
- **Second Class Honours (Lower):** GPA 2.5 - 2.99
- **Pass:** GPA 2.0 - 2.49
- **Fail:** GPA < 2.0

**Graduation Ceremony:**

- Students who meet requirements invited
- Ceremony dates set
- Certificates prepared
- `student_programs.program_status = 'graduated'`
- `graduation_date` recorded

---

## 20.4 Deferral & Withdrawal

### Deferral Process

**Student Requests Deferral:**

1. Submits deferral request with reason
2. Academic office reviews
3. If approved:
   - `student_programs.program_status = 'deferred'`
   - Deferral period noted (start/end dates)
   - Student notified
4. To resume: Student applies for reinstatement before semester starts

### Withdrawal Process

**Permanent Exit:**

1. Student submits withdrawal request
2. Exit interview (optional)
3. Financial clearance (outstanding fees settled or written off)
4. Library/hostel clearance
5. `student_programs.program_status = 'withdrawn'`
6. Partial transcript issued (courses completed to date)

---

## 20.5 Exam Management (Tertiary)

_This subsection covers examination operations for universities, TVETs, and colleges._

### Exam Operations Overview

Tertiary institutions require sophisticated exam management distinct from K-12:

**Key Differences:**

- Centralized exam scheduling (not per-class)
- Exam registration by students
- Venue allocation (lecture halls, exam halls)
- Invigilator assignment
- Special arrangements (disability, medical)
- Supplementary/retake exams
- External examiners (for some programs)

### Exam Database Tables

These tables extend the existing schema for tertiary exam operations:

#### exam_periods

**Purpose:** Defined examination periods (e.g., End of Semester Exams, Supplementary Exams).

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **semester_id** (UUID, Foreign Key, Required)
- **exam_period_name** (String, Required)
  - "End of Semester 1 Exams 2024/2025", "Supplementary Exams - Semester 1"
- **exam_type** (Enum, Required)
  - Values: 'regular', 'supplementary', 'special', 'retake'
- **start_date** (Date, Required)
- **end_date** (Date, Required)
- **registration_start** (Date, Required)
  - When students can register for exams
- **registration_end** (Date, Required)
- **status** (Enum, Required)
  - Values: 'upcoming', 'registration_open', 'registration_closed', 'in_progress', 'completed'
  - Default: 'upcoming'
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Semester
- Has many: Exam timetable entries, Exam registrations

---

#### student_exam_registrations

**Purpose:** Students register for specific exams (not automatic enrollment).

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **exam_period_id** (UUID, Foreign Key, Required)
- **student_course_registration_id** (UUID, Foreign Key, Required)
  - Links to course student is taking
- **student_program_id** (UUID, Foreign Key, Required)
- **registration_date** (DateTime, Required)
- **exam_fee** (Decimal, Default: 0)
  - Some institutions charge exam fees
- **payment_status** (Enum, Default: 'pending')
  - Values: 'pending', 'paid', 'waived'
- **special_arrangements** (JSON, Optional)
  - Disability accommodations, extra time, scribe, separate room
  - Structure: `{"extra_time_minutes": 30, "separate_room": true, "reason": "Dyslexia"}`
- **status** (Enum, Required)
  - Values: 'registered', 'approved', 'denied', 'canceled', 'sat', 'absent', 'deferred'
  - Default: 'registered'
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Period, Student Course Registration, Student Program

**Unique Constraint:** (exam_period_id, student_course_registration_id) - Register once per exam period

---

#### exam_timetable

**Purpose:** Centralized exam schedule showing when each course exam occurs.

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **exam_period_id** (UUID, Foreign Key, Required)
- **course_offering_id** (UUID, Foreign Key, Required)
  - Which course's exam this is
- **exam_date** (Date, Required)
- **start_time** (Time, Required)
- **end_time** (Time, Required)
- **duration_minutes** (Integer, Required)
  - Exam duration: 120, 180 minutes
- **exam_code** (String, Optional)
  - "CS201-EXAM-SEM1-2025"
- **instructions** (Text, Optional)
  - Special exam instructions
- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Period, Course Offering
- Has many: Venue assignments, Invigilator assignments

**Unique Constraint:** (exam_period_id, course_offering_id) - One exam per course per period

---

#### exam_venues

**Purpose:** Venues/halls used for examinations.

**Fields:**

- **id** (UUID, Primary Key)
- **tenant_id** (UUID, Foreign Key, Required)
- **organization_id** (UUID, Foreign Key, Required)
- **venue_name** (String, Required)
  - "Main Exam Hall", "Lecture Hall 1", "Sports Complex"
- **venue_code** (String, Required)
  - "MEH", "LH1"
- **capacity** (Integer, Required)
  - Maximum students in exam conditions (with spacing)
- **facilities** (JSON, Optional)
  - `["ac", "ventilation", "accessible"]`
- **is_active** (Boolean, Default: true)
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Organization
- Has many: Venue allocations

---

#### exam_venue_allocations

**Purpose:** Assign students to specific venues for exams.

**Fields:**

- **id** (UUID, Primary Key)
- **exam_timetable_id** (UUID, Foreign Key, Required)
- **exam_venue_id** (UUID, Foreign Key, Required)
- **students_allocated** (Integer, Required)
  - Number of students in this venue for this exam
- **seat_arrangement** (JSON, Optional)
  - Seating plan if needed
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Timetable Entry, Exam Venue

---

#### exam_invigilators

**Purpose:** Staff assigned to supervise exams.

**Fields:**

- **id** (UUID, Primary Key)
- **exam_timetable_id** (UUID, Foreign Key, Required)
- **exam_venue_id** (UUID, Foreign Key, Required)
- **staff_id** (UUID, Foreign Key, Required)
  - References `staff.id`
- **invigilator_role** (Enum, Required)
  - Values: 'chief', 'assistant', 'relief'
- **assigned_date** (DateTime, Required)
- **status** (Enum, Default: 'assigned')
  - Values: 'assigned', 'confirmed', 'declined', 'replaced'
- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Exam Timetable Entry, Exam Venue, Staff

---

### Exam Workflows

#### Exam Scheduling & Registration

**Exam Office:**

1. Create exam period, set dates
2. Generate timetable (assign date/time per course)
3. Ensure no student conflicts
4. Publish timetable, notify students

**Student Registration:**

1. Student views timetable, confirms exams
2. Pays exam fees (if applicable)
3. Requests special arrangements
4. Receives exam card/admission slip

**Validation:** Must have ≥75% attendance, no outstanding fees, good standing

#### Venue & Invigilator Assignment

1. System allocates venues by capacity
2. Assigns invigilators
3. Distributes students across venues
4. Special arrangements (separate rooms)

#### Exam Day & Results

**Exam Day:**

1. Invigilators collect papers
2. Students check in (ID verification)
3. Papers distributed, exam monitored
4. Answer sheets collected, secured

**Results:**

1. Lecturers mark, enter marks
2. Moderation, exam board approval
3. Results to transcripts, GPA calculated
4. Supplementary exams for failed/absent students

### Security & Analytics

**Security:**

- Secure room for papers
- ID verification, anti-cheating (spacing, multiple versions)
- Incident logging

**Special Arrangements:**

- Extra time, separate rooms, scribe services
- Captured in JSON, approved by exam office

**Analytics:**

- Registration, venue utilization, attendance reports
- Pass rates, grade distribution, trends

---

# 21. Transcript & GPA Management

_This section describes academic transcript generation and GPA calculation for tertiary institutions._

## 21.1 GPA Calculation Logic

### Grading Scale

**Typical University Scale:**

| Letter Grade | Percentage | Grade Points |
| ------------ | ---------- | ------------ |
| A            | 70-100     | 4.0          |
| A-           | 65-69      | 3.7          |
| B+           | 60-64      | 3.3          |
| B            | 55-59      | 3.0          |
| B-           | 50-54      | 2.7          |
| C+           | 45-49      | 2.3          |
| C            | 40-44      | 2.0          |
| C-           | 35-39      | 1.7          |
| D+           | 30-34      | 1.3          |
| D            | 25-29      | 1.0          |
| E            | 20-24      | 0.7          |
| F            | 0-19       | 0.0          |

**System Calculation:**

```
For each course:
1. Lecturer enters marks_obtained (0-100)
2. System converts to letter grade based on scale
3. System maps letter grade to grade_points
4. Stores in student_course_registrations table
```

### Semester GPA Calculation

**Formula:**

```
Semester GPA = Σ(Grade Points × Credit Hours) / Σ(Credit Hours)
```

**Example:**

Student takes 4 courses in a semester:

| Course    | Credits | Grade | Points | Points × Credits |
| --------- | ------- | ----- | ------ | ---------------- |
| CS201     | 3       | A     | 4.0    | 12.0             |
| MTH201    | 4       | B+    | 3.3    | 13.2             |
| ENG101    | 3       | B     | 3.0    | 9.0              |
| PHY101    | 3       | C+    | 2.3    | 6.9              |
| **Total** | **13**  |       |        | **41.1**         |

**Semester GPA = 41.1 / 13 = 3.16**

### Cumulative GPA Calculation

**Across All Semesters:**

```
Cumulative GPA = Σ(All Grade Points × All Credit Hours) / Σ(All Credit Hours taken)
```

**Includes:**

- All semesters to date
- Failed courses (F grade contributes 0.0 points but counts toward total credits)
- Retaken courses (some institutions use better grade, others average)

**Updated After Each Semester:**

When semester ends:

1. Calculate semester GPA
2. Add to cumulative calculation
3. Update `student_programs.cumulative_gpa`
4. Generate transcript entry

---

## 21.2 Transcript Generation

### Transcript Structure

**Official Academic Transcript includes:**

**Header:**

- Institution name, logo, address
- Student name, admission number
- Program name, faculty, department
- Date of issue

**Body (Per Semester):**

For each semester:

- Semester name (e.g., "Semester 1, 2024/2025")
- Courses taken:
  - Course code, title
  - Credit hours
  - Grade
  - Grade points
- Semester credits earned
- Semester GPA
- Cumulative credits
- Cumulative GPA

**Footer:**

- Total credits earned
- Final cumulative GPA
- Degree classification (if graduated)
- Registrar signature (digital or scanned)

### Transcript Types

**Interim Transcript:**

- Issued during studies
- Shows progress to date
- Marked "INTERIM" or "UNOFFICIAL"
- Used for: Transfer applications, scholarships

**Final Transcript:**

- Issued after graduation
- Complete record
- Marked "OFFICIAL"
- Sealed/stamped

**Transcript Request Process:**

1. Student requests transcript (login or in-person)
2. Payment made (transcript fee, e.g., KES 500)
3. System generates PDF from `transcripts` table
4. Registrar approves (digital signature)
5. Sent via email or printed & sealed

---

## 21.3 Academic Standing Indicators

### Dean's List

**High Achievers:**

- Semester GPA >= 3.5
- Automatic recognition
- `transcripts.dean_list = true` for that semester
- Certificate of excellence issued
- Published on notice boards

### Academic Probation

**Underperformers:**

- Cumulative GPA < 2.0
- `transcripts.probation = true`
- Student required to:
  - Meet academic advisor
  - Reduce course load
  - Attend academic skills workshops
- One semester to improve
- If GPA still < 2.0, may face discontinuation

### Honors & Awards

**Graduation Honors:**

Noted on final transcript:

- "Graduated with First Class Honours"
- "Graduated with Second Class Honours (Upper Division)"

---

## 21.4 Grade Appeals

### Appeal Process

**Student Disputes Grade:**

1. Student initiates appeal within 2 weeks of results publication
2. Submits appeal form with:
   - Course details
   - Reason for appeal
   - Supporting evidence
3. Department reviews:
   - Script re-marking
   - Verification of calculations
4. If error found, grade updated
5. Transcript regenerated
6. Student notified

**System Tracking:**

- Grade appeals logged in audit trail
- Original grade & new grade recorded
- Reason for change documented

---

# 22. Research & Competency Workflows

_This section covers research project management (universities) and competency tracking (TVETs)._

## 22.1 Research Project Management (Universities)

### Postgraduate Research Workflow

**For Masters & PhD Students:**

**Stages:**

1. **Proposal Stage**

   - Student develops research proposal
   - Assigned initial supervisor
   - Proposal defense before panel
   - `research_projects.status = 'proposal'`

2. **Approval Stage**

   - Panel reviews proposal
   - Feedback provided
   - Revisions required or approval granted
   - `status = 'approved'` or back to 'proposal'

3. **Ongoing Research**

   - Student conducts research
   - Regular supervisor meetings
   - Progress reports submitted (e.g., quarterly)
   - `status = 'ongoing'`

4. **Thesis/Dissertation Writing**

   - Student writes final document
   - Supervisor reviews drafts
   - Multiple revisions

5. **Submission**

   - Final thesis submitted
   - `status = 'submitted'`
   - Examiners appointed

6. **Examination**

   - External examiners review
   - Viva voce (oral defense) scheduled
   - `status = 'under_review'`

7. **Defense**

   - Student defends thesis
   - `defense_date` recorded
   - Examiners decision:
     - Pass (no corrections)
     - Pass with minor corrections
     - Pass with major corrections
     - Fail

8. **Corrections (if required)**

   - Student makes required changes
   - `status = 'corrections'`
   - Resubmits

9. **Approval**

   - Thesis approved
   - `status = 'approved'`, `approval_date` set
   - Student proceeds to graduation

10. **Publication** (Optional Tracking)
    - If research published in journals
    - `status = 'published'`
    - Publication details stored

### Supervisor Management

**Supervisor Assignment:**

- Primary supervisor required
- Co-supervisor optional (for interdisciplinary research)
- Supervisor workload tracking (max 5-10 students)

**Supervisor Responsibilities:**

- Regular meetings with student
- Review progress reports
- Approve milestones
- Recommend examiners

**System Notifications:**

- Supervisor notified when student submits reports
- Student notified when supervisor provides feedback
- Automated reminders for overdue progress reports

---

## 22.2 Undergraduate Projects

### Capstone/Final Year Projects

**Scaled-Down Research:**

Similar to postgraduate but simpler:

- `research_type = 'project'` or 'capstone'
- Shorter duration (1 semester or 1 year)
- Less rigorous requirements
- No external examiners (internal only)

**Workflow:**

1. Project proposal
2. Supervisor assignment
3. Research/development
4. Project report submission
5. Presentation/demonstration
6. Grading (contributes to degree classification)

---

## 22.3 TVET Competency Assessment

### Competency-Based Training Flow

**TVET Different from Universities:**

No grades (A, B, C), only:

- **Competent** - Student has mastered the skill
- **Not Yet Competent** - Student needs more practice

### Assessment Process

**For Each Competency Unit:**

1. **Training Phase**

   - Theory classes (lectures)
   - Practical training (workshops/labs)
   - Total hours tracked (e.g., 40 hrs theory + 80 hrs practical)

2. **Assessment Phase**

   - **Theory Test:** Written or oral exam
   - **Practical Test:** Hands-on demonstration
   - Both must be "Competent" to pass unit

3. **Results Recording**

   - Assessor (instructor) marks:
     - `theory_result = 'competent'` or 'not_yet_competent'
     - `practical_result = 'competent'` or 'not_yet_competent'
   - `overall_result = 'competent'` ONLY if both theory AND practical are competent

4. **Re-Assessment**
   - If "Not Yet Competent", student gets remedial training
   - Re-assessed after additional practice
   - No limit on attempts (until competent)

### Progress Tracking

**Competency Completion:**

Student dashboard shows:

- Total competencies in program: 25
- Competencies completed: 18
- Competencies pending: 7
- Progress: 72%

**Graduation Requirement:**

ALL competencies must be "Competent" before certificate/diploma awarded.

---

## 22.4 Industry Attachments (TVET)

### Attachment Workflow

**Mandatory Work Experience:**

**Stages:**

1. **Placement Search**

   - Student finds company for attachment
   - Or institution assists with placement

2. **Approval**

   - Student submits company details
   - Institution approves placement
   - `industry_attachments.status = 'approved'`

3. **Attachment Period**

   - Student works at company
   - Duration: Usually 3-6 months
   - `status = 'ongoing'`

4. **Logbook Maintenance**

   - Student keeps daily logbook
   - Supervisors sign weekly
   - Uploaded to system

5. **Evaluation**

   - Industry supervisor evaluates student
   - Fills evaluation form (0-100 score)
   - Institution assessor visits company
   - Assessor also evaluates

6. **Completion**
   - Attachment ends
   - `status = 'completed'`
   - Final score calculated (50% industry + 50% institution)
   - Contributes to final diploma grade

### Logbook Management

**Digital Logbook:**

- Students upload scanned pages or type entries
- Supervisors can view and approve digitally
- Timestamped for verification

---

# 23. Learning Management System (LMS)

_This section describes the integrated Learning Management System for online and hybrid learning across all institution types._

## 23.1 LMS Overview & Architecture

### Purpose

Modern educational institutions require robust online learning capabilities for:

- **Hybrid Learning:** Blend of in-person and online instruction
- **Distance Learning:** Fully remote programs
- **Supplementary Materials:** Course content beyond classroom
- **Assignment Submission:** Digital homework and project submission
- **Assessment:** Online quizzes, tests, and exams
- **Collaboration:** Discussion forums and group work

### Applicability

**K-12 Schools:**

- Homework assignments
- Educational videos/resources
- Parent access to learning materials
- Supplementary practice

**Universities & Colleges:**

- Full online courses
- Lecture recordings
- Research paper submissions
- Peer collaboration
- Virtual labs

**TVETs & Polytechnics:**

- Theory modules online
- Practical demonstration videos
- Competency assessment materials
- Industry attachment reports

---

## 23.2 LMS Database Tables

### course_materials

**Purpose:** Repository of all learning content (lectures, videos, documents, links).

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_id** (UUID, Foreign Key, Optional)

  - For tertiary: Links to `courses` table
  - For K-12: NULL (materials linked to subject/class)

- **subject_id** (UUID, Foreign Key, Optional)

  - For K-12: Links to `subjects` table

- **class_id** (UUID, Foreign Key, Optional)

  - For K-12: Specific class materials

- **material_type** (Enum, Required)

  - Values: 'document', 'video', 'audio', 'link', 'presentation', 'ebook', 'interactive'

- **title** (String, Required)

  - Material name: "Week 3 Lecture - Photosynthesis"

- **description** (Text, Optional)

- **file_url** (String, Optional)

  - S3/cloud storage URL

- **external_url** (String, Optional)

  - YouTube, Vimeo, external links

- **file_size_bytes** (BigInt, Optional)

- **duration_seconds** (Integer, Optional)

  - For videos/audio

- **uploaded_by** (UUID, Foreign Key, Required)

  - References `users.id` (teacher/lecturer)

- **visibility** (Enum, Required)

  - Values: 'public', 'students_only', 'draft'
  - Default: 'students_only'

- **order** (Integer, Optional)

  - Display order within topic

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Tenant, Organization, Course (tertiary), Subject (K-12), Class (K-12), Uploader (user)

---

### assignments

**Purpose:** Homework, projects, and coursework assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

  - For tertiary courses

- **class_id** (UUID, Foreign Key, Optional)

  - For K-12 classes

- **subject_id** (UUID, Foreign Key, Optional)

  - For K-12 subjects

- **title** (String, Required)

  - "Mathematics Homework - Quadratic Equations"

- **description** (Text, Required)

  - Assignment instructions

- **assignment_type** (Enum, Required)

  - Values: 'homework', 'project', 'essay', 'research_paper', 'lab_report', 'group_work'

- **due_date** (DateTime, Required)

- **total_marks** (Decimal, Required)

  - Maximum score possible

- **weighting_percentage** (Decimal, Optional)

  - Contribution to final grade (e.g., 10%)

- **allow_late_submission** (Boolean, Default: false)

- **late_penalty_percentage** (Decimal, Optional)

  - Deduction per day late

- **submission_format** (Enum, Required)

  - Values: 'file_upload', 'text_entry', 'online_quiz', 'external_link'

- **max_file_size_mb** (Integer, Optional)

- **allowed_file_types** (JSON, Optional)

  - Array: ["pdf", "docx", "jpg"]

- **created_by** (UUID, Foreign Key, Required)

  - Teacher/lecturer who created

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Course Offering (tertiary), Class (K-12), Subject (K-12), Creator (user)
- Has many: Assignment submissions

---

### assignment_submissions

**Purpose:** Student submissions for assignments.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **assignment_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **submission_date** (DateTime, Required)

- **status** (Enum, Required)

  - Values: 'draft', 'submitted', 'graded', 'returned', 'resubmitted'
  - Default: 'draft'

- **submission_type** (Enum, Required)

  - Values: 'file', 'text', 'link'

- **file_url** (String, Optional)

  - Uploaded file location

- **text_content** (Text, Optional)

  - For text submissions

- **external_link** (String, Optional)

- **is_late** (Boolean, Default: false)

  - Auto-calculated based on due date

- **days_late** (Integer, Default: 0)

- **marks_obtained** (Decimal, Optional)

  - Score after grading

- **marks_after_penalty** (Decimal, Optional)

  - Score after late penalty

- **feedback** (Text, Optional)

  - Teacher comments

- **graded_by** (UUID, Foreign Key, Optional)

  - References `users.id`

- **graded_at** (DateTime, Optional)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Assignment, Student, Grader (user)

**Unique Constraint:** (assignment_id, student_id) - One submission per student per assignment (latest version)

---

### online_quizzes

**Purpose:** Online assessments, quizzes, and tests.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

- **class_id** (UUID, Foreign Key, Optional)

- **subject_id** (UUID, Foreign Key, Optional)

- **title** (String, Required)

  - "Chapter 5 Quiz - Algebra"

- **description** (Text, Optional)

- **quiz_type** (Enum, Required)

  - Values: 'practice', 'graded', 'exam', 'survey'

- **total_marks** (Decimal, Required)

- **passing_marks** (Decimal, Optional)

- **time_limit_minutes** (Integer, Optional)

  - NULL = untimed

- **attempts_allowed** (Integer, Default: 1)

  - Number of attempts student can make

- **randomize_questions** (Boolean, Default: false)

- **show_correct_answers** (Boolean, Default: false)

  - Show answers after submission

- **available_from** (DateTime, Required)

- **available_until** (DateTime, Required)

- **created_by** (UUID, Foreign Key, Required)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Course Offering, Class, Subject, Creator
- Has many: Quiz questions, Quiz attempts

---

### quiz_questions

**Purpose:** Individual questions within quizzes.

**Fields:**

- **id** (UUID, Primary Key)

- **quiz_id** (UUID, Foreign Key, Required)

- **question_type** (Enum, Required)

  - Values: 'multiple_choice', 'true_false', 'short_answer', 'essay', 'matching', 'fill_blank'

- **question_text** (Text, Required)

- **points** (Decimal, Required)

- **options** (JSON, Optional)

  - For MCQ/matching: Array of options

- **correct_answer** (JSON, Required)

  - Stores correct answer(s)

- **explanation** (Text, Optional)

  - Shown after submission

- **order** (Integer, Required)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Quiz

---

### quiz_attempts

**Purpose:** Student attempts at quizzes.

**Fields:**

- **id** (UUID, Primary Key)

- **quiz_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

- **attempt_number** (Integer, Required)

  - 1, 2, 3... (if multiple attempts allowed)

- **started_at** (DateTime, Required)

- **submitted_at** (DateTime, Optional)

  - NULL if in progress

- **status** (Enum, Required)

  - Values: 'in_progress', 'submitted', 'auto_submitted', 'graded'

- **score** (Decimal, Optional)

- **percentage** (Decimal, Optional)

- **passed** (Boolean, Optional)

- **time_spent_seconds** (Integer, Optional)

- **answers** (JSON, Required)

  - Student's answers

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Quiz, Student

**Unique Constraint:** (quiz_id, student_id, attempt_number)

---

### discussion_forums

**Purpose:** Course/class discussion boards.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **course_offering_id** (UUID, Foreign Key, Optional)

- **class_id** (UUID, Foreign Key, Optional)

- **forum_name** (String, Required)

  - "General Discussion", "Assignment Help"

- **description** (Text, Optional)

- **is_active** (Boolean, Default: true)

- **created_at** (Timestamp, Required)

**Relationships:**

- Has many: Forum topics

---

### forum_topics

**Purpose:** Discussion threads within forums.

**Fields:**

- **id** (UUID, Primary Key)

- **forum_id** (UUID, Foreign Key, Required)

- **created_by** (UUID, Foreign Key, Required)

- **title** (String, Required)

- **content** (Text, Required)

- **is_pinned** (Boolean, Default: false)

- **is_locked** (Boolean, Default: false)

- **views_count** (Integer, Default: 0)

- **replies_count** (Integer, Default: 0)

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Forum, Creator (user)
- Has many: Forum replies

---

### forum_replies

**Purpose:** Responses to forum topics.

**Fields:**

- **id** (UUID, Primary Key)

- **topic_id** (UUID, Foreign Key, Required)

- **created_by** (UUID, Foreign Key, Required)

- **content** (Text, Required)

- **is_best_answer** (Boolean, Default: false)

  - Marked by instructor

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Topic, Creator (user)

---

## 23.3 LMS Workflows

### Assignment Workflow

**Creation (Teacher/Lecturer):**

1. Teacher creates assignment
2. Sets due date, marks, instructions
3. Optionally attaches resources
4. Publishes to class/course
5. Students notified (email/SMS/in-app)

**Submission (Student):**

1. Student views assignment details
2. Downloads attached resources (if any)
3. Completes work
4. Uploads file or enters text
5. Submits assignment
6. Receives confirmation

**Grading (Teacher):**

1. Teacher views submissions list
2. Downloads submitted files
3. Reviews work
4. Enters marks and feedback
5. Returns assignment to student
6. Student notified of grade

**Late Submission Handling:**

- System auto-calculates if submission is late
- Applies penalty percentage
- Records days late
- Flags for teacher review

---

### Quiz Workflow

**Creation:**

1. Teacher creates quiz
2. Adds questions (MCQ, True/False, Essay, etc.)
3. Sets time limit, attempts allowed
4. Sets availability window
5. Publishes quiz

**Taking Quiz (Student):**

1. Student starts quiz within availability window
2. Timer starts (if timed)
3. Student answers questions
4. Can save progress if allowed
5. Submits quiz or auto-submits at time limit
6. Immediate score for auto-graded questions

**Grading:**

- MCQ/True-False: Auto-graded instantly
- Essay/Short Answer: Manual grading by teacher
- Final score calculated
- Student can view results (if enabled)

---

### Discussion Forum Workflow

**Topic Creation:**

1. Student/Teacher creates topic
2. Posts question or discussion starter
3. Topic visible to class/course members

**Participation:**

1. Others reply to topic
2. Can reply to replies (threaded)
3. Teacher can pin important topics
4. Teacher can lock solved/off-topic discussions
5. Teacher can mark "best answer"

---

## 23.4 Course Content Organization

### Content Modules (Weeks/Topics)

**Structure:**

```
Course: Introduction to Biology
├── Module 1: Cell Structure
│   ├── Lecture Video: "Introduction to Cells"
│   ├── Reading: "Cell Biology Chapter 1.pdf"
│   ├── Assignment: "Cell Diagram Labeling"
│   └── Quiz: "Cell Structure Quiz"
├── Module 2: Photosynthesis
│   ├── Lecture Video: "How Plants Make Food"
│   ├── Interactive Simulation: Link to PhET
│   ├── Discussion: "Photosynthesis Questions"
│   └── Lab Report: "Chlorophyll Extraction"
```

**Implementation:**

- Use `order` fields in course_materials, assignments, quizzes
- Group by week/topic using tags or separate module table (optional)
- Sequential unlocking (Module 2 unlocked after Module 1 completion)

---

## 23.5 Video Conferencing Integration

### Live Class Sessions

**Supported Platforms:**

- Zoom (via Zoom API)
- Google Meet (via Google Calendar API)
- Microsoft Teams
- Jitsi (open-source, self-hosted)

**Features:**

**Scheduling:**

- Teacher schedules live session
- Sets date/time, duration
- System generates meeting link
- Students notified

**Attendance:**

- Track who joined live session
- Duration of attendance
- Late join tracking

**Recording:**

- Option to record sessions
- Store recordings in course materials
- Automatic access for absent students

**Integration Fields (in timetable or course_materials):**

- `meeting_link` (String)
- `meeting_platform` (Enum: 'zoom', 'google_meet', 'teams', 'jitsi')
- `meeting_password` (String, encrypted)
- `recording_url` (String, after session)

---

## 23.6 Learning Analytics

### Tracking Student Engagement

**Metrics Collected:**

**Content Engagement:**

- Materials viewed/downloaded
- Video watch time
- Completion rates

**Assignment Performance:**

- Submission rates (on-time vs. late)
- Average scores
- Improvement trends

**Quiz Performance:**

- Attempt patterns
- Time spent per quiz
- Question-level analytics

**Forum Participation:**

- Posts/replies count
- Quality of engagement

### Teacher Dashboard

**What Teachers See:**

- Class-wide statistics
- Individual student progress
- At-risk students (low engagement, missing assignments)
- Popular/helpful content
- Difficult quiz questions (low success rate)

### Student Dashboard

**What Students See:**

- Their progress in course
- Upcoming assignments/quizzes
- Grades breakdown
- Time spent learning
- Badges/achievements (optional gamification)

---

## 23.7 Offline Access for LMS

### Downloadable Content

**Mobile App Features:**

- Download course materials for offline viewing
- Download assignments for offline work
- Download quiz questions (with timer pause during offline)
- Background sync submissions when online

**Implementation:**

- Service worker caches course materials
- IndexedDB stores downloaded content
- Sync queue for assignment submissions
- Conflict resolution for offline edits

---

## 23.8 African Context for LMS

### Low-Bandwidth Optimizations

**Video Streaming:**

- Multiple quality options (144p, 240p, 360p, 720p)
- Download for offline rather than streaming
- Compress videos (H.265/HEVC codec)

**Content Delivery:**

- Progressive loading
- Lazy load images
- Text-first, media optional

**Mobile-First:**

- Mobile-optimized quizzes
- Touch-friendly interfaces
- Small file size limits (5MB max for uploads)

### Accessibility

**Feature Phones:**

- SMS notifications for new assignments
- USSD-based grade checking (optional)

**Limited Devices:**

- Printable PDFs of materials
- No mandatory video watching (text alternatives provided)

---

This completes the Learning Management System section. BrightPath now supports comprehensive online/hybrid learning across all institution types.

---

# 24. Alumni Management

_This section describes the system for managing relationships with graduated students (alumni)._

## 24.1 Alumni Overview

### Purpose

Alumni are valuable stakeholders for educational institutions:

**For Institutions:**

- Fundraising and donations
- Brand ambassadors
- Mentorship programs
- Guest speakers/lecturers
- Employment opportunities for current students
- Networking events

**For Alumni:**

- Stay connected with alma mater
- Networking with fellow graduates
- Career services
- Continuing education opportunities
- Access to facilities (library, events)

### Applicability

**K-12 Schools:**

- Track graduated students
- Alumni events (reunions)
- Fundraising for school improvements
- Mentorship for current students

**Universities:**

- Extensive alumni networks
- Alumni chapters (by region, industry)
- Career services for graduates
- Endowment fundraising
- Research collaborations
- Job placement assistance

**TVETs/Polytechnics:**

- Employment tracking (placement rates)
- Industry partnerships through alumni
- Skill upgrading programs
- Apprenticeship opportunities

---

## 24.2 Alumni Database Tables

### alumni_profiles

**Purpose:** Extended profile information for graduated students.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **student_id** (UUID, Foreign Key, Required)

  - Links to `students` table

- **student_program_id** (UUID, Foreign Key, Optional)

  - For tertiary graduates, links to `student_programs`

- **graduation_year** (Integer, Required)

  - Year graduated

- **degree_obtained** (String, Optional)

  - For tertiary: "BSc Computer Science", "Diploma in Nursing"

- **current_occupation** (String, Optional)

  - Current job title

- **current_employer** (String, Optional)

  - Company name

- **industry** (String, Optional)

  - Industry sector

- **current_city** (String, Optional)

- **current_country** (String, Required)

  - ISO code: "KE", "UG", "TZ"

- **email** (String, Optional)

  - Current email (may differ from student email)

- **phone** (String, Optional)

  - Current phone

- **linkedin_url** (String, Optional)

- **willing_to_mentor** (Boolean, Default: false)

- **willing_to_recruit** (Boolean, Default: false)

  - Can offer jobs/internships

- **willing_to_donate** (Boolean, Default: false)

- **privacy_level** (Enum, Default: 'network')

  - Values: 'public', 'network' (alumni only), 'private'

- **bio** (Text, Optional)

  - Short biography

- **achievements** (Text, Optional)

  - Notable accomplishments

- **created_at** (Timestamp, Required)
- **updated_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Student, Student Program (if tertiary)

**Unique Constraint:** (student_id) - One alumni profile per student

---

### alumni_contributions

**Purpose:** Track donations and contributions from alumni.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **alumni_profile_id** (UUID, Foreign Key, Required)

- **contribution_type** (Enum, Required)

  - Values: 'monetary', 'equipment', 'scholarship', 'mentorship', 'guest_lecture', 'other'

- **amount** (Decimal, Optional)

  - For monetary contributions

- **currency** (String, Optional)

- **description** (Text, Required)

  - What was contributed

- **contribution_date** (Date, Required)

- **purpose** (String, Optional)

  - "Library Books", "Scholarship Fund", "New Computer Lab"

- **is_recurring** (Boolean, Default: false)

- **frequency** (Enum, Optional)

  - Values: 'monthly', 'quarterly', 'annual'
  - If is_recurring = true

- **receipt_issued** (Boolean, Default: false)

- **receipt_number** (String, Optional)

- **tax_deductible** (Boolean, Default: false)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Alumni Profile

---

### alumni_events

**Purpose:** Alumni networking events, reunions, fundraisers.

**Fields:**

- **id** (UUID, Primary Key)

- **tenant_id** (UUID, Foreign Key, Required)

- **organization_id** (UUID, Foreign Key, Required)

- **event_name** (String, Required)

  - "Class of 2015 Reunion", "Annual Alumni Gala"

- **event_type** (Enum, Required)

  - Values: 'reunion', 'networking', 'fundraiser', 'workshop', 'lecture', 'sports', 'social'

- **description** (Text, Optional)

- **event_date** (Date, Required)

- **event_time** (Time, Optional)

- **venue** (String, Optional)

- **is_virtual** (Boolean, Default: false)

- **virtual_link** (String, Optional)

  - Zoom/Meet link

- **target_year** (Integer, Optional)

  - For class-specific reunions

- **target_program** (String, Optional)

  - For program-specific events

- **registration_required** (Boolean, Default: true)

- **registration_deadline** (Date, Optional)

- **max_attendees** (Integer, Optional)

- **registration_fee** (Decimal, Default: 0)

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Organization
- Has many: Event registrations

---

### alumni_event_registrations

**Purpose:** Track who's attending alumni events.

**Fields:**

- **id** (UUID, Primary Key)

- **event_id** (UUID, Foreign Key, Required)

- **alumni_profile_id** (UUID, Foreign Key, Required)

- **registration_date** (DateTime, Required)

- **attendance_status** (Enum, Default: 'registered')

  - Values: 'registered', 'attended', 'no_show', 'canceled'

- **guests_count** (Integer, Default: 0)

- **payment_status** (Enum, Default: 'pending')

  - Values: 'pending', 'paid', 'waived'

- **special_requirements** (Text, Optional)

  - Dietary, accessibility needs

- **created_at** (Timestamp, Required)

**Relationships:**

- Belongs to: Event, Alumni Profile

**Unique Constraint:** (event_id, alumni_profile_id)

---

## 24.3 Alumni Workflows

### Alumni Onboarding Workflow

**When Student Graduates:**

1. Student status changes to 'graduated' in `students` or `student_programs`
2. System automatically creates `alumni_profiles` record
3. Pre-fills data from student record
4. Email sent to graduate with alumni portal access
5. Graduate invited to update profile (career, contact info)

**Alumni Portal Registration:**

1. Graduate receives email with unique link
2. Sets password (if don't have user account)
3. Updates profile:
   - Current employment
   - Contact information
   - Mentorship/donation interest
4. Opts into alumni communications
5. Profile becomes searchable in alumni directory (based on privacy settings)

---

### Contribution Workflow

**Monetary Donation:**

1. Alumni accesses donation page
2. Selects donation amount and purpose
3. Pays via M-Pesa, card, or bank transfer
4. System records contribution in `alumni_contributions`
5. Receipt generated and emailed
6. Thank you email/SMS sent
7. Contribution tracked for reporting

**Non-Monetary Contribution:**

1. Alumni offers mentorship/guest lecture
2. Submits through alumni portal
3. Alumni office reviews and approves
4. Records contribution
5. Schedules event/session
6. Tracks completion

---

### Alumni Event Workflow

**Event Creation:**

1. Alumni coordinator creates event
2. Sets target audience (year, program, all)
3. Opens registration
4. System sends invitations via email/SMS
5. Alumni register online
6. Pay registration fee (if applicable)
7. Event coordinator monitors registrations

**Event Day:**

1. Check-in process (QR codes, manual)
2. Mark attendance
3. Collect feedback (post-event survey)
4. Share event photos/videos
5. Send thank you messages

---

## 24.4 Alumni Directory

### Searchable Alumni Network

**Directory Features:**

- Search by graduation year
- Search by program/degree
- Search by current location
- Search by industry/employer
- Filter by mentorship availability
- Filter by recruitment opportunities

**Privacy Controls:**

- Alumni choose visibility level
- Can hide contact information
- Can opt out of directory entirely
- Only alumni can access directory (not public)

---

## 24.5 Mentorship Programs

### Alumni-Student Mentorship

**Program Structure:**

1. Alumni opt into mentorship program
2. Alumni specify expertise areas
3. Current students request mentors
4. System matches based on:
   - Similar program/interests
   - Alumni availability
   - Industry alignment
5. Mentor-mentee relationship established
6. Periodic check-ins tracked

**Tracking:**

- Number of mentorship connections
- Meeting frequency
- Feedback from students
- Success stories

---

## 24.6 Career Services for Alumni

### Job Board (Optional Feature)

**For Alumni Recruiters:**

- Post job openings on alumni portal
- Target specific graduation years/programs
- Reach qualified candidates

**For Job-Seeking Alumni:**

- Browse jobs posted by alumni
- Apply through portal
- Network with hiring alumni

**Implementation:**

Simple job board with:

- Job title, company, description
- Application link
- Posted by alumni

---

## 24.7 Alumni Communication

### Communication Channels

**Email Newsletters:**

- Monthly/quarterly alumni newsletter
- Institutional updates
- Alumni achievements
- Upcoming events

**SMS Notifications:**

- Event reminders
- Urgent announcements
- Fundraising campaigns

**Alumni Portal:**

- News and updates section
- Discussion forums
- Photo galleries

**Social Media:**

- Official alumni Facebook group
- LinkedIn alumni network
- WhatsApp groups (by year/program)

---

## 24.8 Alumni Analytics & Reporting

### Key Metrics

**Engagement:**

- Active alumni portal users
- Event attendance rates
- Directory profile completion

**Contributions:**

- Total donations by year
- Average contribution amount
- Recurring donors count

**Career Success:**

- Employment rate (within 6 months of graduation)
- Average salary (if collected)
- Industries represented
- Notable achievements

**Geographic Distribution:**

- Alumni locations (map visualization)
- Alumni chapters by region

---

## 24.9 African Context for Alumni

### Mobile-First Alumni Portal

- Responsive design for mobile access
- M-Pesa for donations
- SMS event reminders
- WhatsApp group integration

### Diaspora Alumni

- Track alumni abroad
- International chapters
- Virtual events for global attendance
- International wire transfers for donations

### Employment Tracking

- Critical for TVETs (placement rate = success metric)
- NITA/regulatory reporting requirements
- Helps market institution to prospective students

---

This concludes the Alumni Management section. BrightPath now supports comprehensive post-graduation engagement across all institution types.

---

# 25. Student Conduct & Disciplinary Management

## 25.1 Overview

**Purpose:** Maintain discipline through clear code of conduct, fair processes, progressive discipline, and restorative justice.

## 25.2 Database Tables

### disciplinary_incidents

**Fields:** id, tenant_id, organization_id, student_id, incident_date, reported_by, incident_type (minor/major/serious/criminal), violation_category (academic_dishonesty, violence, theft, substance_abuse, bullying, vandalism, etc.), description, location, witnesses (JSON), evidence (JSON), status (reported, investigating, hearing_scheduled, resolved, closed)

### disciplinary_hearings

**Fields:** id, incident_id, hearing_date, panel_members (JSON), student_present, parent_present, student_statement, panel_findings, decision (dismissed, warning, suspension, expulsion, probation)

### disciplinary_sanctions

**Fields:** id, incident_id, hearing_id, sanction_type (verbal_warning, detention, suspension, expulsion, community_service, counseling, fine), duration_days, start_date, end_date, conditions, status (active, served, appealed)

## 25.3 Process

**Step 1:** Incident reported → Evidence gathered
**Step 2:** Investigation → Determine severity  
**Step 3:** Parent notification
**Step 4:** Disciplinary hearing (for major/serious incidents) → Panel reviews → Decision made
**Step 5:** Sanction imposed → Documented → Notified
**Step 6:** Appeal process (7-day window)

## 25.4 Violations & Sanctions

**Progressive Discipline:**

1. First offense: Warning
2. Second: Detention/community service
3. Third: Short suspension (1-3 days)
4. Fourth: Long suspension or expulsion

**Examples:**

- Fighting → 3-5 day suspension + counseling
- Cheating → Zero on assignment + academic probation
- Drug possession → Expulsion + police involved

## 25.5 African Context

- No corporal punishment (illegal in many countries)
- Restorative justice approaches (mediation, community service)
- Cultural considerations (respect for elders, community involvement)

---

# 26. Asset & Inventory Management

## 26.1 Overview

**Purpose:** Track buildings, furniture, IT equipment, lab equipment, sports equipment, vehicles, kitchen equipment.

## 26.2 Database Tables

### asset_categories

**Fields:** id, tenant_id, organization_id, category_name (IT Equipment, Furniture, Sports, Lab), depreciation_rate, expected_lifespan_years

### assets

**Fields:** id, tenant_id, organization_id, asset_category_id, asset_name, asset_code (unique barcode), description, serial_number, manufacturer, model, purchase_date, purchase_price, supplier, warranty_expiry, current_value (after depreciation), location, assigned_to (staff FK), condition (new, good, fair, poor, damaged, disposed), status (in_use, in_storage, under_repair, disposed, missing), barcode, photo_url

### asset_maintenance

**Fields:** id, asset_id, maintenance_date, maintenance_type (routine, repair, upgrade), description, cost, performed_by, next_maintenance_due

### asset_transfers

**Fields:** id, asset_id, from_location, to_location, from_user, to_user, transfer_date, reason, approved_by

### inventory_items

**Purpose:** Consumable inventory (not fixed assets)
**Fields:** id, tenant_id, organization_id, item_name (A4 Paper, Markers, Reagents), item_code, category (stationery, cleaning, lab_supplies, kitchen, medical), unit_of_measure (pieces, reams, boxes, liters, kg), current_stock, reorder_level, unit_cost, supplier

## 26.3 Workflows

**Asset Acquisition:** Request → Procurement approves → Purchase → Received → Entered in system → Barcode affixed → Assigned

**Asset Assignment:** Staff requests → Admin approves → Assigned to user → User signs acknowledgment → Tracked

**Maintenance:** Fault reported → Request created → Technician assigned → Repaired → Recorded → Returned to service

**Disposal:** End of life → Disposal request → Approval → Removed from inventory → Method documented (sold, donated, scrapped)

**Stock Replenishment:** Item reaches reorder level → Auto-notification → Purchase order → Stock received → Inventory updated

## 26.4 Reports

- Asset register (complete list)
- Depreciation report (accounting)
- Assets by location/department/user
- Maintenance history & schedules
- Missing/damaged assets
- Inventory stock levels & movements

## 26.5 African Context

**Challenges:** Theft prevention, maintenance delays, harsh climate depreciation
**Solutions:** Barcode/RFID tracking, regular audits, security protocols, preventive maintenance

---

This completes the comprehensive technical blueprint for BrightPath/SchoolHub Africa covering ALL African learning institutions from kindergarten through postgraduate programs, with comprehensive operational management including disciplinary and asset tracking.

---

This concludes the comprehensive technical blueprint for BrightPath/SchoolHub Africa covering ALL African learning institutions from kindergarten through postgraduate programs, including K-12 schools, universities, TVETs, polytechnics, and colleges. The platform provides unified infrastructure with institution-specific features activated based on organization type, including comprehensive online learning (LMS) and post-graduation alumni management.

---

4. [Authentication & Authorization (RBAC)](#4-authentication--authorization-rbac)
5. [Complete Department Coverage](#5-complete-department-coverage)
6. [Academic Operations](#6-academic-operations)
7. [Student Lifecycle Management](#7-student-lifecycle-management)
8. [Staff & HR Management](#8-staff--hr-management)
9. [Finance & Payments](#9-finance--payments)
10. [Communication System](#10-communication-system)
11. [Offline-First Architecture](#11-offline-first-architecture)
12. [African Context Features](#12-african-context-features)
13. [UI/UX Specifications](#13-uiux-specifications)
14. [API Patterns & Endpoints](#14-api-patterns--endpoints)
15. [Security & Compliance](#15-security--compliance)
16. [Integration Points](#16-integration-points)
17. [Research & Competency Workflows](#22-research--competency-workflows)
18. [Learning Management System (LMS)](#23-learning-management-system-lms)
19. [Alumni Management](#24-alumni-management)
20. [Student Conduct & Disciplinary Management](#25-student-conduct--disciplinary-management)
21. [Asset & Inventory Management](#26-asset--inventory-management)

---
