/**
 * FIRST_SCHOOL_PORTAL_V1 list A route ownership (presentation only; the backend
 * authorizes every call). The role that holds a list A operation in
 * backend first-school-role.catalogue.ts must be offered the portal screen that
 * drives it, and the grant must stay an exact root, never a broader prefix.
 */
import { describe, expect, it } from 'vitest';
import { capabilityOwnersForRoute } from './capability-route-policy';

const owns = (role: string, path: string) => capabilityOwnersForRoute(path).includes(role);

describe('list A route ownership', () => {
  it('BP-ASSESSMENT-DEFINE-001: the school administrator is offered the definition screen', () => {
    expect(owns('admin', '/academic/assessment-definitions')).toBe(true);
    // Existing holders keep it.
    expect(owns('teacher', '/academic/assessment-definitions')).toBe(true);
    expect(owns('hod', '/academic/assessment-definitions')).toBe(true);
    // Not widened to the whole /academic tree.
    expect(owns('admin', '/academic')).toBe(false);
  });

  it('BP-ASSESSMENT-POLICY-001: the school administrator is offered the grading policy screen; no teaching label is', () => {
    expect(owns('admin', '/academic/assessment-policies')).toBe(true);
    // Publishing the school's grading rule is not a teacher, parent or finance duty.
    expect(owns('teacher', '/academic/assessment-policies')).toBe(false);
    expect(owns('parent', '/academic/assessment-policies')).toBe(false);
    expect(owns('finance', '/academic/assessment-policies')).toBe(false);
    // Exact root: the policy screen is not a prefix over the definition screen.
    expect(owns('teacher', '/academic/assessment-definitions')).toBe(true);
    expect(owns('parent', '/academic/assessment-definitions')).toBe(false);
  });

  it('BP-GRADE-DRAFT-001 / BP-GRADE-SUBMIT-001: the teacher is offered the versioned draft/submit screen only', () => {
    expect(owns('teacher', '/grades/class-entry')).toBe(true);
    expect(owns('teacher', '/grades/manager')).toBe(false);
    expect(owns('teacher', '/grades/assessment/x')).toBe(false);
    expect(owns('teacher', '/grades')).toBe(false);
    expect(owns('parent', '/grades/class-entry')).toBe(false);
    expect(owns('student', '/grades/class-entry')).toBe(false);
  });

  it('BP-REPORT-VIEW-001: the school administrator is offered the projection view, not the principal report hub', () => {
    expect(owns('admin', '/principal/reports/projections/attendance_daily')).toBe(true);
    expect(owns('admin', '/principal/reports')).toBe(false);
    expect(owns('admin', '/principal/dashboard')).toBe(false);
    expect(owns('teacher', '/principal/reports/projections/attendance_daily')).toBe(false);
  });

  // Seed: PREPARER holds the `finance` label (finance_preparer grant), APPROVER
  // the `bursar` label (finance_approver grant), synthetic-seed.sql step 9.
  const SETTLEMENT = '/finance/collection/settlements/5e1f00ff-0000-4000-8000-000000000001';

  it('list A finance: the finance preparer is offered every screen of the operations it holds', () => {
    // BP-FEE-POLICY-DRAFT-001, BP-INVOICE-ISSUE-001, BP-PAYMENT-ALLOCATE-001, BP-PAYMENT-REVERSAL-001.
    expect(owns('finance', '/finance/collection/fee-drafts')).toBe(true);
    expect(owns('finance', '/finance/collection/issue')).toBe(true);
    expect(owns('finance', SETTLEMENT)).toBe(true);
    expect(owns('finance', '/finance/collection/reversals')).toBe(true);
    // BP-FIN-MANUAL-SETTLEMENT-001 and BP-FIN-CORRECTION-001 (feature 18).
    expect(owns('finance', '/finance/adjustments/settlements/new')).toBe(true);
    expect(owns('finance', '/finance/adjustments/corrections')).toBe(true);
    // Exact screens: not the /finance/collection tree, not a provider screen, not a sibling.
    expect(owns('finance', '/finance/collection')).toBe(false);
    expect(owns('finance', '/finance/collection/provider-operations')).toBe(false);
    expect(owns('finance', '/finance/collection/settlements')).toBe(false);
    expect(owns('finance', `${SETTLEMENT}/x`)).toBe(false);
  });

  it('list A finance: the finance approver is offered the publish, reversal-decision and correction-approval screens only', () => {
    expect(owns('bursar', '/finance/collection/fee-drafts')).toBe(true);
    expect(owns('bursar', '/finance/collection/reversals')).toBe(true);
    expect(owns('bursar', '/finance/adjustments/corrections/approvals')).toBe(true);
    // The approver neither prepares nor records (LB-06-F04/F06, LB-07).
    expect(owns('bursar', '/finance/adjustments/corrections')).toBe(false);
    expect(owns('bursar', '/finance/adjustments/settlements/new')).toBe(false);
    expect(owns('bursar', '/finance/collection/issue')).toBe(false);
    expect(owns('bursar', SETTLEMENT)).toBe(false);
    expect(owns('bursar', '/finance/collection')).toBe(false);
    // No other label gains the finance screens.
    expect(owns('teacher', '/finance/collection/fee-drafts')).toBe(false);
    expect(owns('parent', '/finance/collection/reversals')).toBe(false);
  });

  it('BP-FEE-ITEM-001: only the finance preparer is offered the fee item screen', () => {
    expect(owns('finance', '/finance/collection/fee-items')).toBe(true);
    // finance_approver does not hold BP-FEE-ITEM-001; no other label gains it.
    expect(owns('bursar', '/finance/collection/fee-items')).toBe(false);
    expect(owns('teacher', '/finance/collection/fee-items')).toBe(false);
    expect(owns('parent', '/finance/collection/fee-items')).toBe(false);
    // Still not the /finance/collection tree.
    expect(owns('finance', '/finance/collection')).toBe(false);
  });

  it('BP-FIN-VIEW-001: the finance preparer and the finance approver are offered the settlement report only', () => {
    expect(owns('finance', '/finance/adjustments/reports')).toBe(true);
    expect(owns('bursar', '/finance/adjustments/reports')).toBe(true);
    // The approver gains the report, not the prepare/record screens or the export.
    expect(owns('bursar', '/finance/adjustments/corrections')).toBe(false);
    expect(owns('bursar', '/finance/adjustments/settlements/new')).toBe(false);
    expect(owns('bursar', '/finance/adjustments/exports')).toBe(false);
    expect(owns('bursar', '/finance/adjustments')).toBe(false);
    expect(owns('teacher', '/finance/adjustments/reports')).toBe(false);
    expect(owns('parent', '/finance/adjustments/reports')).toBe(false);
  });

  it('BP-INVITATION-ISSUE-001 / BP-INVITATION-REVOKE-001: the school administrator is offered the invite staff screen only', () => {
    expect(owns('admin', '/identity/invitations')).toBe(true);
    expect(owns('school_admin', '/identity/invitations')).toBe(true);
    expect(owns('school_administrator', '/identity/invitations')).toBe(true);
    // Exact screen: not the self-scoped identity pages, not the /identity tree.
    expect(owns('school_administrator', '/identity')).toBe(false);
    expect(owns('school_administrator', '/identity/account')).toBe(false);
    // No role that does not hold the operation is offered it.
    expect(owns('teacher', '/identity/invitations')).toBe(false);
    expect(owns('finance', '/identity/invitations')).toBe(false);
    expect(owns('bursar', '/identity/invitations')).toBe(false);
    expect(owns('parent', '/identity/invitations')).toBe(false);
  });

  it('BP-LEARNER-ONBOARD-001: the school administrator is offered the single-learner onboarding screen only', () => {
    expect(owns('admin', '/students/onboard')).toBe(true);
    expect(owns('school_administrator', '/students/onboard')).toBe(true);
    // The canonical role gains the one screen, not the student list or the roster batch.
    expect(owns('school_administrator', '/students')).toBe(false);
    expect(owns('school_administrator', '/students/roster-batch')).toBe(false);
    expect(owns('finance', '/students/onboard')).toBe(false);
    expect(owns('bursar', '/students/onboard')).toBe(false);
    expect(owns('parent', '/students/onboard')).toBe(false);
    expect(owns('student', '/students/onboard')).toBe(false);
  });

  // Seed: the synthetic operator holds the `platform_admin` label
  // (synthetic-seed.sql bp_accounts row 1) and seed.sh bootstraps its PLATFORM grant.
  const TENANT = '5e1f0001-0000-4000-8000-000000000001';

  it('list A platform operator: the operator is offered the provisioning, restriction, activation and signal screens', () => {
    // BP-TENANT-PROVISION-001, BP-TENANT-RESTRICT-001, BP-SAAS-ACTIVATE-001, BP-OPS-SIGNAL-001.
    expect(owns('platform_admin', '/platform-admin/tenants/provisioning')).toBe(true);
    expect(owns('platform_admin', `/platform-admin/tenants/${TENANT}/restriction`)).toBe(true);
    expect(owns('platform_admin', `/platform-admin/tenants/${TENANT}/lifecycle`)).toBe(true);
    expect(owns('platform_admin', '/platform-admin/signals')).toBe(true);
    // No school role gains a control-plane screen.
    for (const role of ['admin', 'teacher', 'finance', 'bursar', 'parent', 'student']) {
      expect(owns(role, '/platform-admin/tenants/provisioning')).toBe(false);
      expect(owns(role, `/platform-admin/tenants/${TENANT}/restriction`)).toBe(false);
      expect(owns(role, `/platform-admin/tenants/${TENANT}/lifecycle`)).toBe(false);
      expect(owns(role, '/platform-admin/signals')).toBe(false);
    }
  });

  it('list A academic setup: the school administrator is offered the calendar, level, subject, cohort and assignment screens', () => {
    // BP-ACADEMIC-CALENDAR-001, BP-ACADEMIC-COHORT-001, BP-ACADEMIC-ASSIGNMENT-001: exact roots.
    expect(owns('admin', '/academic/calendar-versions')).toBe(true);
    expect(owns('admin', '/academic/cohort-versions')).toBe(true);
    expect(owns('admin', '/academic/staff-assignments')).toBe(true);
    // BP-ACADEMIC-LEVEL-001 and BP-ACADEMIC-SUBJECT-001 (feature 24 screens under '/settings').
    expect(owns('admin', '/settings/locale-policy/level-structures')).toBe(true);
    expect(owns('admin', '/settings/locale-policy/subjects')).toBe(true);
    // Not widened to the whole /academic tree or to a sibling root.
    expect(owns('admin', '/academic')).toBe(false);
    expect(owns('admin', '/academic/cohorts')).toBe(false);
    expect(owns('admin', '/academic/assignments')).toBe(false);
    // The teacher, finance and family labels gain none of the setup screens.
    for (const role of ['teacher', 'finance', 'bursar', 'parent', 'student']) {
      expect(owns(role, '/academic/calendar-versions')).toBe(false);
      expect(owns(role, '/academic/cohort-versions')).toBe(false);
      expect(owns(role, '/academic/staff-assignments')).toBe(false);
    }
  });
});
