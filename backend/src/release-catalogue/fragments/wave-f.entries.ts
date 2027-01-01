/**
 * The LMS lifecycle and governed record rows of wave f (feature 39), with the
 * operation and pending requirement ids that wave already uses, so the two
 * lines merge without renaming. Typing a route admits nothing: each one stays
 * refused until a signed manifest admits its id.
 */
import type {
  CatalogueEntry,
  ScopeKind,
} from '../../common/release-operation-catalogue.helper';

/** Facts shared by the routes of one record family. */
interface Family {
  requirement: string;
  accepts: readonly string[];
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
    acceptance_ids: family.accepts,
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

const lms = (
  stem: string,
  data: string,
  duty: string,
  resource: string,
): Family => ({
  ...pending(stem),
  scope: 'TENANT_SCHOOL_RESOURCE',
  data,
  authority: 'school-named-approver',
  resource,
  duty,
  projection: 'the governed version and its receipt; no other learner',
});

const nobodySelf = 'nobody decides on their own request or their own record';
const oneSchool = 'records of one leaf school in the caller tenant';

const access = lms(
  'BP-LMS-ACCESS-DECIDE',
  'LEARNER_ACCESS_DECISION',
  nobodySelf,
  oneSchool,
);
const completion = lms(
  'BP-LMS-COMPLETION-RECORD',
  'LEARNER_COMPLETION_EVIDENCE',
  nobodySelf,
  oneSchool,
);
const discussion = lms(
  'BP-LMS-DISCUSSION-RECORD',
  'INSTITUTION_DISCUSSION_POLICY',
  nobodySelf,
  oneSchool,
);
const media = lms(
  'BP-LMS-MEDIA-RECORD',
  'INSTITUTION_MEDIA_EVIDENCE',
  nobodySelf,
  oneSchool,
);
const governance = lms(
  'BP-LMS-GOVERNANCE-PUBLISH',
  'INSTITUTION_LMS_GOVERNANCE',
  nobodySelf,
  oneSchool,
);
const holds = lms(
  'BP-LMS-HOLD-PUBLISH',
  'SAFEGUARDING_EVIDENCE_HOLD',
  'drafted by current staff, published by a different named person who is not the author',
  oneSchool,
);
const retention = lms(
  'BP-LMS-RETENTION-PUBLISH',
  'INSTITUTION_RETENTION_PLAN',
  'drafted by current staff, published by a different named person who has no item in the plan',
  oneSchool,
);
const proofs = lms(
  'BP-LMS-QUIZ-PROOF',
  'OFFLINE_QUIZ_PROOF_RECEIPT',
  'drafted by current staff, published by a different named person',
  oneSchool,
);
const governed: Family = {
  ...holds,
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

export const WAVE_F_ENTRIES: readonly CatalogueEntry[] = [
  // ------------------------------------------------ LMS lifecycles
  ...rows(access, [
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
  // P5-42 BM-242: governance drafts and their return have no registered
  // requirement; disabled. merge-receipts/verifier-b0101-p5-42-part2.json
  // supervisor ruling 2026-12-23, owner confirms before main
  ...rows({ ...governance, ...pending('BP-LMS-GOVERNANCE-DRAFT') }, [
    [
      'lms.governance.drafts.list',
      'GET lms/governance/:family/drafts',
      "list one's own drafts or the draft waiting for the named approver",
    ],
    [
      'lms.governance.drafts.create',
      'POST lms/governance/:family/drafts',
      'store one governance draft',
    ],
    [
      'lms.governance.drafts.return',
      'POST lms/governance/:family/drafts/:draftId/return',
      'return one governance draft with a reason',
    ],
  ]),
  // P5-42 BM-242: pending review queue has no registered requirement; disabled.
  // merge-receipts/verifier-p5-42-0211749f9c.json
  // supervisor ruling 2026-12-23, owner confirms before main
  ...rows({ ...proofs, ...pending('BP-LMS-QUIZ-PROOF-PENDING') }, [
    [
      'lms.governed.offline_quiz_proofs.pending',
      'GET lms/governed/:family/pending',
      'list offline quiz drafts for the named approver',
    ],
  ]),
  ...rows(proofs, [
    [
      'lms.offline.quiz.proof.draft',
      'POST lms/governed/offline-quiz-proofs/drafts',
      'draft an offline quiz proof receipt',
    ],
  ]),
];
