import { Test } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR,
  PROGRAMME,
  SCHOOL,
  TENANT,
  buildWriterPrisma,
  emptyState,
} from './tertiary-programme-draft.spec-helper';
import { TertiaryProgrammeDraftController } from './tertiary-programme-draft.controller';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityTestRequest } from './university-test-context.spec-helper';

const draft = (intent: string, base: number) => ({
  intent_id: intent,
  organization_id: SCHOOL,
  programme_key: 'BSC-CS',
  academic_program_id: PROGRAMME,
  base_version: base,
  components: ['MTH101'],
  rule_provenance: ['rule-catalogue-2027-01'],
  effective_from: '2027-01-01',
  effective_to: '2027-12-31',
});

/** INV-CONTRACT-023: the programme draft route publishes `ProgrammeDraftWriteResult`. */
describe('INV-CONTRACT-023 tertiary programme draft response matches its published DTO', () => {
  it('createVersion: version 1, its replay and version 2', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TertiaryProgrammeDraftController],
      providers: [
        UniversityProgrammeDraftService,
        {
          provide: PrismaService,
          useValue: selectHonouringPrisma(
            await buildWriterPrisma(emptyState()),
          ),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const controller = moduleRef.get(TertiaryProgrammeDraftController);
    const req = universityTestRequest(TENANT, ACTOR, 'registrar', SCHOOL);
    const v1 = await controller.createVersion(draft('pd-1', 0), req);
    const replay = await controller.createVersion(draft('pd-1', 0), req);
    const v2 = await controller.createVersion(draft('pd-2', 1), req);
    expect([v1.status, replay.status, v2.version]).toEqual([
      'applied',
      'replayed',
      2,
    ]);
    for (const body of [v1, replay, v2]) {
      expect(
        routeResponseMismatches(
          TertiaryProgrammeDraftController,
          'createVersion',
          body,
        ),
      ).toEqual([]);
    }
  });
});
