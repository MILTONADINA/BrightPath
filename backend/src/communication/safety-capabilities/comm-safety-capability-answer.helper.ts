/**
 * features/feature-09 FR-027. One authority question, three answers. A grant is
 * `held` only when the operations' own requireCommCapability passes. The source
 * is asked first so that an ordinary "no" is not logged as a denial (a read is
 * not a denied operation) and so that a failed call, which that function turns
 * into a refusal, stays visible here as `undetermined`.
 */
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';

export type AuthorityAnswer = 'held' | 'not_held' | 'undetermined';

export async function answerCommGrant(
  source: CommCapabilityGrantSource,
  request: CommCapabilityRequest,
): Promise<AuthorityAnswer> {
  let failed = false;
  const watched: CommCapabilityGrantSource = {
    isGranted: async (asked) => {
      try {
        return await source.isGranted(asked);
      } catch (error) {
        failed = true;
        throw error;
      }
    },
  };
  try {
    if ((await watched.isGranted(request)) !== true) return 'not_held';
    await requireCommCapability(watched, request);
    return 'held';
  } catch {
    return failed ? 'undetermined' : 'not_held';
  }
}
