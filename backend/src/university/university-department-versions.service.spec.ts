import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import type { AcademicStructureRule } from './university-tertiary-ports';
import {
  DEPARTMENT,
  SCHOOL_A,
  TENANT,
  allowAllGrants,
  expectCode,
  intent,
  tertiaryContext,
  tertiaryPrisma,
} from './university-tertiary.spec-fixture';

const ctx = tertiaryContext([SCHOOL_A]);
const flat: AcademicStructureRule = {
  model: 'flat',
  allowDepartmentNesting: false,
  ruleRef: 'rule-flat-v1',
};
const V1 = intent(7100);
const CONFLICT = ErrorCode.TERTIARY_VERSION_CONFLICT;
const INTENT_CONFLICT = ErrorCode.TERTIARY_INTENT_CONFLICT;

/** Capture the digest the service stamps on a fresh draft for the same body. */
async function digestOf(
  service: UniversityDepartmentVersionsService,
  prisma: ReturnType<typeof tertiaryPrisma>,
): Promise<string> {
  prisma.department_versions.create.mockImplementationOnce(({ data }) =>
    Promise.resolve(row(data)),
  );
  await service.createDraft(ctx, DEPARTMENT, {
    intent_id: intent(1),
    department_name: 'Computing',
    department_code: 'CS',
  } as never);
  const digest =
    prisma.department_versions.create.mock.calls.at(-1)[0].data.intent_digest;
  prisma.department_versions.create.mockRejectedValueOnce(unique());
  return digest;
}

const row = (overrides: Record<string, unknown> = {}) => ({
  id: V1,
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  stable_id: DEPARTMENT,
  version_no: 1,
  supersedes_id: null,
  department_name: 'Computing',
  department_code: 'CS',
  description: null,
  structure_model: 'flat',
  structure_rule_ref: 'rule-flat-v1',
  faculty_version_id: null,
  parent_department_version_id: null,
  publication_state: 'draft',
  published_at: null,
  published_by: null,
  intent_id: intent(1),
  intent_digest: 'digest',
  created_by: 'actor',
  created_at: new Date('2026-11-12T08:00:00Z'),
  ...overrides,
});

function setup() {
  const prisma = tertiaryPrisma();
  prisma.academic_departments.findFirst.mockResolvedValue({
    id: DEPARTMENT,
    faculties: { organization_id: SCHOOL_A },
  });
  const service = new UniversityDepartmentVersionsService(
    prisma as unknown as PrismaService,
    allowAllGrants(),
    { currentRule: jest.fn().mockResolvedValue(flat) },
  );
  return { prisma, service };
}

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

describe('UniversityDepartmentVersionsService publish', () => {
  it('404s a version outside the tenant, school and department', async () => {
    const { prisma, service } = setup();
    await expect(
      service.publish(ctx, DEPARTMENT, V1, { intent_id: intent(3) } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.department_versions.findFirst).toHaveBeenCalledWith({
      where: {
        id: V1,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        stable_id: DEPARTMENT,
      },
    });
  });

  it('is idempotent for an already published version', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findFirst.mockResolvedValueOnce(
      row({ publication_state: 'published' }),
    );
    const view = await service.publish(ctx, DEPARTMENT, V1, {
      intent_id: intent(3),
    } as never);
    expect(view).toMatchObject({ id: V1, publication_state: 'published' });
    expect(prisma.department_versions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a draft superseded by a newer version', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce({ id: intent(7200) });
    await expectCode(
      service.publish(ctx, DEPARTMENT, V1, { intent_id: intent(3) } as never),
      CONFLICT,
    );
    expect(prisma.department_versions.updateMany).not.toHaveBeenCalled();
  });

  it('refuses when the draft changed concurrently', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce({ id: V1 });
    prisma.department_versions.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.publish(ctx, DEPARTMENT, V1, { intent_id: intent(3) } as never),
    ).rejects.toThrow('changed concurrently');
  });

  it('publishes the head draft and audits it', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce({ id: V1 });
    prisma.department_versions.findFirstOrThrow.mockResolvedValueOnce(
      row({ publication_state: 'published', published_at: new Date() }),
    );
    const view = await service.publish(ctx, DEPARTMENT, V1, {
      intent_id: intent(3),
    } as never);
    expect(view).toMatchObject({ publication_state: 'published' });
    expect(prisma.department_versions.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: V1,
        tenant_id: TENANT,
        publication_state: 'draft',
      }),
      data: expect.objectContaining({ publication_state: 'published' }),
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'department.version.published' }),
    });
  });
});

describe('UniversityDepartmentVersionsService history', () => {
  it('pages newest first within the leaf scope with a version cursor', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findMany.mockResolvedValueOnce([
      row({ version_no: 3, id: intent(3) }),
      row({ version_no: 2, id: intent(2) }),
    ]);
    const page = await service.history(ctx, DEPARTMENT, {
      limit: 1,
      cursor: '4',
    } as never);
    expect(prisma.department_versions.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        stable_id: DEPARTMENT,
        version_no: { lt: 4 },
      },
      orderBy: { version_no: 'desc' },
      take: 2,
    });
    expect(page.meta).toEqual({ limit: 1, hasMore: true, nextCursor: '3' });
  });

  it('omits the cursor predicate on the first page', async () => {
    const { prisma, service } = setup();
    const page = await service.history(ctx, DEPARTMENT, {} as never);
    expect(prisma.department_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          stable_id: DEPARTMENT,
        },
      }),
    );
    expect(page.meta.hasMore).toBe(false);
  });
});

describe('UniversityDepartmentVersionsService createDraft races', () => {
  const body = {
    intent_id: intent(1),
    department_name: 'Computing',
    department_code: 'CS',
  };

  it('refuses a stale base version', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: V1, version_no: 1 });
    await expect(
      service.createDraft(ctx, DEPARTMENT, body as never),
    ).rejects.toThrow('stale');
    expect(prisma.department_versions.create).not.toHaveBeenCalled();
  });

  it('returns the raced winner when the same intent committed concurrently', async () => {
    const { prisma, service } = setup();
    const content = await digestOf(service, prisma);
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ intent_digest: content }));
    await expect(
      service.createDraft(ctx, DEPARTMENT, body as never),
    ).resolves.toMatchObject({
      id: V1,
    });
  });

  it('refuses a raced row whose intent carried a different request', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.create.mockRejectedValueOnce(unique());
    prisma.department_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ intent_digest: 'other' }));
    await expectCode(
      service.createDraft(ctx, DEPARTMENT, body as never),
      INTENT_CONFLICT,
    );
  });

  it('reports a conflict when a unique violation has no replay', async () => {
    const { prisma, service } = setup();
    prisma.department_versions.create.mockRejectedValueOnce(unique());
    await expect(
      service.createDraft(ctx, DEPARTMENT, body as never),
    ).rejects.toThrow('concurrent change');
  });

  it('rethrows an unrelated failure', async () => {
    const { prisma, service } = setup();
    const boom = new Error('db down');
    prisma.department_versions.create.mockRejectedValueOnce(boom);
    await expect(
      service.createDraft(ctx, DEPARTMENT, body as never),
    ).rejects.toBe(boom);
  });
});
