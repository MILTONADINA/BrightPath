/**
 * INV-AUTHZ-357 (CTO ruling Q2, 2026-12-18): the operations each UNCONVERTED
 * INV-AUTHZ-190 debt-list entry (STATIC_SET_EXCEPTIONS) covers, i.e. the
 * vocabulary its static set gates, never the set's (empty) contents. The debt
 * list is accepted for this batch only while none of these operations is in
 * the first-school profile's enabled set; static-set-debt-coverage.inv-authz-
 * 357.spec.ts proves that, and that every closed vocabulary below still equals
 * the runtime vocabulary it names.
 *
 * - operations: the literal operation ids the set gates.
 * - vocabulary: the exported runtime constant they must equal (null: open or
 *   decorator-only vocabulary, proven another way in the spec).
 * - rows: the requirement rows those operations serve (code map where one
 *   exists, otherwise the feature spec / coverage register).
 * - catalogue: release-catalogue operations whose route is guarded by the set.
 */
export interface DebtCoverage {
  readonly operations: readonly string[];
  readonly vocabulary:
    readonly [file: string, name: string, field?: string] | null;
  readonly rows: readonly string[];
  readonly catalogue: readonly string[];
}

export const STATIC_SET_DEBT_COVERAGE: Readonly<Record<string, DebtCoverage>> =
  {
    'activities/activities-operations.ts::ENABLED_ACTIVITY_OPERATIONS': {
      operations: [
        'ACTIVITY_EVENT_SCHEDULE',
        'ACTIVITY_PARTICIPATION_RECORD',
        'ACTIVITY_PARTICIPATION_WITHDRAW',
        'ACTIVITY_RESULT_RECORD',
        'ACTIVITY_RESULT_CORRECT',
        'ACTIVITY_RECOGNITION_PUBLISH',
        'ACTIVITY_RECOGNITION_WITHDRAW',
        'ACTIVITY_MEDIA_PUBLISH',
        'ACTIVITY_MEDIA_WITHDRAW',
        'ACTIVITY_EVENT_LIST',
        'ACTIVITY_PARTICIPATION_LIST',
        'ACTIVITY_RESULT_LIST',
      ],
      vocabulary: [
        'activities/activities-operations',
        'ACTIVITY_OPERATION_IDS',
      ],
      rows: [
        'BP-ACTIVITY-EVENT-SCHEDULE-001',
        'BP-ACTIVITY-PARTICIPATION-RECORD-001',
        'BP-ACTIVITY-ACHIEVEMENT-RECORD-001',
        'BP-ACTIVITY-RECOGNITION-PUBLISH-001',
        'BP-ACTIVITY-MEDIA-PUBLISH-001',
        'BP-ACTIVITY-PARTICIPATION-001',
      ],
      catalogue: [],
    },
    'admissions/admissions-release-profile.ts::PROFILE_ADMITTED_EVIDENCE_ITEM_OPERATIONS':
      {
        operations: [
          'EVIDENCE-ITEM-RESERVE',
          'EVIDENCE-ITEM-CONFIRM-RECEIPT',
          'EVIDENCE-ITEM-VERIFY',
        ],
        vocabulary: [
          'admissions/admissions-release-profile',
          'ADMISSIONS_EVIDENCE_ITEM_OPERATIONS',
        ],
        rows: ['BP-APPLICATION-EVIDENCE-REQUEST-001'],
        catalogue: [],
      },
    'admissions/admissions-release-profile.ts::PROFILE_ADMITTED_ROWS': {
      operations: [
        'BP-APPLICATION-EVIDENCE-REQUEST-001',
        'BP-APPLICATION-REVIEW-001',
        'BP-ADMISSION-DECIDE-001',
        'BP-ADMISSION-CAPACITY-RESERVE-001',
        'BP-ADMISSION-OFFER-ISSUE-001',
        'BP-OFFER-RESPOND-001',
        'BP-APPLICATION-CORRECT-001',
        'BP-APPLICATION-WITHDRAW-001',
        'BP-APPLICATION-EXPIRE-001',
        'BP-APPLICATION-APPEAL-001',
        'BP-LEAD-CAPTURE-001',
        'BP-LEAD-CONVERSION-IDENTITY-001',
        'BP-LEAD-FOLLOWUP-001',
        'BP-PRODUCT-ANALYTICS-001',
      ],
      vocabulary: [
        'admissions/admissions-release-profile',
        'ADMISSIONS_ROW_IDS',
      ],
      rows: [
        'BP-APPLICATION-EVIDENCE-REQUEST-001',
        'BP-APPLICATION-REVIEW-001',
        'BP-ADMISSION-DECIDE-001',
        'BP-ADMISSION-CAPACITY-RESERVE-001',
        'BP-ADMISSION-OFFER-ISSUE-001',
        'BP-OFFER-RESPOND-001',
        'BP-APPLICATION-CORRECT-001',
        'BP-APPLICATION-WITHDRAW-001',
        'BP-APPLICATION-EXPIRE-001',
        'BP-APPLICATION-APPEAL-001',
        'BP-LEAD-CAPTURE-001',
        'BP-LEAD-CONVERSION-IDENTITY-001',
        'BP-LEAD-FOLLOWUP-001',
        'BP-PRODUCT-ANALYTICS-001',
      ],
      catalogue: [],
    },
    'alumni-outcomes/alumni-journey-claims.helper.ts::ADMITTED_ALUMNI_OFFLINE_OPERATIONS':
      {
        // Key `${effect}:${operation}` over ALUMNI_EFFECTS; offline alumni claims only.
        operations: [
          'DIRECTORY',
          'CONTACT',
          'CONTRIBUTION',
          'PAYMENT',
          'CAPACITY',
          'APPLICATION',
          'COMMUNICATION',
        ].map((effect) => `alumni.offline.${effect}`),
        vocabulary: null,
        rows: ['BP-BLUEPRINT-0733-001'],
        catalogue: [],
      },
    'alumni/alumni-dm-operations.ts::DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS': {
      operations: [
        'ALUMNI_DIRECTORY_SEARCH',
        'ALUMNI_DIRECTORY_COUNT',
        'ALUMNI_DIRECTORY_LOOKUP',
        'ALUMNI_DIRECTORY_EXPORT',
        'MENTORSHIP_OFFER_CREATE',
        'MENTORSHIP_REQUEST_CREATE',
        'MENTORSHIP_PROPOSAL_CREATE',
        'MENTORSHIP_PROPOSAL_LIST',
        'MENTORSHIP_PROPOSAL_REVIEW',
        'MENTORSHIP_CHECK_IN',
        'MENTORSHIP_COMPLAINT',
        'MENTORSHIP_EXIT',
        'MENTORSHIP_INVENTORY_APPROVE',
        'MENTORSHIP_MEASURE_RECORD',
        'MENTORSHIP_PROGRAMME_REPORT',
        'ALUMNI_STORY_DRAFT',
        'ALUMNI_STORY_VERIFY_CLAIM',
        'ALUMNI_STORY_SUBJECT_AUTHORITY',
        'ALUMNI_STORY_PUBLISH',
        'ALUMNI_STORY_WITHDRAW',
      ],
      vocabulary: ['alumni/alumni-dm-operations', 'ALUMNI_DM_OPERATIONS'],
      rows: [
        'BP-BLUEPRINT-0714-001',
        'BP-BLUEPRINT-0715-001',
        'BP-BLUEPRINT-0716-001',
        'BP-BLUEPRINT-0717-001',
        'BP-BLUEPRINT-0718-001',
        'BP-BLUEPRINT-0719-001',
      ],
      catalogue: [],
    },
    'assets/journeys/asj-admission.guard.ts::ASSET_JOURNEY_ADMITTED_OPERATIONS':
      {
        operations: [
          'procurement.commitment.record',
          'asset.receipt.record',
          'asset.reservation.create',
          'asset.handover.create',
          'asset.handover.acknowledge',
          'asset.assignment.transition',
          'maintenance.fault.report',
          'maintenance.workorder.issue',
          'maintenance.acceptance.record',
          'asset.disposal.request',
          'asset.disposal.review',
          'asset.disposal.approve',
          'asset.disposal.complete',
          'asset.disposal.reverse',
          'asset.disposal.correct',
          'asset.report.register',
          'asset.report.valuation',
          'asset.report.maintenance',
          'asset.report.missing',
          'asset.report.custody',
          'asset.report.stock',
          'asset.class.activate',
          'asset.scan.intents',
          'asset.advisory.list',
          'asset.advisory.evaluate',
          'asset.alert.list',
          'legacy.asset.assign',
          'legacy.asset.unassign',
          'legacy.asset.transfer',
          'legacy.asset.delete',
          'legacy.inventory.delete',
          'legacy.stores.transaction',
          'legacy.stores.requisition.update',
          'legacy.stores.item.quantity',
        ],
        vocabulary: [
          'assets/journeys/asj-admission.guard',
          'ASSET_JOURNEY_OPERATIONS',
        ],
        rows: [
          'BP-BLUEPRINT-0757-001',
          'BP-BLUEPRINT-0758-001',
          'BP-BLUEPRINT-0759-001',
          'BP-BLUEPRINT-0760-001',
          'BP-BLUEPRINT-0761-001',
          'BP-BLUEPRINT-0762-001',
          'BP-BLUEPRINT-0763-001',
          'BP-BLUEPRINT-0764-001',
          'BP-BLUEPRINT-0765-001',
        ],
        catalogue: ['asset.alert.list'],
      },
    'cohort-profiles/release-operation-admission.service.ts::PROFILE_ENABLED_OPERATIONS':
      {
        // Every @ReleaseOperation id in use (the spec scans the sources).
        operations: ['communication.dispatch.accept'],
        vocabulary: null,
        rows: ['BP-COMMS-PROVIDER-CHANNEL-001'],
        catalogue: ['communication.dispatch.accept'],
      },
    'common/capabilities/durable-process-release-comms.capabilities.ts::DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS':
      {
        operations: [
          'release.activation.transition',
          'release.activation.read',
          'announcement.publish',
          'announcement.correct',
          'announcement.withdraw',
          'announcement.history.read',
          'message.edit',
          'message.retract',
          'message.history.read',
        ],
        vocabulary: [
          'common/capabilities/durable-process-release-comms.capabilities',
          'DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES',
        ],
        rows: [
          'BP-ANNOUNCEMENT-001',
          'BP-MESSAGE-EDIT-001',
          'BP-MESSAGE-RETRACT-001',
          'BP-RELEASE-ACTIVATION-001',
        ],
        catalogue: [],
      },
    'common/capabilities/file-issuance.capabilities.ts::FILE_ISSUANCE_ADMITTED_OPERATIONS':
      {
        operations: [
          'file.reserve',
          'file.confirm',
          'file.promote',
          'file.scan',
          'file.attach',
          'file.read',
          'document.request',
          'document.generate',
          'document.issue',
          'document.read',
        ],
        vocabulary: [
          'common/capabilities/file-issuance.capabilities',
          'FILE_ISSUANCE_CAPABILITIES',
        ],
        rows: [
          'BP-BLUEPRINT-0399-001',
          'BP-BLUEPRINT-0402-IMMUTABLE-001',
          'BP-BLUEPRINT-0405-001',
          'BP-REPORT-CARD-ISSUE-001',
        ],
        catalogue: [],
      },
    'common/capabilities/ict-support.capabilities.ts::ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1':
      {
        operations: [
          'BP-ICT-SUPPORT-AUTHORITY-001',
          'BP-ICT-SUPPORT-TICKET-001',
          'BP-ICT-DEVICE-INVENTORY-001',
          'BP-ICT-SERVICE-INVENTORY-001',
          'BP-ICT-INTEGRATION-ADMIN-001',
        ],
        vocabulary: [
          'common/capabilities/ict-support.capabilities',
          'ICT_REQUIREMENT_ROW',
        ],
        rows: [
          'BP-ICT-SUPPORT-AUTHORITY-001',
          'BP-ICT-SUPPORT-TICKET-001',
          'BP-ICT-DEVICE-INVENTORY-001',
          'BP-ICT-SERVICE-INVENTORY-001',
          'BP-ICT-INTEGRATION-ADMIN-001',
        ],
        catalogue: [],
      },
    'common/capabilities/institution-model-authority.capabilities.ts::ADMITTED_MERCHANT_PROVIDER_OPERATIONS':
      {
        // Provider operation ids are free strings under these binding operations.
        operations: [
          'institution-model.merchant-binding.propose',
          'institution-model.merchant-binding.approve',
          'institution-model.merchant-binding.revoke',
          'institution-model.merchant-binding.read',
        ],
        vocabulary: null,
        rows: ['BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001'],
        catalogue: [],
      },
    'counseling/counseling-profile.guard.ts::ENABLED_COUNSELING_OPERATIONS': {
      // Every @CounselingOperation id in use (the spec scans the sources).
      operations: [
        'counseling.referrals',
        'counseling.support-plan',
        'counseling.policy',
        'counseling.welfare-records',
        'counseling.sessions',
        'counseling.safeguarding-holds',
        'counseling.case-summary',
        'counseling.safety-actions',
        'counseling.case-notes',
        'counseling.queries',
        'counseling.disclosures',
        'counseling.disclosures-received',
        'counseling.session-actions',
        'counseling.cases',
      ],
      vocabulary: null,
      rows: [
        'BP-COUNSEL-CASE-PRIVACY-001',
        'BP-COUNSEL-REFERRAL-001',
        'BP-COUNSEL-CASE-NOTE-001',
        'BP-COUNSEL-SUPPORT-PLAN-001',
        'BP-COUNSEL-DISCLOSE-001',
        'BP-COUNSEL-SAFEGUARDING-EVIDENCE-001',
      ],
      catalogue: [],
    },
    'integrations/webhook-admission.guard.ts::WEBHOOK_ADMITTED_ROWS': {
      operations: ['BP-INT-WEBHOOK-001'],
      vocabulary: null,
      rows: [
        'BP-INT-WEBHOOK-001',
        'BP-BLUEPRINT-0459-001',
        'BP-BLUEPRINT-0460-001',
        'BP-BLUEPRINT-0461-001',
        'BP-BLUEPRINT-0462-001',
      ],
      catalogue: [],
    },
    'learner-membership/learner-membership-operations.ts::ENABLED_LEARNER_MEMBERSHIP_OPERATIONS':
      {
        operations: [
          'PROGRESSION_DECISION_RECORD',
          'PROGRESSION_DECISION_CORRECT',
          'PROGRESSION_DECISION_LIST',
          'PROGRESSION_HISTORY_READ',
          'PROGRESSION_REENTRY_RECORD',
          'PROGRESSION_BATCH_CREATE',
          'PROGRESSION_BATCH_READ',
          'PROGRESSION_BATCH_LIST',
          'PROGRESSION_BATCH_RESUME',
          'TRANSFER_OPEN',
          'TRANSFER_SOURCE_DECISION',
          'TRANSFER_DESTINATION_DECISION',
          'TRANSFER_HANDOVER',
          'TRANSFER_ADMIT',
          'TRANSFER_EXPORT',
          'TRANSFER_COMPENSATE',
          'TRANSFER_LIST',
          'TRANSFER_READ',
          'LEGACY_ENROLLMENT_PROMOTE',
          'LEGACY_ENROLLMENT_BATCH_PROMOTE',
          'LEGACY_ENROLLMENT_TRANSFER',
          'LEGACY_ENROLLMENT_COMPLETE',
          'LEGACY_STUDENT_STATUS_TRANSITION',
        ],
        vocabulary: [
          'learner-membership/learner-membership-operations',
          'LEARNER_MEMBERSHIP_OPERATION_IDS',
        ],
        rows: [
          'BP-BLUEPRINT-0211-001',
          'BP-PROGRESSION-GRADUATE-001',
          'BP-PROGRESSION-PROMOTE-001',
          'BP-PROGRESSION-REENTER-001',
          'BP-PROGRESSION-REPEAT-001',
          'BP-TRANSFER-EXTERNAL-IN-001',
          'BP-TRANSFER-EXTERNAL-OUT-001',
        ],
        catalogue: [],
      },
    'library/library-release-gate.guard.ts::LIBRARY_RELEASE_ENABLED_ROWS': {
      operations: [
        'BP-LIBRARY-CUSTODY-001',
        'BP-LIBRARY-CATALOGUE-001',
        'BP-LIBRARY-COPY-REGISTER-001',
        'BP-LIBRARY-LICENCE-REGISTER-001',
        'BP-LIBRARY-RESERVE-001',
        'BP-LIBRARY-LOAN-001',
        'BP-LIBRARY-RETURN-001',
        'BP-LIBRARY-LOSS-001',
        'BP-LIBRARY-FINE-ASSESS-001',
        'BP-LIBRARY-FINE-APPEAL-001',
      ],
      vocabulary: null,
      rows: [
        'BP-LIBRARY-CUSTODY-001',
        'BP-LIBRARY-CATALOGUE-001',
        'BP-LIBRARY-COPY-REGISTER-001',
        'BP-LIBRARY-LICENCE-REGISTER-001',
        'BP-LIBRARY-RESERVE-001',
        'BP-LIBRARY-LOAN-001',
        'BP-LIBRARY-RETURN-001',
        'BP-LIBRARY-LOSS-001',
        'BP-LIBRARY-FINE-ASSESS-001',
        'BP-LIBRARY-FINE-APPEAL-001',
      ],
      catalogue: [],
    },
    'security-ops/security-operations-incidents.helper.ts::ENABLED_PRIVACY_INCIDENT_OPERATIONS':
      {
        // Every @PrivacyIncidentOperation id in use (the spec scans the sources).
        operations: [
          'privacy_incident.register.list',
          'privacy_incident.register.view',
          'privacy_incident.register.report',
          'privacy_incident.register.transition',
          'privacy_incident.register.item',
          'privacy_incident.register.decision',
          'privacy_incident.register.grant',
        ],
        vocabulary: null,
        rows: [
          'BP-INCIDENT-MANAGE-001',
          'BP-PRIVACY-INCIDENT-001',
          'BP-BLUEPRINT-0436-001',
          'BP-BLUEPRINT-0437-001',
          'BP-BLUEPRINT-0438-001',
          'BP-BLUEPRINT-0440-001',
        ],
        catalogue: [],
      },
    'staff/hr-prototype-containment.catalogue.ts::ADMITTED_HR_PROTOTYPE_OPERATION_IDS':
      {
        operations: [
          'staff.leave.request.create',
          'staff.leave.request.list',
          'staff.leave.request.decide',
          'staff.leave.request.cancel',
          'staff.leave.balance.read',
          'staff.record.remove',
        ],
        vocabulary: [
          'staff/hr-prototype-containment.catalogue',
          'HR_PROTOTYPE_OPERATIONS',
          'id',
        ],
        rows: ['BP-BLUEPRINT-0246-001'],
        catalogue: [],
      },
    'sync/native-offline-journeys.helper.ts::NATIVE_OFFLINE_ADMITTED_OPERATIONS':
      {
        // The native offline intent envelope (POST sync/native-offline/intents):
        // a native-surface operation with no catalogue entry, so no portal
        // manifest can name it; the inner catalogue id is data, not this route.
        operations: ['sync.native_offline.intent_register'],
        vocabulary: null,
        rows: ['BP-NATIVE-OFFLINE-BOUNDARY-001'],
        catalogue: [],
      },
  };
