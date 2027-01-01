import {
  OPERATION_CLASSES,
  validateCatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import { LEGACY_GENERIC_SYNC_OPERATION_IDS } from '../common/graph-typed-offline-policy-helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { catalogueDigest } from './release-catalogue.tokens';

/**
 * FR-007 (BP-RELEASE-OPERATIONS-001): a closed, versioned catalogue gives
 * every executable operation ONE immutable catalogue_operation_id mapped to
 * its artifact member, requirement, acceptance criteria, scope, dependencies,
 * data class, idempotency/effect class, gates, audit policy, signals,
 * recovery path and authorization contract.
 */

/** Pinned id -> binding map: renaming or re-pointing an id must fail here. */
const PINNED: Record<string, string> = {
  // J145/J146: pin disabled school decision routes pending registration.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.access.list': 'GET /api/v1/lms/access/:family',
  'lms.access.draft': 'POST /api/v1/lms/access/:family/drafts',
  'lms.access.publish': 'POST /api/v1/lms/access/:family/publication',
  'platform.feature_catalogue.list': 'GET /api/v1/platform/feature-catalogue',
  'platform.feature_catalogue.draft': 'POST /api/v1/platform/feature-catalogue',
  'platform.feature_catalogue.publish':
    'POST /api/v1/platform/feature-catalogue/:id/publications',
  // J158/J159 BM-242 pending: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'tertiary.registration_rules.history':
    'GET /api/v1/tertiary/registration-rules/:family',
  'tertiary.registration_rules.record':
    'POST /api/v1/tertiary/registration-rules/:family',
  // J143/J144/J190 BM-242: pending registration, no release admission.
  // merge-receipts/verifier-codex-old-governance-a9a6d453e8.json
  // supervisor ruling 2026-12-23, owner confirms before main
  'lms.governance.record.sources': 'GET /api/v1/lms/governance/:family/sources',
  'lms.governance.record.history':
    'GET /api/v1/lms/governance/:family/versions',
  'lms.governance.record.publish':
    'POST /api/v1/lms/governance/:family/versions',
  // BM-348: pin the disabled calendar and programme enrolment bindings.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'tertiary.academic_period.draft':
    'POST /api/v1/tertiary/academic-periods/drafts',
  'tertiary.academic_period.drafts':
    'GET /api/v1/tertiary/academic-periods/drafts',
  'tertiary.academic_period.effective':
    'GET /api/v1/tertiary/academic-periods/:periodKey/effective',
  'tertiary.academic_period.publish':
    'POST /api/v1/tertiary/academic-periods/versions',
  'tertiary.academic_period.versions':
    'GET /api/v1/tertiary/academic-periods/:periodKey/versions',
  'tertiary.enrolment.allocate':
    'POST /api/v1/tertiary/enrolments/:id/admission-identifier',
  'tertiary.enrolment.create': 'POST /api/v1/tertiary/enrolments',
  'tertiary.enrolment.list': 'GET /api/v1/tertiary/enrolments',
  'tertiary.enrolment.offers': 'GET /api/v1/tertiary/enrolments/offers',
  // BM-242: pin the nine provisional fund bindings, no release membership.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'finance.restricted_fund.draft': 'POST /api/v1/finance/restricted-funds',
  'finance.restricted_fund.update':
    'PATCH /api/v1/finance/restricted-funds/:id',
  'finance.restricted_fund.approve':
    'POST /api/v1/finance/restricted-funds/:id/approve',
  'finance.restricted_fund.close':
    'POST /api/v1/finance/restricted-funds/:id/close',
  'finance.restricted_fund.list': 'GET /api/v1/finance/restricted-funds',
  'finance.restricted_fund.read': 'GET /api/v1/finance/restricted-funds/:id',
  'finance.fund_allocation.settlement.list':
    'GET /api/v1/finance/fund-allocations/settlements',
  'finance.fund_allocation.create': 'POST /api/v1/finance/fund-allocations',
  'finance.fund_allocation.correct':
    'POST /api/v1/finance/fund-allocations/:id/corrections',
  // J175: the two contribution link bindings, no release membership.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'alumni.contribution.linkable_payment.list':
    'GET /api/v1/alumni/contributions/finance-links/payments',
  'alumni.contribution.link-finance':
    'POST /api/v1/alumni/contributions/finance-links',
  'platform.plan_entitlements.list': 'GET /api/v1/platform/plan-entitlements',
  'platform.plan_entitlements.choices':
    'GET /api/v1/platform/plan-entitlements/choices',
  'platform.plan_entitlements.read':
    'GET /api/v1/platform/plan-entitlements/:id',
  'platform.plan_entitlements.draft': 'POST /api/v1/platform/plan-entitlements',
  'platform.plan_entitlements.publish':
    'POST /api/v1/platform/plan-entitlements/:id/publish',
  'owner.billing.contract_read': 'GET /api/v1/owner/billing/contract',
  // J035/J041/J042: pending registration, no release admission.
  // merge-receipts/verifier-owner-claims-ee215018e4.json
  // supervisor ruling 2026-12-23, owner confirms before main
  'tenant.cancellation.read':
    'GET /api/v1/platform/tenants/:tenantId/cancellations',
  'tenant.slug.read': 'GET /api/v1/platform/tenants/:tenantId/slug-claims',
  'tenant.domain.read': 'GET /api/v1/platform/tenants/:tenantId/domain-claims',
  'tenant.slug.confirm':
    'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/confirm',
  'tenant.slug.release':
    'POST /api/v1/platform/tenants/:tenantId/slug-claims/:claimId/release',
  'tenant.domain.verify':
    'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/verify',
  'tenant.domain.rotate':
    'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/rotate',
  'tenant.domain.remove':
    'POST /api/v1/platform/tenants/:tenantId/domain-claims/:claimId/remove',
  'university.research_thesis.submit':
    'POST /api/v1/university/research/:id/submissions',
  'university.research_thesis.own_project_list':
    'GET /api/v1/university/research/own/projects',
  'university.research_thesis.dvc_list': 'GET /api/v1/university/dvc/thesis',
  'university.research_thesis.dvc_stats': 'GET /api/v1/university/dvc/stats',
  'university.research_thesis.dvc_pending_list':
    'GET /api/v1/university/dvc/pending/thesis',
  // Features 55 and 56, pending registration (ledger BM-242), deny-only.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'ops.signals.read': 'GET /api/v1/ops/signals',
  'provider.callback.receipt.list':
    'GET /api/v1/integrations/callbacks/receipts',
  'api.replay.effect.indeterminate_list':
    'GET /api/v1/api-replay/effects/indeterminate',
  'provider.callback.receipt.read':
    'GET /api/v1/integrations/callbacks/receipts/:id',
  'provider.callback.reconcile':
    'POST /api/v1/integrations/callbacks/receipts/:id/reconcile',
  'api.replay.status.read': 'GET /api/v1/api-replay/intents/:intentId',
  'api.replay.effect.reconcile':
    'POST /api/v1/api-replay/effects/:effectId/reconcile',
  // P5-44 institution set-up and country profile rows, ledger BM-242.
  'institution.setup.create': 'POST /api/v1/organization/institutions',
  'institution.taxonomy_draft.save':
    'POST /api/v1/organization/institutions/:id/taxonomy-drafts',
  'institution.taxonomy_draft.read':
    'GET /api/v1/organization/institutions/:id/taxonomy-draft',
  'institution.taxonomy_version.publish':
    'POST /api/v1/organization/institutions/:id/taxonomy-publications',
  'institution.taxonomy_version.list':
    'GET /api/v1/organization/institutions/:id/taxonomy-versions',
  'institution.operation_access.read':
    'GET /api/v1/organization/institutions/:id/operations/:operation/access',
  'institution.policy_draft.save':
    'POST /api/v1/organization/institutions/:id/policy/drafts',
  'institution.policy_draft.read':
    'GET /api/v1/organization/institutions/:id/policy/draft',
  'institution.policy_version.publish':
    'POST /api/v1/organization/institutions/:id/policy/publications',
  'institution.policy_version.list':
    'GET /api/v1/organization/institutions/:id/policy/history',
  'settings.country_profile.list': 'GET /api/v1/settings/country-profiles',
  'settings.country_profile.version_read':
    'GET /api/v1/settings/country-profiles/:code/versions/:version',
  'settings.country_profile.selection_read':
    'GET /api/v1/settings/country-profile',
  'settings.country_profile.select': 'PUT /api/v1/settings/country-profile',
  'settings.locale.contact_check':
    'POST /api/v1/settings/locale/validate-contact',
  'settings.locale.name_check': 'POST /api/v1/settings/locale/validate-name',
  'settings.labels.manage': 'PUT /api/v1/settings/locale/labels',
  'platform.country_profile.publish':
    'PUT /api/v1/platform/country-profiles/:code',
  // Feature 36 tenant lifecycle rows (J035/J036/J041-J043).
  'platform.tenant.cancel':
    'POST /api/v1/platform/tenants/:tenantId/cancellations',
  'platform.tenant.delete':
    'POST /api/v1/platform/tenants/:tenantId/deletion-plans',
  'tenant.domain.claim':
    'POST /api/v1/platform/tenants/:tenantId/domain-claims',
  'tenant.lifecycle.read': 'GET /api/v1/platform/tenants/:tenantId/lifecycle',
  'tenant.slug.claim': 'POST /api/v1/platform/tenants/:tenantId/slug-claims',
  'organization.school.create': 'POST /api/v1/organization/schools',
  'organization.school.rename':
    'POST /api/v1/organization/schools/:id/name-versions',
  'organization.school.archive':
    'POST /api/v1/organization/schools/:id/archive',
  'organization.school.move': 'POST /api/v1/organization/schools/:id/move',
  'organization.school.topology_read':
    'GET /api/v1/organization/school-topology',
  'organization.staff.transfer': 'POST /api/v1/organization/staff-transfers',
  'organization.staff.transfer_candidates_read':
    'GET /api/v1/organization/staff-transfers/candidates',
  // J203, BM-242: retained metadata, no release identity. Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'sync.retained_report.list': 'GET /api/v1/sync/retained-reports',
  'sync.retained_report.read': 'GET /api/v1/sync/retained-reports/:reportId',
  'sync.retention_rule.draft': 'POST /api/v1/sync/retention-rules/draft',
  'sync.retention_rule.publish': 'POST /api/v1/sync/retention-rules/publish',
  'sync.retention_rule.state': 'GET /api/v1/sync/retention-rules',
  'sync.retention_rule.terminate':
    'POST /api/v1/sync/retention-rules/terminate',
  'university.course.list': 'GET /api/v1/university/course-catalogue/courses',
  // BM-242 scoped structure only; no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.structure.faculties': 'GET /api/v1/university/structure/faculties',
  'academic.structure.departments':
    'GET /api/v1/university/structure/departments',
  'academic.structure.manage': 'POST /api/v1/university/faculties',
  'academic.structure.faculty_rename': 'PATCH /api/v1/university/faculties/:id',
  'academic.structure.department_create': 'POST /api/v1/university/departments',
  'academic.structure.department_rename':
    'PATCH /api/v1/university/departments/:id',
  'academic.structure.department_end':
    'DELETE /api/v1/university/departments/:id',
  'university.course.draft_list':
    'GET /api/v1/university/course-catalogue/drafts',
  'university.course.department_list':
    'GET /api/v1/university/course-catalogue/departments',
  'university.course.draft': 'POST /api/v1/university/course-catalogue/drafts',
  'university.course.draft_edit':
    'PUT /api/v1/university/course-catalogue/drafts/:draftId',
  'university.course.draft_discard':
    'POST /api/v1/university/course-catalogue/drafts/:draftId/discard',
  'university.course.publish':
    'POST /api/v1/university/course-catalogue/drafts/:draftId/publish',
  'university.course.retire':
    'POST /api/v1/university/course-catalogue/courses/:courseId/retire',
  // Operator-roster operations (ledger BM-242, order O97).
  'saas.cancellation_terms.organizations':
    'GET /api/v1/platform/cancellation-terms/organizations',
  'saas.cancellation_terms.list':
    'GET /api/v1/platform/cancellation-terms/:tenantId/versions',
  'saas.cancellation_terms.draft':
    'POST /api/v1/platform/cancellation-terms/:tenantId/versions',
  'saas.cancellation_terms.publish':
    'POST /api/v1/platform/cancellation-terms/:tenantId/versions/:versionId/publications',
  'saas.catalog.offer_list': 'GET /api/v1/platform/commercial-offers',
  'saas.catalog.offer_draft': 'POST /api/v1/platform/commercial-offers',
  'saas.catalog.offer_approve':
    'POST /api/v1/platform/commercial-offers/:offerId/approve',
  'profile.claims.check': 'POST /api/v1/profile/claims/check',
  'profile.budget.record': 'POST /api/v1/profile/budgets',
  'profile.locale.admit': 'POST /api/v1/profile/locales/:locale/admission',
  // Feature 55 J163, J198, J202: immutable bindings, not release admission.
  // Review: no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'file.evidence_hold.manage': 'GET /api/v1/governed/evidence-holds',
  'file.evidence_hold.draft': 'POST /api/v1/governed/evidence-holds/draft',
  'file.evidence_hold.publish': 'POST /api/v1/governed/evidence-holds/publish',
  'file.evidence_hold.withdraw':
    'POST /api/v1/governed/evidence-holds/withdraw',
  'ops.job_retention.manage': 'GET /api/v1/governed/job-retention',
  'ops.job_retention.draft': 'POST /api/v1/governed/job-retention/draft',
  'ops.job_retention.publish': 'POST /api/v1/governed/job-retention/publish',
  'ops.job_retention.withdraw': 'POST /api/v1/governed/job-retention/withdraw',
  'ops.webhook_retention.manage': 'GET /api/v1/governed/webhook-retention',
  'ops.webhook_retention.draft':
    'POST /api/v1/governed/webhook-retention/draft',
  'ops.webhook_retention.publish':
    'POST /api/v1/governed/webhook-retention/publish',
  'ops.webhook_retention.withdraw':
    'POST /api/v1/governed/webhook-retention/withdraw',
  'ops.signal_inventory.approve': 'POST /api/v1/ops/signal-inventories',
  'ops.signal_inventory.draft': 'POST /api/v1/ops/signal-inventory-drafts',
  'release.manifest.admit': 'POST /api/v1/control/manifests',
  'release.manifest.transition':
    'POST /api/v1/control/manifests/:id/transitions',
  'release.manifest.read': 'GET /api/v1/control/manifests',
  'release.cohort.read': 'GET /api/v1/control/cohorts',
  'publication.policy.current.read':
    'GET /api/v1/academic-publication/policy/current',
  'identity.self.roles.read': 'GET /api/v1/auth/roles',
  'identity.self.password_status.read': 'GET /api/v1/users/me/password-status',
  'identity.self.profile.read': 'GET /api/v1/users/me/profile',
  'identity.self.capabilities.read': 'GET /api/v1/me/capabilities',
  'platform.tenant.restrict':
    'POST /api/v1/platform/tenants/:tenantId/restrictions',
  'platform.tenant.restriction_lift':
    'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
  'operations.signal.journey.read': 'GET /api/v1/ops/signals/:journey',
  // Wave c2 boarding and staff assignments; listing is not enabling.
  'boarding.welfare_assignments.decide':
    'POST /api/v1/boarding/schools/:schoolId/welfare-assignments/decisions',
  'boarding.welfare_assignments.history':
    'GET /api/v1/boarding/schools/:schoolId/welfare-assignments',
  'boarding.placement_assignments.decide':
    'POST /api/v1/boarding/schools/:schoolId/placement-assignments/decisions',
  'boarding.placement_assignments.history':
    'GET /api/v1/boarding/schools/:schoolId/placement-assignments',
  'staff.hr_assignments.decide':
    'POST /api/v1/staff/schools/:schoolId/hr-assignments/decisions',
  'staff.hr_assignments.history':
    'GET /api/v1/staff/schools/:schoolId/hr-assignments',
  'platform.tenant.subscription_activate':
    'POST /api/v1/platform/tenants/:tenantId/subscriptions',
  'platform.pricing.version.list': 'GET /api/v1/platform/pricing/versions',
  'platform.pricing.version.in_force_read':
    'GET /api/v1/platform/pricing/versions/in-force',
  'platform.pricing.version.draft': 'POST /api/v1/platform/pricing/versions',
  'platform.pricing.version.approve':
    'POST /api/v1/platform/pricing/versions/:draftId/approve',
  'platform.pricing.school_offer.draft':
    'POST /api/v1/platform/pricing/schools/:schoolId/offers',
  'platform.pricing.school_offer.approve':
    'POST /api/v1/platform/pricing/school-offers/:offerId/approve',
  'platform.tenant.activation_offers_read':
    'GET /api/v1/platform/tenants/:tenantId/activation-offers',
  // Amendment 6: exact scheduler trigger bindings; no neighbouring route inherits admission.
  'scheduler.jobs.drain': 'GET /api/v1/internal/jobs/drain',
  'scheduler.payments.cleanup': 'GET /api/v1/internal/cron/payment-cleanup',
  'scheduler.subscriptions.lifecycle':
    'GET /api/v1/internal/cron/subscription-lifecycle',
  'scheduler.events.retention':
    'GET /api/v1/internal/cron/event-feed-retention',
  'scheduler.communication.outbox': 'GET /api/v1/internal/cron/comm-outbox',
  'scheduler.principals.exit_fence':
    'GET /api/v1/internal/cron/principal-exit-fence',
  'scheduler.exports.generate':
    'GET /api/v1/internal/cron/cohort-export-generate',
  'scheduler.communication.evidence_expiry':
    'GET /api/v1/internal/cron/comm-evidence-expiry',
  'scheduler.audit.integrity': 'GET /api/v1/internal/cron/audit-integrity',
  'scheduler.attendance.notice_dispatch':
    'GET /api/v1/internal/cron/tertiary-notice-dispatch',
  // SEC-090/092: immutable binding for the tenant-only, identifier-free read.
  'security.lockouts.read': 'GET /api/v1/security/lockouts',
  // Feature 09 inbox: listed DISABLED; the caller's own rows only.
  'notification.inbox.list': 'GET /api/v1/notifications',
  'notification.inbox.unread-count': 'GET /api/v1/notifications/unread-count',
  'notification.inbox.mark-read': 'POST /api/v1/notifications/:id/read',
  'communication.capability.self.read':
    'GET /api/v1/communication/capabilities',
  'communication.dispatch.accept': 'POST /api/v1/communication/dispatches',
  'conduct.safety_assignment.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-assignments',
  'enrolment.existing_batch.validate': 'POST /api/v1/enrolment-batches',
  'enrolment.existing_batch.commit':
    'POST /api/v1/enrolment-batches/:batchId/commit',
  'enrolment.existing_batch.read': 'GET /api/v1/enrolment-batches/:batchId',
  'enrolment.existing_batch.items':
    'GET /api/v1/enrolment-batches/:batchId/items',
  'enrolment.existing_batch.cancel':
    'POST /api/v1/enrolment-batches/:batchId/cancel',
  'meta.health.liveness': 'GET /api/v1/health',
  'meta.health.readiness': 'GET /api/v1/health/detailed',
  'meta.version_policy.check': 'GET /api/v1/app/version-check',
  'public.lead.contact_submit': 'POST /api/v1/contact',
  'auth.bff.web_session_login': 'POST /api/v1/auth/web-session/login',
  'auth.bff.setup_complete': 'POST /api/v1/auth/web-session/setup/complete',
  'identity.platform_administrator.invitation_issue':
    'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
  'auth.bff.web_session_status': 'GET /api/v1/auth/web-session/status',
  'auth.bff.web_session_mfa_factors':
    'GET /api/v1/auth/web-session/mfa/factors',
  'auth.bff.web_session_mfa_enroll': 'POST /api/v1/auth/web-session/mfa/enroll',
  'auth.bff.web_session_mfa_replace':
    'POST /api/v1/auth/web-session/mfa/replace',
  'auth.bff.web_session_refresh': 'POST /api/v1/auth/web-session/refresh',
  'auth.bff.web_session_logout': 'POST /api/v1/auth/web-session/logout',
  'auth.oauth.provider_callback': 'POST /api/v1/auth/oauth/callback',
  'boarding.diet_limit.declare': 'POST /api/v1/boarding/diet-limits',
  'boarding.diet_limit.list': 'GET /api/v1/boarding/diet-limits',
  'boarding.diet_limit.withdraw':
    'POST /api/v1/boarding/diet-limits/:id/withdraw',
  'release.authority.admit_artifact':
    'POST /api/v1/release-authority/manifests/admit-artifact',
  'release.authority.admit_profile':
    'POST /api/v1/release-authority/manifests/admit-profile',
  'release.authority.transition':
    'POST /api/v1/release-authority/manifests/transitions',
  'release.authority.recover':
    'POST /api/v1/release-authority/manifests/recover',
  'release.authority.lookup': 'GET /api/v1/release-authority/intents/:intentId',
  'release.authority.change_cohort':
    'POST /api/v1/release-authority/cohorts/changes',
  'platform.tenant.provision': 'POST /api/v1/platform/tenants/provision',
  'auth.bff.web_session_elevate': 'POST /api/v1/auth/web-session/elevate',
  'auth.bff.web_session_mfa_challenge':
    'POST /api/v1/auth/web-session/mfa/challenge',
  'auth.bff.web_session_mfa_verify': 'POST /api/v1/auth/web-session/mfa/verify',
  'release.control.admit_manifest': 'POST /api/v1/release-control/admissions',
  'release.control.activate_manifest':
    'POST /api/v1/release-control/activations',
  'release.control.rollback_manifest': 'POST /api/v1/release-control/rollbacks',
  'release.control.emergency_disable':
    'POST /api/v1/release-control/emergency-disable',
  'release.control.list_receipts': 'GET /api/v1/release-control/receipts',
  'sync.reconciliation.conflict_read': 'GET /api/v1/sync/conflicts/:table/:id',
  'legacy.sync.table_push': 'POST /api/v1/sync/:table',
  'legacy.sync.record_create': 'POST /api/v1/sync/record/:table',
  'legacy.sync.record_update': 'PATCH /api/v1/sync/record/:table/:id',
  'legacy.sync.record_delete': 'DELETE /api/v1/sync/record/:table/:id',
  'legacy.sync.offline_pack': 'POST /api/v1/sync/offline-pack',
  // Finance bindings (feature 18 rows, then feature 19 rows): listed, never admitted
  // without an activated manifest that names the exact id.
  'finance.settlement.record_manual': 'POST /api/v1/finance/settlements/manual',
  'finance.settlement.get': 'GET /api/v1/finance/settlements/:id',
  'finance.correction.prepare': 'POST /api/v1/finance/corrections',
  'finance.correction.approve': 'POST /api/v1/finance/corrections/:id/approve',
  'finance.correction.list': 'GET /api/v1/finance/corrections',
  'finance.correction.get': 'GET /api/v1/finance/corrections/:id',
  'finance.report.view': 'GET /api/v1/finance/ledger-reports/:kind',
  'finance.export.generate': 'POST /api/v1/finance/exports',
  'finance.export.retrieve': 'GET /api/v1/finance/exports/:id',
  'finance.export.revoke': 'POST /api/v1/finance/exports/:id/revoke',
  'finance.approval_policy.prepare': 'POST /api/v1/finance/approval-policies',
  'finance.approval_policy.approve':
    'POST /api/v1/finance/approval-policies/:id/approve',
  'finance.collection_policy.prepare':
    'POST /api/v1/finance/collection-policies',
  'finance.plan_agreement.propose': 'POST /api/v1/finance/plan-agreements',
  'finance.plan_agreement.accept':
    'POST /api/v1/finance/plan-agreements/:id/accept',
  'finance.plan_agreement.renegotiate':
    'POST /api/v1/finance/plan-agreements/:id/renegotiate',
  'finance.plan_agreement.missed':
    'POST /api/v1/finance/plan-agreements/:id/missed-installment',
  'finance.plan_referral.create':
    'POST /api/v1/finance/plan-agreements/:id/referrals',
  'finance.plan_referral.revoke':
    'POST /api/v1/finance/plan-referrals/:id/revoke',
  'finance.plan_referral.read': 'GET /api/v1/finance/plan-referrals/:id',
  'aid.policy.publish': 'POST /api/v1/aid/policies',
  'aid.application.submit': 'POST /api/v1/aid/applications',
  'aid.award.sponsor_link': 'POST /api/v1/aid/decisions/:id/sponsorships',
  'aid.award.sponsor_link_revoke': 'POST /api/v1/aid/sponsorships/:id/revoke',
  'aid.credit.sponsor_read': 'GET /api/v1/aid/sponsor-credits',
  'aid.decision.record': 'POST /api/v1/aid/decisions',
  'aid.credit.apply': 'POST /api/v1/aid/credits',
  'aid.appeal.submit': 'POST /api/v1/aid/appeals',
  'aid.appeal.decide': 'POST /api/v1/aid/appeals/:id/decide',
  'finance.fee_item.create': 'POST /api/v1/finance/fee-items',
  'finance.fee_item.supersede': 'POST /api/v1/finance/fee-items/:id/supersede',
  'finance.fee_policy_draft.create': 'POST /api/v1/finance/fee-policy-drafts',
  'finance.fee_policy_draft.revise':
    'PATCH /api/v1/finance/fee-policy-drafts/:id',
  'finance.fee_policy.publish':
    'POST /api/v1/finance/fee-policy-drafts/:id/publish',
  'finance.obligation.batch.create': 'POST /api/v1/finance/obligation-batches',
  'finance.obligation.batch.resume':
    'POST /api/v1/finance/obligation-batches/:id/resume',
  'finance.settlement.allocate':
    'POST /api/v1/finance/settlements/:id/allocations',
  'finance.credit.request': 'POST /api/v1/finance/credits',
  'finance.credit.decide': 'POST /api/v1/finance/credits/:id/decision',
  'finance.waiver.request': 'POST /api/v1/finance/waivers',
  'finance.waiver.decide': 'POST /api/v1/finance/waivers/:id/decision',
  'finance.provider.initiate': 'POST /api/v1/payments/intents',
  'finance.provider.reconcile': 'POST /api/v1/payments/intents/:id/reconcile',
  'finance.reversal.record': 'POST /api/v1/finance/reversals',
  'finance.reversal.decide': 'POST /api/v1/finance/reversals/:id/decision',
  'finance.reversal.list': 'GET /api/v1/finance/reversals',
  'finance.dispute.open': 'POST /api/v1/finance/disputes',
  'finance.dispute.resolve': 'POST /api/v1/finance/disputes/:id/resolution',
  'finance.refund.request': 'POST /api/v1/finance/refunds',
  'finance.due_policy.record': 'POST /api/v1/finance/due-policies',
  'finance.provider.callback':
    'POST /api/v1/payments/providers/:operationId/callbacks',
  // Academic publication staff read-backs (feature 01, list A rows 30-35):
  // supporting reads of a write duty, listed for the operation gate only.
  'publication.grade.published.read':
    'GET /api/v1/academic-publication/grades/published',
  // Reason: the two reads of the grade chain member (76c8b93981). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'publication.grade.awaiting.read':
    'GET /api/v1/academic-publication/grades/awaiting-publication',
  'publication.grade.draft.assessments.read':
    'GET /api/v1/academic-publication/grades/draft-assessments',
  'publication.grade.history.read':
    'GET /api/v1/academic-publication/grades/history/:learnerId',
  'publication.grade.draft.cohort.read':
    'GET /api/v1/academic-publication/grades/drafts/:assessmentId/cohort',
  // Learner batch input reference read (feature 96, INV-AUTHZ-046):
  // supporting read of the BP-LEARNER-ONBOARD-BATCH-001 create duty.
  'enrolment.batch.options.read': 'GET /api/v1/enrollments/batches/options',
  // Feature 09 FR-024.b: the moderation routes, DISABLED.
  'communication.moderation.case.list':
    'GET /api/v1/communication/moderation/cases',
  'communication.moderation.decision.remedy_targets':
    'GET /api/v1/communication/moderation/decisions/:decisionId/remedy-targets',
  'communication.moderation.case.read':
    'GET /api/v1/communication/moderation/cases/:reportId',
  'communication.moderation.case.triage':
    'POST /api/v1/communication/moderation/cases/:reportId/triage',
  'communication.moderation.case.decision':
    'POST /api/v1/communication/moderation/cases/:reportId/decision',
  'communication.moderation.case.appeal':
    'POST /api/v1/communication/moderation/cases/:reportId/appeal',
  'communication.moderation.case.appeal_outcome':
    'POST /api/v1/communication/moderation/cases/:reportId/appeal-outcome',
  'communication.moderation.decision.restrict':
    'POST /api/v1/communication/moderation/decisions/:decisionId/restrictions',
  'communication.moderation.decision.restore':
    'POST /api/v1/communication/moderation/decisions/:decisionId/restorations',
  // Feature 96 FR-013: the cohort-to-section link routes, DISABLED.
  'enrolment.cohort_section_link.draft':
    'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
  'enrolment.cohort_section_link.publish':
    'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
  'enrolment.cohort_section_link.section_options':
    'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options',
  'enrolment.cohort_section_link.list':
    'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links',
  // Invitations and role grants (FIRST_SCHOOL_PORTAL_V1 rows 10, 12, 13, 14).
  'identity.invitation.issue': 'POST /api/v1/identity/invitations',
  'identity.invitation.revoke': 'POST /api/v1/identity/invitations/:id/revoke',
  'guardian.access.paused.list': 'GET /api/v1/identity/me/guardian-access',
  'guardian.review.decide':
    'POST /api/v1/identity/schools/:organizationId/guardian-reviews',
  'guardian.review.list':
    'GET /api/v1/identity/schools/:organizationId/guardian-reviews',
  'identity.invitation.reissue':
    'POST /api/v1/identity/invitations/:id/reissue',
  'identity.recovery_link.issue':
    'POST /api/v1/identity/users/:userId/recovery-link',
  'access.role_grant.issue': 'POST /api/v1/access/role-grants',
  'access.role_grant.revoke': 'POST /api/v1/access/role-grants/:id/revocations',
  // The two mounted draft routes of the staff permission authority sources
  // (feature 30 FR-062), listed and not enabled.
  'profile.locale.evidence_submit':
    'POST /api/v1/profile/locales/:locale/evidence-submissions',
  'release.manifest.draft': 'POST /api/v1/control/manifest-drafts',
  // Feature 30 approver naming, listed and on no release list.
  'progression.policy.version.draft':
    'POST /api/v1/progression/policy-versions',
  'progression.policy.version.approve':
    'POST /api/v1/progression/policy-versions/:id/approve',
  'progression.policy.versions.list': 'GET /api/v1/progression/policy-versions',
  'progression.policy.version.read':
    'GET /api/v1/progression/policy-versions/:id',
  'progression.policy.reference.add':
    'POST /api/v1/progression/policy-references',
  'progression.policy.references.list':
    'GET /api/v1/progression/policy-references',
  'academic.assessment_definition.list': 'GET /api/v1/academic/assessments',
  'academic.assessment_assignment.list_school':
    'GET /api/v1/academic/assessment-assignments/school',
  'academic.assessment_assignment.list_mine':
    'GET /api/v1/academic/assessment-assignments',
  'students.picker.list': 'GET /api/v1/students/picker',
  'publication.policy.template.read':
    'GET /api/v1/academic-publication/policy/template',
  'publication.policy.draft.read':
    'GET /api/v1/academic-publication/policy/drafts/open',
  'publication.policy.draft.create':
    'POST /api/v1/academic-publication/policy/drafts',
  'publication.policy.sign':
    'POST /api/v1/academic-publication/policy/drafts/:id/sign',
  'classes.class.read': 'GET /api/v1/classes/:id',
  'identity.session.principal.revoke_all':
    'POST /api/v1/security/sessions/:userId/revoke-all',
  // Feature 04 FR-026 school policy set-up, listed and on no release list.
  'classes.class_form.class_list': 'GET /api/v1/classes/form/classes',
  'classes.class_form.grade_level_list':
    'GET /api/v1/classes/form/grade-levels',
  'enrolment.batch.create': 'POST /api/v1/enrollments/batches',
  'enrolment.batch.commit': 'POST /api/v1/enrollments/batches/:batchId/commit',
  'enrolment.batch.cancel': 'POST /api/v1/enrollments/batches/:batchId/cancel',
  'enrolment.batch.item.supersede':
    'POST /api/v1/enrollments/batches/:batchId/items/:itemIndex/supersede',
  'enrolment.batch.read': 'GET /api/v1/enrollments/batches/:batchId',
  'enrolment.batch.item.list': 'GET /api/v1/enrollments/batches/:batchId/items',
  'admissions.evidence_criteria.record.list':
    'GET /api/v1/admissions/schools/:organizationId/evidence-criteria/records',
  'admissions.evidence_criteria.record.create':
    'POST /api/v1/admissions/schools/:organizationId/evidence-criteria/records',
  'admissions.evidence_criteria.version.publish':
    'POST /api/v1/admissions/schools/:organizationId/evidence-criteria/publications',
  'admissions.offer_terms.record.list':
    'GET /api/v1/admissions/schools/:organizationId/offer-terms/records',
  'admissions.offer_terms.record.create':
    'POST /api/v1/admissions/schools/:organizationId/offer-terms/records',
  'admissions.offer_terms.version.publish':
    'POST /api/v1/admissions/schools/:organizationId/offer-terms/publications',
  'admissions.expiry_policy.record.list':
    'GET /api/v1/admissions/schools/:organizationId/expiry-policy/records',
  'admissions.expiry_policy.record.create':
    'POST /api/v1/admissions/schools/:organizationId/expiry-policy/records',
  'admissions.expiry_policy.version.publish':
    'POST /api/v1/admissions/schools/:organizationId/expiry-policy/publications',
  'admissions.capacity.record.list':
    'GET /api/v1/admissions/schools/:organizationId/capacity/records',
  'admissions.capacity.record.create':
    'POST /api/v1/admissions/schools/:organizationId/capacity/records',
  'admissions.capacity.version.publish':
    'POST /api/v1/admissions/schools/:organizationId/capacity/publications',
  'access.named_approver.read':
    'GET /api/v1/access/schools/:organizationId/approvers',
  'access.named_approver.issue':
    'POST /api/v1/access/schools/:organizationId/approvers',
  'access.named_approver.withdraw':
    'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
  // Feature 30 FR-086 school capability grants, listed and on no release list.
  'profile.operator_choices.schools':
    'GET /api/v1/profile/operator-choices/schools',
  'profile.operator_choices.profiles':
    'GET /api/v1/profile/operator-choices/profiles',
  'profile.operator_choices.cohorts':
    'GET /api/v1/profile/operator-choices/cohorts',
  'release.cohort_membership.signed_change_list':
    'GET /api/v1/control/cohort-memberships/drafts/:draftId/signed-changes',
  'access.school_capability.issue':
    'POST /api/v1/access/schools/:organizationId/capabilities',
  'access.school_capability.withdraw':
    'POST /api/v1/access/schools/:organizationId/capabilities/:id/withdrawals',
  // Feature 30 FR-095 to FR-097 named grant screen reads, on no release list.
  // Reason: the rows of the named grant reads member (4c4af65916). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'access.school_capability.catalogue.read':
    'GET /api/v1/access/schools/:organizationId/capabilities/catalogue',
  'access.school_capability.grant.read':
    'GET /api/v1/access/schools/:organizationId/capabilities/grants',
  'access.school_capability.grantee.read':
    'GET /api/v1/access/schools/:organizationId/capabilities/people',
  // Academic setup and enrolment (FIRST_SCHOOL_PORTAL_V1 rows 15-19, 21, 22).
  'learner.onboard.create':
    'POST /api/v1/schools/:organizationId/learner-onboarding',
  'academic.calendar.draft': 'POST /api/v1/academic/calendars',
  'academic.year.create': 'POST /api/v1/academic/calendar-years',
  'academic.year.choices_read': 'GET /api/v1/academic/calendar-years',
  'academic.assignment.staff_choices_read':
    'GET /api/v1/academic/assignments/staff-choices',
  'academic.calendar.publish': 'POST /api/v1/academic/calendars/:id/publish',
  'academic.grade_level.create': 'POST /api/v1/classes/grade-levels',
  // Feature 30 AS-GL1 (brief b1231): the Grade Levels screen's routes.
  'academic.grade_level.add': 'POST /api/v1/academic/grade-levels',
  'academic.grade_level.delete': 'DELETE /api/v1/academic/grade-levels/:id',
  'academic.grade_level.list': 'GET /api/v1/academic/grade-levels',
  'academic.grade_level.read': 'GET /api/v1/academic/grade-levels/:id',
  'academic.grade_level.schools': 'GET /api/v1/academic/grade-level-schools',
  'security.client_event.record': 'POST /api/v1/security/events',
  'academic.grade_level.update': 'PATCH /api/v1/academic/grade-levels/:id',
  'classes.class.create': 'POST /api/v1/classes',
  'academic.institution_level.set':
    'PUT /api/v1/organization/institution-level',
  'academic.level_structure.create': 'POST /api/v1/academic/level-structures',
  'academic.level_structure.supersede':
    'POST /api/v1/academic/level-structures/:id/supersede',
  'academic.subject.create': 'POST /api/v1/academic/subject-versions',
  'academic.subject.supersede':
    'POST /api/v1/academic/subject-versions/:id/supersede',
  'academic.subject.archive':
    'POST /api/v1/academic/subject-versions/:id/archive',
  // BP-GLOBAL-AC-006 school-date reads (read only, effect NONE).
  'academic.level_structure.in_force':
    'GET /api/v1/academic/level-structures/in-force',
  'academic.subject.in_force': 'GET /api/v1/academic/subject-versions/in-force',
  // Feature 24 LG-6 and LG-7: the reads the locale forms need.
  'academic.level_structure.list': 'GET /api/v1/academic/level-structures',
  'academic.level_structure.read': 'GET /api/v1/academic/level-structures/:id',
  'academic.subject.list': 'GET /api/v1/academic/subject-versions',
  'academic.subject.read': 'GET /api/v1/academic/subject-versions/:id',
  // J115, BM-242: pin the three new core designation bindings, not release admission.
  // Review: merge-receipts/verifier-old-academic-1fb8975992.json
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.subject_catalogue.draft': 'POST /api/v1/subject-catalogue/drafts',
  'academic.subject_catalogue.draft_list':
    'GET /api/v1/subject-catalogue/drafts',
  'academic.subject_catalogue.publish':
    'POST /api/v1/subject-catalogue/drafts/:draftId/publish',
  'academic.locale_policy.read': 'GET /api/v1/settings/locale-policy',
  'academic.cohort.publish': 'POST /api/v1/academic/cohorts',
  'academic.cohort.supersede':
    'POST /api/v1/academic/cohorts/:cohortKey/supersede',
  'academic.assignment.assign': 'POST /api/v1/academic/assignments',
  // Reason: the setup reads of member reads 2b (87a23b6c71) and the class
  // teacher routes, both writes among them, of member class teacher
  // (edb1da921a). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.assignment.staff_choices': 'GET /api/v1/academic/staff-choices',
  'academic.assignment.list': 'GET /api/v1/academic/assignments',
  'academic.class_teacher.list': 'GET /api/v1/academic/class-teachers',
  'academic.class_teacher.assign':
    'PUT /api/v1/academic/class-teachers/:sectionId',
  'academic.class_teacher.clear':
    'DELETE /api/v1/academic/class-teachers/:sectionId',
  'academic.calendar.list': 'GET /api/v1/academic/calendars',
  'academic.calendar.validation':
    'GET /api/v1/academic/calendars/:id/validation',
  'academic.cohort.list': 'GET /api/v1/academic/cohorts',
  'academic.assignment.supersede':
    'POST /api/v1/academic/assignments/:assignmentKey/supersede',
  'academic.assignment.end':
    'POST /api/v1/academic/assignments/:assignmentKey/end',
  // The read of who may be assigned, under the assignment requirement.
  // Ledger BM-147. Review file: merge-receipts/verifier-assign-holder-0ad48d5fce.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'timetable.assignable_teacher.list':
    'GET /api/v1/timetables/assign-teacher/candidates',
  'enrolment.prerequisite-policy.draft':
    'POST /api/v1/enrolment-prerequisite-policies',
  'enrolment.prerequisite-policy.publish':
    'POST /api/v1/enrolment-prerequisite-policies/:id/publish',
  'enrolment.prerequisite.authorize': 'POST /api/v1/enrolment-prerequisites',
  'enrolment.membership.create': 'POST /api/v1/enrolment-memberships',
  'enrolment.prerequisite-policy.published-kinds':
    'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
  'enrolment.prerequisite.list': 'GET /api/v1/enrolment-prerequisites',
  'university.research_catalogue.activation_list':
    'GET /api/v1/university/research-catalogue/:organizationId/activations',
  'university.research_catalogue.draft':
    'POST /api/v1/university/research-catalogue/:organizationId/activations/drafts',
  'university.research_catalogue.activate':
    'POST /api/v1/university/research-catalogue/:organizationId/activations',
  'university.research_catalogue.revoke':
    'POST /api/v1/university/research-catalogue/:organizationId/activations/:activationId/revoke',
  // Feature 31 FR-041/FR-042: the two reads behind the enrol action.
  // Reason: the rows of member J002 (4bab44a138). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'enrolment.membership.list': 'GET /api/v1/enrolment-memberships',
  'enrolment.prerequisite-policy.read':
    'GET /api/v1/enrolment-prerequisite-policies/published',
  // J081 BM-242: new bindings, no release admission.
  // supervisor ruling 2026-12-23, owner confirms before main
  'academic.options.list': 'GET /api/v1/subject-options',
  'academic.options.draft': 'POST /api/v1/subject-options/draft',
  'academic.options.publish': 'POST /api/v1/subject-options/publish',
  'academic.options.select': 'POST /api/v1/subject-options/select',
  'academic.options.confirm': 'POST /api/v1/subject-options/confirm',
  'academic.options.withdraw': 'POST /api/v1/subject-options/withdraw',
  'academic.options.mine': 'GET /api/v1/subject-options/mine',
  'academic.options.propose': 'POST /api/v1/subject-options/propose',
  'progression.enrolment.withdraw': 'POST /api/v1/enrollments/:id/withdraw',
  // Attendance (FIRST_SCHOOL_PORTAL_V1 rows 23, 24, 26, 27).
  'attendance.register.mark.correct':
    'POST /api/v1/attendance/records/:id/corrections',
  'attendance.register.reopen': 'POST /api/v1/attendance/records/:id/reopen',
  'attendance.policy.draft': 'POST /api/v1/attendance/policies',
  'attendance.policy.publish': 'POST /api/v1/attendance/policies/:id/publish',
  'attendance.session.open': 'POST /api/v1/attendance/configured-sessions',
  'attendance.session.commit':
    'POST /api/v1/attendance/configured-sessions/:id/commits',
  'attendance.mark.correct': 'POST /api/v1/attendance/commits/:id/corrections',
  'attendance.policy.list': 'GET /api/v1/attendance/policies',
  'attendance.policy.current': 'GET /api/v1/attendance/policies/current',
  'attendance.commit.read':
    'GET /api/v1/attendance/configured-sessions/:id/commit',
  'attendance.class.markable_list': 'GET /api/v1/attendance/markable-classes',
  'assessments.assessment.list': 'GET /api/v1/assessments',
  'publication.grade.review_queue.read':
    'GET /api/v1/academic-publication/grades/review-queue',
  'attendance.session.list': 'GET /api/v1/attendance/configured-sessions',
  'attendance.session.read': 'GET /api/v1/attendance/configured-sessions/:id',
  'attendance.session.roster':
    'GET /api/v1/attendance/configured-sessions/:id/roster',
  // Grades (FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35).
  'academic.assessment_definition.define': 'POST /api/v1/academic/assessments',
  'academic.assessment_definition.change':
    'PUT /api/v1/academic/assessments/:id',
  'publication.grade.submit':
    'POST /api/v1/academic-publication/grades/submissions',
  'publication.grade.correct':
    'POST /api/v1/academic-publication/grades/:versionId/corrections',
  'publication.grade.withdraw':
    'POST /api/v1/academic-publication/grades/:versionId/withdrawal',
  'publication.grade.draft.save':
    'PUT /api/v1/academic-publication/grades/drafts/:assessmentId/:learnerId',
  'publication.grade.decide':
    'POST /api/v1/academic-publication/grades/:versionId/decision',
  'publication.grade.publish':
    'POST /api/v1/academic-publication/grades/:versionId/publication',
  // Versioned timetable (G2.1 slice B; release-catalogue-timetable-versions.spec.ts
  // reads each binding from its controller).
  'timetable.draft.create': 'POST /api/v1/timetables/drafts',
  'timetable.draft.read': 'GET /api/v1/timetables/drafts/:id',
  'timetable.version.list': 'GET /api/v1/timetables/versions',
  'timetable.version.exceptions_read':
    'GET /api/v1/timetables/versions/:id/exceptions',
  'timetable.draft.publish': 'POST /api/v1/timetables/drafts/:id/publish',
  'timetable.version.deliveries_read':
    'GET /api/v1/timetables/versions/:id/deliveries',
  'timetable.version.current_read': 'GET /api/v1/timetables/current',
  'timetable.version.student_projection_read':
    'GET /api/v1/timetables/student/:studentId/projection',
  'timetable.version.withdraw': 'POST /api/v1/timetables/versions/:id/withdraw',
  // J109/J110: pending procurement bindings, BM-242.
  // No receipt for the completion yet. Earlier check: verifier-procurement-87db51c28f.json.
  'finance.supplier.list': 'GET /api/v1/finance/suppliers',
  'finance.supplier.change': 'POST /api/v1/finance/suppliers',
  'finance.purchase_currency.change':
    'POST /api/v1/finance/purchases/currencies',
  'finance.purchase.list': 'GET /api/v1/finance/purchases',
  'finance.purchase.submit': 'POST /api/v1/finance/purchases',
  'finance.purchase.decide': 'POST /api/v1/finance/purchases/decisions',
  // Feature 38 FR-015 (ledger BM-242): pinned as new ids.
  // Feature 24 SV-10 (ledger BM-242): pinned as new ids.
  'school.institution_type.list':
    'GET /api/v1/organization/school-institution-types',
  'school.institution_type.pick':
    'POST /api/v1/organization/school-institution-types/:id',
  // Feature 24 SV-5 (ledger BM-242): pinned as a new id.
  'lms.discussion.hold.draft':
    'POST /api/v1/lms/governed/discussion-holds/drafts',
  'lms.discussion.retention_plan.draft':
    'POST /api/v1/lms/governed/discussion-retention/drafts',
  'lms.governed.record.list': 'GET /api/v1/lms/governed/:family/records',
  'lms.governed.record.post_options':
    'GET /api/v1/lms/governed/:family/contributions',
  'lms.governed.record.publish':
    'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
  'lms.offline.quiz.proof.draft':
    'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
  'locale.schema_variant.in_force_list':
    'GET /api/v1/academic/institution-schema-variants/in-force',
  'transport.handover_authority.issue':
    'POST /api/v1/transport/handover-authorities',
  'transport.handover_authority.revoke':
    'POST /api/v1/transport/handover-authorities/:id/revocation',
  'transport.handover_authority.list':
    'GET /api/v1/transport/handover-authorities',
  'transport.handover_authority.learner.list':
    'GET /api/v1/transport/handover-authorities/learners',
  'timetable.policy.create': 'POST /api/v1/timetables/policies',
  'timetable.policy.current_read': 'GET /api/v1/timetables/policies/current',
  'timetable.version.exception_record':
    'POST /api/v1/timetables/versions/:id/exceptions',
  'timetable.utilization.read': 'GET /api/v1/timetables/utilization',
  // asset.alert.list adds one immutable read binding; it is not release admission.
  'asset.alert.list': 'GET /api/v1/assets/stores/alerts',
  // FR-012 adds one immutable effect binding; it is not release admission.
  'asset.stock.lot.quarantine_expired':
    'POST /api/v1/assets/stores/lots/quarantine-expired',
  // The grant-only teacher's by-id assessment read adds one immutable binding;
  // it is not release admission.
  'assessments.assessment.read': 'GET /api/v1/assessments/:id',
  // Feature 30 FR-052: the operator's named-tenant claims read; listed only.
  'profile.claims.tenant_read': 'GET /api/v1/profile/claims/tenants/:tenantId',
  // Wave a1: governed school records (feature 62) and learner records (feature 03).
  'staffing.department_membership.version.draft':
    'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions',
  'staffing.department_membership.version.publish':
    'POST /api/v1/staffing/schools/:organizationId/department-memberships/versions/:versionId/publication',
  'staffing.department_membership.version.list':
    'GET /api/v1/staffing/schools/:organizationId/department-memberships/versions',
  'staffing.subject_assignment.version.draft':
    'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
  'staffing.subject_assignment.version.publish':
    'POST /api/v1/staffing/schools/:organizationId/subject-assignments/versions/:versionId/publication',
  'staffing.subject_assignment.version.list':
    'GET /api/v1/staffing/schools/:organizationId/subject-assignments/versions',
  'institution.milestone_definition.version.draft':
    'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
  'institution.milestone_definition.version.publish':
    'POST /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions/:versionId/publication',
  'institution.milestone_definition.version.list':
    'GET /api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
  'learner.achievement_record.version.draft':
    'POST /api/v1/learner-records/student-achievement/versions',
  'learner.certificate_record.version.draft':
    'POST /api/v1/learner-records/student-certificate/versions',
  'learner.team_membership_record.version.draft':
    'POST /api/v1/learner-records/sports-team-membership/versions',
  'learner.record.version.publish':
    'POST /api/v1/learner-records/:family/versions/:versionId/publication',
  'learner.record.version.list': 'GET /api/v1/learner-records/:family/versions',
  'school.record_choices.read': 'GET /api/v1/school-records/choices',
  // Wiring wave a2: eight immutable bindings, all disabled.
  'university.programme.draft': 'POST /api/v1/university/programmes/drafts',
  'university.programme.publish':
    'POST /api/v1/university/programmes/drafts/:draftId/publish',
  'university.programme.draft_list': 'GET /api/v1/university/programmes/drafts',
  'university.programme.list': 'GET /api/v1/university/programmes',
  'analytics.participation_definition.draft':
    'POST /api/v1/analytics/participation/definition-drafts',
  'analytics.participation_definition.publish':
    'POST /api/v1/analytics/participation/definition-drafts/:draftId/publication',
  'analytics.participation_definition.draft_list':
    'GET /api/v1/analytics/participation/definition-drafts',
  'analytics.participation_definition.version_list':
    'GET /api/v1/analytics/participation/definition-versions',
  // FR-047 catalogues the class list the marking screen reads first. Ledger
  // BM-128; review merge-receipts/verifier-class-list-b1381a0371.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  // Views (FIRST_SCHOOL_PORTAL_V1 rows 41, 43, 44, 45, 50-54): all NOT_MAPPED,
  // so no id is pinned; release-catalogue-rows-views.spec.ts pins the absence.
  // Wave c1: sixteen governed TVET and alumni bindings, none admitted.
  'tvet.assessor_qualification_request.create':
    'POST /api/v1/tvet/assessor-qualification-requests',
  'tvet.assessor_qualification_request.list':
    'GET /api/v1/tvet/assessor-qualification-requests',
  'tvet.assessor_qualification_request.review':
    'POST /api/v1/tvet/assessor-qualification-requests/:requestId/review',
  'tvet.competency.attempt.list':
    'GET /api/v1/tvet/students/:studentId/units/:unitKey/attempts',
  'tvet.competency.award.decision.list':
    'GET /api/v1/tvet/students/:studentId/awards/decisions',
  'tvet.competency.rule_version.read':
    'GET /api/v1/tvet/competency-rule-versions/:ruleVersionId',
  'tvet.placement_record_request.create':
    'POST /api/v1/tvet/placement-record-requests',
  'tvet.placement_record_request.list':
    'GET /api/v1/tvet/placement-record-requests',
  'tvet.placement_record_request.review':
    'POST /api/v1/tvet/placement-record-requests/:requestId/review',
  'alumni.directory_disclosure_policy.draft':
    'POST /api/v1/alumni/directory-disclosure-policies',
  'alumni.directory_disclosure_policy.publish':
    'POST /api/v1/alumni/directory-disclosure-policies/:id/publish',
  'alumni.directory_disclosure_policy.list':
    'GET /api/v1/alumni/directory-disclosure-policies',
  'alumni.cost_owner_approval.request':
    'POST /api/v1/alumni/cost-owner-approvals',
  'alumni.cost_owner_approval.revoke':
    'POST /api/v1/alumni/cost-owner-approvals/revocations',
  'alumni.cost_owner_approval.approve':
    'POST /api/v1/alumni/cost-owner-approvals/:id/approve',
  'alumni.cost_owner_approval.list': 'GET /api/v1/alumni/cost-owner-approvals',
  'alumni.wire_prerequisite.list':
    'GET /api/v1/alumni/international/wire-prerequisites',
  'alumni.wire_prerequisite.draft':
    'POST /api/v1/alumni/international/wire-prerequisites',
  'alumni.wire_prerequisite.publish':
    'POST /api/v1/alumni/international/wire-prerequisites/:id/publish',
  // Feature 49 evidence routes (ledger BM-242): pending requirement ids on no
  // release list; supervisor ruling 2026-12-23, owner confirms before main.
  'alumni.geography_evidence.submit':
    'POST /api/v1/alumni/outcomes/evidence/geography',
  'alumni.geography_evidence.publish':
    'POST /api/v1/alumni/outcomes/evidence/geography/:id/publish',
  'alumni.geography_evidence.list':
    'GET /api/v1/alumni/outcomes/evidence/geography',
  'alumni.geography_evidence.read':
    'GET /api/v1/alumni/outcomes/evidence/geography/:subjectKey',
  'alumni.evidence_receipt.measures':
    'GET /api/v1/alumni/outcomes/receipts/measures',
  'alumni.evidence_receipt.list': 'GET /api/v1/alumni/outcomes/receipts',
  'alumni.evidence_receipt.enter': 'POST /api/v1/alumni/outcomes/receipts',
  'alumni.evidence_receipt.verify':
    'POST /api/v1/alumni/outcomes/receipts/:id/verify',
  'alumni.journey_evidence.submit':
    'POST /api/v1/alumni/outcomes/evidence/journeys',
  'alumni.journey_evidence.publish':
    'POST /api/v1/alumni/outcomes/evidence/journeys/:id/publish',
  'alumni.journey_evidence.list':
    'GET /api/v1/alumni/outcomes/evidence/journeys',
  'alumni.journey_evidence.read':
    'GET /api/v1/alumni/outcomes/evidence/journeys/:subjectKey',
  'alumni.metric_values_evidence.submit':
    'POST /api/v1/alumni/outcomes/evidence/metric-values',
  'alumni.metric_values_evidence.publish':
    'POST /api/v1/alumni/outcomes/evidence/metric-values/:id/publish',
  'alumni.metric_values_evidence.list':
    'GET /api/v1/alumni/outcomes/evidence/metric-values',
  'alumni.metric_values_evidence.read':
    'GET /api/v1/alumni/outcomes/evidence/metric-values/:subjectKey',
  // Wiring wave b (BP-SECURITY-*, audit evidence, report-card delivery, offline refusals): listed, none admitted.
  'security.entry_procedure.draft.create':
    'POST /api/v1/security-ops/entry-procedures/drafts',
  'security.entry_procedure.publish':
    'POST /api/v1/security-ops/entry-procedures/drafts/:draftId/publish',
  'security.entry_procedure.draft.read':
    'GET /api/v1/security-ops/entry-procedures/drafts',
  'security.entry_procedure.version.read':
    'GET /api/v1/security-ops/entry-procedures/versions',
  'security.entry_procedure.in_force.read':
    'GET /api/v1/security-ops/entry-procedures/in-force',
  'security.retention_policy.draft.create':
    'POST /api/v1/security-ops/retention-policies/drafts',
  'security.retention_policy.publish':
    'POST /api/v1/security-ops/retention-policies/drafts/:draftId/publish',
  'security.retention_policy.draft.read':
    'GET /api/v1/security-ops/retention-policies/drafts',
  'security.retention_policy.version.read':
    'GET /api/v1/security-ops/retention-policies/versions',
  'security.retention_policy.in_force.read':
    'GET /api/v1/security-ops/retention-policies/in-force',
  'facility.workorder_type.publish':
    'POST /api/v1/security-ops/work-order-types',
  // J133 picker (PENDING REGISTRATION, ledger BM-242): listed, not admitted.
  'facility.workorder.read': 'GET /api/v1/security-ops/work-orders',
  'facility.workorder_type.draft.create':
    'POST /api/v1/security-ops/work-order-types/drafts',
  'facility.workorder_type.draft.read':
    'GET /api/v1/security-ops/work-order-types/drafts',
  'facility.workorder_type.draft.publish':
    'POST /api/v1/security-ops/work-order-types/drafts/:draftId/publish',
  'facility.workorder_type.read': 'GET /api/v1/security-ops/work-order-types',
  'facility.workorder.safety.record':
    'POST /api/v1/security-ops/work-orders/:id/safety-decisions',
  'facility.workorder.safety.read':
    'GET /api/v1/security-ops/work-orders/:id/safety-decisions',
  'security.round.assignment.issue':
    'POST /api/v1/security-ops/round-appointments',
  'security.round.assignment.read':
    'GET /api/v1/security-ops/round-appointments',
  'security.round.assignment.revoke':
    'POST /api/v1/security-ops/round-appointments/:id/revoke',
  'security.round.assignment.reassign':
    'POST /api/v1/security-ops/round-appointments/:id/reassign',
  // Feature 33, b0101 (PENDING REGISTRATION): listed, on no release list.
  'security.round.school.read': 'GET /api/v1/security-ops/guard-rounds/schools',
  'security.round.school.record':
    'POST /api/v1/security-ops/guard-rounds/schools/:schoolId',
  'security.round.assignment.round_choices':
    'GET /api/v1/security-ops/round-appointments/rounds',
  'security.round.assignment.officer_choices':
    'GET /api/v1/security-ops/round-appointments/officers',
  'audit.operation_evidence.publish':
    'POST /api/v1/audit/operation-evidence/publications',
  'audit.operation_evidence.read':
    'GET /api/v1/audit/operation-evidence/publications',
  'reportcard.delivery.policy.draft.create':
    'POST /api/v1/report-cards/deliveries/policy-drafts',
  'reportcard.delivery.policy.draft.read':
    'GET /api/v1/report-cards/deliveries/policy-drafts',
  'reportcard.delivery.policy.publish':
    'POST /api/v1/report-cards/deliveries/policy-versions',
  'reportcard.delivery.policy.version.read':
    'GET /api/v1/report-cards/deliveries/policy-versions',
  'reportcard.delivery.observation.record':
    'POST /api/v1/report-cards/deliveries/observations',
  'reportcard.delivery.observation.read':
    'GET /api/v1/report-cards/deliveries/observations',
  'offline.boundary.manifest.publish': 'POST /api/v1/offline/boundaries',
  'sync.retained_report.create': 'POST /api/v1/sync/retained-reports',
  // Hire an existing member (BM-070, PENDING REGISTRATION): listed, not admitted.
  // Ledger BM-070. Review file: merge-receipts/verifier-projection-follow-ups-645b28868a.json
  // supervisor ruling 2026-12-23, owner confirms before main
  'employment.existing_member.candidates.read':
    'GET /api/v1/schools/:organizationId/staff-candidates',
  'employment.existing_member.hire':
    'POST /api/v1/schools/:organizationId/staff-records',
  // BM-242: pin school research routes pending registration, not release.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  'university.research_policy.draft':
    'POST /api/v1/university/governance/research-policies/:family/drafts',
  'university.research_policy.publish':
    'POST /api/v1/university/governance/research-policies/:family/publications',
  'university.research_policy.withdraw':
    'POST /api/v1/university/governance/research-policies/:family/withdrawals',
  'university.research_policy.read':
    'GET /api/v1/university/governance/research-policies/programmes',
  'university.research_policy.list_drafts':
    'GET /api/v1/university/governance/research-policies/:family/drafts',
  'university.research_policy.current':
    'GET /api/v1/university/governance/research-policies/:family/current',
  'university.research_policy.version':
    'GET /api/v1/university/governance/research-policies/:family/versions/:id',
  'university.research_decision.record':
    'POST /api/v1/university/governance/research-decisions/appointments',
  'university.research_decision.end':
    'POST /api/v1/university/governance/research-decisions/endings',
  'university.research_decision.issue':
    'POST /api/v1/university/governance/research-decisions/capability-issues',
  'university.research_decision.revoke':
    'POST /api/v1/university/governance/research-decisions/capability-revocations',
  'university.research_decision.read':
    'GET /api/v1/university/governance/research-decisions/current',
  'university.research_decision.version':
    'GET /api/v1/university/governance/research-decisions/versions/:id',
  'university.research_decision.list':
    'GET /api/v1/university/governance/research-decisions',
  'university.research_decision.list_choices':
    'GET /api/v1/university/governance/research-decisions/choices',
  'university.research_qualifications.approve':
    'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/approve',
  'university.research_supervisor.projects':
    'GET /api/v1/university/research/supervisor-projects',
  'university.research_supervisor.assignments':
    'GET /api/v1/university/research/supervisor-projects/:id/assignments',
  'university.research_supervisor.assign':
    'POST /api/v1/university/research/supervisor-projects/:id/assignments',
  'university.research_supervisor.end':
    'POST /api/v1/university/research/supervisor-projects/:id/assignments/:assignmentId/end',
  'university.research_qualifications.record':
    'POST /api/v1/university/research/staff/:staffId/qualifications',
  'university.research_qualifications.end':
    'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/end',
  'university.research_qualifications.list':
    'GET /api/v1/university/research/staff/:staffId/qualifications',
  'university.research_conflicts.record':
    'POST /api/v1/university/research/staff/:staffId/conflicts',
  'university.research_supervisor.choices':
    'GET /api/v1/university/research/supervisor-choices',
  'university.research_conflicts.list':
    'GET /api/v1/university/research/staff/:staffId/conflicts',
  // B1231 finance screen reads (BM-242, PENDING REGISTRATION): listed, not admitted.
  'finance.fee_draft.read': 'GET /api/v1/finance/fee-policy-drafts/:id',
  'finance.obligation_batch.read': 'GET /api/v1/finance/obligation-batches/:id',
  'finance.fee_draft.list': 'GET /api/v1/finance/fee-policy-drafts',
  'finance.fee_item.list': 'GET /api/v1/finance/fee-items',
  'finance.obligation_batch_item.list':
    'GET /api/v1/finance/obligation-batches/:id/items',
  'finance.settlement_allocation.list':
    'GET /api/v1/finance/settlements/:id/allocations',
  'finance.outstanding_invoice.list':
    'GET /api/v1/finance/students/:studentId/invoices/unpaid',
  'finance.statement_student.list':
    'GET /api/v1/finance/students/list-for-statements',
  'finance.payment.list': 'GET /api/v1/finance/payments',
  'finance.payment_export.list': 'GET /api/v1/finance/payments/export-page',
  'finance.invoice_export.read': 'GET /api/v1/finance/invoices/export',
  'finance.statement.read': 'GET /api/v1/finance/students/:studentId/statement',
  'finance.fee_choice_school.list': 'GET /api/v1/finance/fee-choices/schools',
  'finance.fee_choice_academic_year.list':
    'GET /api/v1/finance/fee-choices/academic-years',
  'finance.fee_choice_term.list': 'GET /api/v1/finance/fee-choices/terms',
  'finance.fee_choice_grade_level.list':
    'GET /api/v1/finance/fee-choices/grade-levels',
  'finance.fee_choice_fee_structure.list':
    'GET /api/v1/finance/fee-choices/fee-structures',
  // Feature 17 employment records (P5-40), pending registration.
  'employment.record.create': 'POST /api/v1/hr/employments',
  'employment.record.version': 'POST /api/v1/hr/employments/:id/versions',
  'employment.record.list': 'GET /api/v1/hr/employments',
  'employment.record.read': 'GET /api/v1/hr/employments/:id',
  'employment.record.choices_read': 'GET /api/v1/hr/employment-choices',
  'employment.record.partition_read':
    'GET /api/v1/hr/staff/:id/partitions/:partition',
  'employment.record.exit_schedule': 'POST /api/v1/hr/employments/:id/exit',
  'employment.record.exit_cancel': 'DELETE /api/v1/hr/employments/:id/exit',
  'employment.record.partition_write':
    'POST /api/v1/hr/employments/:id/partitions/:partition',
  'employment.record.link_proposal_list':
    'GET /api/v1/hr/schools/:organizationId/linkage-proposals',
  'employment.record.link_propose':
    'POST /api/v1/hr/schools/:organizationId/linkage-proposals',
  'employment.record.link_confirm':
    'POST /api/v1/hr/linkage-proposals/:id/confirm',
  'employment.record.link_record': 'POST /api/v1/hr/linkages',
  'employment.record.link_list': 'GET /api/v1/hr/linkages',
  'employment.record.duplicate_list':
    'GET /api/v1/hr/linkages/possible-duplicates',
  // Lanes 4 join: feature 82 duty rules, release evidence, feature 08 lifecycles, communications.
  'access.duty_rules.platform.draft_list':
    'GET /api/v1/access/duty-rules/platform/drafts',
  'access.duty_rules.platform.draft':
    'POST /api/v1/access/duty-rules/platform/drafts',
  'access.duty_rules.platform.approve':
    'POST /api/v1/access/duty-rules/platform/drafts/:id/approvals',
  'access.duty_rules.platform.publish':
    'POST /api/v1/access/duty-rules/platform/drafts/:id/publications',
  'access.duty_rules.school.draft_list':
    'GET /api/v1/access/duty-rules/school/drafts',
  'access.duty_rules.school.draft':
    'POST /api/v1/access/duty-rules/school/drafts',
  'access.duty_rules.school.approve':
    'POST /api/v1/access/duty-rules/school/drafts/:id/approvals',
  'access.duty_rules.school.publish':
    'POST /api/v1/access/duty-rules/school/drafts/:id/publications',
  'security.release_evidence.record': 'POST /api/v1/security/release-evidence',
  'profile.cells.draft': 'POST /api/v1/profile/cells/drafts',
  'profile.cells.publish':
    'POST /api/v1/profile/cells/drafts/:draftId/publication',
  'profile.cells.draft_list': 'GET /api/v1/profile/cells/drafts',
  'profile.cells.publication_list': 'GET /api/v1/profile/cells/publications',
  'release.cohort_membership.draft':
    'POST /api/v1/control/cohort-memberships/drafts',
  'release.cohort_membership.publish':
    'POST /api/v1/control/cohort-memberships/drafts/:draftId/publication',
  'release.cohort_membership.draft_list':
    'GET /api/v1/control/cohort-memberships/drafts',
  'release.cohort_membership.version_list':
    'GET /api/v1/control/cohort-memberships/versions',
  'communication.audience.draft': 'POST /api/v1/communication/audiences/drafts',
  'communication.audience.publish':
    'POST /api/v1/communication/audiences/drafts/:id/publish',
  'communication.audience.draft_list':
    'GET /api/v1/communication/audiences/drafts',
  'communication.audience.draft_member_list':
    'GET /api/v1/communication/audiences/drafts/:id/members',
  'communication.audience.list': 'GET /api/v1/communication/audiences',
  'communication.quiet_hours.draft':
    'POST /api/v1/communication/quiet-hours-policies/drafts',
  'communication.quiet_hours.sign':
    'POST /api/v1/communication/quiet-hours-policies/drafts/:id/sign',
  'communication.quiet_hours.draft_list':
    'GET /api/v1/communication/quiet-hours-policies/drafts',
  'communication.quiet_hours.list':
    'GET /api/v1/communication/quiet-hours-policies',
  // J160-AUTHORITY-DATA (pending registration, on no release list).
  'tvet.regulator_authority_draft.create':
    'POST /api/v1/tvet/regulators/:id/authority-drafts',
  'tvet.accreditor_vocabulary_draft.create':
    'POST /api/v1/tvet/accreditors/:id/vocabulary-drafts',
  'tvet.certification_rule_draft.create':
    'POST /api/v1/tvet/programmes/:id/certification-rule-drafts',
  'tvet.regulator_authority_draft.publish':
    'POST /api/v1/tvet/regulator-authority-drafts/:draftId/publications',
  'tvet.regulator_authority_draft.end':
    'POST /api/v1/tvet/regulator-authority-drafts/:draftId/endings',
  'tvet.accreditor_vocabulary_draft.publish':
    'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/publications',
  'tvet.accreditor_vocabulary_draft.end':
    'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/endings',
  'tvet.certification_rule_draft.publish':
    'POST /api/v1/tvet/certification-rule-drafts/:draftId/publications',
  'tvet.certification_rule_draft.end':
    'POST /api/v1/tvet/certification-rule-drafts/:draftId/endings',
  'tvet.regulator_authority_draft.list':
    'GET /api/v1/tvet/regulator-authority-drafts',
  'tvet.accreditor_vocabulary_draft.list':
    'GET /api/v1/tvet/accreditor-vocabulary-drafts',
  'tvet.certification_rule_draft.list':
    'GET /api/v1/tvet/certification-rule-drafts',
  'tvet.certification_rule_programme.list':
    'GET /api/v1/tvet/certification-rule-programmes',
  'tvet.regulator_authority_version.list':
    'GET /api/v1/tvet/regulator-authority-versions',
  'tvet.accreditor_vocabulary_version.list':
    'GET /api/v1/tvet/accreditor-vocabulary-versions',
  'tvet.certification_rule_version.list':
    'GET /api/v1/tvet/programmes/:id/certification-rule-versions',
  'university.curriculum_rule_version.list':
    'GET /api/v1/university/programmes/:id/curriculum-rule-versions',
  // J076 and J082 reads (BM-242, PENDING REGISTRATION): listed, not admitted.
  'finance.payment_status.list': 'GET /api/v1/payments/initiations',
  'finance.payment_status.read': 'GET /api/v1/payments/status/:reference',
  'employment.exit.read':
    'GET /api/v1/staff/:id/employment-transitions/current',
  'employment.exit_subject.list': 'GET /api/v1/employment-exit/staff',
  'platform.performance.read': 'GET /api/v1/platform/performance',
  'platform.performance.database_size_read':
    'GET /api/v1/analytics/performance/metrics',
  // Feature 09 J009 (ledger BM-242, PENDING REGISTRATION).
  'communication.audience.candidates.list':
    'GET /api/v1/communication/audiences/member-candidates',
  'communication.recipient_link.list':
    'GET /api/v1/communication/recipient-links',
  'communication.audience.conversation_candidates':
    'GET /api/v1/communication/audiences/conversation-candidates',
  'communication.recipient_link.establish':
    'POST /api/v1/communication/recipient-links',
  'communication.recipient_link.change':
    'PATCH /api/v1/communication/recipient-links/:id',
  'communication.recipient_link.check':
    'GET /api/v1/communication/recipient-links/dispatchable',
  'communication.recipient_link.learner_candidates':
    'GET /api/v1/communication/recipient-links/learner-candidates',
  'communication.recipient_link.guardian_candidates':
    'GET /api/v1/communication/recipient-links/guardian-candidates',
  // Staff recruitment (feature 32, ledger BM-242, PENDING REGISTRATION).
  'recruitment.staff.policy.draft': 'POST /api/v1/recruitment/policies',
  'recruitment.staff.policy.publish':
    'POST /api/v1/recruitment/policies/:id/publish',
  'recruitment.staff.requisition.draft':
    'POST /api/v1/recruitment/requisitions',
  'recruitment.staff.requisition.edit':
    'PATCH /api/v1/recruitment/requisitions/:id',
  'recruitment.staff.requisition.publish':
    'POST /api/v1/recruitment/requisitions/:id/publish',
  'recruitment.staff.requisition.supersede':
    'POST /api/v1/recruitment/requisitions/:id/supersede',
  'recruitment.staff.requisition.checklist':
    'GET /api/v1/recruitment/requisitions/:id/checklist',
  'recruitment.staff.requisition.review_status':
    'GET /api/v1/recruitment/requisitions/:id/review-status',
  'recruitment.staff.application.submit':
    'POST /api/v1/recruitment/requisitions/:id/applications',
  'recruitment.staff.application.correct':
    'POST /api/v1/recruitment/applications/:id/corrections',
  'recruitment.staff.application.withdraw':
    'POST /api/v1/recruitment/applications/:id/withdrawals',
  'recruitment.staff.application.packet':
    'GET /api/v1/recruitment/applications/:id/packet',
  'recruitment.staff.application.completeness':
    'GET /api/v1/recruitment/applications/:id/completeness',
  'recruitment.staff.assessment.record':
    'POST /api/v1/recruitment/applications/:id/assessments',
  'recruitment.staff.accommodation.record':
    'POST /api/v1/recruitment/applications/:id/accommodations',
  'recruitment.staff.check.record':
    'POST /api/v1/recruitment/applications/:id/checks',
  'recruitment.staff.check.dispute':
    'POST /api/v1/recruitment/applications/:id/checks/:checkId/disputes',
  'recruitment.staff.check.dispute_resolve':
    'POST /api/v1/recruitment/applications/:id/checks/:checkId/dispute-resolutions',
  'recruitment.staff.decision.record':
    'POST /api/v1/recruitment/applications/:id/decisions',
  'recruitment.staff.appeal.record':
    'POST /api/v1/recruitment/decisions/:id/appeals',
  'recruitment.staff.offer.issue': 'POST /api/v1/recruitment/offers',
  'recruitment.staff.offer.accept':
    'POST /api/v1/recruitment/offers/:id/accept',
  'recruitment.staff.offer.reject':
    'POST /api/v1/recruitment/offers/:id/reject',
  'recruitment.staff.offer.withdraw':
    'POST /api/v1/recruitment/offers/:id/withdraw',
  'recruitment.staff.offer.intent_read':
    'GET /api/v1/recruitment/offers/intents/:intentId',
  'recruitment.staff.offer.deliver':
    'POST /api/v1/recruitment/offers/:id/deliveries',
  'recruitment.staff.conversion.complete':
    'POST /api/v1/recruitment/offers/:id/conversion',
  'recruitment.staff.conversion.abandon':
    'POST /api/v1/recruitment/offers/:id/conversion/abandon',
  'recruitment.staff.policy.list': 'GET /api/v1/recruitment/policies',
  'recruitment.staff.requisition.list': 'GET /api/v1/recruitment/requisitions',
  'recruitment.staff.application.inbox':
    'GET /api/v1/recruitment/requisitions/:id/applications',
  'recruitment.staff.check.list':
    'GET /api/v1/recruitment/applications/:id/checks',
  'recruitment.staff.appeal.list':
    'GET /api/v1/recruitment/decisions/:id/appeals',
  'recruitment.staff.candidate.list':
    'GET /api/v1/recruitment/staff-candidates',
  'recruitment.staff.offer.list': 'GET /api/v1/recruitment/offers',
  'conduct.policy.publish': 'POST /api/v1/disciplinary/conduct-policy-versions',
  'conduct.policy_draft.create':
    'POST /api/v1/disciplinary/conduct-policy-drafts',
  'conduct.policy_draft.list': 'GET /api/v1/disciplinary/conduct-policy-drafts',
  'conduct.safety_assignment.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-assignments',
  'conduct.purpose_grant.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/purpose-grants',
  'conduct.authority_candidate.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/authority-candidates',
  'conduct.assignment_draft.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts',
  'conduct.assignment_draft.create':
    'POST /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts',
  'conduct.assignment_draft.approve':
    'POST /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts/:id/approvals',
  'conduct.grant_record.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/grant-records',
  'conduct.safety_measure.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-measures',
  'conduct.measure_responsibility.list':
    'GET /api/v1/disciplinary/conduct/schools/:organizationId/measure-responsibilities',
  'conduct.measure_responsibility.end':
    'POST /api/v1/disciplinary/conduct/schools/:organizationId/measure-responsibilities/:id/endings',
  'conduct.measure_responsibility.own_list':
    'GET /api/v1/disciplinary/conduct/my-safety-measures',
  'conduct.purpose_grant.issue':
    'POST /api/v1/disciplinary/conduct/purpose-grants',
  'conduct.purpose_grant.renew':
    'POST /api/v1/disciplinary/conduct/purpose-grants/:id/renewals',
  'conduct.purpose_grant.withdraw':
    'POST /api/v1/disciplinary/conduct/purpose-grants/:id/withdrawals',
  'conduct.safety_assignment.appoint':
    'POST /api/v1/disciplinary/conduct/safety-assignments',
  'conduct.safety_assignment.revoke':
    'POST /api/v1/disciplinary/conduct/safety-assignments/:id/revocations',
  'conduct.safety_assignment.reinstate':
    'POST /api/v1/disciplinary/conduct/safety-assignments/:id/reinstatements',
};

describe('FR-007 closed, versioned operation catalogue', () => {
  it('FR-007 every entry carries the full metadata and authorization contract', () => {
    expect(Array.from(RELEASE_CATALOGUE_ENTRIES).length).toBeGreaterThan(0);
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      expect({
        id: entry.catalogue_operation_id,
        findings: validateCatalogueEntry(entry),
      }).toEqual({
        id: entry.catalogue_operation_id,
        findings: [],
      });
    }
  });

  it('FR-007 catalogue_operation_id values are immutable and one per binding', () => {
    const actual = Object.fromEntries(
      RELEASE_CATALOGUE_ENTRIES.map((e) => [
        e.catalogue_operation_id,
        e.binding,
      ]),
    );
    expect(actual).toEqual(PINNED);
    expect(Object.keys(actual)).toHaveLength(RELEASE_CATALOGUE_ENTRIES.length);
    expect(new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding)).size).toBe(
      RELEASE_CATALOGUE_ENTRIES.length,
    );
  });

  it('FR-007 every entry names a known operation class and one exact binding', () => {
    expect(Array.from(RELEASE_CATALOGUE_ENTRIES).length).toBeGreaterThan(0);
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      expect(OPERATION_CLASSES).toContain(entry.operation_class);
      expect(entry.binding).toMatch(
        /^(GET|POST|PUT|PATCH|DELETE) \/api\/v1\/[^*]*[^/]$/,
      );
    }
  });

  it('FR-007 generic sync is catalogued under the legacy ids the FR-010 gate uses, as GENERIC_SYNC', () => {
    const legacyIds = new Set(Object.values(LEGACY_GENERIC_SYNC_OPERATION_IDS));
    const generic = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.operation_class === 'GENERIC_SYNC',
    );
    expect(new Set(generic.map((e) => e.catalogue_operation_id))).toEqual(
      legacyIds,
    );
  });

  it('FR-007 every effectful entry declares intent idempotency and a finite effect graph', () => {
    expect(Array.from(RELEASE_CATALOGUE_ENTRIES).length).toBeGreaterThan(0);
    for (const entry of RELEASE_CATALOGUE_ENTRIES) {
      if (entry.effect_class !== 'NONE')
        expect(entry.idempotency).toBe('INTENT_ID');
      if (entry.effect_class === 'BOUNDED_GRAPH')
        expect(entry.effect_bound).toBeGreaterThan(0);
    }
  });

  it('FR-007 the catalogue digest is deterministic and order-independent', () => {
    const reversed = [...RELEASE_CATALOGUE_ENTRIES].reverse();
    expect(catalogueDigest(reversed)).toBe(
      catalogueDigest(RELEASE_CATALOGUE_ENTRIES),
    );
    expect(catalogueDigest(RELEASE_CATALOGUE_ENTRIES)).toMatch(
      /^sha256:[0-9a-f]{64}$/,
    );
    const changed = RELEASE_CATALOGUE_ENTRIES.map((e, i) =>
      i === 0 ? { ...e, purpose: 'other' } : e,
    );
    expect(catalogueDigest(changed)).not.toBe(
      catalogueDigest(RELEASE_CATALOGUE_ENTRIES),
    );
  });
});
