import type { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAcademicPeriodController } from './tertiary-academic-period.controller';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { buildTertiaryPrisma } from './university-tertiary-prisma.spec-helper';
import {
  publishesArray,
  tertiaryShapeController,
} from './university-tertiary-shape.spec-helper';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const PERIOD = '2026-main';

const version = (intent: string, base: number, withBreak: boolean) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  period_key: PERIOD,
  base_version: base,
  model: 'semester' as const,
  timezone: 'Africa/Lagos',
  start_date: '2026-09-01',
  end_date: '2026-12-10',
  registration_start: '2026-08-10',
  registration_end: '2026-08-28',
  add_drop_end: '2026-09-20',
  ...(withBreak
    ? { mid_break_start: '2026-10-12', mid_break_end: '2026-10-16' }
    : {}),
  exam_start: '2026-12-14',
  exam_end: '2026-12-18',
  result_publication_date: '2026-12-22',
  effective_from: base === 0 ? '2026-09-01' : '2026-10-01',
});

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TertiaryAcademicPeriodController, handler, body);

/** INV-CONTRACT-023: the period write and reads publish their result and `toPeriodVersion`. */
describe('INV-CONTRACT-023 tertiary academic period responses match their published DTOs', () => {
  it('createVersion (applied, replayed), listVersions and effectiveOn, with and without a break', async () => {
    const tables = { organizations: [{ id: SCHOOL, tenant_id: TENANT }] };
    // Another person's stored draft of each publication.
    const drafts = [version('p-1', 0, true), version('p-2', 1, false)];
    const prisma = Object.assign(buildTertiaryPrisma(tables), {
      $queryRaw: (query: Prisma.Sql) =>
        Promise.resolve(
          drafts
            .filter((d) => d.intent_id === query.values[1])
            .map((payload) => ({ payload, author_id: 'user-2' })),
        ),
    });
    const controller = await tertiaryShapeController(
      TertiaryAcademicPeriodController,
      [UniversityAcademicPeriodService, UniversityAcademicPeriodReadService],
      tables,
      [{ provide: PrismaService, useValue: selectHonouringPrisma(prisma) }],
    );
    const req = {
      user: { sub: 'user-1' },
      tenantId: TENANT,
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    const v1 = await controller.createVersion(version('p-1', 0, true), req);
    const replay = await controller.createVersion(version('p-1', 0, true), req);
    const v2 = await controller.createVersion(version('p-2', 1, false), req);
    expect([v1.status, replay.status, v2.version]).toEqual([
      'applied',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(shape('createVersion', body)).toEqual([]);
    }
    const query = { organization_id: SCHOOL, on: '2026-11-01' };
    const list = await controller.listVersions(PERIOD, query, req);
    expect(list).toHaveLength(2);
    expect(
      publishesArray(TertiaryAcademicPeriodController, 'listVersions'),
    ).toBe(true);
    for (const item of list) {
      expect(shape('listVersions', item)).toEqual([]);
    }
    const effective = await controller.effectiveOn(PERIOD, query, req);
    expect(effective.midBreakStart).toBeUndefined();
    expect(shape('effectiveOn', effective)).toEqual([]);
    expect(shape('effectiveOn', list[0])).toEqual([]);
  });
});
