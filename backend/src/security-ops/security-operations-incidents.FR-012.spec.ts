/*
 * PENDING-MIGRATION-COVERAGE: privacy_incidents @ 20261110124443_81_privacy_incident_register.sql
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  INCIDENT_LIFECYCLE_PHASES,
  INCIDENT_STATES,
} from '../common/graph-security-operations-incidents-policy-helper';
import {
  HANDLER,
  NOW,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';

describe('FR-012 the privacy-incident lifecycle is representable and stays visible', () => {
  it('FR-012 every lifecycle phase maps to a persisted register state', () => {
    for (const phase of [
      'detect_intake',
      'triage',
      'contain',
      'evidence_preserve',
      'scope_impact_assess',
      'authority_deadline_decide',
      'notify_where_required',
      'remediate',
      'restore',
      'observe',
      'close_learn',
    ]) {
      expect(INCIDENT_STATES).toContain(INCIDENT_LIFECYCLE_PHASES[phase]);
    }
  });

  it('FR-012 suspected state, unknown scope and the undecided deadline are visible from report onwards', async () => {
    const w = await privacyIncidentWorld();
    expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
      state: 'REPORTED',
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineState: 'UNDECIDED',
      open: true,
    });
  });

  it('FR-012 widening scope after notification reopens assessment and keeps the earlier decision in the history', async () => {
    const w = await privacyIncidentWorld();
    await w.toCorrection();
    const reopened = await w.helper.transition(
      HANDLER,
      w.id,
      { intent_id: randomUUID(), to: 'ASSESSMENT', baseVersion: w.version() },
      'reopen',
      NOW,
    );
    expect(reopened).toMatchObject({ state: 'ASSESSMENT', open: true });
    expect(w.prisma.privacy_incidents.rows[0].notification_decision).toBeNull();
    expect(
      w.prisma.privacy_incident_events.rows.filter(
        (e) => e.kind === 'DECISION',
      ),
    ).toHaveLength(1);
  });

  it('FR-012 the view carries no generic severity and no school content', async () => {
    const w = await privacyIncidentWorld();
    const view = await w.helper.get(HANDLER, w.id, NOW);
    expect(Object.keys(view).sort()).toEqual(
      [
        'deadlineBasis',
        'deadlineState',
        'id',
        'open',
        'routeTo',
        'scopeUncertain',
        'state',
        'suspectedOrConfirmed',
        'unresolvedItems',
        'version',
      ].sort(),
    );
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
