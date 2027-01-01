/**
 * J183 J186 J189: the two-person LMS records. Disabled and on no release list;
 * each cites its own pending requirement id (ledger BM-242).
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

const FAMILIES = [
  {
    path: 'discussion-policies',
    requirement: 'BP-LMS-DISCUSSION-POLICY-RECORD-001',
    list: 'lms.discussion.policy.list',
    choices: null,
    draft: 'lms.discussion.policy.draft',
    publish: 'lms.discussion.policy.publish',
    subject: 'discussion policy',
  },
  {
    path: 'completion-records',
    requirement: 'BP-LMS-COMPLETION-RECORD-001',
    list: 'lms.completion.evidence.list',
    choices: 'lms.completion.evidence.choices',
    draft: 'lms.completion.evidence.draft',
    publish: 'lms.completion.evidence.record',
    subject: 'module completion record',
  },
  {
    path: 'media-representations',
    requirement: 'BP-LMS-MEDIA-RECORD-001',
    list: 'lms.media.representation.list',
    choices: 'lms.media.representation.choices',
    draft: 'lms.media.representation.draft',
    publish: 'lms.media.representation.record',
    subject: 'lesson media representation',
  },
] as const;

export const LMS_RECORD_ENTRIES: readonly CatalogueEntry[] = FAMILIES.flatMap(
  (family) => {
    const routes = [
      [family.list, 'GET', '', `list ${family.subject} history`],
      [family.choices, 'GET', '/choices', `list ${family.subject} choices`],
      [family.draft, 'POST', '/drafts', `draft a ${family.subject}`],
      [
        family.publish,
        'POST',
        '/drafts/:draftId/publish',
        `publish a ${family.subject}`,
      ],
    ] as const;
    return routes.flatMap(([id, method, suffix, purpose]): CatalogueEntry[] => {
      if (!id) return [];
      const write = method === 'POST';
      return [
        {
          catalogue_operation_id: id,
          deny_only: true,
          operation_class: 'BUSINESS_HTTP',
          artifact_member: 'backend',
          binding: `${method} /api/v1/lms/${family.path}${suffix}`,
          client_versions: [],
          requirement_id: family.requirement,
          acceptance_ids: [family.requirement.replace('-001', '-AC-001')],
          scope_kind: 'TENANT_SCHOOL_RESOURCE',
          authentication_class: 'USER',
          dependencies: [],
          data_class: 'lms-school-record',
          effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
          idempotency: write ? 'INTENT_ID' : 'NONE',
          gates: [
            'supabase-session',
            'stored-school-capability',
            ...(write ? ['intent-idempotency'] : []),
            'manifest-admission',
          ],
          audit_policy: 'denial-audited-no-payload',
          signals: ['operation_gate_denied_total'],
          recovery_path: write ? 'retry the same intent' : 'repeat the read',
          purpose,
          resource_scope: 'the acting school of the signed-in person',
          duty_separation:
            id === family.publish
              ? 'the drafter never publishes'
              : 'no second actor: nothing is published',
          projection: write ? 'append receipt only' : 'one bounded page',
          effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
          semantic_digest: `sem.v1:${id}`,
        },
      ];
    });
  },
);
