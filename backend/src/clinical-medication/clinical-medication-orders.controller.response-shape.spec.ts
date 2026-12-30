import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalMedicationOrderController } from './clinical-medication-orders.controller';
import {
  SCOPE,
  medicationWorld,
  orderDto,
} from './clinical-medication-shape.spec-helper';

/** INV-CONTRACT-023: the order route publishes what `toOrderResult` returns. */
describe('INV-CONTRACT-023 medication order response matches its published DTO', () => {
  it('record: first write and the replay', async () => {
    const { orders } = medicationWorld();
    const first = await orders.record('t-1', 'a-1', SCOPE, orderDto());
    const replay = await orders.record('t-1', 'a-1', SCOPE, orderDto());
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(
          ClinicalMedicationOrderController,
          'record',
          body,
        ),
      ),
    ).toEqual([]);
  });
});
