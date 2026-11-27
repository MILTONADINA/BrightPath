/**
 * FR-028 (features/feature-57-api-sync.md): every preload predicates tenant and
 * school leaf explicitly (Prisma uses service_role and bypasses RLS), the
 * principal and tenant come from the verified session (req.user), never the
 * body or query, DTOs are strict and whitelisted, and pages are bounded at 100.
 *
 * The listed preload is GET /sync/datasets/:datasetId/preload. Its school_id
 * query value is only a selector of the partition: it is admitted solely when
 * the school belongs to the session tenant and the session principal's role
 * rows authorize that school leaf (ADR-006). The legacy capped bundle is
 * refused outright (see offline-fr029-unlisted-preload-refusal.spec.ts).
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncDatasetPreloadController } from '../sync/sync-dataset-preload.controller';
import { SyncDatasetPreloadService } from '../sync/sync-dataset-preload.service';
import { SyncDatasetPreloadQueryDto } from '../sync/dto/sync-dataset-preload.dto';
import {
  SYNC_DATASET_COLLECTIONS,
  SYNC_DATASET_PAGE_MAX,
  collectionWhere,
  loadCollectionPage,
} from '../sync/sync-dataset-page.helper';
import { resolveSchoolRelationship } from '../sync/sync-dataset-preload.helper';
import { PRELOAD_DATASET_ID } from './offline-preload-dataset.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const FOREIGN_TENANT = '99999999-9999-4999-8999-999999999999';
const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_USER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NOW = new Date('2026-11-12T08:00:00.000Z');

const scope = {
  tenantId: TENANT,
  schoolId: SCHOOL,
  principalId: USER,
  attendanceSince: new Date('2026-10-13T08:00:00.000Z'),
};

async function dtoErrors(plain: Record<string, unknown>): Promise<string[]> {
  const dto = plainToInstance(SyncDatasetPreloadQueryDto, plain);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

describe('FR-028 named dataset preload: session scope, tenant + school predicates, bounded pages', () => {
  describe('controller takes principal and tenant from req.user only', () => {
    const page = { dataset: {}, page: 1, collections: {}, next_cursor: null };
    let service: { preload: jest.Mock; renewLease: jest.Mock };
    let controller: SyncDatasetPreloadController;

    beforeEach(() => {
      service = {
        preload: jest.fn().mockResolvedValue(page),
        renewLease: jest.fn(),
      };
      controller = new SyncDatasetPreloadController(service as never);
    });

    it('passes req.user.sub and req.user.tenant_id, ignoring tenant/principal smuggled in the query', async () => {
      const query = {
        school_id: SCHOOL,
        limit: 100,
        tenant_id: FOREIGN_TENANT,
        principal_id: OTHER_USER,
      } as unknown as SyncDatasetPreloadQueryDto;
      await controller.preload(
        { user: { sub: USER, tenant_id: TENANT } } as never,
        { datasetId: PRELOAD_DATASET_ID },
        query,
      );
      expect(service.preload).toHaveBeenCalledTimes(1);
      const [request] = service.preload.mock.calls[0];
      expect(request).toEqual({
        datasetId: PRELOAD_DATASET_ID,
        principalId: USER,
        tenantId: TENANT,
        schoolId: SCHOOL,
        cursor: undefined,
        limit: 100,
      });
      expect(JSON.stringify(request)).not.toContain(FOREIGN_TENANT);
      expect(JSON.stringify(request)).not.toContain(OTHER_USER);
    });

    it('refuses before the service when the verified session carries no tenant', () => {
      expect(() =>
        controller.preload(
          { user: { sub: USER } } as never,
          { datasetId: PRELOAD_DATASET_ID },
          { school_id: SCHOOL } as SyncDatasetPreloadQueryDto,
        ),
      ).toThrow(BadRequestException);
      expect(service.preload).not.toHaveBeenCalled();
    });
  });

  describe('query DTO is strict, whitelisted and bounded at 100', () => {
    it('accepts limit 100 and rejects limit 101 and 0', async () => {
      expect(await dtoErrors({ school_id: SCHOOL, limit: 100 })).toEqual([]);
      expect(await dtoErrors({ school_id: SCHOOL, limit: 101 })).toContain(
        'limit',
      );
      expect(await dtoErrors({ school_id: SCHOOL, limit: 0 })).toContain(
        'limit',
      );
    });

    it('rejects a tenant_id or principal_id supplied by the client', async () => {
      const errs = await dtoErrors({
        school_id: SCHOOL,
        tenant_id: FOREIGN_TENANT,
        principal_id: OTHER_USER,
      });
      expect(errs).toEqual(
        expect.arrayContaining(['tenant_id', 'principal_id']),
      );
    });

    it('requires a UUID school leaf', async () => {
      expect(await dtoErrors({})).toContain('school_id');
      expect(await dtoErrors({ school_id: 'all' })).toContain('school_id');
    });
  });

  describe('every collection query predicates the session tenant and the school leaf', () => {
    it.each(['students', 'classes'] as const)(
      '%s carries tenant_id AND organization_id = school leaf',
      (c) => {
        expect(collectionWhere(c, scope)).toEqual(
          expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        );
      },
    );

    it('attendance carries tenant_id on the entry, the student and the class, and the school leaf', () => {
      const where = collectionWhere('attendance', scope) as {
        tenant_id: string;
        students: Record<string, unknown>;
        attendance_records: {
          tenant_id: string;
          classes: Record<string, unknown>;
        };
      };
      expect(where.tenant_id).toBe(TENANT);
      expect(where.students).toEqual(
        expect.objectContaining({ tenant_id: TENANT, organization_id: SCHOOL }),
      );
      expect(where.attendance_records.tenant_id).toBe(TENANT);
      expect(where.attendance_records.classes).toEqual({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    });

    it('subjects carry the tenant (catalogue has no school column); messages carry tenant + session principal party', () => {
      expect(collectionWhere('subjects', scope)).toEqual({ tenant_id: TENANT });
      const messages = JSON.stringify(collectionWhere('messages', scope));
      expect(messages).toContain(TENANT);
      expect(messages).toContain(USER);
    });

    it('no collection query is ever unscoped by tenant', () => {
      expect(Array.from(SYNC_DATASET_COLLECTIONS).length).toBeGreaterThan(0);
      for (const c of SYNC_DATASET_COLLECTIONS) {
        expect(collectionWhere(c, scope)).toEqual(
          expect.objectContaining({ tenant_id: TENANT }),
        );
      }
    });
  });

  describe('pages are bounded at 100 rows', () => {
    it('the page ceiling is 100', () => {
      expect(SYNC_DATASET_PAGE_MAX).toBeLessThanOrEqual(100);
    });

    it.each(SYNC_DATASET_COLLECTIONS)(
      '%s: asks for at most limit + 1 rows and returns at most limit rows',
      async (c) => {
        const rows = Array.from({ length: 101 }, (_, i) => ({
          id: `id-${String(i).padStart(4, '0')}`,
          attendance_records: { class_id: 'c', date: NOW },
        }));
        const findMany = jest.fn().mockResolvedValue(rows);
        const table = c === 'attendance' ? 'attendance_entries' : c;
        const prisma = { [table]: { findMany } } as never;

        const out = await loadCollectionPage(
          prisma,
          c,
          scope,
          null,
          SYNC_DATASET_PAGE_MAX,
        );

        const args = findMany.mock.calls[0][0] as {
          take: number;
          where: unknown;
        };
        expect(args.take).toBeLessThanOrEqual(SYNC_DATASET_PAGE_MAX + 1);
        expect(out.rows.length).toBeLessThanOrEqual(100);
        expect(out.more).toBe(true);
        expect(JSON.stringify(args.where)).toContain(TENANT);
      },
    );
  });

  describe('the school selector is admitted only inside the session tenant', () => {
    it('looks the school up with the session tenant and 404s a school outside it', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const prisma = { organizations: { findFirst } } as never;
      await expect(
        resolveSchoolRelationship(prisma, TENANT, USER, SCHOOL),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: SCHOOL, tenant_id: TENANT } }),
      );
    });

    it('the service refuses a foreign-tenant school before any dataset read', async () => {
      const studentsFindMany = jest.fn();
      const prisma = {
        organizations: { findFirst: jest.fn().mockResolvedValue(null) },
        students: { findMany: studentsFindMany, aggregate: jest.fn() },
      } as never;
      const cursors = { verifyPosition: jest.fn(), issuePosition: jest.fn() };
      const leases = { observe: jest.fn(), renew: jest.fn() };
      const service = new SyncDatasetPreloadService(
        prisma,
        cursors as never,
        leases as never,
      );
      await expect(
        service.preload(
          {
            datasetId: PRELOAD_DATASET_ID,
            principalId: USER,
            tenantId: TENANT,
            schoolId: SCHOOL,
            limit: 100,
          },
          NOW,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(studentsFindMany).not.toHaveBeenCalled();
      expect(leases.observe).not.toHaveBeenCalled();
    });
  });
});
