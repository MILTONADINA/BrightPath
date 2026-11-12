import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../common/errors/error-codes';
import {
  build,
  codeOf,
  dto,
  offerId,
  requestAs,
  SCHOOL,
  TENANT,
} from './testing/admissions-capacity.spec-helper';

// BP-CAND-0200 / FR-021 (features/feature-04-admissions.md). Every authoritative
// admissions transition commits its state, its audit row and one outbox fact in
// the same transaction; a failed audit or outbox write rolls the transition back,
// and the outbox never carries identity or content (FR-020). The reservation path
// is driven end to end here; each other transition asserts its own outbox row in
// its row spec (FR-002, FR-003, FR-004, FR-006, FR-008, FR-010, FR-011).

describe('BP-CAND-0200 admission outbox (FR-021)', () => {
  it('commits the reservation, its audit row and one PENDING outbox fact together', async () => {
    const { controller, double, audit } = await build({ capacity: 2 });

    const result = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto(),
    );

    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
    expect(double.tables.admission_outbox).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        event_type: 'ADMISSION_CAPACITY_RESERVED',
        aggregate_type: 'AdmissionCapacityReservation',
        aggregate_id: result.id,
        delivery_state: 'PENDING',
        attempts: 0,
        delivered_at: null,
      }),
    ]);
  });

  it('carries only state names and version numbers in the outbox payload', async () => {
    const { controller, double } = await build({ capacity: 2 });

    await controller.reserve(requestAs(TENANT), offerId(1), dto());

    const [fact] = double.tables.admission_outbox;
    expect(fact.payload).toEqual({ slot_no: 1, capacity_version: 2 });
    const serialised = JSON.stringify(fact);
    expect(serialised).not.toContain('intent-capacity');
    expect(serialised).not.toContain('50000000-0000-0000-0000-00000000f005');
  });

  it('rolls the reservation back and fails closed when the outbox write fails', async () => {
    const { controller, double } = await build({
      capacity: 2,
      outboxFails: true,
    });

    const error = await controller
      .reserve(requestAs(TENANT), offerId(1), dto())
      .catch((caught: unknown) => caught);

    expect(error).toEqual(new Error('outbox unavailable'));
    expect(double.tables.admission_capacity_reservations).toHaveLength(0);
    expect(double.tables.admission_outbox).toHaveLength(0);
  });

  it('writes no outbox fact and no reservation when the audit write fails', async () => {
    const { controller, double } = await build({
      capacity: 2,
      auditFails: true,
    });

    await expect(
      controller.reserve(requestAs(TENANT), offerId(1), dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_capacity_reservations).toHaveLength(0);
    expect(double.tables.admission_outbox).toHaveLength(0);
  });

  it('writes the fact once: a replayed intent adds no second outbox row', async () => {
    const { controller, double, audit } = await build({ capacity: 2 });
    await controller.reserve(requestAs(TENANT), offerId(1), dto());

    await controller.reserve(requestAs(TENANT), offerId(1), dto());

    expect(double.tables.admission_outbox).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('keeps a refused reservation out of the outbox', async () => {
    const { controller, double } = await build({ capacity: 1, offers: 2 });
    await controller.reserve(requestAs(TENANT), offerId(1), dto());

    const refused = await controller
      .reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-capacity-outbox-refused' }),
      )
      .catch((caught: unknown) => caught);

    expect(codeOf(refused)).toBe(ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED);
    expect(double.tables.admission_outbox).toHaveLength(1);
  });

  it('writes every admissions audit fact through the outbox helper, never directly', () => {
    const sources = readdirSync(__dirname)
      .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
      .filter((name) => name !== 'admissions-fact.helper.ts');

    const direct = sources.filter((name) =>
      readFileSync(join(__dirname, name), 'utf8').includes('audit.logAwait('),
    );

    expect(direct).toEqual([]);
  });
});
