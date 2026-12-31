import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  actorInSchool,
  levelBody,
  mockPrisma,
  SCHOOL,
  STRUCTURE,
  structureRow,
  withSchoolAndVariant,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRefusalException } from './locale-policy-request';

/**
 * US-24.1 acceptance: BP-ACADEMIC-LEVEL-AC-001 and BP-BLUEPRINT-0351-R01-AC-001.
 * Supersede leaves the learner's historical label unchanged; a KCSE-style
 * fixture does not configure a tertiary/TVET institution.
 */
pinToday();

describe('US-24.1 school grade/level structure as an approved, versioned variant', () => {
  it('[BP-ACADEMIC-LEVEL-001 US-24.1] SC-002 snapshot: superseding changes zero existing level rows or labels', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    const before = structureRow();
    const snapshot = JSON.stringify(before.academic_levels);
    db.academic_level_structures.findFirst.mockResolvedValue(before);
    db.academic_level_structures.create.mockResolvedValue(
      structureRow({ id: 'v2', version_no: 2, prior_version_id: STRUCTURE }),
    );
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const { organization_id: _o, ...rest } = levelBody({
      intent_id: 'intent-supersede-1',
      effective_from: '2028-01-01',
    });
    await service.supersede(actorInSchool(), STRUCTURE, SCHOOL, {
      ...rest,
      base_version_no: 1,
    });
    expect(JSON.stringify(before.academic_levels)).toBe(snapshot);
    expect(db.academic_levels.update).not.toHaveBeenCalled();
    expect(db.academic_levels.updateMany).not.toHaveBeenCalled();
    const closed =
      db.academic_level_structures.updateMany.mock.calls[0][0].data;
    expect(Object.keys(closed).sort()).toEqual(['effective_to', 'status']);
  });

  it('[BP-ACADEMIC-LEVEL-001 US-24.1] a curriculum fixture admitted for secondary schools does not configure a TVET institution', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db, 'tvet', ['secondary_school']);
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    const error = await service
      .create(actorInSchool(), levelBody())
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'INSTITUTION_TYPE_MISMATCH',
    );
    expect(db.academic_level_structures.create).not.toHaveBeenCalled();
  });

  it('[BP-ACADEMIC-LEVEL-001 US-24.1] cross-school reuse is refused before any read', async () => {
    const db = mockPrisma();
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await expect(
      service.create(
        actorInSchool(),
        levelBody({ organization_id: '44444444-4444-4444-8444-444444444444' }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
