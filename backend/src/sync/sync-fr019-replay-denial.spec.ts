import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { pullOfflineTable } from './sync-pull.util';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { upsertAttendance } from './sync-upsert.runners';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';

/**
 * FR-019 (BP-OFFLINE-PULL-001): a replayed generic table mutation or another
 * tenant's cursor, combined with device loss, MUST be denied. These cases use
 * a record id that a different tenant already owns, which is what a replayed
 * or copied offline device presents after loss.
 */
describe('FR-019 cross-tenant replay denial', () => {
  const TENANT_A = 'tenant-a';
  const TENANT_B = 'tenant-b';
  const USER = '22222222-2222-4222-8222-222222222222';
  const CLASS = '33333333-3333-4333-8333-333333333333';
  const FOREIGN_RECORD = '99999999-9999-4999-8999-999999999999';

  const dto = () =>
    ({
      id: FOREIGN_RECORD,
      class_id: CLASS,
      date: '2026-08-24',
      status: 'submitted',
      entries: [],
    }) as SyncPushAttendanceDto;

  /** The tenant-B record already exists under the same primary key. */
  function foreignOwnedPrisma() {
    const update = jest.fn();
    const create = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique id', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const findFirst = jest.fn(async ({ where }: any) =>
      // Tenant-scoped lookups never see tenant B's row.
      where.tenant_id === TENANT_B ? { id: FOREIGN_RECORD } : null,
    );
    const tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: { findFirst, create, updateManyAndReturn: update },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: CLASS,
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
    };
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      ...tx,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (cb: (c: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;
    return { prisma, update, create };
  }

  it('FR-019 a replayed mutation for another tenant record id is denied, not a raw database error', async () => {
    const { prisma, update } = foreignOwnedPrisma();

    const error = await upsertAttendance(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      dto(),
      USER,
      TENANT_A,
      ['admin'],
    ).then(
      () => null,
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DomainException);
    expect(error).toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    // The denial reveals neither the foreign record nor its owner.
    expect(JSON.stringify(error)).not.toContain(FOREIGN_RECORD);
    expect(update).not.toHaveBeenCalled();
  });

  it('FR-019 an offline-pack pull is scoped to the session tenant only', async () => {
    const values: unknown[][] = [];
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      $queryRaw: jest.fn(
        async (strings: TemplateStringsArray, ...vals: unknown[]) => {
          values.push(vals);
          return [];
        },
      ),
    } as unknown as PrismaService;

    await pullOfflineTable(
      prisma,
      'students',
      TENANT_A,
      new Date('2026-08-01T00:00:00Z'),
      { tenantWide: true, organizationIds: [] },
    );

    const flat = values.flat().map(String);
    expect(flat).toContain(TENANT_A);
    expect(flat).not.toContain(TENANT_B);
  });
});
