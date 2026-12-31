import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsCapacityController } from './admissions-capacity.controller';
import { AdmissionsCapacityService } from './admissions-capacity.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000b1';
const SCHOOL = '20000000-0000-4000-8000-0000000000b1';
const ACTOR = '50000000-0000-4000-8000-0000000000b1';
const OFFER = '70000000-0000-4000-8000-0000000000b1';
const PROGRAMME = '80000000-0000-4000-8000-0000000000b1';
const PERIOD = '90000000-0000-4000-8000-0000000000b1';

/** INV-CONTRACT-023: the reservation route publishes what `toReservationView` returns. */
describe('INV-CONTRACT-023 admissions capacity response matches its published DTO', () => {
  it('reserve: the first write and its replay', async () => {
    const prisma = admissionsShapePrisma({
      organizations: [{ id: SCHOOL, tenant_id: TENANT }],
      admission_offers: [
        {
          id: OFFER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: '30000000-0000-4000-8000-0000000000b1',
          offer_state: 'ISSUED',
          expires_at: new Date('2027-01-31T23:59:00.000Z'),
        },
      ],
      admission_capacity_versions: [
        {
          id: 'a0000000-0000-4000-8000-0000000000b1',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          programme_id: PROGRAMME,
          period_id: PERIOD,
          version: 1,
          capacity: 2,
        },
      ],
    });
    const service = new AdmissionsCapacityService(
      prisma as never,
      silentAudit,
      admitAllScope,
    );
    const reserve = () =>
      service.reserve(
        TENANT,
        OFFER,
        {
          organization_id: SCHOOL,
          programme_id: PROGRAMME,
          period_id: PERIOD,
          intent_id: 'cap-1',
        },
        ACTOR,
      );
    const reserved = await reserve();
    const replayed = await reserve();
    expect(replayed.id).toBe(reserved.id);
    for (const body of [reserved, replayed]) {
      expect(
        routeResponseMismatches(AdmissionsCapacityController, 'reserve', body),
      ).toEqual([]);
    }
  });
});
