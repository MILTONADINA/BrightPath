/**
 * BPB-LMS-DISCUSSION-UNLOCKING D2 - policy-input boundary (non-activating).
 *
 * The one import surface for the feature-67 policy inputs, in the layer
 * order named by features/feature-67-lms-discussion-unlocking.md (Agent
 * implementation request): D2 policy-input boundary -> D3 server primitives
 * -> D4 joined journey -> D5 acceptance.
 *
 * THIN BY DESIGN: this module composes and re-exports the decisions that
 * already live in backend/src/lms; it adds no rule, no default and no
 * behaviour, so there is exactly one implementation of each verdict:
 *
 * - capability vocabulary (each operation its own exact capability; a role
 *   label or rank grants nothing; OWNER-GRANT-001 open, so nothing is
 *   granted) - common/capabilities/lms-discussion.capabilities.ts;
 * - audience and moderation inputs (current server-derived audience,
 *   separation of duties, the school's signed policy version, refused when
 *   absent) - lms/lms-discussion-policy.helper.ts;
 * - server-side visibility projection (quarantine withholds bytes, a pin
 *   never discloses withheld bytes, endorsement invalidated by correction or
 *   lost authority) - lms/lms-discussion-visibility.helper.ts;
 * - bounded plain-text and scope checks - lms/lms-discussion-unlocking.helper.ts;
 * - the versioned acyclic prerequisite graph and authoritative completion
 *   (cycle named by its edge, revoked or stale evidence never unlocks,
 *   display order never an input) - lms/lms-prerequisite-graph.helper.ts.
 *
 * It enables no route, navigation item, SDK operation or job and grants no
 * authority. Sequential unlocking stays separately disabled
 * (lms/lms-unlocking-enablement.guard.ts) until an approved enablement
 * exists. Services in backend/src/lms do NOT import this module (that would
 * invert the layer order); specs and later layers do.
 */

export {
  LMS_DISCUSSION_CAPABILITIES,
  LMS_DISCUSSION_CAPABILITY,
  type LmsDiscussionCapabilityId,
} from './capabilities/lms-discussion.capabilities';

export {
  assertLmsSeparateModerator,
  currentLmsDiscussionPolicy,
  lmsContributionForAudience,
  type LmsDiscussionPolicy,
} from '../lms/lms-discussion-policy.helper';

export {
  projectLmsThread,
  type LmsContributionView,
  type LmsVisibilityFact,
  type LmsVisibilityInput,
} from '../lms/lms-discussion-visibility.helper';

export {
  LMS_LINKS_MAX,
  LMS_PAGE_DEFAULT,
  LMS_PAGE_MAX,
  LMS_REASON_MAX,
  LMS_REPLY_BODY_MAX,
  LMS_TOPIC_BODY_MAX,
  assertLmsSafeText,
  assertLmsSchoolInScope,
  lmsPageSize,
  lmsRequestDigest,
  type LmsDiscussionActor,
} from '../lms/lms-discussion-unlocking.helper';

export {
  computeLmsUnlockState,
  findLmsPrerequisiteCycle,
  normalizeLmsEdges,
  type LmsCompletionFact,
  type LmsModuleUnlock,
  type LmsPrerequisiteEdge,
} from '../lms/lms-prerequisite-graph.helper';

/**
 * Requirement -> policy input map (documentation as data, read by the D2
 * spec so a renamed or dropped input fails loudly). Every value names an
 * export above; nothing here is evaluated.
 */
export const LMS_DISCUSSION_UNLOCKING_POLICY_INPUTS = Object.freeze({
  'BP-BLUEPRINT-0660-001': ['lmsContributionForAudience'],
  'BP-BLUEPRINT-0661-001': ['projectLmsThread', 'assertLmsSeparateModerator'],
  'BP-BLUEPRINT-0661-APPEAL-001': ['currentLmsDiscussionPolicy'],
  'BP-BLUEPRINT-0661-BLOCK-001': ['lmsContributionForAudience'],
  'BP-BLUEPRINT-0661-CORRECT-001': ['assertLmsSafeText', 'projectLmsThread'],
  'BP-BLUEPRINT-0661-ENDORSE-001': ['projectLmsThread'],
  'BP-BLUEPRINT-0661-ESCALATE-001': ['assertLmsSeparateModerator'],
  'BP-BLUEPRINT-0661-LOCK-001': ['lmsContributionForAudience'],
  'BP-BLUEPRINT-0661-PIN-001': ['projectLmsThread'],
  'BP-BLUEPRINT-0661-QUARANTINE-001': [
    'assertLmsSeparateModerator',
    'projectLmsThread',
  ],
  'BP-BLUEPRINT-0661-REPLY-001': [
    'lmsContributionForAudience',
    'assertLmsSafeText',
    'lmsRequestDigest',
  ],
  'BP-BLUEPRINT-0661-REPORT-001': ['lmsContributionForAudience'],
  'BP-BLUEPRINT-0661-RETAIN-001': ['assertLmsSchoolInScope'],
  'BP-BLUEPRINT-0662-001': [
    'findLmsPrerequisiteCycle',
    'computeLmsUnlockState',
    'normalizeLmsEdges',
  ],
} as const);
