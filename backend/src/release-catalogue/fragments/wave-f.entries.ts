/**
 * Wave f entries of the release catalogue (feature 39). Typing a route admits
 * nothing: each one stays refused until a signed manifest admits its id.
 */
import type {
  CatalogueEntry,
  ScopeKind,
} from '../../common/release-operation-catalogue.helper';

/** Facts shared by the routes of one record family. */
interface Family {
  requirement: string;
  scope: ScopeKind;
  data: string;
  authority: string;
  resource: string;
  duty: string;
  projection: string;
}

/** [id, method and path below /api/v1, purpose] */
type Route = readonly [id: string, route: string, purpose: string];

function entry(family: Family, [id, route, purpose]: Route): CatalogueEntry {
  const [method, path] = route.split(' ');
  const writes = method !== 'GET';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: `${method} /api/v1/${path}`,
    client_versions: [],
    requirement_id: family.requirement,
    acceptance_ids: [family.requirement.replace(/-001$/, '-AC-001')],
    scope_kind: family.scope,
    authentication_class:
      family.scope === 'CONTROL_PLANE' ? 'CONTROL_PLANE' : 'USER',
    dependencies: [],
    data_class: family.data,
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'role-guard',
      family.authority,
      ...(writes ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: writes
      ? 'the same intent returns the recorded result; a different request under it is a typed conflict'
      : 'repeat the read',
    purpose,
    resource_scope: family.resource,
    duty_separation: family.duty,
    projection: family.projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

/**
 * BM-242: none of these operations is registered, so each family cites a
 * pending requirement id of its own with one criterion id. Both are listed in
 * PENDING_REGISTRATION and are on no release list.
 */
const pending = (stem: string) => ({
  requirement: `${stem}-001`,
  accepts: [`${stem}-AC-001`],
});

const rows = (family: Family, routes: readonly Route[]) =>
  routes.map((route) => entry(family, route));

/** Platform control-plane records: two named operators (feature 55 GR-02). */
const operatorRecord = (requirement: string, data: string): Family => ({
  requirement,
  scope: 'CONTROL_PLANE',
  data,
  authority: 'named-platform-operator',
  resource: 'one platform record lineage; no tenant data',
  duty: 'the publisher is a different named operator from the drafter',
  projection: 'the record versions with their publication facts',
});

const platformRoutes = (
  id: string,
  path: string,
  noun: string,
): readonly Route[] => [
  [`${id}.list`, `GET ${path}`, `read the versions of ${noun}`],
  [`${id}.draft`, `POST ${path}/drafts`, `draft one version of ${noun}`],
  [
    `${id}.publish`,
    `POST ${path}/drafts/:draftId/publication`,
    `publish one drafted version of ${noun}`,
  ],
];

const schoolRecord = (requirement: string, data: string): Family => ({
  requirement,
  scope: 'TENANT_SCHOOL_RESOURCE',
  data,
  authority: 'school-named-approver',
  resource: 'one record lineage of one school in the caller tenant',
  duty: 'the publisher is a person the school named and never the drafter',
  projection: 'the record versions with their publication facts',
});

const lms = (
  stem: string,
  data: string,
  duty: string,
  resource: string,
): Family => ({
  requirement,
  scope: 'TENANT_SCHOOL_RESOURCE',
  data,
  authority: 'school-named-approver',
  resource,
  duty,
  projection: 'the governed version and its receipt; no other learner',
});

const nobodySelf = 'nobody decides on their own request or their own record';
const oneSchool = 'records of one leaf school in the caller tenant';

const access = (requirement: string): Family =>
  lms(requirement, 'LEARNER_ACCESS_DECISION', nobodySelf, oneSchool);
const completion = lms(
  'BP-LMS-COMPLETION-EVIDENCE-001',
  'LEARNER_COMPLETION_EVIDENCE',
  nobodySelf,
  oneSchool,
);
const discussion = lms(
  'BP-LMS-DISCUSSION-POLICY-001',
  'INSTITUTION_DISCUSSION_POLICY',
  nobodySelf,
  oneSchool,
);
const media = lms(
  'BP-LMS-MEDIA-REPRESENTATION-001',
  'INSTITUTION_MEDIA_EVIDENCE',
  nobodySelf,
  oneSchool,
);
const governance = lms(
  'BP-LMS-GOVERNANCE-RECORD-001',
  'INSTITUTION_LMS_GOVERNANCE',
  nobodySelf,
  oneSchool,
);
const holds = lms(
  'BP-LMS-DISCUSSION-HOLD-001',
  'SAFEGUARDING_EVIDENCE_HOLD',
  'drafted by current staff, published by a different named person who is not the author',
  oneSchool,
);
const retention = lms(
  'BP-LMS-DISCUSSION-RETENTION-001',
  'INSTITUTION_RETENTION_PLAN',
  'drafted by current staff, published by a different named person who has no item in the plan',
  oneSchool,
);
const proofs = lms(
  'BP-LMS-OFFLINE-QUIZ-PROOF-001',
  'OFFLINE_QUIZ_PROOF_RECEIPT',
  'drafted by current staff, published by a different named person',
  oneSchool,
);
const governed: Family = {
  ...holds,
  requirement: 'BP-LMS-GOVERNED-PUBLICATION-001',
  data: 'GOVERNED_LMS_RECORD',
  duty: 'the publisher is a different named person from the drafter',
};

const evidenceRoutes = (
  id: string,
  path: string,
  noun: string,
  write?: string,
): readonly Route[] => [
  [`${id}.read`, `GET ${path}/current`, `read the version of ${noun} in force`],
  [`${id}.history.read`, `GET ${path}/versions`, `read the history of ${noun}`],
  [
    `${id}.version.read`,
    `GET ${path}/versions/:version`,
    `read one version of ${noun}`,
  ],
  ...(write
    ? [[write, `POST ${path}`, `append one version of ${noun}`] as const]
    : []),
];

const tertiary = (
  stem: string,
  data: string,
  authority: string,
  duty: string,
): Family => ({
  requirement,
  scope: 'TENANT_SCHOOL_RESOURCE',
  data,
  authority,
  resource: 'records of one institution school in the caller tenant',
  duty,
  projection: 'the scoped record the caller may act on',
});

const decisions = (stem: string, data: string): Family =>
  tertiary(
    stem,
    data,
    'school-named-approver',
    'a named person other than the record subject or its drafter',
  );
const capture = (stem: string): Family =>
  tertiary(
    stem,
    'LEARNER_ATTENDANCE',
    'attendance-capability',
    'nobody corrects or approves a record about themselves',
  );

const CAPTURE = 'tertiary/attendance';

export const WAVE_F_ENTRIES: readonly CatalogueEntry[] = [
  // ------------------------------------------------ platform operations
  ...rows(
    operatorRecord(
      'BP-PROVIDER-CALLBACK-ACCOUNT-001',
      'PLATFORM_PROVIDER_ACCOUNT',
    ),
    platformRoutes(
      'integration.provider_callback_account',
      'provider-callback-accounts',
      'a provider callback account',
    ),
  ),
  ...rows(
    operatorRecord(
      'BP-OPERATION-CATALOGUE-PUBLISH-001',
      'PLATFORM_OPERATION_CATALOGUE',
    ),
    platformRoutes(
      'release.operation_catalogue_entry',
      'operation-catalogue-entries',
      'an operation catalogue entry',
    ),
  ),
  ...rows(
    operatorRecord('BP-WEBHOOK-RETENTION-001', 'PLATFORM_RETENTION_POLICY'),
    platformRoutes(
      'platform.webhook_retention_policy',
      'webhook-retention-policies',
      'the webhook retention period',
    ),
  ),
  ...rows(
    operatorRecord('BP-JOB-RETENTION-001', 'PLATFORM_RETENTION_POLICY'),
    platformRoutes(
      'platform.job_retention_policy',
      'job-retention-policies',
      'the job retention period',
    ),
  ),
  ...rows(
    schoolRecord('BP-EVIDENCE-HOLD-001', 'EVIDENCE_HOLD_RECORD'),
    platformRoutes('files.evidence_hold', 'evidence-holds', 'an evidence hold'),
  ),
  ...rows(
    schoolRecord('BP-NATIONAL-EXAM-RESULT-001', 'LEARNER_EXAM_RESULT'),
    platformRoutes(
      'analytics.national_exam_result',
      'kcse-results',
      'a national exam result',
    ),
  ),

  // ------------------------------------------------ LMS lifecycles
  ...rows(access('BP-LMS-ACCESS-POLICY-001'), [
    [
      'lms.access.policy.publish',
      'POST lms/access/policies',
      'publish one access policy version',
    ],
    ...evidenceRoutes(
      'lms.access.policy',
      'lms/access/policies/:family',
      'an access policy',
    ),
  ]),
  ...rows(access('BP-LMS-GUARDIAN-ACCESS-001'), [
    [
      'lms.access.guardian.decide',
      'POST lms/access/guardian-decisions',
      'record one guardian access decision',
    ],
    [
      'lms.access.guardian.history.read',
      'GET lms/access/guardian-decisions',
      'read guardian access decisions',
    ],
    [
      'lms.access.guardian.decision.read',
      'GET lms/access/guardian-decisions/:id',
      'read one guardian access decision',
    ],
    [
      'lms.access.guardian.read',
      'GET lms/access/guardian-access',
      'read what a guardian may open now',
    ],
  ]),
  ...rows(access('BP-LMS-ACCOMMODATION-001'), [
    [
      'lms.access.accommodation.decide',
      'POST lms/access/accommodation-decisions',
      'record one accommodation decision',
    ],
    ...evidenceRoutes(
      'lms.access.accommodation',
      'lms/access/students/:studentId/accommodation-decisions',
      "a learner's accommodation decision",
    ),
  ]),
  ...rows(
    completion,
    evidenceRoutes(
      'lms.completion.evidence',
      'lms/evidence/completion',
      'completion evidence',
      'lms.completion.evidence.record',
    ),
  ),
  ...rows(
    discussion,
    evidenceRoutes(
      'lms.discussion.policy',
      'lms/evidence/discussion-policies',
      'the discussion policy',
      'lms.discussion.policy.publish',
    ),
  ),
  ...rows(
    media,
    evidenceRoutes(
      'lms.media.representation',
      'lms/evidence/media-representations',
      'a media representation',
      'lms.media.representation.record',
    ),
  ),
  ...rows(governance, [
    ...evidenceRoutes(
      'lms.governance.record',
      'lms/governance/:family',
      'an LMS governance record',
    ),
    [
      'lms.governance.record.publish',
      'POST lms/governance/:family/versions',
      'publish one LMS governance version',
    ],
  ]),
  ...rows(governed, [
    ...evidenceRoutes(
      'lms.governed.record',
      'lms/governed/:family/chains/:chainId',
      'a governed LMS record',
    ),
    [
      'lms.governed.record.draft.read',
      'GET lms/governed/:family/drafts/:draftId',
      'read one drafted LMS record',
    ],
    [
      'lms.governed.record.publish',
      'POST lms/governed/:family/drafts/:draftId/publication',
      'publish one drafted LMS record',
    ],
  ]),
  ...rows(holds, [
    [
      'lms.discussion.hold.draft',
      'POST lms/governed/discussion-holds/drafts',
      'draft a discussion hold or its release',
    ],
  ]),
  ...rows(retention, [
    [
      'lms.discussion.retention_plan.draft',
      'POST lms/governed/discussion-retention/drafts',
      'draft a discussion retention plan',
    ],
  ]),
  ...rows(proofs, [
    [
      'lms.offline.quiz.proof.draft',
      'POST lms/governed/offline-quiz-proofs/drafts',
      'draft an offline quiz proof receipt',
    ],
  ]),

  // ------------------------------------------------ tertiary attendance
  ...rows(
    decisions(
      'BP-TERTIARY-CAPABILITY-GRANT-001',
      'ATTENDANCE_CAPABILITY_GRANT',
    ),
    [
      [
        'tertiary.capability.list',
        `GET ${CAPTURE}/capability-grants`,
        'list capability grants of the school',
      ],
      [
        'tertiary.capability.grant',
        `POST ${CAPTURE}/capability-grants`,
        'grant another person one capability for a window',
      ],
      [
        'tertiary.capability.revoke',
        `POST ${CAPTURE}/capability-grants/:grantId/revocation`,
        'revoke one capability grant',
      ],
    ],
  ),
  ...rows(decisions('BP-TERTIARY-POLICY-RULE-001', 'ATTENDANCE_POLICY_RULE'), [
    [
      'tertiary.policy_rule.list',
      `GET ${CAPTURE}/policy-rules`,
      'list attendance policy rules',
    ],
    [
      'tertiary.policy_rule.draft',
      `POST ${CAPTURE}/policy-rules`,
      'draft one attendance policy rule',
    ],
    [
      'tertiary.policy_rule.publish',
      `POST ${CAPTURE}/policy-rules/:ruleId/publication`,
      'publish one drafted attendance policy rule',
    ],
  ]),
  ...rows(
    tertiary(
      'BP-TERTIARY-ENGAGEMENT-COMPUTE-001',
      'LEARNER_ENGAGEMENT_INDICATOR',
      'attendance-capability',
      'an indicator decides nothing about a learner',
    ),
    [
      [
        'tertiary.engagement.compute',
        'POST tertiary/analytics/engagement/computations',
        'compute one engagement indicator from recorded attendance',
      ],
    ],
  ),
  ...rows(capture('BP-TERTIARY-SESSION-BATCH-001'), [
    [
      'tertiary.attendance.session.draft',
      `POST ${CAPTURE}/session-batches`,
      'draft a batch of course sessions',
    ],
    [
      'tertiary.attendance.session.publish',
      `POST ${CAPTURE}/session-batches/:id/publish`,
      'publish a drafted batch of course sessions',
    ],
  ]),
  ...rows(capture('BP-TERTIARY-SESSION-RECORD-001'), [
    [
      'tertiary.attendance.session.list',
      `GET ${CAPTURE}/sessions`,
      'list published course sessions',
    ],
    [
      'tertiary.attendance.session.correct',
      `POST ${CAPTURE}/sessions/:id/corrections`,
      'append a lifecycle correction to a session',
    ],
    [
      'tertiary.attendance.roster.read',
      `GET ${CAPTURE}/sessions/:id/roster`,
      'read the roster of one session',
    ],
  ]),
  ...rows(capture('BP-TERTIARY-ATTENDANCE-RECORD-001'), [
    [
      'tertiary.attendance.signal.submit',
      `POST ${CAPTURE}/sessions/:id/signals`,
      'submit a capture signal that decides nothing',
    ],
    [
      'tertiary.attendance.record.commit',
      `POST ${CAPTURE}/sessions/:id/records`,
      'commit deliberate attendance decisions',
    ],
    [
      'tertiary.attendance.record.correct',
      `POST ${CAPTURE}/records/:id/corrections`,
      'append a correction to one attendance record',
    ],
    [
      'tertiary.attendance.remark.write',
      `PUT ${CAPTURE}/records/:id/remark`,
      'write the remark of one attendance record',
    ],
  ]),
  ...rows(capture('BP-TERTIARY-QR-CAPTURE-001'), [
    [
      'tertiary.attendance.qr.issue',
      `POST ${CAPTURE}/sessions/:id/qr-challenges`,
      'issue a short-lived QR challenge for a session',
    ],
    [
      'tertiary.attendance.qr.respond',
      `POST ${CAPTURE}/sessions/:id/qr-responses`,
      'answer a QR challenge as an enrolled learner',
    ],
  ]),
  ...rows(capture('BP-TERTIARY-NFC-CAPTURE-001'), [
    [
      'tertiary.attendance.nfc.batch',
      `POST ${CAPTURE}/nfc/batches`,
      'reconcile a batch of card taps',
    ],
    [
      'tertiary.attendance.nfc.card.revoke',
      `POST ${CAPTURE}/nfc/cards/:id/revocations`,
      'revoke a lost or shared card',
    ],
  ]),
  ...rows(capture('BP-TERTIARY-BIOMETRIC-CAPTURE-001'), [
    [
      'tertiary.attendance.biometric.enrol',
      `POST ${CAPTURE}/biometrics/enrolments`,
      'enrol a biometric where the method is approved',
    ],
    [
      'tertiary.attendance.biometric.match',
      `POST ${CAPTURE}/biometrics/matches`,
      'record a biometric match where the method is approved',
    ],
  ]),
];
