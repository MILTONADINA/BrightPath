import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsContentPolicyService } from './lms-content-policy.service';

const actor = {
  tenantId: 't1',
  userId: 'u1',
  scope: { tenantWide: false, organizationIds: ['o1'] },
} as never;
const dto = {
  intent_id: 'i1',
  organization_id: 'o1',
  base_version: 0,
  categories: ['Syllabus'],
  locales: ['en'],
  description_min_chars: 1,
  description_max_chars: 100,
  review_separation_required: true,
} as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup(opts: { raced?: unknown; txError?: unknown }) {
  const policies = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) => {
        if (where.intent_id)
          return where.intent_id === 'i1' && calls.intentLookups++ > 0
            ? (opts.raced ?? null)
            : null;
        return null;
      },
    ),
  };
  const calls = { intentLookups: 0 };
  const prisma = {
    organizations: { findFirst: jest.fn(async () => ({ id: 'o1' })) },
    lms_content_policies: policies,
    $transaction: jest.fn(async () => {
      throw opts.txError;
    }),
  };
  return { svc: new LmsContentPolicyService(prisma as never), policies };
}

describe('LmsContentPolicyService.sign lost race', () => {
  it('answers the same-intent winner as a replay when the unique key was lost', async () => {
    const raced = {
      id: 'p1',
      organization_id: 'o1',
      version_no: 1,
      signed_by: 'u1',
      created_at: new Date('2026-01-01T00:00:00Z'),
      categories: ['Syllabus'],
      locales: ['en'],
      description_min_chars: 1,
      description_max_chars: 100,
      review_separation_required: true,
    };
    const { svc, policies } = setup({ txError: unique(), raced });
    const out = await svc.sign(actor, dto);
    expect(out).toMatchObject({
      id: 'p1',
      version_no: 1,
      organization_id: 'o1',
      created_at: '2026-01-01T00:00:00.000Z',
    });
    expect(policies.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', intent_id: 'i1' },
    });
  });

  it('reports a stale base version when another signer took the number', async () => {
    const { svc } = setup({ txError: unique(), raced: null });
    await expect(svc.sign(actor, dto)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.LMS_CONTENT_POLICY_VERSION_CONFLICT,
      }),
    });
  });

  it('rethrows a failure that is not a unique-key race', async () => {
    const boom = new Error('db down');
    const { svc } = setup({ txError: boom });
    await expect(svc.sign(actor, dto)).rejects.toBe(boom);
  });
});
