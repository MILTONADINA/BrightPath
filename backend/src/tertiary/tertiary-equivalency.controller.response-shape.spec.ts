import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  SHAPE_CERT,
  SHAPE_NOW,
  admissionShapeWorld as setup,
} from './tertiary-admission-shape.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryEquivalencyController } from './tertiary-equivalency.controller';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: the equivalency route's published schema is what its service returns. */
describe('INV-CONTRACT-023 tertiary equivalency responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(SHAPE_NOW));
  afterEach(() => jest.restoreAllMocks());

  it('equivalency evaluate: first decision and its replay', async () => {
    const s = setup();
    const submitted = await s.submit();
    const decide = () =>
      s.equivalency.decide(s.w.actor, {
        organization_id: SCHOOL,
        case_id: submitted.id,
        credential_hash: SHAPE_CERT,
        credential_state: 'VERIFIED',
        criteria_version_id: s.programme.id,
        outcome: 'EQUIVALENT',
        safe_reason: 'Meets the programme criteria',
        intent_id: 'intent-equivalency-1',
      });
    const first = await decide();
    const replay = await decide();
    expect(replay.replayed).toBe(true);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          TertiaryEquivalencyController,
          'evaluate',
          body,
        ),
      ).toEqual([]);
    }
  });
});
