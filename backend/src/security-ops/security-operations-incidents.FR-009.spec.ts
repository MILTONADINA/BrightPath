/*
 * PENDING-MIGRATION-COVERAGE: privacy_incidents @ 20261110124443_81_privacy_incident_register.sql
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { INCIDENT_STATES } from '../common/graph-security-operations-incidents-policy-helper';
import {
  HANDLER,
  NOW,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

describe('FR-009 a suspected incident moves only through distinct states', () => {
  it('FR-009 from REPORTED every target except TRIAGE is refused and audited, and nothing moves', async () => {
    const w = await privacyIncidentWorld();
    for (const to of INCIDENT_STATES.filter((s) => s !== 'TRIAGE')) {
      const r = await refusalOf(
        w.helper.transition(
          HANDLER,
          w.id,
          { intent_id: randomUUID(), to, baseVersion: 1 },
          `skip-${to}`,
          NOW,
        ),
      );
      expect(r.code).toBe('PRIVACY_INCIDENT.TRANSITION.NOT_ALLOWED');
    }
    expect(w.prisma.privacy_incidents.rows[0]).toMatchObject({
      state: 'REPORTED',
      version: 1,
    });
    expect(
      w.prisma.privacy_incident_events.rows.filter((e) => e.kind === 'REFUSAL'),
    ).toHaveLength(INCIDENT_STATES.length - 1);
  });

  it('FR-009 NOTIFICATION_DECISION is unreachable without verifying the account on the step out of EVIDENCE', async () => {
    const w = await privacyIncidentWorld();
    await w.step('TRIAGE');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    await w.step('ASSESSMENT');
    const r = await refusalOf(w.step('NOTIFICATION_DECISION'));
    expect(r.details?.refusal).toBe('ACCOUNT_UNVERIFIED');
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; this file's fixtures model them
  // before deployment, so the deployment-catalog gate requires this label.
  const pendingSchema = () =>
    readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incidents]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incidents \{/m);
  });
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incident_events \{/m);
  });
});
