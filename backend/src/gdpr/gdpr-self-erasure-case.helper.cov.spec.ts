import { Prisma } from '@prisma/client';
import {
  openSelfErasureCase,
  subjectStudentSchools,
} from './gdpr-self-erasure-case.helper';

const TENANT = 'tenant-a';
const USER = 'user-1';

function prisma(opts: {
  schools?: string[];
  roles?: Array<string | null>;
  existing?: { id: string } | null;
  createId?: string;
  fail?: unknown;
  winner?: { id: string } | null;
}) {
  const tx = {
    rights_cases: {
      findFirst: jest.fn(async () => opts.existing ?? null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: opts.createId ?? 'case-1',
        ...data,
      })),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  let raced = false;
  return {
    tx,
    client: {
      students: {
        findMany: jest.fn(async () =>
          (opts.schools ?? []).map((organization_id) => ({ organization_id })),
        ),
      },
      user_roles: {
        findMany: jest.fn(async () =>
          (opts.roles ?? []).map((organization_id) => ({ organization_id })),
        ),
      },
      rights_cases: {
        findFirst: jest.fn(async () => (raced ? (opts.winner ?? null) : null)),
      },
      audit_logs: tx.audit_logs,
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<string>) => {
        if (opts.fail) {
          raced = true;
          throw opts.fail;
        }
        return fn(tx);
      }),
    },
  };
}

describe('self-erasure case helper', () => {
  it('returns the distinct schools the subject owns', async () => {
    const { client } = prisma({ schools: ['org-1', 'org-1', 'org-2'] });
    await expect(subjectStudentSchools(client, USER, TENANT)).resolves.toEqual(['org-1', 'org-2']);
    expect(client.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile_id: USER, tenant_id: TENANT },
      }),
    );
  });

  it('re-joins an open case and files a new one under one school', async () => {
    const open = prisma({ schools: ['org-1'], existing: { id: 'case-open' } });
    await expect(openSelfErasureCase(open.client as never, USER, TENANT, '  please review  ')).resolves.toMatchObject({
      success: true,
      status: 'pending_review',
      caseRef: 'case-open',
    });
    expect(open.tx.rights_cases.create).not.toHaveBeenCalled();

    const created = prisma({ schools: ['org-1'], createId: 'case-new' });
    const result = await openSelfErasureCase(created.client as never, USER, TENANT, '   ');
    expect(result.caseRef).toBe('case-new');
    expect(created.tx.rights_cases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: 'org-1',
          case_type: 'ERASURE',
          requester_ref: USER,
          subject_ref: USER,
          intake_reason: null,
          recorded_by: USER,
        }),
      }),
    );
    expect(created.tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          resource_id: 'case-new',
          action: 'privacy.rights_case.opened',
        }),
      }),
    );
  });

  it('files tenant-level when the subject has no single school and converges on a race', async () => {
    const many = prisma({ schools: ['org-1', 'org-2'] });
    await openSelfErasureCase(many.client as never, USER, TENANT, 'keep me');
    expect(many.tx.rights_cases.create.mock.calls[0][0].data.organization_id).toBeNull();
    expect(many.tx.rights_cases.create.mock.calls[0][0].data.intake_reason).toBe('keep me');
    expect(many.client.user_roles.findMany).not.toHaveBeenCalled();

    const roles = prisma({ schools: [], roles: ['org-9', null] });
    await openSelfErasureCase(roles.client as never, USER, TENANT);
    expect(roles.client.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: USER, tenant_id: TENANT }),
        take: 2,
      }),
    );
    expect(roles.tx.rights_cases.create.mock.calls[0][0].data.organization_id).toBe('org-9');

    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const race = prisma({ fail: p2002, winner: { id: 'case-winner' } });
    await expect(openSelfErasureCase(race.client as never, USER, TENANT)).resolves.toMatchObject({
      caseRef: 'case-winner',
    });

    const lost = prisma({ fail: p2002, winner: null });
    await expect(openSelfErasureCase(lost.client as never, USER, TENANT)).rejects.toThrow(
      'in progress',
    );
    await expect(openSelfErasureCase(prisma({ fail: new Error('db down') }).client as never, USER, TENANT)).rejects.toThrow(
      'db down',
    );
  });
});
