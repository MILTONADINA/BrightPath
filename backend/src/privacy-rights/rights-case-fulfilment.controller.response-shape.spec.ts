import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { PrivacyActor } from './privacy-rights-scope.helper';
import { privacyMemoryPrisma } from './privacy-rights-shape.spec-helper';
import { RightsCaseFulfilmentController } from './rights-case-fulfilment.controller';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';

/**
 * INV-CONTRACT-023: work-item attempts, correction links and closure publish
 * what the fulfilment service returns from full `rights_*` rows.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const CASE = 'c0000000-0000-4000-8000-000000000001';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '40000000-0000-4000-8000-000000000001',
  scope: { tenantWide: true, organizationIds: [] },
};

describe('INV-CONTRACT-023 rights-case fulfilment responses match their published DTOs', () => {
  it('a correction and its replay, an attempt and its replay, then closure', async () => {
    const { prisma, tables } = privacyMemoryPrisma();
    tables.rights_cases.rows.push({
      id: CASE,
      tenant_id: TENANT,
      organization_id: null,
      case_type: 'CORRECTION',
      status: 'FULFILLING',
      decision: 'GRANTED',
      version: 3,
    });
    tables.rights_work_items.rows.push(
      {
        id: 'b0000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        case_id: CASE,
        store: 'DATABASE',
        state: 'PENDING',
        lawful_exception_ref: null,
        retries: 0,
        attempt_ids: [],
      },
      {
        id: 'b0000000-0000-4000-8000-000000000002',
        tenant_id: TENANT,
        case_id: CASE,
        store: 'BACKUP',
        state: 'EXCEPTED',
        lawful_exception_ref: 'retention-basis-1',
        retries: 0,
        attempt_ids: [],
      },
    );
    const service = new RightsCaseFulfilmentService(prisma as never);
    const correction = {
      intent_id: '80000000-0000-4000-8000-000000000001',
      fact_domain: 'CONTACT',
      superseded_fact_ref: 'contact:old',
      new_fact_ref: 'contact:new',
      reason: 'Phone number corrected',
      propagation: [{ target: 'SEARCH', state: 'PENDING' }],
    };
    const linked = await service.appendCorrection(
      actor,
      CASE,
      correction as never,
    );
    const linkReplay = await service.appendCorrection(
      actor,
      CASE,
      correction as never,
    );
    const attempt = { attempt_id: 'attempt-1', outcome: 'DONE' };
    const done = await service.recordAttempt(
      actor,
      CASE,
      'DATABASE',
      attempt as never,
    );
    const attemptReplay = await service.recordAttempt(
      actor,
      CASE,
      'DATABASE',
      attempt as never,
    );
    const closed = await service.close(actor, CASE, {
      expected_version: 3,
      notice: 'Your contact details were corrected',
      appeal_path: 'Write to the data protection officer',
    } as never);
    expect(linkReplay.id).toBe(linked.id);
    expect([done.changed, attemptReplay.changed]).toEqual([true, false]);
    expect(closed.copies).toHaveLength(2);
    const mismatches = [
      ...[linked, linkReplay].flatMap((body) =>
        routeResponseMismatches(
          RightsCaseFulfilmentController,
          'appendCorrection',
          body,
        ),
      ),
      ...[done, attemptReplay].flatMap((body) =>
        routeResponseMismatches(
          RightsCaseFulfilmentController,
          'recordAttempt',
          body,
        ),
      ),
      ...routeResponseMismatches(
        RightsCaseFulfilmentController,
        'close',
        closed,
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
