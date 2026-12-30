import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalMedicationAdministrationController } from './clinical-medication-administrations.controller';
import {
  SCOPE,
  administrationDto,
  medicationWorld,
  orderDto,
} from './clinical-medication-shape.spec-helper';

/** INV-CONTRACT-023: the administration route publishes what its service returns. */
describe('INV-CONTRACT-023 medication administration response matches its published DTO', () => {
  it('record: first write and the replay against a recorded order', async () => {
    const { orders, administrations } = medicationWorld();
    const order = await orders.record('t-1', 'a-1', SCOPE, orderDto());
    const record = () =>
      administrations.record(
        't-1',
        'a-1',
        SCOPE,
        order.id,
        administrationDto(),
      );
    const first = await record();
    const replay = await record();
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          ClinicalMedicationAdministrationController,
          'record',
          body,
        ),
      ),
    ).toEqual([]);
  });
});
