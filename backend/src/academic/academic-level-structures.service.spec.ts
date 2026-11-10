import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicLevelStructuresService } from './academic-level-structures.service';
import { AcademicLevelStructureQueryService } from './academic-level-structure-query.service';
import type { AcademicLevelActor } from './academic-level-structure-read.helper';
import { createFakeDb } from './academic-version-test-db';
import type {
  CreateLevelStructureDto,
  SupersedeLevelStructureDto,
} from './dto/level-structure.dto';

/**
 * Behaviour specs for versioned level structures (feature-24 US-24.1, FR-012,
 * BP-ACADEMIC-LEVEL-001). Each test names the row id it proves. Stored state is
 * compared before and after each refusal, so a refused write is shown to leave
 * no trace.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INTENT_1 = '66666666-6666-4666-8666-666666666666';
const INTENT_2 = '77777777-7777-4777-8777-777777777777';
const INTENT_3 = '88888888-8888-4888-8888-888888888888';
const VARIANT = '99999999-9999-4999-8999-999999999999';

const LEVELS = [
  { code: 'P1', name: 'Primary one' },
  { code: 'P2', name: 'Primary two' },
];

const adminA: AcademicLevelActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
};
const tenantAdmin: AcademicLevelActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: true, organizationIds: [] },
};

function createDto(
  overrides: Partial<CreateLevelStructureDto> = {},
): CreateLevelStructureDto {
  return {
    intent_id: INTENT_1,
    organization_id: SCHOOL_A,
    institution_type: 'PRIMARY',
    effective_from: '2027-01-15',
    levels: LEVELS,
    ...overrides,
  } as CreateLevelStructureDto;
}

function supersedeDto(
  overrides: Partial<SupersedeLevelStructureDto> = {},
): SupersedeLevelStructureDto {
  return {
    intent_id: INTENT_2,
    effective_from: '2027-06-01',
    levels: [{ code: 'P1', name: 'Primary one (renamed)' }],
    ...overrides,
  } as SupersedeLevelStructureDto;
}

async function setup() {
  const db = createFakeDb();
  const moduleRef = await Test.createTestingModule({
    providers: [
      AcademicLevelStructuresService,
      AcademicLevelStructureQueryService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  const service = moduleRef.get(AcademicLevelStructuresService);
  const query = moduleRef.get(AcademicLevelStructureQueryService);
  db.tables.organizations.push(
    { id: SCHOOL_A, tenant_id: TENANT },
    { id: SCHOOL_B, tenant_id: TENANT },
  );
  db.tables.organizations.push({
    id: '00000000-0000-4000-8000-000000000009',
    tenant_id: OTHER_TENANT,
  });
  return { db, service, query };
}

describe('AcademicLevelStructuresService (feature-24 US-24.1)', () => {
  it('BP-ACADEMIC-LEVEL-AC-001: creating version 1 stores the version, its ordered levels and one audit fact together', async () => {
    const { db, service } = await setup();
    const view = await service.create(adminA, createDto());

    expect(view.version).toBe(1);
    expect(view.levels).toEqual([
      { ordinal: 1, code: 'P1', name: 'Primary one' },
      { ordinal: 2, code: 'P2', name: 'Primary two' },
    ]);
    expect(db.tables.academic_level_structures).toHaveLength(1);
    expect(db.tables.academic_levels).toHaveLength(2);
    expect(db.tables.audit_logs.map((row) => row.action)).toEqual([
      'academic.level.created',
    ]);
    expect(db.tables.audit_logs[0]).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        status: 'success',
      }),
    );
  });

  it('BP-ACADEMIC-LEVEL-AC-001: supersession leaves the prior version and its level rows byte-identical (SC-002 snapshot)', async () => {
    const { db, service } = await setup();
    await service.create(adminA, createDto());
    const before = JSON.stringify({
      structures: db.tables.academic_level_structures,
      levels: db.tables.academic_levels,
    });

    const next = await service.supersede(
      adminA,
      db.tables.academic_level_structures[0].id,
      supersedeDto(),
    );

    expect(next.version).toBe(2);
    expect(next.supersedes_id).toBe(db.tables.academic_level_structures[0].id);
    const priorAfter = JSON.stringify({
      structures: db.tables.academic_level_structures.slice(0, 1),
      levels: db.tables.academic_levels.filter(
        (row) => row.structure_id === db.tables.academic_level_structures[0].id,
      ),
    });
    expect(priorAfter).toBe(
      JSON.stringify({
        structures: JSON.parse(before).structures,
        levels: JSON.parse(before).levels,
      }),
    );
  });

  it('BP-ACADEMIC-LEVEL-AC-001: the prior version resolves to the day before the new version starts', async () => {
    const { db, service, query } = await setup();
    await service.create(adminA, createDto());
    await service.supersede(
      adminA,
      db.tables.academic_level_structures[0].id,
      supersedeDto(),
    );
    const first = await query.findOne(
      adminA,
      db.tables.academic_level_structures[0].id,
    );

    expect(first.effective_to).toBe('2027-06-01');
    expect(first.levels).toHaveLength(2);
  });

  it('US-24.1: the version in force resolves per calendar date, so a historical label keeps its own version', async () => {
    const { db, service, query } = await setup();
    await service.create(adminA, createDto());
    await service.supersede(
      adminA,
      db.tables.academic_level_structures[0].id,
      supersedeDto(),
    );

    const early = await query.inForce(adminA, {
      organization_id: SCHOOL_A,
      on: '2027-03-01',
    });
    const late = await query.inForce(adminA, {
      organization_id: SCHOOL_A,
      on: '2027-07-01',
    });
    expect(early.version).toBe(1);
    expect(late.version).toBe(2);
    await expect(
      query.inForce(adminA, { organization_id: SCHOOL_A, on: '2027-01-01' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-ACADEMIC-LEVEL-AC-001: a sibling school cannot supersede or read another school structure (uniform not-found, nothing written)', async () => {
    const { db, service, query } = await setup();
    await service.create(tenantAdmin, createDto({ organization_id: SCHOOL_B }));
    const structureId = db.tables.academic_level_structures[0].id;
    const snapshot = JSON.stringify(db.tables);

    await expect(
      service.supersede(
        adminA,
        structureId,
        supersedeDto({ intent_id: INTENT_3 }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(query.findOne(adminA, structureId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(JSON.stringify(db.tables)).toBe(snapshot);
  });

  it('BP-ACADEMIC-LEVEL-AC-001: a structure of another tenant is indistinguishable from an absent one', async () => {
    const { db, service, query } = await setup();
    const foreignTenantAdmin: AcademicLevelActor = {
      ...tenantAdmin,
      tenantId: OTHER_TENANT,
    };
    await service.create(tenantAdmin, createDto());
    const structureId = db.tables.academic_level_structures[0].id;

    await expect(
      query.findOne(foreignTenantAdmin, structureId),
    ).rejects.toThrow('Level structure not found');
    await expect(
      query.findOne(foreignTenantAdmin, '00000000-0000-4000-8000-0000000000aa'),
    ).rejects.toThrow('Level structure not found');
  });

  it('BP-ACADEMIC-LEVEL-AC-001: an institution-type change between versions is refused with 422 and nothing is written', async () => {
    const { db, service } = await setup();
    await service.create(adminA, createDto());
    const snapshot = JSON.stringify(db.tables);

    await expect(
      service.supersede(
        adminA,
        db.tables.academic_level_structures[0].id,
        supersedeDto({ institution_type: 'SECONDARY' }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(JSON.stringify(db.tables)).toBe(snapshot);
  });

  it('BP-BLUEPRINT-0351-R01-AC-001: an unadmitted schema variant (a CBC/KCSE-style fixture) is refused with 422 and stores nothing', async () => {
    const { db, service } = await setup();
    await expect(
      service.create(
        adminA,
        createDto({ institution_type: 'TVET', schema_variant_id: VARIANT }),
      ),
    ).rejects.toThrow('This programme type is not available yet.');
    expect(db.tables.academic_level_structures).toHaveLength(0);
    expect(db.tables.academic_levels).toHaveLength(0);
  });

  it('BP-ACADEMIC-LEVEL-AC-001: a school that already has a structure cannot be given a second one through create; it must supersede', async () => {
    const { service } = await setup();
    await service.create(adminA, createDto());
    await expect(
      service.create(adminA, createDto({ intent_id: INTENT_3 })),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-012: a new version must take effect after the version in force; an earlier date is refused with 409', async () => {
    const { db, service } = await setup();
    await service.create(adminA, createDto());
    const snapshot = JSON.stringify(db.tables);
    await expect(
      service.supersede(
        adminA,
        db.tables.academic_level_structures[0].id,
        supersedeDto({ effective_from: '2027-01-15' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(JSON.stringify(db.tables)).toBe(snapshot);
  });

  it('FR-012: superseding a version that is no longer the head is refused with 409', async () => {
    const { db, service } = await setup();
    await service.create(adminA, createDto());
    const first = db.tables.academic_level_structures[0].id;
    await service.supersede(adminA, first, supersedeDto());
    await expect(
      service.supersede(
        adminA,
        first,
        supersedeDto({ intent_id: INTENT_3, effective_from: '2027-09-01' }),
      ),
    ).rejects.toThrow('Level structure version is already superseded');
  });

  it('FR-012: two level codes that differ only by case are refused before any write', async () => {
    const { db, service } = await setup();
    await expect(
      service.create(
        adminA,
        createDto({
          levels: [
            { code: 'p1', name: 'a' },
            { code: ' P1 ', name: 'b' },
          ],
        }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(db.tables.academic_level_structures).toHaveLength(0);
  });

  it('FR-003: the same intent with the same request replays the first outcome; the same intent with a different request is refused', async () => {
    const { db, service } = await setup();
    const first = await service.create(adminA, createDto());
    const replay = await service.create(adminA, createDto());

    expect(replay.id).toBe(first.id);
    expect(db.tables.academic_level_structures).toHaveLength(1);
    await expect(
      service.create(
        adminA,
        createDto({ levels: [{ code: 'K1', name: 'Kindergarten' }] }),
      ),
    ).rejects.toThrow('This intent was already used for another request');
    expect(db.tables.academic_level_structures).toHaveLength(1);
  });

  it('FR-004: when the audit fact cannot be written, the version and its levels are not committed', async () => {
    const { db, service } = await setup();
    db.prisma.audit_logs.create = async () => {
      throw new Error('audit store unavailable');
    };
    await expect(service.create(adminA, createDto())).rejects.toThrow(
      'audit store unavailable',
    );
    expect(db.tables.academic_level_structures).toHaveLength(0);
    expect(db.tables.academic_levels).toHaveLength(0);
  });

  it('FR-001: creating a structure for a school outside the caller scope is a not-found and writes nothing', async () => {
    const { db, service } = await setup();
    await expect(
      service.create(adminA, createDto({ organization_id: SCHOOL_B })),
    ).rejects.toThrow('School not found');
    expect(db.tables.academic_level_structures).toHaveLength(0);
  });

  it('FR-002: a list read is capped at 100 per page, is tenant-predicated and declares completeness', async () => {
    const { db, service, query } = await setup();
    await service.create(adminA, createDto());
    db.tables.academic_level_structures.push({
      id: '00000000-0000-4000-8000-00000000f00d',
      tenant_id: OTHER_TENANT,
      organization_id: SCHOOL_A,
      institution_type: 'PRIMARY',
      version: 9,
      effective_from: new Date('2027-01-01T00:00:00Z'),
      supersedes_id: null,
      is_legacy: false,
      created_at: new Date(),
    });

    const page = await query.list(tenantAdmin, { limit: 500 });
    expect(page.meta.limit).toBe(100);
    expect(page.data).toHaveLength(1);
    expect(page.data[0].version).toBe(1);
    expect(page.meta.hasMore).toBe(false);
  });
});
