import { shapeDb } from './alumni-shape.spec-helper';

/** INV-CONTRACT-023: shared fixture of the contribution response-shape specs. */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const ALUMNUS = '66666666-6666-4666-8666-666666666666';
export const RELATIONSHIP = '77777777-7777-4777-8777-777777777777';
export const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] } as never;
export const CTX = { tenantId: TENANT, actorUserId: ACTOR, scope: SCOPE };
export const CURRENT = () =>
  Promise.resolve({ alumnus_id: ALUMNUS, status: 'current' as const });

/** A select-honouring database holding one alumnus of the leaf school. */
export function contributionWorld() {
  const db = shapeDb();
  db.seed('alumni', {
    id: ALUMNUS,
    tenant_id: TENANT,
    students: { organization_id: SCHOOL },
  });
  return db;
}
