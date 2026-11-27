import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UniversityRegistrationCoverageController } from './university-registration-coverage.controller';
import { UniversityRegistrationCoverageService } from './university-registration-coverage.service';
import { ClassifyRegistrationCoverageDto } from './dto/tertiary-registration-coverage.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-001 / US-88.1 (BP-BLUEPRINT-0503-001, BP-BLUEPRINT-0503-AC-001).
 * The real service is wired behind the real controller; the route evaluates
 * the proposal and returns the classification with no effect.
 */
describe('FR-001 / US-88.1 registration coverage classification route (BP-BLUEPRINT-0503-001)', () => {
  let controller: UniversityRegistrationCoverageController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityRegistrationCoverageController],
      providers: [UniversityRegistrationCoverageService],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityRegistrationCoverageController);
  });

  const fullMappings = {
    registration: true,
    timetable: true,
    attendance: true,
    progression: true,
    examination: true,
  };

  const dtoOf = (body: Record<string, unknown>) =>
    plainToInstance(ClassifyRegistrationCoverageDto, body);

  it('approving registration alone activates only registration and claims no other coverage', () => {
    const result = controller.classifyCoverage(
      dtoOf({ approved: ['registration'], mappings: fullMappings, claims: [] }),
      universityTestRequest(),
    );
    expect(result.registrationApproved).toBe(true);
    expect(result.activatedFamilies).toEqual(['registration']);
    expect(result.coverage.timetable).toBe('not_claimed');
    expect(result.coverage.attendance).toBe('not_claimed');
    expect(result.coverage.progression).toBe('not_claimed');
    expect(result.coverage.examination).toBe('not_claimed');
  });

  it('a proposal with the independent examination mapping removed cannot claim examination coverage', () => {
    const result = controller.classifyCoverage(
      dtoOf({
        approved: ['registration'],
        mappings: { ...fullMappings, examination: false },
        claims: ['registration', 'examination'],
      }),
      universityTestRequest(),
    );
    expect(result.coverage.examination).toBe('refused_mapping_missing');
    expect(result.coverage.registration).toBe('covered');
  });

  it('a mapped claim is covered but is not activation without its own approval', () => {
    const result = controller.classifyCoverage(
      dtoOf({
        approved: ['registration'],
        mappings: fullMappings,
        claims: ['timetable'],
      }),
      universityTestRequest(),
    );
    expect(result.coverage.timetable).toBe('covered');
    expect(result.activatedFamilies).toEqual(['registration']);
  });

  it('emits no effect for any family', () => {
    const result = controller.classifyCoverage(
      dtoOf({
        approved: [
          'registration',
          'timetable',
          'attendance',
          'progression',
          'examination',
        ],
        mappings: fullMappings,
        claims: [
          'registration',
          'timetable',
          'attendance',
          'progression',
          'examination',
        ],
      }),
      universityTestRequest(),
    );
    expect(result.effects).toEqual([]);
  });

  it('rejects an unknown coverage family at the DTO boundary', () => {
    const errors = validateSync(
      dtoOf({
        approved: ['payments'],
        mappings: {},
        claims: [],
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.length).toBeGreaterThan(0);
  });
});
