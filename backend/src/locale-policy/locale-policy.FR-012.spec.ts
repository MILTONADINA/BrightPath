import { HttpStatus, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  checkSupersede,
  validateLevels,
  versionInForce,
} from '../common/graph-locale-policy-policy-helper';
import {
  actorInSchool,
  levelBody,
  mockPrisma,
  SCHOOL,
  STRUCTURE,
  structureRow,
  TENANT,
  withSchoolAndVariant,
} from './locale-policy-fixtures.spec-helper';
import { versionInForceOnSchoolDate } from './locale-policy-level-structure.helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRefusalException } from './locale-policy-request';

/**
 * FR-012 (BP-ACADEMIC-LEVEL-001): create/supersede one approved school level
 * structure. Institution-type mismatch, cross-school reuse and in-use change
 * cannot corrupt current memberships or historical labels.
 */
const supersedeBody = (over: Record<string, unknown> = {}) => {
  const { organization_id: _org, ...rest } = levelBody({
    intent_id: 'intent-supersede-1',
    effective_from: '2028-01-01',
  });
  return { ...rest, base_version_no: 1, ...over };
};

async function refusal(
  promise: Promise<unknown>,
): Promise<LocalePolicyRefusalException> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(LocalePolicyRefusalException);
  return error as LocalePolicyRefusalException;
}

describe('FR-012 versioned school level structure', () => {
  it('[BP-ACADEMIC-LEVEL-001 FR-012] creates version 1 under the server-derived institution type', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.create.mockResolvedValue(structureRow());
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const dto = await service.create(actorInSchool(), levelBody());
    expect(dto.version_no).toBe(1);
    const data = db.academic_level_structures.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        institution_type: 'primary_school',
        version_no: 1,
        status: 'current',
      }),
    );
    expect(data.academic_levels.create).toHaveLength(2);
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] refuses a second structure: changes go through supersede', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.count.mockResolvedValue(1);
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    expect(
      (await refusal(service.create(actorInSchool(), levelBody()))).refusal,
    ).toBe('STRUCTURE_EXISTS');
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] refuses an institution-type mismatch with 422', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db, 'tvet', ['secondary_school']);
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const error = await refusal(service.create(actorInSchool(), levelBody()));
    expect(error.refusal).toBe('INSTITUTION_TYPE_MISMATCH');
    expect(error.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] supersedes by closing the current version and inserting N+1 that points back', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.findFirst.mockResolvedValue(structureRow());
    db.academic_level_structures.create.mockResolvedValue(
      structureRow({
        id: 'new',
        version_no: 2,
        prior_version_id: STRUCTURE,
        effective_from: new Date('2028-01-01T00:00:00Z'),
      }),
    );
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const dto = await service.supersede(
      actorInSchool(),
      STRUCTURE,
      SCHOOL,
      supersedeBody(),
    );
    expect(dto).toEqual(
      expect.objectContaining({ version_no: 2, prior_version_id: STRUCTURE }),
    );
    expect(db.academic_level_structures.updateMany).toHaveBeenCalledWith({
      where: {
        id: STRUCTURE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'current',
        version_no: 1,
      },
      data: {
        status: 'superseded',
        effective_to: new Date('2028-01-01T00:00:00.000Z'),
      },
    });
    expect(db.academic_levels.update).not.toHaveBeenCalled();
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] refuses a stale base version and an effective date not after the current one', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.findFirst.mockResolvedValue(
      structureRow({ version_no: 2 }),
    );
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    expect(
      (
        await refusal(
          service.supersede(
            actorInSchool(),
            STRUCTURE,
            SCHOOL,
            supersedeBody(),
          ),
        )
      ).refusal,
    ).toBe('STALE_BASE_VERSION');
    expect(
      checkSupersede(
        {
          id: 'x',
          version_no: 1,
          status: 'current',
          effective_from: '2028-01-01',
        },
        1,
        '2027-06-01',
      ),
    ).toEqual({
      ok: false,
      refusal: 'EFFECTIVE_DATE_NOT_AFTER_CURRENT',
    });
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] refuses reuse of another school structure as not-found', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await expect(
      service.supersede(actorInSchool(), STRUCTURE, SCHOOL, supersedeBody()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('[BP-ACADEMIC-LEVEL-001 FR-012] validates the level list and resolves the version in force on a date', () => {
    expect(
      validateLevels([
        { code: 'A', name: 'a', ordinal: 1 },
        { code: ' a ', name: 'b', ordinal: 2 },
      ]),
    ).toEqual({
      ok: false,
      refusal: 'LEVEL_CODE_DUPLICATE',
    });
    const versions = [
      { id: 'v1', effective_from: '2027-01-01' },
      { id: 'v2', effective_from: '2028-01-01' },
    ];
    expect(versionInForce(versions, '2027-06-30')?.id).toBe('v1');
    expect(versionInForce(versions, '2028-01-01')?.id).toBe('v2');
    expect(versionInForce(versions, '2026-12-31')).toBeNull();
  });

  it("[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001 FR-012] resolves the version in force on the school's local calendar date, not the server UTC date", () => {
    const versions = [
      { id: 'v1', effective_from: '2027-01-01' },
      { id: 'v2', effective_from: '2028-01-01' },
    ];
    // 2027-12-31T22:00Z is 2028-01-01 01:00 in Africa/Nairobi (UTC+3).
    const at = new Date('2027-12-31T22:00:00.000Z');
    expect(versionInForceOnSchoolDate('Africa/Nairobi', versions, at)?.id).toBe(
      'v2',
    );
    // Control: the zone decides. In UTC the same instant is still 2027-12-31, in v1.
    expect(versionInForceOnSchoolDate('UTC', versions, at)?.id).toBe('v1');
  });
});
