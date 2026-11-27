/*
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { TRACKED_ITEMS } from '../common/graph-security-operations-incidents-policy-helper';
import {
  HANDLER,
  NOW,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';

const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).getResponse() as {
      code: string;
      details: { refusal?: string; unresolvedItems?: string[] };
    };
  }
  throw new Error('expected a refusal');
};

describe('US-81.5 one suspected incident through evidence, scope and an authority-owned decision', () => {
  it('US-81.5 a seeded incident with uncertain scope and no jurisdiction policy refuses every skip and stays open', async () => {
    const w = await privacyIncidentWorld();
    const skip = await codeOf(
      w.helper.transition(
        HANDLER,
        w.id,
        { intent_id: randomUUID(), to: 'NOTIFIED', baseVersion: 1 },
        'skip-1',
        NOW,
      ),
    );
    expect(skip.code).toBe('PRIVACY_INCIDENT.TRANSITION.NOT_ALLOWED');
    expect(skip.details.refusal).toBe('TRANSITION_NOT_ALLOWED');
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) => e.kind === 'REFUSAL' && e.to_state === 'NOTIFIED',
      ),
    ).toBe(true);

    await w.step('TRIAGE');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    const assessing = await w.step('ASSESSMENT', {
      evidence_digest: 'sha256:evidence-1',
    });
    expect(assessing).toMatchObject({
      state: 'ASSESSMENT',
      scopeUncertain: true,
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
      open: true,
    });
    const deciding = await w.step('NOTIFICATION_DECISION');
    expect(deciding.unresolvedItems).toEqual([...TRACKED_ITEMS]);
    const pending = await codeOf(w.step('NOTIFIED'));
    expect(pending.details.refusal).toBe('AUTHORITY_DECISION_PENDING');
    const view = await w.helper.get(HANDLER, w.id, NOW);
    expect(view).toMatchObject({ state: 'NOTIFICATION_DECISION', open: true });
  });

  it('US-81.5 a stale baseVersion is a typed state conflict and a reused key with another body is refused', async () => {
    const w = await privacyIncidentWorld();
    const stale = await codeOf(
      w.helper.transition(
        HANDLER,
        w.id,
        { intent_id: randomUUID(), to: 'TRIAGE', baseVersion: 9 },
        'k-1',
        NOW,
      ),
    );
    expect(stale.code).toBe('PRIVACY_INCIDENT.STATE.CONFLICT');
    const body = {
      intent_id: randomUUID(),
      to: 'TRIAGE' as const,
      baseVersion: 1,
    };
    const first = await w.helper.transition(HANDLER, w.id, body, 'k-2', NOW);
    const replay = await w.helper.transition(HANDLER, w.id, body, 'k-2', NOW);
    expect(replay.state).toBe(first.state);
    expect(
      w.prisma.privacy_incident_events.rows.filter(
        (e) => e.idempotency_key === 'k-2',
      ),
    ).toHaveLength(1);
    const conflict = await codeOf(
      w.helper.transition(
        HANDLER,
        w.id,
        { ...body, reason: 'different' },
        'k-2',
        NOW,
      ),
    );
    expect(conflict.code).toBe('PRIVACY_INCIDENT.IDEMPOTENCY.CONFLICT');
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
});
