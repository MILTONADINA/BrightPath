import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionDraftService } from '../timetable/timetable-version-draft.service';
import {
  ACTOR,
  DRAFT,
  DRAFT_ROW,
  makePrisma,
  ORG,
  SCOPE,
  TENANT,
} from '../timetable/timetable-version.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** Prisma-delegate behavioural probe only, not PostgreSQL integration evidence. */
describe('timetable draft-read catalogue projection', () => {
  it('describes the actual draft header and last validation report, without slots', async () => {
    const prisma = makePrisma();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...DRAFT_ROW,
      validation_report: [{ type: 'class_collision', slot_no: 1 }],
    });
    const module = await Test.createTestingModule({
      providers: [
        TimetableVersionDraftService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    try {
      const view = await module
        .get(TimetableVersionDraftService)
        .get(ACTOR, TENANT, SCOPE, DRAFT);
      expect(view).toMatchObject({
        id: DRAFT,
        name: DRAFT_ROW.name,
        slot_count: 0,
        valid: false,
        errors: [{ type: 'class_collision', slot_no: 1 }],
      });
      expect(view).not.toHaveProperty('slots');
      expect(Object.keys(view).sort()).toEqual([
        'base_version',
        'errors',
        'id',
        'name',
        'period_id',
        'policy_version_id',
        'revision',
        'school_timezone',
        'slot_count',
        'state',
        'valid',
      ]);
      expect(prisma.timetable_versions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: DRAFT,
            tenant_id: TENANT,
            organization_id: ORG,
            state: { in: ['draft', 'validated'] },
          },
        }),
      );
      expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
      const entry = RELEASE_CATALOGUE_ENTRIES.find(
        (candidate) =>
          candidate.catalogue_operation_id === 'timetable.draft.read',
      );
      expect(entry?.projection).toBe(
        'draft header and its last validation report only',
      );
    } finally {
      await module.close();
    }
  });
});
