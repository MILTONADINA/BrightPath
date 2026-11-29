import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { PrivacyActor } from './privacy-rights-scope.helper';
import { privacyMemoryPrisma } from './privacy-rights-shape.spec-helper';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { ProcessingRestrictionsController } from './processing-restrictions.controller';

/** INV-CONTRACT-023: apply, lift and list publish what the restriction `VIEW` select returns. */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const CASE = 'c0000000-0000-4000-8000-000000000001';
const actor: PrivacyActor = {
  tenantId: TENANT,
  userId: '40000000-0000-4000-8000-000000000001',
  scope: { tenantWide: true, organizationIds: [] },
};

describe('INV-CONTRACT-023 processing-restriction responses match their published DTOs', () => {
  it('apply (tenant and school, with exceptions), its replay, lift and list pages', async () => {
    const { prisma, tables } = privacyMemoryPrisma();
    tables.rights_cases.rows.push({ id: CASE, tenant_id: TENANT });
    const service = new ProcessingRestrictionService(prisma as never);
    const base = {
      subject_ref: '60000000-0000-4000-8000-000000000001',
      purpose: 'marketing',
      data_classes: ['contact', 'contact'],
    };
    const tenantLevel = await service.apply(actor, {
      ...base,
      intent_id: '80000000-0000-4000-8000-000000000001',
    } as never);
    const replay = await service.apply(actor, {
      ...base,
      intent_id: '80000000-0000-4000-8000-000000000001',
    } as never);
    const school = await service.apply(actor, {
      ...base,
      organization_id: SCHOOL,
      case_id: CASE,
      exceptions: [{ kind: 'LEGAL_HOLD', ref: 'HOLD-1', operation: 'export' }],
      effective_from: '2026-11-02T00:00:00.000Z',
      intent_id: '80000000-0000-4000-8000-000000000002',
    } as never);
    const lifted = await service.lift(actor, tenantLevel.id, {
      expected_version: 1,
      reason: 'Objection withdrawn',
      intent_id: '80000000-0000-4000-8000-000000000003',
    } as never);
    const page = await service.list(actor, { limit: 1 } as never);
    const lastPage = await service.list(actor, {
      limit: 1,
      cursor: page.meta.nextCursor ?? undefined,
    } as never);
    expect(replay.id).toBe(tenantLevel.id);
    expect(lifted.lifted_at).not.toBeNull();
    expect(page.meta.hasMore).toBe(true);
    expect(lastPage.meta.nextCursor).toBeNull();
    const mismatches = [
      ...[tenantLevel, replay, school].flatMap((body) =>
        routeResponseMismatches(
          ProcessingRestrictionsController,
          'apply',
          body,
        ),
      ),
      ...routeResponseMismatches(
        ProcessingRestrictionsController,
        'lift',
        lifted,
      ),
      ...[page, lastPage].flatMap((body) =>
        routeResponseMismatches(ProcessingRestrictionsController, 'list', body),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
