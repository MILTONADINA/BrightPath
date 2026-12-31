/**
 * features/feature-09 FR-024.b for the older moderation harnesses: every case's
 * conversation is recorded at one school, and the harness grant source answers
 * for that school.
 */
import type {
  CommCapabilityGrantSource,
  CommCapabilityRequest,
} from '../outbox/comm-capability-grants';

export const CASE_SCHOOL = '99999999-9999-4999-8999-999999999999';

export function atCaseSchool(
  source: CommCapabilityGrantSource,
): CommCapabilityGrantSource {
  return {
    isGranted: (request: CommCapabilityRequest) => source.isGranted(request),
    schoolsGranted: async (request) =>
      (await source.isGranted({ ...request, organizationId: CASE_SCHOOL }))
        ? [CASE_SCHOOL]
        : [],
  };
}

type Fake = Record<string, Record<string, unknown> | undefined>;

/** Adds the reads the school derivation makes; keeps what the harness has. */
export function withCaseSchool<T extends object>(prisma: T): T {
  const fake = prisma as unknown as Fake;
  fake.audit_logs = {
    ...fake.audit_logs,
    findMany: (args: { where: { resource_id: { in: string[] } } }) =>
      Promise.resolve(
        args.where.resource_id.in.map((resource_id) => ({
          resource_id,
          school_id: CASE_SCHOOL,
          created_at: new Date(0),
        })),
      ),
  };
  fake.conversation_participants ??= {
    findFirst: () => Promise.resolve(null),
    findMany: () => Promise.resolve([]),
  };
  return prisma;
}
