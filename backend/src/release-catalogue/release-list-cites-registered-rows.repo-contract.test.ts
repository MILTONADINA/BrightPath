/**
 * INV-AUTHZ-566: the release list and the release catalogue cite registered
 * release rows. No admission step reads the requirement register, so the
 * hand-written list and the catalogue are held to it here. The register and the
 * release profile are read, never written.
 */
import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { releaseRequirementOf } from '../auth/role-grants/school-capability-holding.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  assertRequirementAdmitted,
  type IdentityRequirementId,
} from '../identity/identity-requirement-gate';
import { resolveStagingReleaseAdmission } from '../release-authority/staging-boot-policy.loader';
import {
  reachableIds,
  releaseLists,
} from './release-catalogue-excluded-family.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Operations whose requirement has no register row yet (supervisor ruling on
 * question 13, 2026-12-23). `ledger` is the blocks-main row: this list MUST be
 * empty before main. The owner registers the rows; no one else does. A row
 * leaves this list in the change that registers its requirement.
 */
const PENDING_REGISTRATION = [
  // J145/J146: protected access is not admitted pending registration.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'lms.access.list',
    requirement: 'BP-LMS-ACCESS-DECISIONS-001',
    binding: 'GET /api/v1/lms/access/:family',
    ledger: 'J145/J146',
  },
  {
    operation: 'lms.access.draft',
    requirement: 'BP-LMS-ACCESS-DECISIONS-001',
    binding: 'POST /api/v1/lms/access/:family/drafts',
    ledger: 'J145/J146',
  },
  {
    operation: 'lms.access.publish',
    requirement: 'BP-LMS-ACCESS-DECISIONS-001',
    binding: 'POST /api/v1/lms/access/:family/publication',
    ledger: 'J145/J146',
  },
  // PENDING REGISTRATION: the feature catalogue (feature 36 J111). Ledger
  // BM-346. Reason: no registered row names these operations; on no release list.
  {
    operation: 'platform.feature_catalogue.list',
    requirement: 'platform.feature_catalogue.list',
    binding: 'GET /api/v1/platform/feature-catalogue',
    ledger: 'BM-346',
  },
  {
    operation: 'platform.feature_catalogue.draft',
    requirement: 'platform.feature_catalogue.draft',
    binding: 'POST /api/v1/platform/feature-catalogue',
    ledger: 'BM-346',
  },
  {
    operation: 'platform.feature_catalogue.publish',
    requirement: 'platform.feature_catalogue.publish',
    binding: 'POST /api/v1/platform/feature-catalogue/:id/publications',
    ledger: 'BM-346',
  },
  // Feature 67 FR-013 and feature 69 FR-002.a governed LMS records. No
  // registered row names these operations; each is on no release list.
  ...(
    [
      ['lms.discussion.hold.draft', 'POST', 'discussion-holds/drafts'],
      [
        'lms.discussion.retention_plan.draft',
        'POST',
        'discussion-retention/drafts',
      ],
      ['lms.offline.quiz.proof.draft', 'POST', 'offline-quiz-proofs/drafts'],
      [
        'lms.governed.record.publish',
        'POST',
        ':family/drafts/:draftId/publication',
      ],
      ['lms.governed.record.list', 'GET', ':family/records'],
      ['lms.governed.record.post_options', 'GET', ':family/contributions'],
    ] as const
  ).map(([operation, method, path]) => ({
    operation,
    requirement: operation,
    binding: `${method} /api/v1/lms/governed/${path}`,
    ledger: 'BM-242',
  })),
  // J109/J110 have no registered procurement row; BM-242, pending review
  // No receipt for the completion yet. Earlier check: verifier-procurement-87db51c28f.json.
  // Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'finance.supplier.list',
    requirement: 'BP-PROCUREMENT-SUPPLIER-001',
    binding: 'GET /api/v1/finance/suppliers',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.supplier.change',
    requirement: 'BP-PROCUREMENT-SUPPLIER-001',
    binding: 'POST /api/v1/finance/suppliers',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.purchase_currency.change',
    requirement: 'BP-PROCUREMENT-CURRENCY-001',
    binding: 'POST /api/v1/finance/purchases/currencies',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.purchase.list',
    requirement: 'BP-PROCUREMENT-REQUEST-001',
    binding: 'GET /api/v1/finance/purchases',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.purchase.submit',
    requirement: 'BP-PROCUREMENT-REQUEST-001',
    binding: 'POST /api/v1/finance/purchases',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.purchase.decide',
    requirement: 'BP-PROCUREMENT-REQUEST-001',
    binding: 'POST /api/v1/finance/purchases/decisions',
    ledger: 'BM-242',
  },
  // J158/J159 BM-242 pending: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'tertiary.registration_rules.history',
    requirement: 'tertiary.registration_rules.history',
    binding: 'GET /api/v1/tertiary/registration-rules/:family',
    ledger: 'BM-242',
  },
  {
    operation: 'tertiary.registration_rules.record',
    requirement: 'tertiary.registration_rules.record',
    binding: 'POST /api/v1/tertiary/registration-rules/:family',
    ledger: 'BM-242',
  },
  // J143/J144/J190 BM-242: school review has no registered requirement; disabled.
  // Review: merge-receipts/verifier-codex-old-governance-a9a6d453e8.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'lms.governance.record.sources',
    requirement: 'lms.governance.record.sources',
    binding: 'GET /api/v1/lms/governance/:family/sources',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.history',
    requirement: 'lms.governance.record.history',
    binding: 'GET /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'lms.governance.record.publish',
    requirement: 'lms.governance.record.publish',
    binding: 'POST /api/v1/lms/governance/:family/versions',
    ledger: 'BM-242',
  },
  // J203 BM-371: a school's retention rule and keeping a report. No registered
  // row names these operations; each is on no release list.
  // Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'sync.retained_report.create',
    requirement: 'BP-RETAINED-REPORT-CREATE-001',
    binding: 'POST /api/v1/sync/retained-reports',
    ledger: 'BM-371',
  },
  ...['state', 'draft', 'publish', 'terminate'].map((act) => ({
    operation: `sync.retention_rule.${act}`,
    requirement: `BP-RETENTION-RULE-${act.toUpperCase()}-001`,
    binding:
      act === 'state'
        ? 'GET /api/v1/sync/retention-rules'
        : `POST /api/v1/sync/retention-rules/${act}`,
    ledger: 'BM-371',
  })),
  // BM-242: no registered ids cover school grant structure management.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.structure.faculties',
    requirement: 'BP-STRUCTURE-FACULTIES-001',
    binding: 'GET /api/v1/university/structure/faculties',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.departments',
    requirement: 'BP-STRUCTURE-DEPARTMENTS-001',
    binding: 'GET /api/v1/university/structure/departments',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.manage',
    requirement: 'BP-STRUCTURE-FACULTYCREATE-001',
    binding: 'POST /api/v1/university/faculties',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.faculty_rename',
    requirement: 'BP-STRUCTURE-FACULTYRENAME-001',
    binding: 'PATCH /api/v1/university/faculties/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.department_create',
    requirement: 'BP-STRUCTURE-DEPTCREATE-001',
    binding: 'POST /api/v1/university/departments',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.department_rename',
    requirement: 'BP-STRUCTURE-DEPTRENAME-001',
    binding: 'PATCH /api/v1/university/departments/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.structure.department_end',
    requirement: 'BP-STRUCTURE-DEPTEND-001',
    binding: 'DELETE /api/v1/university/departments/:id',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the university course writer (feature 88 FR-025,
  // J103). Ledger BM-242. Reason: no registered id covers a course written by
  // a named person, and a list-A id would grow a release list. Verifier report
  // to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1231-j103-university-courses-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.course.list',
    requirement: 'BP-UNIVERSITY-COURSE-LIST-001',
    binding: 'GET /api/v1/university/course-catalogue/courses',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.draft_list',
    requirement: 'BP-UNIVERSITY-COURSE-DRAFTLIST-001',
    binding: 'GET /api/v1/university/course-catalogue/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.department_list',
    requirement: 'BP-UNIVERSITY-COURSE-DEPARTMENT-001',
    binding: 'GET /api/v1/university/course-catalogue/departments',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.draft',
    requirement: 'BP-UNIVERSITY-COURSE-DRAFT-001',
    binding: 'POST /api/v1/university/course-catalogue/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.draft_edit',
    requirement: 'BP-UNIVERSITY-COURSE-EDIT-001',
    binding: 'PUT /api/v1/university/course-catalogue/drafts/:draftId',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.draft_discard',
    requirement: 'BP-UNIVERSITY-COURSE-DISCARD-001',
    binding: 'POST /api/v1/university/course-catalogue/drafts/:draftId/discard',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.publish',
    requirement: 'BP-UNIVERSITY-COURSE-PUBLISH-001',
    binding: 'POST /api/v1/university/course-catalogue/drafts/:draftId/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'university.course.retire',
    requirement: 'BP-UNIVERSITY-COURSE-RETIRE-001',
    binding:
      'POST /api/v1/university/course-catalogue/courses/:courseId/retire',
    ledger: 'BM-242',
  },
  // BM-348: distinct pending requirements keep these school duties off list A.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'tertiary.enrolment.offers',
    requirement: 'BP-TERTIARY-ENROLMENT-OFFERS-001',
    binding: 'GET /api/v1/tertiary/enrolments/offers',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.enrolment.list',
    requirement: 'BP-TERTIARY-ENROLMENT-LIST-001',
    binding: 'GET /api/v1/tertiary/enrolments',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.enrolment.create',
    requirement: 'BP-TERTIARY-ENROLMENT-CREATE-001',
    binding: 'POST /api/v1/tertiary/enrolments',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.enrolment.allocate',
    requirement: 'BP-TERTIARY-ENROLMENT-ALLOCATE-001',
    binding: 'POST /api/v1/tertiary/enrolments/:id/admission-identifier',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.academic_period.draft',
    requirement: 'BP-TERTIARY-ACADEMIC-PERIOD-DRAFT-001',
    binding: 'POST /api/v1/tertiary/academic-periods/drafts',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.academic_period.drafts',
    requirement: 'BP-TERTIARY-ACADEMIC-PERIOD-DRAFTS-001',
    binding: 'GET /api/v1/tertiary/academic-periods/drafts',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.academic_period.publish',
    requirement: 'BP-TERTIARY-ACADEMIC-PERIOD-PUBLISH-001',
    binding: 'POST /api/v1/tertiary/academic-periods/versions',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.academic_period.versions',
    requirement: 'BP-TERTIARY-ACADEMIC-PERIOD-VERSIONS-001',
    binding: 'GET /api/v1/tertiary/academic-periods/:periodKey/versions',
    ledger: 'BM-348',
  },
  {
    operation: 'tertiary.academic_period.effective',
    requirement: 'BP-TERTIARY-ACADEMIC-PERIOD-EFFECTIVE-001',
    binding: 'GET /api/v1/tertiary/academic-periods/:periodKey/effective',
    ledger: 'BM-348',
  },
  // J081 BM-242: no registered subject option operations. Do not extend a release list.
  // Review:
  // supervisor ruling 2026-12-23, owner confirms before main
  ...[
    'list',
    'draft',
    'publish',
    'select',
    'confirm',
    'withdraw',
    'mine',
    'propose',
  ].map((act) => ({
    operation: `academic.options.${act}`,
    requirement: `BP-SUBJECT-OPTIONS-${act.toUpperCase()}-001`,
    binding: `${act === 'list' || act === 'mine' ? 'GET' : 'POST'} /api/v1/subject-options${act === 'list' ? '' : `/${act}`}`,
    ledger: 'BM-242',
  })),
  // PENDING REGISTRATION: guard rounds with a school and the issue pickers
  // (feature 33, b0101). No register row names them; on no release list.
  // Review file: no accepted review on file,
  // supervisor ruling 2026-12-23, owner confirms before main
  ...(
    [
      ['school.read', 'GET', 'guard-rounds/schools', 'GUARD-ROUND'],
      [
        'school.record',
        'POST',
        'guard-rounds/schools/:schoolId',
        'GUARD-ROUND',
      ],
      [
        'assignment.round_choices',
        'GET',
        'round-appointments/rounds',
        'ROUND-CHOICES',
      ],
      [
        'assignment.officer_choices',
        'GET',
        'round-appointments/officers',
        'ROUND-CHOICES',
      ],
    ] as const
  ).map(([act, method, path, family]) => ({
    operation: `security.round.${act}`,
    requirement: `BP-SECURITY-${family}-001`,
    binding: `${method} /api/v1/security-ops/${path}`,
    ledger: 'BM-242',
  })),
  // PENDING REGISTRATION: plan features (feature 36 J091) and the owner's
  // contracted plan (J108). Ledger BM-041. Reason: no registered row names
  // these operations; each is on no release list.
  {
    operation: 'platform.plan_entitlements.list',
    requirement: 'platform.plan_entitlements.list',
    binding: 'GET /api/v1/platform/plan-entitlements',
    ledger: 'BM-041',
  },
  {
    operation: 'platform.plan_entitlements.choices',
    requirement: 'platform.plan_entitlements.choices',
    binding: 'GET /api/v1/platform/plan-entitlements/choices',
    ledger: 'BM-041',
  },
  {
    operation: 'platform.plan_entitlements.read',
    requirement: 'platform.plan_entitlements.read',
    binding: 'GET /api/v1/platform/plan-entitlements/:id',
    ledger: 'BM-041',
  },
  {
    operation: 'platform.plan_entitlements.draft',
    requirement: 'platform.plan_entitlements.draft',
    binding: 'POST /api/v1/platform/plan-entitlements',
    ledger: 'BM-041',
  },
  {
    operation: 'platform.plan_entitlements.publish',
    requirement: 'platform.plan_entitlements.publish',
    binding: 'POST /api/v1/platform/plan-entitlements/:id/publish',
    ledger: 'BM-041',
  },
  {
    operation: 'owner.billing.contract_read',
    requirement: 'owner.billing.contract_read',
    binding: 'GET /api/v1/owner/billing/contract',
    ledger: 'BM-041',
  },
  // PENDING REGISTRATION: the school owner's own cancellation, web address and
  // domain screens (feature 36 FR-017b). Each cites its own operation id; the
  // register rows are the owner's act. Ledger BM-074.
  {
    operation: 'tenant.cancellation.read',
    requirement: 'tenant.cancellation.read',
    binding: 'GET /api/v1/platform/tenants/:tenantId/cancellations',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.slug.read',
    requirement: 'tenant.slug.read',
    binding: 'GET /api/v1/platform/tenants/:tenantId/slug-claims',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.domain.read',
    requirement: 'tenant.domain.read',
    binding: 'GET /api/v1/platform/tenants/:tenantId/domain-claims',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.slug.confirm',
    requirement: 'tenant.slug.confirm',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/confirm',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.slug.release',
    requirement: 'tenant.slug.release',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/release',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.domain.verify',
    requirement: 'tenant.domain.verify',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/verify',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.domain.rotate',
    requirement: 'tenant.domain.rotate',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/rotate',
    ledger: 'BM-074',
  },
  {
    operation: 'tenant.domain.remove',
    requirement: 'tenant.domain.remove',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/remove',
    ledger: 'BM-074',
  },
  // PENDING REGISTRATION: the work-order type drafts and their publication
  // (feature 33 FR-017). Ledger BM-242. Reason: no registered id covers a type
  // draft and a list A id would grow a release list. Review:
  // no accepted review on file,
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'facility.workorder_type.draft.create',
    requirement: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    binding: 'POST /api/v1/security-ops/work-order-types/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'facility.workorder_type.draft.read',
    requirement: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    binding: 'GET /api/v1/security-ops/work-order-types/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'facility.workorder_type.draft.publish',
    requirement: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    binding:
      'POST /api/v1/security-ops/work-order-types/drafts/:draftId/publish',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the work-order list the site-safety screen picks from
  // (feature 33 AC-J133-3). Ledger BM-242. Reason: the list had no catalogue
  // row and a list A id would grow a release list. Review:
  // no accepted review on file,
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'facility.workorder.read',
    requirement: 'BP-FACILITY-WORKORDER-LIST-READ-001',
    binding: 'GET /api/v1/security-ops/work-orders',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the thesis submission surface (feature 77 FR-032).
  // Ledger BM-242. Reason: no registered id covers these routes; the research
  // blueprint rows are control prerequisites and must not grow a release list.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1229-thesis-draft-field-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_thesis.submit',
    requirement: 'BP-THESIS-SUBMIT-001',
    binding: 'POST /api/v1/university/research/:id/submissions',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_thesis.own_project_list',
    requirement: 'BP-THESIS-OWN-PROJECT-LIST-001',
    binding: 'GET /api/v1/university/research/own/projects',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_thesis.dvc_list',
    requirement: 'BP-THESIS-DVC-LIST-001',
    binding: 'GET /api/v1/university/dvc/thesis',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_thesis.dvc_stats',
    requirement: 'BP-THESIS-DVC-STATS-001',
    binding: 'GET /api/v1/university/dvc/stats',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_thesis.dvc_pending_list',
    requirement: 'BP-THESIS-DVC-PENDING-LIST-001',
    binding: 'GET /api/v1/university/dvc/pending/thesis',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the initiation list; no registered id covers it.
  // Ledger BM-242. Review: verifier report to be named at the join (this cloud
  // build: docs/evidence/cloud-reports/b1229-unavailable-status-reads-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'finance.payment_status.list',
    requirement: 'BP-PAYMENT-STATUSLIST-001',
    binding: 'GET /api/v1/payments/initiations',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the stored payment status; no registered id covers it.
  // Ledger BM-242. Review: verifier report to be named at the join (this cloud
  // build: docs/evidence/cloud-reports/b1229-unavailable-status-reads-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'finance.payment_status.read',
    requirement: 'BP-PAYMENT-STATUSREAD-001',
    binding: 'GET /api/v1/payments/status/:reference',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the current transition read; no registered id covers it.
  // Ledger BM-242. Review: verifier report to be named at the join (this cloud
  // build: docs/evidence/cloud-reports/b1229-unavailable-status-reads-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'employment.exit.read',
    requirement: 'BP-EMPLOYMENT-CURRENTREAD-001',
    binding: 'GET /api/v1/staff/:id/employment-transitions/current',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the staff picker of the current-transition screen; no
  // registered id covers it. Ledger BM-242. Review: verifier report to be named
  // at the join (this cloud build:
  // docs/evidence/cloud-reports/b1231-status-reads-j056-j076-j082-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'employment.exit_subject.list',
    requirement: 'BP-EMPLOYMENT-EXITSUBJECTLIST-001',
    binding: 'GET /api/v1/employment-exit/staff',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the platform request figures; no registered id
  // covers it. Ledger BM-242. Review: verifier report to be named at the join
  // (this cloud build:
  // docs/evidence/cloud-reports/b1231-status-reads-j056-j076-j082-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'platform.performance.read',
    requirement: 'BP-PLATFORM-PERFORMANCEREAD-001',
    binding: 'GET /api/v1/platform/performance',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the database size read of the performance screen; no registered id
  // covers it. Ledger BM-242. Review: verifier report to be named at the join
  // (this cloud build:
  // docs/evidence/cloud-reports/b1231-status-reads-j056-j076-j082-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'platform.performance.database_size_read',
    requirement: 'BP-PLATFORM-DATABASESIZEREAD-001',
    binding: 'GET /api/v1/analytics/performance/metrics',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the feature 49 governed evidence routes
  // (J177, J178, J179). Reason: each cites its own pending id and is
  // on no release list. Ledger BM-242. Review: no accepted review on file
  // (to be written at the join)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'alumni.metric_values_evidence.submit',
    requirement: 'BP-ALUMNI-METRIC-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/metric-values',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.metric_values_evidence.publish',
    requirement: 'BP-ALUMNI-METRIC-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/metric-values/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.metric_values_evidence.list',
    requirement: 'BP-ALUMNI-METRIC-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/metric-values',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.metric_values_evidence.read',
    requirement: 'BP-ALUMNI-METRIC-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/metric-values/:subjectKey',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.geography_evidence.submit',
    requirement: 'BP-ALUMNI-GEOGRAPHY-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/geography',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.geography_evidence.publish',
    requirement: 'BP-ALUMNI-GEOGRAPHY-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/geography/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.geography_evidence.list',
    requirement: 'BP-ALUMNI-GEOGRAPHY-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/geography',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.geography_evidence.read',
    requirement: 'BP-ALUMNI-GEOGRAPHY-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/geography/:subjectKey',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.evidence_receipt.measures',
    requirement: 'BP-ALUMNI-EVIDENCE-RECEIPT-001',
    binding: 'GET /api/v1/alumni/outcomes/receipts/measures',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.evidence_receipt.list',
    requirement: 'BP-ALUMNI-EVIDENCE-RECEIPT-001',
    binding: 'GET /api/v1/alumni/outcomes/receipts',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.evidence_receipt.enter',
    requirement: 'BP-ALUMNI-EVIDENCE-RECEIPT-001',
    binding: 'POST /api/v1/alumni/outcomes/receipts',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.evidence_receipt.verify',
    requirement: 'BP-ALUMNI-EVIDENCE-RECEIPT-001',
    binding: 'POST /api/v1/alumni/outcomes/receipts/:id/verify',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.journey_evidence.submit',
    requirement: 'BP-ALUMNI-JOURNEY-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/journeys',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.journey_evidence.publish',
    requirement: 'BP-ALUMNI-JOURNEY-EVIDENCE-001',
    binding: 'POST /api/v1/alumni/outcomes/evidence/journeys/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.journey_evidence.list',
    requirement: 'BP-ALUMNI-JOURNEY-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/journeys',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.journey_evidence.read',
    requirement: 'BP-ALUMNI-JOURNEY-EVIDENCE-001',
    binding: 'GET /api/v1/alumni/outcomes/evidence/journeys/:subjectKey',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION (ledger BM-242), feature 09 J009: recipient links, their
  // pickers and the audience member picker. Reason: BP-COMMS-RECIPIENT-LINK-001
  // is on list A and would enable them with no one choosing them. Review: cloud
  // report docs/evidence/cloud-reports/b1231-lane-2-closing-report.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'communication.audience.candidates.list',
    requirement: 'BP-COMMS-AUDIENCE-CANDIDATE-LIST-001',
    binding: 'GET /api/v1/communication/audiences/member-candidates',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.list',
    requirement: 'BP-COMMS-RECIPIENT-LINK-LIST-001',
    binding: 'GET /api/v1/communication/recipient-links',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.audience.conversation_candidates',
    requirement: 'BP-COMMS-AUDIENCE-CONVERSATION-LIST-001',
    binding: 'GET /api/v1/communication/audiences/conversation-candidates',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.establish',
    requirement: 'BP-COMMS-RECIPIENT-LINK-ESTABLISH-001',
    binding: 'POST /api/v1/communication/recipient-links',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.change',
    requirement: 'BP-COMMS-RECIPIENT-LINK-CHANGE-001',
    binding: 'PATCH /api/v1/communication/recipient-links/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.check',
    requirement: 'BP-COMMS-RECIPIENT-LINK-CHECK-001',
    binding: 'GET /api/v1/communication/recipient-links/dispatchable',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.learner_candidates',
    requirement: 'BP-COMMS-RECIPIENT-LEARNER-LIST-001',
    binding: 'GET /api/v1/communication/recipient-links/learner-candidates',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.recipient_link.guardian_candidates',
    requirement: 'BP-COMMS-RECIPIENT-GUARDIAN-LIST-001',
    binding: 'GET /api/v1/communication/recipient-links/guardian-candidates',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: observability, callback receipt and replay routes
  // (features 55 and 56). Reason: no registered id covers them; all deny-only.
  // Ledger BM-242. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'ops.signals.read',
    requirement: 'BP-OPS-SIGNALS-SNAPSHOT-001',
    binding: 'GET /api/v1/ops/signals',
    ledger: 'BM-242',
  },
  {
    operation: 'provider.callback.receipt.list',
    requirement: 'BP-CALLBACK-RECEIPT-LIST-001',
    binding: 'GET /api/v1/integrations/callbacks/receipts',
    ledger: 'BM-242',
  },
  {
    operation: 'api.replay.effect.indeterminate_list',
    requirement: 'BP-REPLAY-EFFECT-LIST-001',
    binding: 'GET /api/v1/api-replay/effects/indeterminate',
    ledger: 'BM-242',
  },
  {
    operation: 'provider.callback.receipt.read',
    requirement: 'BP-CALLBACK-RECEIPT-READ-001',
    binding: 'GET /api/v1/integrations/callbacks/receipts/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'provider.callback.reconcile',
    requirement: 'BP-CALLBACK-RECEIPT-RECONCILE-001',
    binding: 'POST /api/v1/integrations/callbacks/receipts/:id/reconcile',
    ledger: 'BM-242',
  },
  {
    operation: 'api.replay.status.read',
    requirement: 'BP-REPLAY-INTENT-READ-001',
    binding: 'GET /api/v1/api-replay/intents/:intentId',
    ledger: 'BM-242',
  },
  {
    operation: 'api.replay.effect.reconcile',
    requirement: 'BP-REPLAY-EFFECT-RECONCILE-001',
    binding: 'POST /api/v1/api-replay/effects/:effectId/reconcile',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: feature 17 employment records (P5-40). Ledger BM-242.
  // Reason: no registered id names these acts. Verifier report to be named at
  // the join (this cloud build:
  // docs/evidence/cloud-reports/b1231-map-employment-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'employment.record.partition_write',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/employments/:id/partitions/:partition',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.link_proposal_list',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/schools/:organizationId/linkage-proposals',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.link_propose',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/schools/:organizationId/linkage-proposals',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.link_confirm',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/linkage-proposals/:id/confirm',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.create',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/employments',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.version',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/employments/:id/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.list',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/employments',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.read',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/employments/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.choices_read',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/employment-choices',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.partition_read',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/staff/:id/partitions/:partition',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.exit_schedule',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/employments/:id/exit',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.exit_cancel',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'DELETE /api/v1/hr/employments/:id/exit',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.link_record',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'POST /api/v1/hr/linkages',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.link_list',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/linkages',
    ledger: 'BM-242',
  },
  {
    operation: 'employment.record.duplicate_list',
    requirement: 'BP-EMPLOYMENT-RECORDS-001',
    binding: 'GET /api/v1/hr/linkages/possible-duplicates',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: institution set-up and country profile screens
  // (P5-44). Reason: no register row covers these screens; rows are deny_only
  // and on no release list. Ledger BM-242. Review: verifier report to be named
  // at the join (this cloud build:
  // docs/evidence/cloud-reports/b0101-institution-setup-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'institution.setup.create',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'POST /api/v1/organization/institutions',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.taxonomy_draft.save',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'POST /api/v1/organization/institutions/:id/taxonomy-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.taxonomy_draft.read',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'GET /api/v1/organization/institutions/:id/taxonomy-draft',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.taxonomy_version.publish',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'POST /api/v1/organization/institutions/:id/taxonomy-publications',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.taxonomy_version.list',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'GET /api/v1/organization/institutions/:id/taxonomy-versions',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.operation_access.read',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding:
      'GET /api/v1/organization/institutions/:id/operations/:operation/access',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.policy_draft.save',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'POST /api/v1/organization/institutions/:id/policy/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.policy_draft.read',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'GET /api/v1/organization/institutions/:id/policy/draft',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.policy_version.publish',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'POST /api/v1/organization/institutions/:id/policy/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'institution.policy_version.list',
    requirement: 'BP-INSTITUTION-SETUP-001',
    binding: 'GET /api/v1/organization/institutions/:id/policy/history',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.country_profile.list',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'GET /api/v1/settings/country-profiles',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.country_profile.version_read',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'GET /api/v1/settings/country-profiles/:code/versions/:version',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.country_profile.selection_read',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'GET /api/v1/settings/country-profile',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.country_profile.select',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'PUT /api/v1/settings/country-profile',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.locale.contact_check',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'POST /api/v1/settings/locale/validate-contact',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.locale.name_check',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'POST /api/v1/settings/locale/validate-name',
    ledger: 'BM-242',
  },
  {
    operation: 'settings.labels.manage',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'PUT /api/v1/settings/locale/labels',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.country_profile.publish',
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    binding: 'PUT /api/v1/platform/country-profiles/:code',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the publisher's list of approved, unpublished grades
  // (feature 01 FR-022). Ledger BM-242. Reason: no registered id covers a read
  // of unpublished versions; the publish row is on list A and would grow it.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1229-grade-first-publish-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'publication.grade.awaiting.read',
    requirement: 'BP-GRADE-PUBLICATION-LIST-001',
    binding: 'GET /api/v1/academic-publication/grades/awaiting-publication',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the guardian hold (feature 21 P3-34, CTO ruling
  // 2026-12-31). Each cites its own id and is on no release list.
  {
    operation: 'guardian.review.list',
    requirement: 'guardian.review.list',
    binding: 'GET /api/v1/identity/schools/:organizationId/guardian-reviews',
    ledger: 'BM-242',
  },
  {
    operation: 'guardian.review.decide',
    requirement: 'guardian.review.decide',
    binding: 'POST /api/v1/identity/schools/:organizationId/guardian-reviews',
    ledger: 'BM-242',
  },
  {
    operation: 'guardian.access.paused.list',
    requirement: 'guardian.access.paused.list',
    binding: 'GET /api/v1/identity/me/guardian-access',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the tenant owner's schools and staff transfer screen
  // (feature 36 FR-013 to FR-017a). Reason: each row cites its own operation
  // id; the register rows are the owner's act. Ledger BM-074 (the owner
  // routes, FR-075a). supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'organization.school.create',
    requirement: 'organization.school.create',
    binding: 'POST /api/v1/organization/schools',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.rename',
    requirement: 'organization.school.rename',
    binding: 'POST /api/v1/organization/schools/:id/name-versions',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.archive',
    requirement: 'organization.school.archive',
    binding: 'POST /api/v1/organization/schools/:id/archive',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.move',
    requirement: 'organization.school.move',
    binding: 'POST /api/v1/organization/schools/:id/move',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.school.topology_read',
    requirement: 'organization.school.topology_read',
    binding: 'GET /api/v1/organization/school-topology',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.staff.transfer',
    requirement: 'organization.staff.transfer',
    binding: 'POST /api/v1/organization/staff-transfers',
    ledger: 'BM-074',
  },
  {
    operation: 'organization.staff.transfer_candidates_read',
    requirement: 'organization.staff.transfer_candidates_read',
    binding: 'GET /api/v1/organization/staff-transfers/candidates',
    ledger: 'BM-074',
  },
  {
    operation: 'identity.invitation.reissue',
    requirement: 'BP-INVITATION-REISSUE-001',
    binding: 'POST /api/v1/identity/invitations/:id/reissue',
    ledger: 'BM-041',
  },
  {
    operation: 'identity.recovery_link.issue',
    requirement: 'BP-IDENTITY-RECOVERY-ASSIST-001',
    binding: 'POST /api/v1/identity/users/:userId/recovery-link',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.intent.bootstrap',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/bootstrap',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.intent.resume',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'GET /api/v1/practice/signup/resume',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.person.register',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/register',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.person.confirm',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/confirm',
    ledger: 'BM-041',
  },
  {
    operation: 'signup.school.open',
    requirement: 'BP-TENANT-SELF-SIGNUP-001',
    binding: 'POST /api/v1/practice/signup/school',
    ledger: 'BM-041',
  },
  // PENDING REGISTRATION: hire an existing member (BM-070), one requirement.
  // Reason: no register row names hiring an existing member.
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'employment.existing_member.candidates.read',
    requirement: 'BP-EMPLOYMENT-HIRE-001',
    binding: 'GET /api/v1/schools/:organizationId/staff-candidates',
    ledger: 'BM-070',
  },
  {
    operation: 'employment.existing_member.hire',
    requirement: 'BP-EMPLOYMENT-HIRE-001',
    binding: 'POST /api/v1/schools/:organizationId/staff-records',
    ledger: 'BM-070',
  },
  {
    operation: 'progression.policy.version.draft',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'POST /api/v1/progression/policy-versions',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.version.approve',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'POST /api/v1/progression/policy-versions/:id/approve',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.versions.list',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'GET /api/v1/progression/policy-versions',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.version.read',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'GET /api/v1/progression/policy-versions/:id',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.reference.add',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'POST /api/v1/progression/policy-references',
    ledger: 'BM-111',
  },
  {
    operation: 'progression.policy.references.list',
    requirement: 'BP-PROGRESSION-POLICY-001',
    binding: 'GET /api/v1/progression/policy-references',
    ledger: 'BM-111',
  },
  // PENDING REGISTRATION: the cohort-to-section link (feature 96 FR-013.a), one
  // requirement. Reason:
  // supervisor ruling 2026-12-23, owner confirms before main
  // Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
  // Ledger BM-147 (the selector finding), which replaces the ruling in BM-133:
  // no release selector reads a disabled marker, so a list A requirement would
  // enable these rows.
  {
    operation: 'enrolment.cohort_section_link.draft',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.publish',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.list',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    ledger: 'BM-147',
  },
  {
    operation: 'enrolment.cohort_section_link.section_options',
    requirement: 'BP-ENROLMENT-SECTION-LINK-001',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options',
    ledger: 'BM-147',
  },
  // PENDING REGISTRATION: naming an approver and granting a school capability
  // (BM-139, feature 30 FR-039), one requirement. Reason: no registered id fits:
  // the grant ids are on list A, the list read has no row, and 0420 is a check.
  // Review: merge-receipts/verifier-named-capability-pending-id-4cd1086150.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'access.named_approver.read',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'GET /api/v1/access/schools/:organizationId/approvers',
    ledger: 'BM-139',
  },
  {
    operation: 'access.named_approver.issue',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'POST /api/v1/access/schools/:organizationId/approvers',
    ledger: 'BM-139',
  },
  {
    operation: 'access.named_approver.withdraw',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding:
      'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
    ledger: 'BM-139',
  },
  {
    operation: 'access.school_capability.issue',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding: 'POST /api/v1/access/schools/:organizationId/capabilities',
    ledger: 'BM-139',
  },
  {
    operation: 'access.school_capability.withdraw',
    requirement: 'BP-NAMED-CAPABILITY-001',
    binding:
      'POST /api/v1/access/schools/:organizationId/capabilities/:id/withdrawals',
    ledger: 'BM-139',
  },
  // PENDING REGISTRATION: the by-id assessment read (BM-241, feature 01
  // FR-004). Reason: the draft requirement is on list A, so citing it would put
  // the read in a release root that only the owner's signed profile may widen.
  // Review: merge-receipts/verifier-983-reds-fix.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'assessments.assessment.read',
    requirement: 'BP-ASSESSMENT-READ-001',
    binding: 'GET /api/v1/assessments/:id',
    ledger: 'BM-241',
  },
  // PENDING REGISTRATION: governed staff and milestone record versions
  // (feature 62 SR-001). Ledger BM-236. Reason: SR-001 is a feature-spec row,
  // not a row of the product requirement register, and no registered id is
  // borrowed; the routes stay disabled.
  // Review: merge-receipts/verifier-wave-a1-delta2.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'staffing.department_membership.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.department_membership.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.department_membership.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/staffing/schools/:organizationId/department-memberships/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'staffing.subject_assignment.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.draft',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.publish',
    requirement: 'SR-001',
    binding:
      'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'institution.milestone_definition.version.list',
    requirement: 'SR-001',
    binding:
      'GET /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    ledger: 'BM-236',
  },
  // PENDING REGISTRATION: governed learner record versions (feature 03
  // FR-011). Ledger BM-236. Reason: FR-011 is a feature-spec row, not a row of
  // the product requirement register, and no registered id is borrowed; the
  // routes stay disabled.
  // Review: merge-receipts/verifier-wave-a1-delta2.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'learner.achievement_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/student-achievement/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.certificate_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/student-certificate/versions',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.team_membership_record.version.draft',
    requirement: 'FR-011',
    binding: 'POST /api/v1/learner-records/sports-team-membership/versions',
    ledger: 'BM-236',
  },
  // J115 / BM-242: no registered subject designation requirement yet; disabled.
  // merge-receipts/verifier-j115-1fa4b67a9b.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.subject_catalogue.draft',
    requirement: 'BP-SUBJECT-DESIGNATION-001',
    binding: 'POST /api/v1/subject-catalogue/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.subject_catalogue.publish',
    requirement: 'BP-SUBJECT-DESIGNATION-001',
    binding: 'POST /api/v1/subject-catalogue/drafts/:draftId/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.subject_catalogue.draft_list',
    requirement: 'BP-SUBJECT-DESIGNATION-001',
    binding: 'GET /api/v1/subject-catalogue/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'school.record_choices.read',
    requirement: 'school.record_choices.read',
    binding: 'GET /api/v1/school-records/choices',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.record.version.publish',
    requirement: 'FR-011',
    binding:
      'POST /api/v1/learner-records/:family/versions/:versionId/publication',
    ledger: 'BM-236',
  },
  {
    operation: 'learner.record.version.list',
    requirement: 'FR-011',
    binding: 'GET /api/v1/learner-records/:family/versions',
    ledger: 'BM-236',
  },
  // PENDING REGISTRATION (ledger BM-242, order O97): operator-roster operations
  // of feature 30 FR-091 and FR-093. Reason: no registered id names these acts
  // alone and a list-A id would widen a release list. Review: cloud report
  // docs/evidence/cloud-reports/b1229-b2-operator-and-release-authority-report.json;
  // verifier (FIX at 15a8b56ab5): docs/evidence/cloud-verify-b1229-q-operator-release-15a8b5-report.json
  // on branch feature/cloud-verify-b1229-q-operator-release-15a8b5. supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'saas.cancellation_terms.organizations',
    requirement: 'BP-SAAS-CANCELLATION-TERMS-ORGANIZATIONS-001',
    binding: 'GET /api/v1/platform/cancellation-terms/organizations',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.cancellation_terms.list',
    requirement: 'BP-SAAS-CANCELLATION-TERMS-LIST-001',
    binding: 'GET /api/v1/platform/cancellation-terms/:tenantId/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.cancellation_terms.draft',
    requirement: 'BP-SAAS-CANCELLATION-TERMS-DRAFT-001',
    binding: 'POST /api/v1/platform/cancellation-terms/:tenantId/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.cancellation_terms.publish',
    requirement: 'BP-SAAS-CANCELLATION-TERMS-PUBLISH-001',
    binding:
      'POST /api/v1/platform/cancellation-terms/:tenantId/versions/:versionId/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.catalog.offer_list',
    requirement: 'BP-SAAS-OFFER-LIST-001',
    binding: 'GET /api/v1/platform/commercial-offers',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.catalog.offer_draft',
    requirement: 'BP-SAAS-OFFER-DRAFT-001',
    binding: 'POST /api/v1/platform/commercial-offers',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.catalog.offer_approve',
    requirement: 'BP-SAAS-OFFER-APPROVE-001',
    binding: 'POST /api/v1/platform/commercial-offers/:offerId/approve',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.claims.check',
    requirement: 'BP-PROFILE-CLAIMS-CHECK-001',
    binding: 'POST /api/v1/profile/claims/check',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.budget.record',
    requirement: 'BP-PROFILE-BUDGET-RECORD-001',
    binding: 'POST /api/v1/profile/budgets',
    ledger: 'BM-242',
  },
  {
    operation: 'profile.locale.admit',
    requirement: 'BP-PROFILE-LOCALE-ADMIT-001',
    binding: 'POST /api/v1/profile/locales/:locale/admission',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.signal_inventory.approve',
    requirement: 'BP-OPS-INVENTORY-APPROVE-001',
    binding: 'POST /api/v1/ops/signal-inventories',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.signal_inventory.draft',
    requirement: 'BP-OPS-INVENTORY-DRAFT-001',
    binding: 'POST /api/v1/ops/signal-inventory-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.admit',
    requirement: 'BP-RELEASE-MANIFEST-ADMIT-001',
    binding: 'POST /api/v1/control/manifests',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.transition',
    requirement: 'BP-RELEASE-MANIFEST-TRANSITION-001',
    binding: 'POST /api/v1/control/manifests/:id/transitions',
    ledger: 'BM-242',
  },
  {
    operation: 'release.manifest.read',
    requirement: 'BP-RELEASE-MANIFEST-READ-001',
    binding: 'GET /api/v1/control/manifests',
    ledger: 'BM-242',
  },
  {
    operation: 'release.cohort.read',
    requirement: 'BP-RELEASE-COHORT-READ-001',
    binding: 'GET /api/v1/control/cohorts',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'assessments.assessment.list',
    requirement: 'BP-ASSESSMENT-LIST-READ-001',
    binding: 'GET /api/v1/assessments',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'publication.grade.review_queue.read',
    requirement: 'BP-GRADE-REVIEW-QUEUE-READ-001',
    binding: 'GET /api/v1/academic-publication/grades/review-queue',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'academic.assessment_definition.list',
    requirement: 'BP-ASSESSMENT-DEFINITION-LIST-001',
    binding: 'GET /api/v1/academic/assessments',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'academic.assessment_assignment.list_school',
    requirement: 'BP-ASSESSMENT-ASSIGNMENT-SCHOOL-LIST-001',
    binding: 'GET /api/v1/academic/assessment-assignments/school',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'academic.assessment_assignment.list_mine',
    requirement: 'BP-ASSESSMENT-ASSIGNMENT-MINE-LIST-001',
    binding: 'GET /api/v1/academic/assessment-assignments',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'attendance.class.markable_list',
    requirement: 'BP-ATTENDANCE-MARKABLE-CLASS-LIST-001',
    binding: 'GET /api/v1/attendance/markable-classes',
    ledger: 'BM-296',
  },
  // Feature 38 FR-015: the producer of handover authorities had no row. Ledger
  // BM-242; no verifier report yet (built-not-verified.tsv,
  // feature/build-campus-services-20261229); supervisor ruling 2026-12-23,
  // owner confirms before main.
  {
    operation: 'transport.handover_authority.issue',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'POST /api/v1/transport/handover-authorities',
    ledger: 'BM-242',
  },
  {
    operation: 'transport.handover_authority.revoke',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'POST /api/v1/transport/handover-authorities/:id/revocation',
    ledger: 'BM-242',
  },
  {
    operation: 'transport.handover_authority.list',
    requirement: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    binding: 'GET /api/v1/transport/handover-authorities',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the learner list of the handover-authority page
  // (feature 38 FR-015.a). Reason: no register row names this read.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'transport.handover_authority.learner.list',
    requirement: 'transport.handover_authority.learner.list',
    binding: 'GET /api/v1/transport/handover-authorities/learners',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the feature-91 portal reads (J057, J058, J060).
  // Ledger BM-242. Reason: the registered competency rows cover the acts, not
  // these reads; no registered id is borrowed and the routes stay disabled.
  // Review: none yet (builder report
  // docs/evidence/cloud-reports/b1229-item-portal-tvet-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'tvet.competency.rule_version.read',
    requirement: 'BP-TVET-COMPETENCY-RULE-READ-001',
    binding: 'GET /api/v1/tvet/competency-rule-versions/:ruleVersionId',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.competency.attempt.list',
    requirement: 'BP-TVET-ATTEMPT-LIST-001',
    binding: 'GET /api/v1/tvet/students/:studentId/units/:unitKey/attempts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.competency.award.decision.list',
    requirement: 'BP-TVET-AWARD-DECISION-LIST-001',
    binding: 'GET /api/v1/tvet/students/:studentId/awards/decisions',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // no id of its own is registered, and citing the duty's list-A row would put
  // the read in a release root that only the owner's signed profile may widen.
  {
    operation: 'academic.cohort.list',
    requirement: 'BP-ACADEMIC-COHORT-LIST-001',
    binding: 'GET /api/v1/academic/cohorts',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION, PROVISIONAL: calls of the academic set-up and
  // role-grant screens. Ledger BM-296. Reason: no registered id of their own,
  // and a list A id would enable them with no one choosing them.
  {
    operation: 'publication.policy.template.read',
    requirement: 'publication.policy.template.read',
    binding: 'GET /api/v1/academic-publication/policy/template',
    ledger: 'BM-296',
  },
  {
    operation: 'publication.policy.draft.read',
    requirement: 'publication.policy.draft.read',
    binding: 'GET /api/v1/academic-publication/policy/drafts/open',
    ledger: 'BM-296',
  },
  {
    operation: 'publication.policy.draft.create',
    requirement: 'publication.policy.draft.create',
    binding: 'POST /api/v1/academic-publication/policy/drafts',
    ledger: 'BM-296',
  },
  {
    operation: 'publication.policy.sign',
    requirement: 'publication.policy.sign',
    binding: 'POST /api/v1/academic-publication/policy/drafts/:id/sign',
    ledger: 'BM-296',
  },
  {
    operation: 'classes.class.read',
    requirement: 'classes.class.read',
    binding: 'GET /api/v1/classes/:id',
    ledger: 'BM-296',
  },
  {
    operation: 'identity.session.principal.revoke_all',
    requirement: 'identity.session.principal.revoke_all',
    binding: 'POST /api/v1/security/sessions/:userId/revoke-all',
    ledger: 'BM-296',
  },
  {
    operation: 'students.picker.list',
    requirement: 'BP-STUDENT-PICKER-LIST-001',
    binding: 'GET /api/v1/students/picker',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: the choice lists of the academic screens (feature 31
  // FR-005.b). Ledger BM-242. Reason: they are new reads with no row in the
  // product requirement register, and a list A id would grow a release list.
  // Review: docs/evidence/cloud-reports/b1229-pickers-cohort-assignment-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.year.choices_read',
    requirement: 'BP-ACADEMIC-YEAR-CHOICES-001',
    binding: 'GET /api/v1/academic/calendar-years',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.assignment.staff_choices_read',
    requirement: 'BP-ACADEMIC-STAFF-CHOICES-001',
    binding: 'GET /api/v1/academic/assignments/staff-choices',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION, PROVISIONAL (feature 31 FR-021): the two enrolment
  // prerequisite reads. BP-ENROLMENT-CREATE-001 is on list A and would enable
  // them in every list-A selector with no one choosing them. Owner confirms
  // the id and the ledger row before main.
  {
    operation: 'recruitment.staff.policy.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.inbox',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/applications',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/checks',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.appeal.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/decisions/:id/appeals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.candidate.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/staff-candidates',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.list',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/offers',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the two enrolment reads (feature 31 FR-041/FR-042).
  // Reason: no register row names either read, and BP-ENROLMENT-CREATE-001 is on
  // list A, so citing it would let a release root admit them under the create
  // rule. Each row cites its own operation id and is on no release list.
  // Ledger BM-224. Cloud verdict on 639d3e1383 (FIX, one HIGH).
  // CTO ruling 2026-12-29, owner confirms before main
  {
    operation: 'enrolment.prerequisite-policy.read',
    requirement: 'enrolment.prerequisite-policy.read',
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published',
    ledger: 'BM-224',
  },
  {
    operation: 'enrolment.membership.list',
    requirement: 'enrolment.membership.list',
    binding: 'GET /api/v1/enrolment-memberships',
    ledger: 'BM-224',
  },
  // PENDING REGISTRATION: correct and reopen a submitted register (feature 31).
  // Reason: the two routes are not the operations row 27 admits
  // (BP-ATTENDANCE-CORRECT-001, list A), so citing it would let a release root
  // admit them. Each cites its own id and is on no release list.
  // Ledger BM-224. CTO ruling 2026-12-29, owner confirms before main
  {
    operation: 'attendance.register.mark.correct',
    requirement: 'attendance.register.mark.correct',
    binding: 'POST /api/v1/attendance/records/:id/corrections',
    ledger: 'BM-224',
  },
  {
    operation: 'attendance.register.reopen',
    requirement: 'attendance.register.reopen',
    binding: 'POST /api/v1/attendance/records/:id/reopen',
    ledger: 'BM-224',
  },
  // PENDING REGISTRATION: research policy lifecycles and governance decisions
  // (feature 77 FR-029..FR-031). Ledger BM-242. Reason: no registered id covers
  // these writers and reads; the routes stay disabled.
  // no accepted review on file
  // Review: b1229-b3-a1-research-exam-policies-report.json and, for the two
  // decision lists, b1229-research-exam-finish-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_policy.draft',
    requirement: 'BP-RESEARCH-POLICY-DRAFT-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.publish',
    requirement: 'BP-RESEARCH-POLICY-PUBLISH-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.withdraw',
    requirement: 'BP-RESEARCH-POLICY-WITHDRAW-001',
    binding:
      'POST /api/v1/university/governance/research-policies/:family/withdrawals',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.read',
    requirement: 'BP-RESEARCH-POLICY-PROGRAMME-READ-001',
    binding: 'GET /api/v1/university/governance/research-policies/programmes',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.list_drafts',
    requirement: 'BP-RESEARCH-POLICY-DRAFT-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.current',
    requirement: 'BP-RESEARCH-POLICY-CURRENT-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/current',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_policy.version',
    requirement: 'BP-RESEARCH-POLICY-VERSION-READ-001',
    binding:
      'GET /api/v1/university/governance/research-policies/:family/versions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.record',
    requirement: 'BP-RESEARCH-PANEL-APPOINT-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/appointments',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.end',
    requirement: 'BP-RESEARCH-PANEL-END-001',
    binding: 'POST /api/v1/university/governance/research-decisions/endings',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.issue',
    requirement: 'BP-RESEARCH-CAPABILITY-ISSUE-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/capability-issues',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.revoke',
    requirement: 'BP-RESEARCH-CAPABILITY-REVOKE-001',
    binding:
      'POST /api/v1/university/governance/research-decisions/capability-revocations',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.read',
    requirement: 'BP-RESEARCH-DECISION-CURRENT-READ-001',
    binding: 'GET /api/v1/university/governance/research-decisions/current',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.version',
    requirement: 'BP-RESEARCH-DECISION-VERSION-READ-001',
    binding:
      'GET /api/v1/university/governance/research-decisions/versions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.list',
    requirement: 'BP-RESEARCH-DECISION-LIST-001',
    binding: 'GET /api/v1/university/governance/research-decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_decision.list_choices',
    requirement: 'BP-RESEARCH-DECISION-CHOICE-LIST-001',
    binding: 'GET /api/v1/university/governance/research-decisions/choices',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: supervisor qualification and conflict records
  // (feature 77 FR-033, FR-034). Ledger BM-242. Reason: no registered id covers
  // the writer of these two stores; the routes stay disabled.
  // no accepted review on file
  // Review: cloud-verify-b1229-q-research-grants-163dc9-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_qualifications.record',
    requirement: 'BP-RESEARCH-QUALIFICATION-RECORD-001',
    binding: 'POST /api/v1/university/research/staff/:staffId/qualifications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_qualifications.end',
    requirement: 'BP-RESEARCH-QUALIFICATION-END-001',
    binding:
      'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/end',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_qualifications.list',
    requirement: 'BP-RESEARCH-QUALIFICATION-READ-001',
    binding: 'GET /api/v1/university/research/staff/:staffId/qualifications',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_conflicts.record',
    requirement: 'BP-RESEARCH-CONFLICT-RECORD-001',
    binding: 'POST /api/v1/university/research/staff/:staffId/conflicts',
    ledger: 'BM-242',
  },
  // BM-242: supervisor decisions await registration; no release admission.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_qualifications.approve',
    requirement: 'BP-RESEARCH-QUALIFICATIONS-APPROVE-001',
    binding:
      'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/approve',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_supervisor.projects',
    requirement: 'BP-RESEARCH-SUPERVISOR-PROJECTS-001',
    binding: 'GET /api/v1/university/research/supervisor-projects',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_supervisor.assignments',
    requirement: 'BP-RESEARCH-SUPERVISOR-ASSIGNMENTS-001',
    binding:
      'GET /api/v1/university/research/supervisor-projects/:id/assignments',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_supervisor.assign',
    requirement: 'BP-RESEARCH-SUPERVISOR-ASSIGN-001',
    binding:
      'POST /api/v1/university/research/supervisor-projects/:id/assignments',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_supervisor.end',
    requirement: 'BP-RESEARCH-SUPERVISOR-END-001',
    binding:
      'POST /api/v1/university/research/supervisor-projects/:id/assignments/:assignmentId/end',
    ledger: 'BM-242',
  },
  // BM-242: school picker pending registration, no release admission.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'university.research_supervisor.choices',
    requirement: 'BP-RESEARCH-SUPERVISOR-CHOICES-001',
    binding: 'GET /api/v1/university/research/supervisor-choices',
    ledger: 'BM-242',
  },
  {
    operation: 'university.research_conflicts.list',
    requirement: 'BP-RESEARCH-CONFLICT-READ-001',
    binding: 'GET /api/v1/university/research/staff/:staffId/conflicts',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the six platform pricing routes (feature 36 FR-031,
  // FR-032, FR-034). Ledger BM-242 (mounted under BM-244). Reason: the only
  // registered ids are BP-SAAS-CATALOG-001 and BP-SAAS-ACTIVATE-001, which a
  // provisional row never borrows; each route has its own id and stays
  // disabled. Review: the verifier's report file, not yet written.
  // J203, BM-242: no registered id for these retention acts. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'sync.retained_report.list',
    requirement: 'BP-RETAINED-REPORT-LIST-001',
    binding: 'GET /api/v1/sync/retained-reports',
    ledger: 'BM-242',
  },
  {
    operation: 'sync.retained_report.read',
    requirement: 'BP-RETAINED-REPORT-READ-001',
    binding: 'GET /api/v1/sync/retained-reports/:reportId',
    ledger: 'BM-242',
  },
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'platform.pricing.version.list',
    requirement: 'BP-PRICING-LIST-001',
    binding: 'GET /api/v1/platform/pricing/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.in_force_read',
    requirement: 'BP-PRICING-READ-001',
    binding: 'GET /api/v1/platform/pricing/versions/in-force',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.draft',
    requirement: 'BP-PRICING-DRAFT-001',
    binding: 'POST /api/v1/platform/pricing/versions',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.version.approve',
    requirement: 'BP-PRICING-APPROVE-001',
    binding: 'POST /api/v1/platform/pricing/versions/:draftId/approve',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.school_offer.draft',
    requirement: 'BP-SCHOOL-OFFER-DRAFT-001',
    binding: 'POST /api/v1/platform/pricing/schools/:schoolId/offers',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.pricing.school_offer.approve',
    requirement: 'BP-SCHOOL-OFFER-APPROVE-001',
    binding: 'POST /api/v1/platform/pricing/school-offers/:offerId/approve',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the owner picks the institution type (feature 24
  // SV-8, SV-10). No register row names it. Ledger BM-242; no verifier report
  // yet (this cloud build:
  // docs/evidence/cloud-reports/b1231-j049-type-pick-report.json);
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'school.institution_type.list',
    requirement: 'BP-SCHOOL-TYPE-LIST-001',
    binding: 'GET /api/v1/organization/school-institution-types',
    ledger: 'BM-242',
  },
  {
    operation: 'school.institution_type.pick',
    requirement: 'BP-SCHOOL-TYPE-PICK-001',
    binding: 'POST /api/v1/organization/school-institution-types/:id',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the school list of published schema choices (feature
  // 24 SV-5). No register row names it. Ledger BM-242; no verifier report yet
  // (this cloud build:
  // docs/evidence/cloud-reports/b1229-schema-variant-screens-report.json);
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'locale.schema_variant.in_force_list',
    requirement: 'BP-SCHEMA-VARIANT-LIST-001',
    binding: 'GET /api/v1/academic/institution-schema-variants/in-force',
    ledger: 'BM-242',
  },
  // Supervisor ruling 2026-12-23, owner confirms before main. Built
  // 2026-12-29, not yet verified: no verifier report exists.
  {
    operation: 'conduct.safety_assignment.list',
    requirement: 'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-assignments',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the school set-up doors (feature 30 FR-096, FR-097).
  // Ledger BM-242. Reason: no registered id fits, and a list-A id would grow a
  // release list; the routes stay disabled.
  // Review: docs/evidence/cloud-reports/b1229-build-school-setup-doors-2-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'academic.institution_level.set',
    requirement: 'BP-SCHOOL-LEVEL-SET-001',
    binding: 'PUT /api/v1/organization/institution-level',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.create',
    requirement: 'BP-SCHOOL-GRADE-CREATE-001',
    binding: 'POST /api/v1/classes/grade-levels',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the finance screens' reads. Ledger BM-242. Reason:
  // no registered id covers these reads on their own, and citing a list A row
  // would grow a release list. Review: verifier report to be named at the join
  // (this cloud build:
  // docs/evidence/cloud-reports/b1231-screens-finance-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'finance.fee_draft.read',
    requirement: 'BP-FEE-DRAFT-READ-001',
    binding: 'GET /api/v1/finance/fee-policy-drafts/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.obligation_batch.read',
    requirement: 'BP-INVOICE-BATCH-READ-001',
    binding: 'GET /api/v1/finance/obligation-batches/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_draft.list',
    requirement: 'BP-FEE-DRAFT-LIST-001',
    binding: 'GET /api/v1/finance/fee-policy-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_item.list',
    requirement: 'BP-FEE-ITEM-LIST-001',
    binding: 'GET /api/v1/finance/fee-items',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.obligation_batch_item.list',
    requirement: 'BP-INVOICE-BATCH-ITEM-LIST-001',
    binding: 'GET /api/v1/finance/obligation-batches/:id/items',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.settlement_allocation.list',
    requirement: 'BP-PAYMENT-ALLOCATION-LIST-001',
    binding: 'GET /api/v1/finance/settlements/:id/allocations',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.outstanding_invoice.list',
    requirement: 'BP-PAYMENT-OUTSTANDING-LIST-001',
    binding: 'GET /api/v1/finance/students/:studentId/invoices/unpaid',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.statement_student.list',
    requirement: 'BP-STATEMENT-STUDENT-LIST-001',
    binding: 'GET /api/v1/finance/students/list-for-statements',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.payment.list',
    requirement: 'BP-PAYMENT-LIST-001',
    binding: 'GET /api/v1/finance/payments',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.payment_export.list',
    requirement: 'BP-PAYMENT-EXPORT-LIST-001',
    binding: 'GET /api/v1/finance/payments/export-page',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.invoice_export.read',
    requirement: 'BP-INVOICE-EXPORT-READ-001',
    binding: 'GET /api/v1/finance/invoices/export',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.statement.read',
    requirement: 'BP-STATEMENT-READ-001',
    binding: 'GET /api/v1/finance/students/:studentId/statement',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_choice_school.list',
    requirement: 'BP-FEE-CHOICE-SCHOOL-001',
    binding: 'GET /api/v1/finance/fee-choices/schools',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_choice_academic_year.list',
    requirement: 'BP-FEE-CHOICE-ACADEMIC-YEAR-001',
    binding: 'GET /api/v1/finance/fee-choices/academic-years',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_choice_term.list',
    requirement: 'BP-FEE-CHOICE-TERM-001',
    binding: 'GET /api/v1/finance/fee-choices/terms',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_choice_grade_level.list',
    requirement: 'BP-FEE-CHOICE-GRADE-LEVEL-001',
    binding: 'GET /api/v1/finance/fee-choices/grade-levels',
    ledger: 'BM-242',
  },
  {
    operation: 'finance.fee_choice_fee_structure.list',
    requirement: 'BP-FEE-CHOICE-FEE-STRUCTURE-001',
    binding: 'GET /api/v1/finance/fee-choices/fee-structures',
    ledger: 'BM-242',
  },
  // Feature 30 AS-GL1 (brief b1231): the Grade Levels screen's routes, deny-only,
  // on no release list. Ledger BM-242; no verifier has run; supervisor ruling
  // 2026-12-23, owner confirms before main.
  {
    operation: 'academic.grade_level.list',
    requirement: 'BP-SCHOOL-GRADE-LIST-001',
    binding: 'GET /api/v1/academic/grade-levels',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.add',
    requirement: 'BP-SCHOOL-GRADE-ADD-001',
    binding: 'POST /api/v1/academic/grade-levels',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.read',
    requirement: 'BP-SCHOOL-GRADE-READ-001',
    binding: 'GET /api/v1/academic/grade-levels/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.update',
    requirement: 'BP-SCHOOL-GRADE-AMEND-001',
    binding: 'PATCH /api/v1/academic/grade-levels/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.delete',
    requirement: 'BP-SCHOOL-GRADE-REMOVE-001',
    binding: 'DELETE /api/v1/academic/grade-levels/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'academic.grade_level.schools',
    requirement: 'BP-SCHOOL-GRADE-SCHOOLS-001',
    binding: 'GET /api/v1/academic/grade-level-schools',
    ledger: 'BM-242',
  },
  {
    operation: 'security.client_event.record',
    requirement: 'BP-SECURITY-CLIENT-EVENT-001',
    binding: 'POST /api/v1/security/events',
    ledger: 'BM-242',
  },
  {
    operation: 'classes.class.create',
    requirement: 'BP-SCHOOL-CLASS-CREATE-001',
    binding: 'POST /api/v1/classes',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.create',
    requirement: 'BP-ENROLMENT-BATCH-CREATE-001',
    binding: 'POST /api/v1/enrollments/batches',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.commit',
    requirement: 'BP-ENROLMENT-BATCH-COMMIT-001',
    binding: 'POST /api/v1/enrollments/batches/:batchId/commit',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.cancel',
    requirement: 'BP-ENROLMENT-BATCH-CANCEL-001',
    binding: 'POST /api/v1/enrollments/batches/:batchId/cancel',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.item.supersede',
    requirement: 'BP-ENROLMENT-BATCH-ITEM-SUPERSEDE-001',
    binding:
      'POST /api/v1/enrollments/batches/:batchId/items/:itemIndex/supersede',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.read',
    requirement: 'BP-ENROLMENT-BATCH-READ-001',
    binding: 'GET /api/v1/enrollments/batches/:batchId',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a learner batch route (ledger BM-296).
  {
    operation: 'enrolment.batch.item.list',
    requirement: 'BP-ENROLMENT-BATCH-ITEM-LIST-001',
    binding: 'GET /api/v1/enrollments/batches/:batchId/items',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a class form read (ledger BM-296).
  {
    operation: 'classes.class_form.class_list',
    requirement: 'BP-SCHOOL-CLASS-FORM-CLASS-LIST-001',
    binding: 'GET /api/v1/classes/form/classes',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a class form read (ledger BM-296).
  {
    operation: 'classes.class_form.grade_level_list',
    requirement: 'BP-SCHOOL-CLASS-FORM-GRADE-LEVEL-LIST-001',
    binding: 'GET /api/v1/classes/form/grade-levels',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: a screen's supporting read (ledger BM-296). Reason:
  // the operator screens' own lists (feature 08 FR-013); no id is registered.
  {
    operation: 'profile.operator_choices.schools',
    requirement: 'profile.operator_choices.schools',
    binding: 'GET /api/v1/profile/operator-choices/schools',
    ledger: 'BM-296',
  },
  {
    operation: 'profile.operator_choices.profiles',
    requirement: 'profile.operator_choices.profiles',
    binding: 'GET /api/v1/profile/operator-choices/profiles',
    ledger: 'BM-296',
  },
  {
    operation: 'profile.operator_choices.cohorts',
    requirement: 'profile.operator_choices.cohorts',
    binding: 'GET /api/v1/profile/operator-choices/cohorts',
    ledger: 'BM-296',
  },
  {
    operation: 'release.cohort_membership.signed_change_list',
    requirement: 'release.cohort_membership.signed_change_list',
    binding:
      'GET /api/v1/control/cohort-memberships/drafts/:draftId/signed-changes',
    ledger: 'BM-296',
  },
  // PENDING REGISTRATION: the moderation routes (feature 09 FR-024.b). Reason:
  // the registered moderation ids name duties of an unadmitted communication
  // profile, and citing a list A row would enable the routes. Ledger BM-242.
  // Review: verifier report to be named at the join (this cloud build:
  // docs/evidence/cloud-reports/b1231-moderation-school-finish-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'communication.moderation.case.read',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding: 'GET /api/v1/communication/moderation/cases/:reportId',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.case.triage',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding: 'POST /api/v1/communication/moderation/cases/:reportId/triage',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.case.decision',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding: 'POST /api/v1/communication/moderation/cases/:reportId/decision',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.case.appeal',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding: 'POST /api/v1/communication/moderation/cases/:reportId/appeal',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.case.appeal_outcome',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding:
      'POST /api/v1/communication/moderation/cases/:reportId/appeal-outcome',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.decision.restrict',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding:
      'POST /api/v1/communication/moderation/decisions/:decisionId/restrictions',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.decision.restore',
    requirement: 'BP-COMMS-MODERATION-ACCESS-001',
    binding:
      'POST /api/v1/communication/moderation/decisions/:decisionId/restorations',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: the moderation case list and the restore-target list
  // (feature 09 FR-011, FR-024.c). Reason: no registered id names these reads,
  // and a list A id would grow a release list; the routes stay disabled.
  // Ledger BM-242. Review: verifier report to be named at the join (this cloud
  // build: docs/evidence/cloud-reports/b1231-moderation-close-report.json)
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'communication.moderation.case.list',
    requirement: 'BP-COMMS-MODERATION-CASE-LIST-001',
    binding: 'GET /api/v1/communication/moderation/cases',
    ledger: 'BM-242',
  },
  {
    operation: 'communication.moderation.decision.remedy_targets',
    requirement: 'BP-COMMS-MODERATION-REMEDY-LIST-001',
    binding:
      'GET /api/v1/communication/moderation/decisions/:decisionId/remedy-targets',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION, PROVISIONAL (J130, feature 33 FR-019): the officer
  // and round pickers of the appointment screen. BP-SECURITY-ROUND-001 covers
  // the acts, not this read. Ledger BM-242; verifier report to be named at the
  // join (this build: docs/evidence/cloud-reports/
  // b1229-security-ops-rest-report.json); supervisor ruling 2026-12-23, owner
  // confirms before main.
  {
    operation: 'security.round.assignment_option.read',
    requirement: 'BP-SECURITY-ROUND-OPTION-READ-001',
    binding: 'GET /api/v1/security-ops/round-appointment-options',
  },
  // PENDING REGISTRATION: the staff recruitment routes (feature 32), one
  // requirement. Ledger BM-242. Reason: the six recruitment register rows are
  // product rows on no release list; no registered id is borrowed and the
  // routes stay disabled.
  // Verifier report on the lane these routes come from:
  // docs/evidence/cloud-verify-b1229-q-hr-recruitment-4dca75-report.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'recruitment.staff.policy.draft',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/policies',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.policy.publish',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/policies/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.draft',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.edit',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'PATCH /api/v1/recruitment/requisitions/:id',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.publish',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.supersede',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/supersede',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.checklist',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/checklist',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.requisition.review_status',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/requisitions/:id/review-status',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.submit',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/requisitions/:id/applications',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.correct',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/corrections',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.withdraw',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/withdrawals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.packet',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/packet',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.application.completeness',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/applications/:id/completeness',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.assessment.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/assessments',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.accommodation.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/accommodations',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/checks',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.dispute',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding:
      'POST /api/v1/recruitment/applications/:id/checks/:checkId/disputes',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.check.dispute_resolve',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding:
      'POST /api/v1/recruitment/applications/:id/checks/:checkId/dispute-resolutions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.decision.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/applications/:id/decisions',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.appeal.record',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/decisions/:id/appeals',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.issue',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.accept',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/accept',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.reject',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/reject',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.withdraw',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/withdraw',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.intent_read',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'GET /api/v1/recruitment/offers/intents/:intentId',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.offer.deliver',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/deliveries',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.conversion.complete',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/conversion',
    ledger: 'BM-242',
  },
  {
    operation: 'recruitment.staff.conversion.abandon',
    requirement: 'BP-RECRUITMENT-STAFF-OPERATE-001',
    binding: 'POST /api/v1/recruitment/offers/:id/conversion/abandon',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION: correct and reopen a submitted register (feature 31).
  // Reason: the two routes are not the operations row 27 admits
  // (BP-ATTENDANCE-CORRECT-001, list A), so citing it would let a release root
  // admit them. Each cites its own id and is on no release list.
  // Ledger BM-224. CTO ruling 2026-12-29, owner confirms before main
  // Landing of 2027-01-01: each operation cites its own pending id, is on no release
  // list and is refused until the owner registers the row. Ledger BM-242.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'alumni.contribution.linkable_payment.list',
    requirement: 'alumni.contribution.linkable_payment.list',
    binding: 'GET /api/v1/alumni/contributions/finance-links/payments',
    ledger: 'BM-242',
  },
  {
    operation: 'alumni.contribution.link-finance',
    requirement: 'alumni.contribution.link-finance',
    binding: 'POST /api/v1/alumni/contributions/finance-links',
    ledger: 'BM-242',
  },
  {
    operation: 'file.evidence_hold.manage',
    requirement: 'PENDING-J163',
    binding: 'GET /api/v1/governed/evidence-holds',
    ledger: 'BM-242',
  },
  {
    operation: 'file.evidence_hold.draft',
    requirement: 'PENDING-J163',
    binding: 'POST /api/v1/governed/evidence-holds/draft',
    ledger: 'BM-242',
  },
  {
    operation: 'file.evidence_hold.publish',
    requirement: 'PENDING-J163',
    binding: 'POST /api/v1/governed/evidence-holds/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'file.evidence_hold.withdraw',
    requirement: 'PENDING-J163',
    binding: 'POST /api/v1/governed/evidence-holds/withdraw',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.webhook_retention.manage',
    requirement: 'PENDING-J198',
    binding: 'GET /api/v1/governed/webhook-retention',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.webhook_retention.draft',
    requirement: 'PENDING-J198',
    binding: 'POST /api/v1/governed/webhook-retention/draft',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.webhook_retention.publish',
    requirement: 'PENDING-J198',
    binding: 'POST /api/v1/governed/webhook-retention/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.webhook_retention.withdraw',
    requirement: 'PENDING-J198',
    binding: 'POST /api/v1/governed/webhook-retention/withdraw',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.job_retention.manage',
    requirement: 'PENDING-J202',
    binding: 'GET /api/v1/governed/job-retention',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.job_retention.draft',
    requirement: 'PENDING-J202',
    binding: 'POST /api/v1/governed/job-retention/draft',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.job_retention.publish',
    requirement: 'PENDING-J202',
    binding: 'POST /api/v1/governed/job-retention/publish',
    ledger: 'BM-242',
  },
  {
    operation: 'ops.job_retention.withdraw',
    requirement: 'PENDING-J202',
    binding: 'POST /api/v1/governed/job-retention/withdraw',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.regulator_authority_draft.create',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/regulators/:id/authority-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.accreditor_vocabulary_draft.create',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/accreditors/:id/vocabulary-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.certification_rule_draft.create',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/programmes/:id/certification-rule-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.regulator_authority_draft.publish',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding:
      'POST /api/v1/tvet/regulator-authority-drafts/:draftId/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.regulator_authority_draft.end',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/regulator-authority-drafts/:draftId/endings',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.accreditor_vocabulary_draft.publish',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding:
      'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/publications',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.accreditor_vocabulary_draft.end',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/endings',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.certification_rule_draft.publish',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding:
      'POST /api/v1/tvet/certification-rule-drafts/:draftId/publications',
    ledger: 'BM-242',
  },
  // PENDING REGISTRATION (ledger BM-402): the operator screen acts and reads. Reason: no registered id names these reads alone.
  // no accepted review on file.
  {
    operation: 'platform.tenant.choices.read',
    requirement: 'BP-OPERATOR-LIST-TENANTS-001',
    binding: 'GET /api/v1/platform/tenant-choices',
    ledger: 'BM-402',
  },
  {
    operation: 'platform.tenant.subscription.read',
    requirement: 'BP-OPERATOR-READ-SUBSCRIPTION-001',
    binding: 'GET /api/v1/platform/tenant-choices/:tenantId/subscription',
    ledger: 'BM-402',
  },
  {
    operation: 'saas.suspend.list',
    requirement: 'BP-OPERATOR-LIST-SUSPENSIONS-001',
    binding:
      'GET /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions',
    ledger: 'BM-402',
  },
  {
    operation: 'saas.trial.offer_list',
    requirement: 'BP-OPERATOR-LIST-TRIAL-OFFERS-001',
    binding: 'GET /api/v1/platform/tenants/:tenantId/trial-offers',
    ledger: 'BM-402',
  },
  {
    operation: 'saas.trial.start',
    requirement: 'BP-OPERATOR-START-TRIAL-001',
    binding: 'POST /api/v1/platform/tenants/:tenantId/trials',
    ledger: 'BM-402',
  },
  {
    operation: 'saas.suspend.apply',
    requirement: 'BP-OPERATOR-SUSPEND-TERMS-001',
    binding: 'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions',
    ledger: 'BM-402',
  },
  {
    operation: 'saas.suspend.lift',
    requirement: 'BP-OPERATOR-LIFT-TERMS-001',
    binding: 'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions/:suspensionId/lift',
    ledger: 'BM-402',
  },
  // Feature 38 FR-015: the producer of handover authorities had no row. Ledger
  // BM-242; no verifier report yet (built-not-verified.tsv,
  // feature/build-campus-services-20261229); supervisor ruling 2026-12-23,
  // owner confirms before main.
  {
    operation: 'tvet.certification_rule_draft.end',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'POST /api/v1/tvet/certification-rule-drafts/:draftId/endings',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.regulator_authority_draft.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/regulator-authority-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.accreditor_vocabulary_draft.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/accreditor-vocabulary-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.certification_rule_draft.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/certification-rule-drafts',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.certification_rule_programme.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/certification-rule-programmes',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.regulator_authority_version.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/regulator-authority-versions',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.accreditor_vocabulary_version.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/accreditor-vocabulary-versions',
    ledger: 'BM-242',
  },
  {
    operation: 'tvet.certification_rule_version.list',
    requirement: 'BP-TVET-AUTHORITY-DATA-001',
    binding: 'GET /api/v1/tvet/programmes/:id/certification-rule-versions',
    ledger: 'BM-242',
  },
  {
    operation: 'university.curriculum_rule_version.list',
    requirement: 'BP-CURRICULUM-RULE-READ-001',
    binding: 'GET /api/v1/university/programmes/:id/curriculum-rule-versions',
    ledger: 'BM-242',
  },
  {
    operation: 'enrolment.prerequisite.list',
    requirement: 'BP-ENROLMENT-PREREQUISITE-READ-001',
    binding: 'GET /api/v1/enrolment-prerequisites',
    ledger: 'BM-242',
  },
  {
    operation: 'enrolment.prerequisite-policy.published-kinds',
    requirement: 'BP-ENROLMENT-PREREQUISITE-READ-001',
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
    ledger: 'BM-242',
  },
  // operator release control: BM-242 J032/J034, distinct pending bindings, no List C admission.
  // merge-receipts/verifier-operator-release-192eb45455.json
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    operation: 'saas.trial.start',
    requirement: 'BP-OPERATOR-START-TRIAL-001',
    binding: 'POST /api/v1/platform/tenants/:tenantId/trials',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.suspend.apply',
    requirement: 'BP-OPERATOR-SUSPEND-TERMS-001',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions',
    ledger: 'BM-242',
  },
  {
    operation: 'saas.suspend.lift',
    requirement: 'BP-OPERATOR-LIFT-TERMS-001',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions/:suspensionId/lift',
    ledger: 'BM-242',
  },
] as const;

const product = (path: string): string =>
  readFileSync(resolve(__dirname, '../../../docs/product', path), 'utf8');

/** `requirement_id` is the fourth column of the register. */
const registered = new Set(
  product('PRODUCT_REQUIREMENT_REGISTER.csv')
    .split('\n')
    .slice(1)
    .map((line) => line.split(',')[3]),
);

const profile = product('release-profiles/FIRST_SCHOOL_PORTAL_V1.md');
const listA = new Set(
  [
    ...profile
      .slice(profile.indexOf('\n### A. '), profile.indexOf('\n### B. '))
      .matchAll(/^\| \d+ \| `(BP-[A-Z0-9-]+)` \|/gm),
  ].map((match) => match[1]),
);

/** The release controls the code's own release lists name. */
const controls = [...releaseLists().requirementIds].filter((id) =>
  id.startsWith('BP-RELEASE-'),
);

const onListA = (id: string): boolean => registered.has(id) && listA.has(id);

/** Pending only as the listed operation citing the listed requirement. */
const pending = (entry: {
  catalogue_operation_id: string;
  requirement_id: string;
}): boolean =>
  PENDING_REGISTRATION.some(
    (row) =>
      row.operation === entry.catalogue_operation_id &&
      row.requirement === entry.requirement_id,
  );

const cites = (entry: {
  catalogue_operation_id: string;
  requirement_id: string;
}): string => `${entry.catalogue_operation_id} cites ${entry.requirement_id}`;

describe('INV-AUTHZ-566 release list and catalogue cite registered rows', () => {
  it.each([
    'academic.structure.manage',
    'university.course.draft',
    'university.course.publish',
  ])('J103 AC3 %s projects only through its own pending row', (operation) => {
    const row = PENDING_REGISTRATION.find(
      (entry) => entry.operation === operation,
    );
    expect(row).toBeDefined();
    expect(releaseRequirementOf(operation)).toBe(row?.requirement);
  });
  it('reads a register, a list A and the controls, none empty', () => {
    expect(registered.size).toBeGreaterThan(100);
    expect(listA.size).toBeGreaterThan(0);
    expect(controls).toEqual(['BP-RELEASE-TCB-001']);
    expect(controls.filter((id) => !registered.has(id))).toEqual([]);
  });

  it('the list rule: every LIST_A id is a register row on profile list A', () => {
    expect(LIST_A_OPERATION_IDS.filter((id) => !onListA(id))).toEqual([]);
  });

  it('the entries rule: every catalogue entry cites a register row', () => {
    expect(RELEASE_CATALOGUE_ENTRIES.length).toBeGreaterThan(0);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => !registered.has(entry.requirement_id) && !pending(entry),
      ).map(cites),
    ).toEqual([]);
  });

  it('the entries rule: every entry a root can enable cites a list A row or a release control', () => {
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    const enableable = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
      reachable.has(entry.catalogue_operation_id),
    );
    expect(enableable.length).toBeGreaterThan(0);
    expect(
      enableable
        .filter(
          (entry) =>
            !onListA(entry.requirement_id) &&
            !controls.includes(entry.requirement_id) &&
            !pending(entry),
        )
        .map(cites),
    ).toEqual([]);
  });

  it('the pending list is printed, holds no registered row and matches the catalogue', () => {
    console.log(
      `PENDING_REGISTRATION (${PENDING_REGISTRATION.length}, empty before main):\n${PENDING_REGISTRATION.map(
        (row) => `${row.ledger} ${row.operation} ${row.requirement}`,
      ).join('\n')}`,
    );
    expect(
      PENDING_REGISTRATION.filter((row) => registered.has(row.requirement)),
    ).toEqual([]);
    expect(new Set(PENDING_REGISTRATION.map((row) => row.operation)).size).toBe(
      PENDING_REGISTRATION.length,
    );
    for (const row of PENDING_REGISTRATION)
      for (const entry of RELEASE_CATALOGUE_ENTRIES.filter(
        (each) => each.catalogue_operation_id === row.operation,
      ))
        expect([entry.requirement_id, entry.binding]).toEqual([
          row.requirement,
          row.binding,
        ]);
  });

  it('BM-296 names the pending cohort read exactly once', () => {
    const pendingReads = PENDING_REGISTRATION.filter(
      (row) => row.binding === 'GET /api/v1/academic/cohorts',
    );
    expect(pendingReads).toHaveLength(1);
    const [cohortRead] = pendingReads;
    expect(registered.has(cohortRead.requirement)).toBe(false);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.catalogue_operation_id === cohortRead.operation,
      ).map((entry) => [entry.requirement_id, entry.binding]),
    ).toEqual([[cohortRead.requirement, cohortRead.binding]]);
  });

  it.each(PENDING_REGISTRATION)(
    'a release-restricted runtime refuses $operation with nothing admitted',
    (row) => {
      // No boot rule serves the binding without a manifest.
      expect(
        decideCatalogueGate({
          binding: row.binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      const production = jest.replaceProperty(
        process.env,
        'NODE_ENV',
        'production',
      );
      try {
        const guard = new ReleaseAdmissionGuard(new Reflector());
        const context = new ExecutionContextHost(
          [],
          class PendingRoute {},
          () => undefined,
        );
        expect(() => guard.canActivate(context)).toThrow(
          ServiceUnavailableException,
        );
      } finally {
        production.restore();
      }
    },
  );

  it.each<IdentityRequirementId>([
    'BP-INVITATION-REISSUE-001',
    'BP-IDENTITY-RECOVERY-ASSIST-001',
  ])(
    'a release-restricted runtime keeps the identity gate of %s closed',
    (requirement) => {
      const restricted = { NODE_ENV: 'production' };
      const admission = resolveStagingReleaseAdmission(restricted);
      expect(() =>
        assertRequirementAdmitted(requirement, admission.admitted),
      ).toThrow('This operation is not available in this release.');
      expect(() =>
        resolveStagingReleaseAdmission({
          ...restricted,
          RELEASE_BOOT_POLICY_FILE: '/nonexistent',
        }),
      ).toThrow('Staging release authority refused in restricted runtime');
    },
  );
});
