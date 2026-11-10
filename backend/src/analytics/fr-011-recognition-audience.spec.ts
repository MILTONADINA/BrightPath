import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RecognitionAudienceController } from './recognition-audience.controller';
import { RecognitionAudienceQueryDto } from './dto/recognition-audience.dto';
import { RecognitionAudienceService } from './recognition-audience.service';
import { RecognitionAudiencePrismaStore } from './recognition-audience-prisma.store';

/**
 * FR-011 / FR-010 / US-63.3 (feature 63): GET /recognition/students/:studentId.
 * A learner sees only their own recognition; staff see a learner only through
 * the school and assignment check; withdrawn audiences are excluded at the
 * store predicate. These tests run the real controller, service and store with
 * a mocked Prisma client.
 */
describe('FR-011 recognition audience read', () => {
  const TENANT = 'tenant-1';
  const LEARNER = '81000000-0000-4000-8000-000000000001';
  const PEER = '81000000-0000-4000-8000-000000000002';

  function build(opts: {
    own: { organization_id: string } | null;
    staffRow?: { id: string; organization_id: string } | null;
    awards?: unknown[];
    definitions?: unknown[];
  }) {
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(opts.own)
          .mockResolvedValue(
            opts.staffRow ?? {
              id: LEARNER,
              organization_id: 'school-a',
              first_name: 'A',
              last_name: 'B',
            },
          ),
      },
      recognition_awards: {
        findMany: jest.fn().mockResolvedValue(opts.awards ?? []),
      },
      recognition_definitions: {
        findMany: jest.fn().mockResolvedValue(opts.definitions ?? []),
      },
    };
    const store = new RecognitionAudiencePrismaStore(prisma as never);
    const service = new RecognitionAudienceService(store);
    const controller = new RecognitionAudienceController(
      service,
      prisma as never,
    );
    return { controller, prisma };
  }

  const query = { limit: 25 } as never;

  it('FR-011 lets a learner read their own recognition in their own school', async () => {
    const { controller, prisma } = build({
      own: { organization_id: 'school-a' },
      awards: [
        {
          id: 'a1',
          definition_id: 'd1',
          version_no: 1,
          supersedes_id: null,
          created_at: new Date(),
        },
      ],
      definitions: [{ id: 'd1', alt_text: 'Reads every day' }],
    });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    const out = await controller.listStudentAwards(LEARNER, query, req);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: LEARNER,
          tenant_id: TENANT,
          profile_id: 'learner-1',
        }),
      }),
    );
    expect(out.items).toEqual([
      {
        awardId: 'a1',
        definitionId: 'd1',
        altText: 'Reads every day',
        versionNo: 1,
        corrected: false,
        supersedesId: null,
      },
    ]);
    expect(prisma.recognition_awards.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: 'school-a',
          student_id: LEARNER,
        }),
      }),
    );
  });

  it('FR-011 refuses a learner who asks for a peer and reads no awards', async () => {
    const { controller, prisma } = build({ own: null });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    await expect(
      controller.listStudentAwards(PEER, query, req),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.recognition_awards.findMany).not.toHaveBeenCalled();
  });

  it('FR-011 lets a school administrator read a learner in their school', async () => {
    const { controller, prisma } = build({ own: null });
    const req = {
      user: { sub: 'admin-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    } as never;
    const out = await controller.listStudentAwards(LEARNER, query, req);
    expect(out.items).toEqual([]);
    expect(prisma.recognition_awards.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organization_id: 'school-a' }),
      }),
    );
  });

  it('FR-011 refuses an administrator of another school and reads nothing', async () => {
    const { controller, prisma } = build({
      own: null,
      staffRow: { id: LEARNER, organization_id: 'school-b' },
    });
    const req = {
      user: { sub: 'admin-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    } as never;
    await expect(
      controller.listStudentAwards(LEARNER, query, req),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.recognition_awards.findMany).not.toHaveBeenCalled();
  });

  it('FR-010 excludes recognitions whose audience was reconciled by withdrawal', async () => {
    const { controller, prisma } = build({
      own: { organization_id: 'school-a' },
      awards: [],
    });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    await controller.listStudentAwards(LEARNER, query, req);
    expect(prisma.recognition_awards.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          audience_history: {
            none: { tenant_id: TENANT, audience: 'COLLECTION_WITHDRAWN' },
          },
        }),
        take: 26, // page size 25 plus one row of lookahead for hasMore,
      }),
    );
  });

  it('FR-010 shows a correction marker and no score, rank or ordinal', async () => {
    const { controller } = build({
      own: { organization_id: 'school-a' },
      awards: [
        {
          id: 'a2',
          definition_id: 'd1',
          version_no: 2,
          supersedes_id: 'a1',
          created_at: new Date(),
        },
      ],
      definitions: [{ id: 'd1', alt_text: 'Reads every day' }],
    });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    const out = await controller.listStudentAwards(LEARNER, query, req);
    expect(out.items[0].corrected).toBe(true);
    for (const item of out.items) {
      expect(Object.keys(item)).toEqual([
        'awardId',
        'definitionId',
        'altText',
        'versionNo',
        'corrected',
        'supersedesId',
      ]);
    }
  });

  it('FR-011 pages the audience read with an opaque cursor, 100 max per page', async () => {
    const awardRow = (id: string) => ({
      id,
      definition_id: 'd1',
      version_no: 1,
      supersedes_id: null,
      created_at: new Date(),
    });
    const { controller, prisma } = build({
      own: { organization_id: 'school-a' },
      awards: [awardRow('a1'), awardRow('a2')],
      definitions: [{ id: 'd1', alt_text: 'Reads every day' }],
    });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    const first = await controller.listStudentAwards(
      LEARNER,
      { limit: 1 } as never,
      req,
    );
    expect(prisma.recognition_awards.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 2 }),
    );
    expect(first.items.map((i) => i.awardId)).toEqual(['a1']);
    expect(first.hasMore).toBe(true);
    expect(typeof first.nextCursor).toBe('string');
    expect(first.nextCursor).not.toContain('a1');

    await controller.listStudentAwards(
      LEARNER,
      { limit: 1, after: first.nextCursor } as never,
      req,
    );
    expect(prisma.recognition_awards.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: 'a1' }, skip: 1, take: 2 }),
    );
  });

  it('FR-011 refuses a cursor minted for another school and reads no awards', async () => {
    const { controller, prisma } = build({
      own: { organization_id: 'school-a' },
      awards: [],
    });
    const req = {
      user: { sub: 'learner-1', tenant_id: TENANT },
      authorizedRoleRows: [{ role: 'student', organization_id: 'school-a' }],
    } as never;
    const foreign = Buffer.from(
      JSON.stringify({ v: 1, b: 'not-this-scope', a: 'a1' }),
    ).toString('base64url');
    await expect(
      controller.listStudentAwards(
        LEARNER,
        { limit: 10, after: foreign } as never,
        req,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(prisma.recognition_awards.findMany).not.toHaveBeenCalled();
  });

  it('FR-011 caps the list at 100 per page through the DTO', async () => {
    const ok = plainToInstance(RecognitionAudienceQueryDto, { limit: '100' });
    expect(await validate(ok)).toHaveLength(0);
    const tooMany = plainToInstance(RecognitionAudienceQueryDto, {
      limit: '101',
    });
    expect((await validate(tooMany)).length).toBeGreaterThan(0);
  });
});
