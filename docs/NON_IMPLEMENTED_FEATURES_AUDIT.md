# Non-Implemented Features Audit

**Date:** October 23, 2025  
**Status:** Comprehensive investigation of incomplete/placeholder features

---

## Critical Issues (User-Facing Broken Features)

### 1. **DataTools Page** (`src/pages/admin/DataTools.tsx`)
**Status:** 🔴 Completely non-functional

**Issues:**
- ❌ All 4 CSV template download buttons (Students, Staff, Classes, Fees) don't work
- ❌ Bulk import drop zone is just visual - no file handling
- ❌ "Select File" button does nothing
- ❌ Recent imports table shows hardcoded fake data
- ❌ "View Details" button on imports doesn't work
- ❌ Data health checks show hardcoded "0 records" - no actual queries

**Impact:** HIGH - Users cannot download templates or perform bulk imports from this page

---

### 2. **Enrollment Page** (`src/pages/admin/Enrollment.tsx`)
**Status:** 🔴 All buttons non-functional

**Issues:**
- ❌ "Add Student" button does nothing
- ❌ "Import CSV" button (students) does nothing
- ❌ "Add Staff" button does nothing
- ❌ "Import CSV" button (staff) does nothing
- ℹ️ Navigation to actual directories not linked

**Impact:** HIGH - Primary enrollment page is completely broken

---

### 3. **Reports Page** (`src/pages/Reports.tsx`)
**Status:** 🟡 Partially functional

**Issues:**
- ✅ Student report generation works
- ❌ Class reports: "Class reports coming soon" placeholder
- ❌ Financial reports: "Financial reports coming soon" placeholder
- ❌ Attendance reports: "Attendance reports coming soon" placeholder
- ⚠️ Student/term selects show hardcoded data (not real DB data)

**Impact:** MEDIUM - Only 1 of 5 report types works

---

### 4. **UsersRoles Page** (`src/pages/admin/UsersRoles.tsx`)
**Status:** 🟡 View works, actions don't

**Issues:**
- ✅ User list loads from database correctly
- ✅ Search works
- ❌ "Send Invitation" button does nothing (form not connected)
- ❌ "Edit" button on each user row does nothing
- ℹ️ No role editing capability

**Impact:** MEDIUM - Can view but not manage users

---

### 5. **Library Page** (`src/pages/Library.tsx`)
**Status:** 🟡 Catalog works, rest is placeholder

**Issues:**
- ✅ Books catalog tab works
- ❌ Issues tab: "Book issues management coming soon"
- ❌ Overdue tab: "Overdue books tracking coming soon"
- ❌ Statistics tab: "Library statistics coming soon"

**Impact:** LOW-MEDIUM - Core catalog works, tracking features missing

---

### 6. **Owner Dashboard** (`src/pages/owner/OwnerDashboard.tsx`)
**Status:** 🟡 Stats work, activity feed placeholder

**Issues:**
- ✅ Schools grid loads correctly
- ✅ Transfer requests work
- ❌ Recent activity section: "Activity feed coming soon"

**Impact:** LOW - Core functionality works

---

### 7. **Assessment Detail Page** (`src/pages/grades/AssessmentDetail.tsx`)
**Status:** 🟡 Grade entry works, statistics placeholder

**Issues:**
- ✅ Grade entry and submission works
- ❌ Statistics card shows "Coming soon" for:
  - Average Score calculation
  - Pass Rate calculation

**Impact:** LOW - Core grading works, analytics missing

---

## Secondary Issues (Missing Implementations)

### 8. **ImportWizard Component** (`src/components/import/ImportWizard.tsx`)
**Issues:**
- ⚠️ Download errors function creates data but doesn't actually download (line 256-273)
- ⚠️ Comment says "Download would require writeFile from xlsx" but xlsx is already imported
- ⚠️ Preview limited to 50 rows (acceptable but should show warning)

**Impact:** LOW - Works but errors-only CSV download is broken

---

### 9. **Platform Tenant Management** (`src/pages/platform/TenantDirectory.tsx`)
**Issues:**
- ❌ Subscription management dialog shows "coming soon" message
- ℹ️ Cannot change tenant plans from UI

**Impact:** LOW - Platform admin feature, not school-facing

---

### 10. **Social Auth Placeholders** (`src/pages/SchoolAdminSignup.tsx`)
**Issues:**
- ⚠️ Instagram login button shows "Coming Soon" toast
- ℹ️ Only Google OAuth implemented

**Impact:** VERY LOW - Not critical for MVP

---

## Data Integrity Issues

### 11. **Hardcoded Placeholder Data**
**Locations:**
- `src/pages/Reports.tsx` - Student/term selects have hardcoded options
- `src/pages/admin/DataTools.tsx` - Recent imports are fake data
- Various analytics components may have demo data

**Impact:** MEDIUM - Users see fake data mixed with real data

---

## Summary Statistics

- **Total Pages Audited:** 15+
- **Critical Issues (🔴):** 2
- **Partial Issues (🟡):** 5
- **Minor Issues:** 4

**Estimated Fix Time:**
- Critical (DataTools, Enrollment): 4-6 hours
- Reports placeholders: 6-8 hours
- UsersRoles actions: 2-3 hours
- Library tracking: 3-4 hours
- Minor fixes: 1-2 hours

**Total:** ~16-23 hours of development

---

## Priority Fix Order

### Phase 1 (Critical - Do First)
1. ✅ DataTools - All template downloads and import wizard integration
2. ✅ Enrollment - Connect all buttons to actual dialogs/wizards
3. ✅ UsersRoles - Connect invitation form and edit functionality

### Phase 2 (High Value)
4. Reports - Implement class, financial, attendance reports
5. Connect real data to all selects (remove hardcoded placeholders)
6. Fix ImportWizard errors-only CSV download

### Phase 3 (Nice to Have)
7. Library tracking features (issues, overdue, statistics)
8. Assessment statistics calculations
9. Owner dashboard activity feed
10. Platform subscription management UI

---

## Next Steps

Starting with **Phase 1, Item 1: DataTools Page**
Will implement all template downloads, proper import wizard integration, actual import history from DB, and data health checks.
