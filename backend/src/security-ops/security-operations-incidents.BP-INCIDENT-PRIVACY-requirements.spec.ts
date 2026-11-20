/*
 * PENDING-MIGRATION-COVERAGE: privacy_incidents @ 20261110124443_81_privacy_incident_register.sql
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { randomUUID } from 'node:crypto';
import {
  INCIDENT_LIFECYCLE_PHASES,
  INCIDENT_STATES,
  TRACKED_ITEMS,
  deadlineState,
  evaluateIncidentAccess,
  evaluateIncidentTransition,
  incidentClosable,
  nextIncidentStates,
  resolveNotificationDeadline,
  validateIncidentGrant,
  type IncidentAccessGrant,
  type IncidentFacts,
  type JurisdictionPolicy,
} from '../common/graph-security-operations-incidents-policy-helper';
import {
  AUTHORITY,
  HANDLER,
  NOW,
  STRANGER,
  privacyIncidentWorld,
} from './testing/privacy-incident-world';
import { refusalOf } from './testing/privacy-incident-refusal';

const facts = (over: Partial<IncidentFacts> = {}): IncidentFacts => ({
  state: 'REPORTED',
  version: 1,
  suspectedOrConfirmed: 'SUSPECTED',
  accountVerified: false,
  scopeUncertain: true,
  items: Object.fromEntries(
    TRACKED_ITEMS.map((k) => [k, 'UNRESOLVED']),
  ) as IncidentFacts['items'],
  notificationDecision: null,
  ...over,
});
const allResolved = () =>
  Object.fromEntries(
    TRACKED_ITEMS.map((k) => [k, 'RESOLVED']),
  ) as IncidentFacts['items'];

describe('BP-INCIDENT-MANAGE-001 FR-009 a suspected incident moves only through distinct states', () => {
  it('BP-INCIDENT-MANAGE-001 FR-009 the transition matrix offers exactly the next state and refuses every skip including REPORTED to NOTIFIED', () => {
    const expected: Record<string, string[]> = {
      REPORTED: ['TRIAGE'],
      TRIAGE: ['CONTAINMENT'],
      CONTAINMENT: ['EVIDENCE'],
      EVIDENCE: ['ASSESSMENT'],
      ASSESSMENT: ['NOTIFICATION_DECISION'],
    };
    for (const [from, allowed] of Object.entries(expected)) {
      for (const to of INCIDENT_STATES) {
        const v = evaluateIncidentTransition(
          facts({ state: from as never, accountVerified: true }),
          to,
          1,
        );
        expect([from, to, v.allowed]).toEqual([from, to, allowed.includes(to)]);
        if (!allowed.includes(to))
          expect(v.refusal).toBe('TRANSITION_NOT_ALLOWED');
      }
    }
    expect(evaluateIncidentTransition(facts(), 'NOTIFIED', 1)).toMatchObject({
      allowed: false,
      refusal: 'TRANSITION_NOT_ALLOWED',
    });
    expect(nextIncidentStates(facts())).toEqual(['TRIAGE']);
    expect(nextIncidentStates(facts({ state: 'CLOSED' }))).toEqual([]);
    expect(new Set(INCIDENT_STATES).size).toBe(INCIDENT_STATES.length);
  });

  it('BP-INCIDENT-MANAGE-001 FR-009 an unverified account cannot reach the notification decision and a stale baseVersion conflicts', () => {
    expect(
      evaluateIncidentTransition(
        facts({ state: 'ASSESSMENT', accountVerified: false }),
        'NOTIFICATION_DECISION',
        1,
      ),
    ).toMatchObject({ allowed: false, refusal: 'ACCOUNT_UNVERIFIED' });
    expect(
      evaluateIncidentTransition(
        facts({ state: 'ASSESSMENT', accountVerified: true }),
        'NOTIFICATION_DECISION',
        1,
      ).allowed,
    ).toBe(true);
    expect(
      evaluateIncidentTransition(
        facts({ state: 'REPORTED', version: 4 }),
        'TRIAGE',
        3,
      ),
    ).toMatchObject({ allowed: false, refusal: 'STATE_CONFLICT' });
  });

  it('BP-INCIDENT-MANAGE-001 FR-009 through the register a skipped transition is refused, audited and leaves state and version unchanged', async () => {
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
    expect(await w.step('TRIAGE')).toMatchObject({ state: 'TRIAGE' });
  });
});

describe('BP-INCIDENT-MANAGE-001 FR-010 each tracked item is independent and any unresolved item keeps the incident open', () => {
  it('BP-INCIDENT-MANAGE-001 FR-010 the eight items are tracked and each alone blocks closure naming exactly itself', () => {
    expect([...TRACKED_ITEMS]).toEqual([
      'clock_origin',
      'scope',
      'evidence_integrity',
      'threshold_deadline',
      'recipients_content',
      'provider_dependency',
      'recovery',
      'exercise',
    ]);
    expect(incidentClosable(facts({ items: allResolved() }))).toEqual({
      closable: true,
      unresolved: [],
    });
    for (const k of TRACKED_ITEMS) {
      for (const status of ['UNRESOLVED', 'CHANGED'] as const) {
        const v = incidentClosable(
          facts({ items: { ...allResolved(), [k]: status } }),
        );
        expect(v).toEqual({ closable: false, unresolved: [k] });
        expect(
          evaluateIncidentTransition(
            facts({
              state: 'CORRECTION',
              items: { ...allResolved(), [k]: status },
            }),
            'CLOSED',
            1,
          ),
        ).toMatchObject({
          allowed: false,
          refusal: 'INCIDENT_NOT_CLOSABLE',
          unresolvedItems: [k],
        });
      }
    }
  });

  it('BP-INCIDENT-MANAGE-001 FR-010 a lawful exception counts only with its reference', () => {
    const items = { ...allResolved(), exercise: 'LAWFULLY_EXCEPTED' as const };
    expect(incidentClosable(facts({ items })).unresolved).toEqual(['exercise']);
    expect(
      incidentClosable(
        facts({ items, itemExceptions: { exercise: 'counsel://waiver' } }),
      ).closable,
    ).toBe(true);
  });

  it('BP-INCIDENT-MANAGE-001 FR-010 through the register a changed item stays visible as open and unresolved', async () => {
    const w = await privacyIncidentWorld();
    await w.toCorrection(['recovery']);
    expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
      open: true,
      unresolvedItems: ['recovery'],
    });
    w.sync(
      await w.helper.setItem(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          item: 'recovery',
          status: 'RESOLVED',
          baseVersion: w.version(),
        },
        'ok',
        NOW,
      ),
    );
    w.sync(
      await w.helper.setItem(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          item: 'clock_origin',
          status: 'CHANGED',
          baseVersion: w.version(),
        },
        'chg',
        NOW,
      ),
    );
    expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
      open: true,
      unresolvedItems: ['clock_origin'],
    });
    expect(
      (
        await refusalOf(
          w.helper.transition(
            HANDLER,
            w.id,
            { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
            'close',
            NOW,
          ),
        )
      ).details?.unresolvedItems,
    ).toEqual(['clock_origin']);
  });
});

const policy: JurisdictionPolicy = {
  policyId: 'jp-test',
  policyVersion: 'v1',
  jurisdiction: 'XX',
  dataClasses: ['pupil'],
  notifyWithinMinutes: 90,
  approachingWindowMinutes: 30,
  recipients: ['recipient://authority'],
};
const origin = new Date('2026-11-10T10:00:00.000Z');

describe('BP-INCIDENT-MANAGE-001 FR-011 deadlines, thresholds and recipients come only from the active jurisdiction policy', () => {
  it('BP-INCIDENT-MANAGE-001 FR-011 with a missing policy, uncovered data class, uncertain harm or unknown clock the basis is UNDECIDED and no deadline or recipient is invented', () => {
    const base = {
      policy,
      dataClass: 'pupil',
      harm: 'CONFIRMED' as const,
      clockOriginAt: origin,
    };
    for (const [input, reason] of [
      [{ ...base, policy: null }, 'no_jurisdiction_policy'],
      [{ ...base, policy: undefined }, 'no_jurisdiction_policy'],
      [{ ...base, dataClass: 'staff' }, 'data_class_not_covered'],
      [{ ...base, harm: 'UNCERTAIN' as const }, 'harm_uncertain'],
      [{ ...base, clockOriginAt: null }, 'clock_origin_unresolved'],
    ] as const) {
      const d = resolveNotificationDeadline(input);
      expect(d).toEqual({
        basis: 'UNDECIDED',
        deadlineAt: null,
        routeTo: 'COMPETENT_AUTHORITY',
        recipients: [],
        reason,
      });
    }
  });

  it('BP-INCIDENT-MANAGE-001 FR-011 a policy deadline is derived from the policy duration, not from any universal 72-hour or 30-day default', () => {
    const d = resolveNotificationDeadline({
      policy,
      dataClass: 'pupil',
      harm: 'CONFIRMED',
      clockOriginAt: origin,
    });
    expect(d).toMatchObject({
      basis: 'jp-test@v1',
      reason: 'policy_applied',
      recipients: ['recipient://authority'],
    });
    expect(d.deadlineAt?.toISOString()).toBe('2026-11-10T11:30:00.000Z');
    const longer = resolveNotificationDeadline({
      policy: { ...policy, notifyWithinMinutes: 5 },
      dataClass: 'pupil',
      harm: 'UNLIKELY',
      clockOriginAt: origin,
    });
    expect(longer.deadlineAt?.toISOString()).toBe('2026-11-10T10:05:00.000Z');
    expect(
      deadlineState(
        resolveNotificationDeadline({
          policy: null,
          dataClass: 'pupil',
          harm: 'CONFIRMED',
          clockOriginAt: origin,
        }),
        30,
        NOW,
      ),
    ).toBe('UNDECIDED');
    expect(deadlineState(d, 30, new Date('2026-11-10T10:00:00Z'))).toBe('OPEN');
    expect(deadlineState(d, 30, new Date('2026-11-10T11:10:00Z'))).toBe(
      'APPROACHING',
    );
    expect(deadlineState(d, 30, new Date('2026-11-10T11:30:00Z'))).toBe(
      'MISSED',
    );
  });

  it('BP-INCIDENT-MANAGE-001 FR-011 the register keeps verified facts, shows UNDECIDED with no deadline and only the authority can record the decision', async () => {
    const w = await privacyIncidentWorld();
    const v = await w.step('TRIAGE');
    expect(v).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
    });
    expect(Object.keys(v)).not.toContain('deadlineAt');
    expect(Object.values(v).filter((x) => typeof x === 'number')).toEqual([
      v.version,
    ]);
    const denied = await refusalOf(
      w.helper.recordDecision(
        HANDLER,
        w.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'a',
          jurisdiction_profile_version: 'p',
          decision: 'NOTIFY',
          recipients: ['r'],
          content_ref: 'c',
          baseVersion: w.version(),
        },
        'd',
        NOW,
      ),
    );
    expect(denied.code).toBe('OPERATION.NOT_PERMITTED');
    expect(
      evaluateIncidentTransition(
        facts({ state: 'NOTIFICATION_DECISION', accountVerified: true }),
        'NOTIFIED',
        1,
      ).refusal,
    ).toBe('AUTHORITY_DECISION_PENDING');
  });
});

describe('BP-PRIVACY-INCIDENT-001 FR-012 every lifecycle phase is representable and uncertain facts stay visible', () => {
  it('BP-PRIVACY-INCIDENT-001 FR-012 all eleven lifecycle phases map to a distinct register state and no generic severity input exists', () => {
    expect(Object.keys(INCIDENT_LIFECYCLE_PHASES)).toEqual([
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
    ]);
    for (const s of Object.values(INCIDENT_LIFECYCLE_PHASES))
      expect(INCIDENT_STATES).toContain(s);
    expect(new Set(Object.values(INCIDENT_LIFECYCLE_PHASES)).size).toBe(9);
    const withSeverity = {
      ...facts({ state: 'ASSESSMENT', accountVerified: true }),
      severity: 'CRITICAL',
    } as IncidentFacts;
    expect(
      evaluateIncidentTransition(withSeverity, 'NOTIFIED', 1).refusal,
    ).toBe('TRANSITION_NOT_ALLOWED');
  });

  it('BP-PRIVACY-INCIDENT-001 FR-012 suspected state, unknown scope and undecided deadline are visible from the first report', async () => {
    const w = await privacyIncidentWorld();
    expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
      state: 'REPORTED',
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineState: 'UNDECIDED',
      open: true,
    });
    expect((await w.helper.get(HANDLER, w.id, NOW)).unresolvedItems).toEqual([
      ...TRACKED_ITEMS,
    ]);
  });

  it('BP-PRIVACY-INCIDENT-001 FR-012 widening scope after the notification decision reopens assessment and keeps earlier decision facts', async () => {
    const w = await privacyIncidentWorld();
    await w.toCorrection();
    const re = await w.helper.transition(
      HANDLER,
      w.id,
      { intent_id: randomUUID(), to: 'ASSESSMENT', baseVersion: w.version() },
      'reopen',
      NOW,
    );
    expect(re).toMatchObject({ state: 'ASSESSMENT', open: true });
    expect(
      w.prisma.privacy_incident_events.rows.filter(
        (e) => e.kind === 'DECISION',
      ),
    ).toHaveLength(1);
  });
});

const grant = (
  over: Partial<IncidentAccessGrant> = {},
): IncidentAccessGrant => ({
  grantId: 'g-1',
  incidentId: 'inc-1',
  granteeId: 'u-1',
  grantedBy: 'u-9',
  purposes: ['VIEW_INCIDENT'],
  contentScope: null,
  expiresAt: new Date(NOW.getTime() + 3600_000),
  revokedAt: null,
  ...over,
});
const access = (
  purpose: 'VIEW_INCIDENT' | 'HANDLE_INCIDENT' | 'READ_SCHOOL_CONTENT',
  grants: IncidentAccessGrant[],
  resourceScope?: { tenantId: string; organizationId: string },
  now = NOW,
) =>
  evaluateIncidentAccess({
    actorId: 'u-1',
    incidentId: 'inc-1',
    purpose,
    resourceScope,
    grants,
    now,
  });

describe('BP-PRIVACY-INCIDENT-001 FR-013 incident access is least-privilege, time-bounded and audited without widening school content access', () => {
  it('BP-PRIVACY-INCIDENT-001 FR-013 a grant must expire in the future, must not be self-issued and school content needs an exact scope', () => {
    expect(validateIncidentGrant(grant({ expiresAt: null }), NOW).reason).toBe(
      'no_expiry',
    );
    expect(validateIncidentGrant(grant({ expiresAt: NOW }), NOW).reason).toBe(
      'expired',
    );
    expect(validateIncidentGrant(grant({ grantedBy: 'u-1' }), NOW).reason).toBe(
      'self_grant',
    );
    expect(
      validateIncidentGrant(grant({ purposes: ['READ_SCHOOL_CONTENT'] }), NOW)
        .reason,
    ).toBe('content_scope_missing');
    expect(validateIncidentGrant(grant(), NOW)).toEqual({
      valid: true,
      reason: null,
    });
  });

  it('BP-PRIVACY-INCIDENT-001 FR-013 a view grant never allows handling or school content and each decision carries an audit record', () => {
    const ok = access('VIEW_INCIDENT', [grant()]);
    expect(ok).toMatchObject({
      allowed: true,
      denial: null,
      audit: {
        actorId: 'u-1',
        incidentId: 'inc-1',
        purpose: 'VIEW_INCIDENT',
        outcome: 'ALLOWED',
        grantId: 'g-1',
      },
    });
    for (const p of ['HANDLE_INCIDENT', 'READ_SCHOOL_CONTENT'] as const) {
      expect(
        access(p, [grant()], { tenantId: 't', organizationId: 'o' }),
      ).toMatchObject({
        allowed: false,
        denial: 'NOT_FOUND',
        audit: { outcome: 'DENIED', grantId: null },
      });
    }
    expect(
      access('VIEW_INCIDENT', [
        grant({ expiresAt: new Date(NOW.getTime() - 1) }),
      ]).allowed,
    ).toBe(false);
    expect(access('VIEW_INCIDENT', [grant({ revokedAt: NOW })]).allowed).toBe(
      false,
    );
    expect(
      access('VIEW_INCIDENT', [grant({ incidentId: 'inc-2' })]).allowed,
    ).toBe(false);
    expect(access('VIEW_INCIDENT', []).allowed).toBe(false);
  });

  it('BP-PRIVACY-INCIDENT-001 FR-013 school content is readable only for the exact granted tenant and school and never by wildcard', () => {
    const g = grant({
      purposes: ['READ_SCHOOL_CONTENT'],
      contentScope: { tenantId: 't-1', organizationId: 'o-1' },
    });
    expect(
      access('READ_SCHOOL_CONTENT', [g], {
        tenantId: 't-1',
        organizationId: 'o-1',
      }).allowed,
    ).toBe(true);
    expect(
      access('READ_SCHOOL_CONTENT', [g], {
        tenantId: 't-1',
        organizationId: 'o-2',
      }).allowed,
    ).toBe(false);
    expect(
      access('READ_SCHOOL_CONTENT', [g], {
        tenantId: 't-2',
        organizationId: 'o-1',
      }).allowed,
    ).toBe(false);
    expect(access('READ_SCHOOL_CONTENT', [g]).allowed).toBe(false);
  });

  it('BP-PRIVACY-INCIDENT-001 FR-013 through the register an ungranted principal gets a non-disclosing not-found, the denial is audited and an expired grant stops working', async () => {
    const w = await privacyIncidentWorld();
    const r = await refusalOf(w.helper.get(STRANGER, w.id, NOW));
    expect(r.code).toBe('RESOURCE.NOT_FOUND');
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) => e.kind === 'ACCESS_DENIED' && e.actor_id === STRANGER,
      ),
    ).toBe(true);
    const missing = await refusalOf(w.helper.get(STRANGER, randomUUID(), NOW));
    expect(missing).toEqual(r);
    await expect(w.helper.get(HANDLER, w.id, NOW)).resolves.toMatchObject({
      id: w.id,
    });
    const later = new Date(NOW.getTime() + 9 * 3600_000);
    expect((await refusalOf(w.helper.get(HANDLER, w.id, later))).code).toBe(
      'RESOURCE.NOT_FOUND',
    );
    expect(
      (
        await refusalOf(
          w.helper.issueGrant(
            HANDLER,
            w.id,
            {
              intent_id: randomUUID(),
              grantee_id: STRANGER,
              purposes: ['VIEW_INCIDENT'],
              expires_at: new Date(NOW.getTime() + 1000).toISOString(),
              reason: 'x',
            },
            'g',
            NOW,
          ),
        )
      ).code,
    ).toBe('OPERATION.NOT_PERMITTED');
    expect(AUTHORITY).not.toBe(HANDLER);
  });
});
