import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductHearingReceiptController } from './conduct-hearing-receipt.controller';
import { ConductHearingReceiptService } from './conduct-hearing-receipt.service';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  shapeUuid as uuid,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: the hearing receipt publishes what its service returns. */
const HEARING = uuid(1);

describe('INV-CONTRACT-023 hearing receipt response matches its published DTO', () => {
  it('notice and presence receipts, first write and replay', async () => {
    const db = conductWorld();
    db.seed('disciplinary_hearings', {
      id: HEARING,
      tenant_id: TENANT,
      incident_id: INCIDENT,
      is_final: false,
    });
    const service = new ConductHearingReceiptService(db.client());
    const notice = {
      intent_id: uuid(2),
      receipt_kind: 'notice_delivered',
      accessible: true,
      delivered_on: '2026-11-01',
    };
    const presence = {
      intent_id: uuid(3),
      receipt_kind: 'participant_present',
      party_role: 'learner',
    };
    const first = await service.recordReceipt(TENANT, ACTOR, HEARING, notice);
    const replay = await service.recordReceipt(TENANT, ACTOR, HEARING, notice);
    const present = await service.recordReceipt(
      TENANT,
      ACTOR,
      HEARING,
      presence,
    );
    expect(replay.replayed).toBe(true);
    expect(
      [first, replay, present].map((body) =>
        routeResponseMismatches(
          ConductHearingReceiptController,
          'recordReceipt',
          body,
        ),
      ),
    ).toEqual([[], [], []]);
  });
});
