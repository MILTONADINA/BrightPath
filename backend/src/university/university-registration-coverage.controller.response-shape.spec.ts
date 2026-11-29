import { plainToInstance } from 'class-transformer';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClassifyRegistrationCoverageDto } from './dto/tertiary-registration-coverage.dto';
import { UniversityRegistrationCoverageController } from './university-registration-coverage.controller';
import { UniversityRegistrationCoverageService } from './university-registration-coverage.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/** INV-CONTRACT-023: the classification route publishes `RegistrationCoverageResult`. */
describe('INV-CONTRACT-023 registration coverage response matches its published DTO', () => {
  it('classifyCoverage: covered, refused and unclaimed families', () => {
    const controller = new UniversityRegistrationCoverageController(
      new UniversityRegistrationCoverageService(),
    );
    const result = controller.classifyCoverage(
      plainToInstance(ClassifyRegistrationCoverageDto, {
        approved: ['registration'],
        claims: ['registration', 'examination'],
        mappings: { registration: true, examination: false },
      }),
      universityTestRequest(),
    );
    expect(result.coverage).toMatchObject({
      registration: 'covered',
      examination: 'refused_mapping_missing',
      timetable: 'not_claimed',
    });
    expect(
      routeResponseMismatches(
        UniversityRegistrationCoverageController,
        'classifyCoverage',
        result,
      ),
    ).toEqual([]);
  });
});
