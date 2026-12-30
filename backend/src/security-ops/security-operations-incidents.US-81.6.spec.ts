/*
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 * PENDING-MIGRATION-COVERAGE: privacy_incident_access_grants @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  HANDLER,
  NOW,
  STRANGER,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

describe('US-81.6 incident visibility and least-privilege access', () => {
  it('US-81.6 an unrelated platform operator is denied without learning the incident exists, and the probe is audited', async () => {
    const w = await privacyIncidentWorld();
    const probe = await refusalOf(w.helper.get(STRANGER, w.id, NOW));
    const missing = await refusalOf(w.helper.get(STRANGER, randomUUID(), NOW));
    expect(probe).toEqual(missing);
    expect(probe.code).toBe('RESOURCE.NOT_FOUND');
    expect(
      w.prisma.privacy_incident_events.rows.filter(
        (e) => e.kind === 'ACCESS_DENIED' && e.actor_id === STRANGER,
      ),
    ).toHaveLength(1);
    expect((await w.helper.list(STRANGER, { limit: 25 }, NOW)).data).toEqual(
      [],
    );
  });

  it('US-81.6 the assigned handler sees state, scope uncertainty and deadline state without school content', async () => {
    const w = await privacyIncidentWorld();
    const list = await w.helper.list(HANDLER, { limit: 25 }, NOW);
    expect(list.data).toHaveLength(1);
    expect(list.data[0]).toMatchObject({
      id: w.id,
      state: 'REPORTED',
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineState: 'UNDECIDED',
    });
    expect(JSON.stringify(list)).not.toContain('Suspected disclosure');
    expect(list.meta).toMatchObject({
      limit: 25,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('US-81.6 a revoked grant is denied on the next action', async () => {
    const w = await privacyIncidentWorld();
    for (const g of w.prisma.privacy_incident_access_grants.rows)
      if (g.grantee_id === HANDLER) g.revoked_at = NOW;
    expect((await refusalOf(w.helper.get(HANDLER, w.id, NOW))).code).toBe(
      'RESOURCE.NOT_FOUND',
    );
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; this file's fixtures model them
  // before deployment, so the deployment-catalog gate requires this label.
  const pendingSchema = () =>
    readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incident_events \{/m);
  });
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_access_grants]', () => {
    expect(pendingSchema()).toMatch(
      /^model privacy_incident_access_grants \{/m,
    );
  });
});
