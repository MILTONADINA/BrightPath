import { randomUUID } from 'node:crypto';
import {
  AUTHORITY,
  HANDLER,
  NOW,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

describe('FR-011 deadlines, recipients and content come only from the authority and policy', () => {
  it('FR-011 with no jurisdiction policy the register shows basis UNDECIDED and no deadline at every state', async () => {
    const w = await privacyIncidentWorld();
    for (const to of ['TRIAGE', 'CONTAINMENT', 'EVIDENCE'] as const) {
      expect(await w.step(to)).toMatchObject({
        deadlineBasis: 'UNDECIDED',
        deadlineState: 'UNDECIDED',
        routeTo: 'COMPETENT_AUTHORITY',
      });
    }
    const v = await w.step('ASSESSMENT', { evidence_digest: 'sha256:e' });
    expect(v).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
    });
    expect(Object.keys(v)).not.toContain('deadlineAt');
  });

  it('FR-011 NOTIFIED needs the authority decision with recipients and content; a NOTIFY decision without them is refused', async () => {
    const w = await privacyIncidentWorld();
    await w.step('TRIAGE');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    await w.step('ASSESSMENT', { evidence_digest: 'sha256:e' });
    await w.step('NOTIFICATION_DECISION');
    w.sync(
      await w.helper.recordDecision(
        AUTHORITY,
        w.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'authority://dpa',
          jurisdiction_profile_version: 'counsel-1',
          decision: 'NOTIFY',
          recipients: [],
          baseVersion: w.version(),
        },
        'd-1',
        NOW,
      ),
    );
    expect((await refusalOf(w.step('NOTIFIED'))).details?.refusal).toBe(
      'AUTHORITY_DECISION_PENDING',
    );
    w.sync(
      await w.helper.recordDecision(
        AUTHORITY,
        w.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'authority://dpa',
          jurisdiction_profile_version: 'counsel-1',
          decision: 'NOTIFY',
          recipients: ['recipient://regulator'],
          content_ref: 'content://notice-1',
          baseVersion: w.version(),
        },
        'd-2',
        NOW,
      ),
    );
    expect(await w.step('NOTIFIED')).toMatchObject({ state: 'NOTIFIED' });
  });

  it('FR-011 a handler without the decision capability cannot record the authority decision', async () => {
    const w = await privacyIncidentWorld();
    const r = await refusalOf(
      w.helper.recordDecision(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'x',
          jurisdiction_profile_version: 'y',
          decision: 'NOTIFY',
          recipients: ['r'],
          content_ref: 'c',
          baseVersion: 1,
        },
        'd',
        NOW,
      ),
    );
    expect(r.code).toBe('OPERATION.NOT_PERMITTED');
  });
});
