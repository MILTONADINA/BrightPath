import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ORG, TENANT, rowId } from '../staff-memory-prisma.spec-helper';
import {
  recordCardObservation,
  recordQrObservation,
} from './work-leave-capture.helper';
import { WorkLeaveTimeController } from './work-leave-time.controller';
import {
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

const DEVICE = 'device-1';
const CARD = 'card-1';

/** INV-CONTRACT-023: trusted QR and card captures return the projected observation. */
describe('INV-CONTRACT-023 work-leave capture responses match their published DTOs', () => {
  function world() {
    let staffId = '';
    const w = workLeaveShapeWorld({
      qr: {
        binding: () =>
          Promise.resolve({ boundDeviceId: DEVICE, boundStaffId: staffId }),
      },
      card: { currentHolder: () => Promise.resolve(staffId) },
    });
    staffId = w.staffId;
    for (const channel of ['QR', 'CARD']) {
      w.db.seed('capture_capabilities', {
        tenant_id: TENANT,
        organization_id: ORG,
        channel,
        enabled: true,
      });
    }
    return w;
  }
  const base = (staffId: string) => ({
    intent_id: rowId(),
    staff_id: staffId,
    direction: 'IN' as const,
    work_date: '2026-03-02',
    observed_at: '2026-03-02T08:00:00.000Z',
    device_time: '2026-03-02T07:59:58.000Z',
  });

  it('qr: a trusted capture and its replay', async () => {
    const { deps, staffId } = world();
    const body = { ...base(staffId), device_id: DEVICE, qr_nonce: rowId() };
    const first = await recordQrObservation(deps, shapeActor, body);
    const replay = await recordQrObservation(deps, shapeActor, body);
    for (const response of [first, replay]) {
      expect(
        routeResponseMismatches(WorkLeaveTimeController, 'qr', response),
      ).toEqual([]);
    }
  });

  it('card: a trusted capture and its replay', async () => {
    const { deps, staffId } = world();
    const body = { ...base(staffId), card_ref: CARD, read_id: rowId() };
    const first = await recordCardObservation(deps, shapeActor, body);
    const replay = await recordCardObservation(deps, shapeActor, body);
    for (const response of [first, replay]) {
      expect(
        routeResponseMismatches(WorkLeaveTimeController, 'card', response),
      ).toEqual([]);
    }
  });
});
