import {
  intakeAcknowledgement,
  requesterAuthorityAllowed,
  rightsCaseDedupeKey,
  rightsCaseIdentity,
  rightsClosable,
  rightsDeadline,
  rightsTransitionAllowed,
} from './rights-case-policy.helper';
import {
  applyWorkItemAttempt,
  buildAccessExport,
  buildErasurePlan,
  correctionIsAppend,
  exportCapabilityUsable,
  restrictionBoundary,
} from './rights-fulfilment.helper';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

describe('FR-012 a rights request is a versioned case with a closing state machine', () => {
  it('allows only declared transitions', () => {
    expect(rightsTransitionAllowed('RECEIVED', 'DECIDED')).toBe(true);
    expect(rightsTransitionAllowed('CLOSED', 'FULFILLING')).toBe(false);
    expect(rightsTransitionAllowed('CLOSED', 'APPEALED')).toBe(true);
  });
});

describe('FR-014 / US-83.7 identity-opaque intake yields one case identity', () => {
  it('duplicates (case and whitespace variants) reconcile into the open case', () => {
    const k1 = rightsCaseDedupeKey(T1, 'Ann@School.example', 'ACCESS');
    const k2 = rightsCaseDedupeKey(T1, '  ann@school.example ', 'ACCESS');
    expect(k1).toBe(k2);
    expect(
      rightsCaseIdentity(k2, [
        { id: 'case-1', dedupeKey: k1, status: 'RECEIVED' },
      ]),
    ).toEqual({
      action: 'REUSE',
      caseId: 'case-1',
    });
  });
  it('a closed case does not swallow a new request; tenants never share a key', () => {
    const k = rightsCaseDedupeKey(T1, 'x', 'ERASURE');
    expect(
      rightsCaseIdentity(k, [{ id: 'c', dedupeKey: k, status: 'CLOSED' }])
        .action,
    ).toBe('OPEN');
    expect(rightsCaseDedupeKey(T2, 'x', 'ERASURE')).not.toBe(k);
  });
  it('the acknowledgement has one shape for existing and absent subjects', () => {
    expect(Object.keys(intakeAcknowledgement('a')).sort()).toEqual([
      'caseRef',
      'status',
    ]);
    expect(intakeAcknowledgement('b').status).toBe('RECEIVED');
  });
  it('unrelated and unverified requesters get the not-found code, never a distinct denial', () => {
    expect(requesterAuthorityAllowed('UNRELATED', 'ev')).toEqual({
      allowed: false,
      code: 'RIGHTS.SUBJECT.UNRESOLVED',
    });
    expect(requesterAuthorityAllowed('REPRESENTATIVE', null)).toMatchObject({
      allowed: false,
    });
    expect(requesterAuthorityAllowed('SUBJECT', 'ev:id-check')).toEqual({
      allowed: true,
    });
  });
  it('the clock comes only from the jurisdiction policy and its origin', () => {
    const intake = new Date('2026-11-01T00:00:00Z');
    const verified = new Date('2026-11-03T00:00:00Z');
    expect(rightsDeadline(null, intake, verified)).toEqual({
      state: 'UNDEFINED',
      reason: 'POLICY_MISSING',
    });
    expect(
      rightsDeadline(
        { policyVersion: 'p1', clockOrigin: 'INTAKE', responseDays: null },
        intake,
        verified,
      ),
    ).toMatchObject({ state: 'UNDEFINED' });
    expect(
      rightsDeadline(
        {
          policyVersion: 'p1',
          clockOrigin: 'IDENTITY_VERIFIED',
          responseDays: 30,
        },
        intake,
        null,
      ),
    ).toEqual({ state: 'NOT_STARTED', reason: 'IDENTITY_PENDING' });
    expect(
      rightsDeadline(
        {
          policyVersion: 'p1',
          clockOrigin: 'IDENTITY_VERIFIED',
          responseDays: 30,
        },
        intake,
        verified,
      ),
    ).toMatchObject({
      state: 'RUNNING',
      origin: verified,
      deadline: new Date('2026-12-03T00:00:00Z'),
    });
  });
});

describe('FR-015 / US-83.8 access export without over-disclosure', () => {
  const records = [
    {
      source: 'students',
      recordId: 'r2',
      fieldOwners: { name: 'subj', sibling_name: 'other' },
      fields: { name: 'Subject', sibling_name: 'Third Party' },
    },
    {
      source: 'messages',
      recordId: 'r1',
      fieldOwners: { body: 'subj', counsellor_note: 'subj' },
      fields: { body: 'hi', counsellor_note: 'withheld' },
      lawfullyWithheldFields: ['counsellor_note'],
    },
  ];
  const copies = [
    { copy: 'primary', store: 'DATABASE' as const, state: 'COMPLETE' as const },
    {
      copy: 'provider-x',
      store: 'PROVIDER' as const,
      state: 'PARTIAL' as const,
    },
    { copy: 'nightly', store: 'BACKUP' as const, state: 'LEGAL_HOLD' as const },
  ];
  it('redacts third parties, lists lawful withholding, reports copies and is stable', () => {
    const a = buildAccessExport('subj', records, copies);
    const b = buildAccessExport('subj', [...records].reverse(), copies);
    expect(JSON.stringify(a.records)).not.toContain('Third Party');
    expect(JSON.stringify(a.records)).not.toContain('withheld');
    expect(a.redactedThirdPartyFields).toBe(1);
    expect(a.withheld).toEqual([
      { source: 'messages', field: 'counsellor_note' },
    ]);
    expect(a.copies.map((c) => c.state)).toEqual([
      'COMPLETE',
      'PARTIAL',
      'LEGAL_HOLD',
    ]);
    expect(a.digest).toBe(b.digest);
  });
  it('the delivery capability is single-use, short-lived and bound to requester and case', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    const cap = {
      tokenDigest: 'd',
      caseId: 'c',
      requesterRef: 'u',
      expiresAt: new Date(now.getTime() + 60_000),
      consumedAt: null,
    };
    expect(exportCapabilityUsable(cap, 'd', 'u', 'c', now)).toEqual({
      ok: true,
    });
    for (const [cp, tok, req, cs, at] of [
      [cap, 'd', 'other-guardian', 'c', now],
      [cap, 'd', 'u', 'other-case', now],
      [{ ...cap, consumedAt: now }, 'd', 'u', 'c', now],
      [cap, 'd', 'u', 'c', new Date(now.getTime() + 61_000)],
      [cap, 'x', 'u', 'c', now],
    ] as const) {
      expect(exportCapabilityUsable(cp, tok, req, cs, at)).toEqual({
        ok: false,
        code: 'RIGHTS.EXPORT.CAPABILITY_INVALID',
      });
    }
  });
});

describe('FR-016 / US-83.9 corrections append a linked superseding fact', () => {
  it('accepts only a linked append and refuses in-place, delete and delete-all', () => {
    expect(
      correctionIsAppend({
        kind: 'APPEND_SUPERSEDING',
        supersededFactRef: 'f1',
        newFactRef: 'f2',
        reason: 'typo',
      }),
    ).toEqual({ append: true });
    expect(
      correctionIsAppend({ kind: 'UPDATE_IN_PLACE', domain: 'MONEY' }),
    ).toMatchObject({ append: false });
    expect(
      correctionIsAppend({ kind: 'DELETE', domain: 'ACADEMIC' }),
    ).toMatchObject({ append: false });
    expect(correctionIsAppend({ kind: 'DELETE_ALL' })).toMatchObject({
      code: 'RIGHTS.CORRECTION.NOT_APPEND',
    });
    expect(
      correctionIsAppend({
        kind: 'APPEND_SUPERSEDING',
        supersededFactRef: 'f1',
        newFactRef: 'f1',
        reason: 'x',
      }),
    ).toMatchObject({ code: 'RIGHTS.CORRECTION.LINK_INVALID' });
  });
});

describe('FR-017 / US-83.10 restriction stops dependent processing at the boundary', () => {
  const from = new Date('2026-11-05T00:00:00Z');
  const restriction = {
    id: 'r1',
    purpose: 'newsletter',
    dataClasses: ['PHOTO'],
    effectiveFrom: from,
    liftedAt: null,
    exceptions: [
      {
        kind: 'LEGAL_HOLD' as const,
        ref: 'hold:1',
        operation: 'archive.preserve',
      },
    ],
  };
  const job = {
    operation: 'newsletter.send',
    purpose: 'newsletter',
    dataClasses: ['PHOTO'],
    at: new Date('2026-11-06T00:00:00Z'),
  };
  it('stops a matching job and provider call after the effective instant', () => {
    expect(restrictionBoundary([restriction], job)).toEqual({
      proceed: false,
      restrictionId: 'r1',
    });
    expect(
      restrictionBoundary([restriction], {
        ...job,
        at: new Date('2026-11-04T00:00:00Z'),
      }),
    ).toEqual({ proceed: true });
  });
  it('names a least-privilege exception for the exact operation only', () => {
    expect(
      restrictionBoundary([restriction], {
        ...job,
        operation: 'archive.preserve',
      }),
    ).toEqual({
      proceed: true,
      exceptionRef: 'hold:1',
    });
  });
  it('lifting restores only the lifted purpose', () => {
    const lifted = {
      ...restriction,
      liftedAt: new Date('2026-11-06T00:00:00Z'),
    };
    const other = {
      ...restriction,
      id: 'r2',
      purpose: 'yearbook',
      liftedAt: null,
    };
    expect(restrictionBoundary([lifted, other], job)).toEqual({
      proceed: true,
    });
    expect(
      restrictionBoundary([lifted, other], { ...job, purpose: 'yearbook' }),
    ).toMatchObject({
      proceed: false,
      restrictionId: 'r2',
    });
  });
});

describe('FR-013 / US-83.11 erasure plan spans the whole inventory and stays open', () => {
  it('excepts legal-hold stores with their basis and keeps the tombstone to do', () => {
    const plan = buildErasurePlan([
      { store: 'BACKUP', basisRef: 'retention:finance:v1' },
      { store: 'TOMBSTONE', basisRef: 'ignored' },
    ]);
    expect(plan).toHaveLength(9);
    expect(plan.find((p) => p.store === 'BACKUP')).toEqual({
      store: 'BACKUP',
      state: 'EXCEPTED',
      lawfulExceptionRef: 'retention:finance:v1',
    });
    expect(plan.find((p) => p.store === 'TOMBSTONE')?.state).toBe('PENDING');
  });
  it('is not closable while a provider item failed', () => {
    const plan = buildErasurePlan([]).map((p) =>
      p.store === 'PROVIDER'
        ? { ...p, state: 'FAILED' as const }
        : { ...p, state: 'DONE' as const },
    );
    expect(rightsClosable(plan)).toEqual({
      closable: false,
      openStores: ['PROVIDER'],
    });
    expect(
      rightsClosable(plan.map((p) => ({ ...p, state: 'DONE' as const }))),
    ).toEqual({ closable: true });
    expect(
      rightsClosable([
        { store: 'BACKUP', state: 'EXCEPTED', lawfulExceptionRef: null },
      ]),
    ).toMatchObject({ closable: false });
  });
  it('retry is idempotent per attempt id and terminal states stay terminal', () => {
    const item = {
      state: 'PENDING' as const,
      retries: 0,
      attemptIds: [] as string[],
    };
    const failed = applyWorkItemAttempt(item, {
      attemptId: 'a1',
      outcome: 'FAILED',
    });
    expect(failed).toMatchObject({ state: 'FAILED', changed: true });
    const replay = applyWorkItemAttempt(failed, {
      attemptId: 'a1',
      outcome: 'DONE',
    });
    expect(replay).toMatchObject({ state: 'FAILED', changed: false });
    const retried = applyWorkItemAttempt(failed, {
      attemptId: 'a2',
      outcome: 'DONE',
    });
    expect(retried).toMatchObject({ state: 'DONE', retries: 1, changed: true });
    expect(
      applyWorkItemAttempt(retried, { attemptId: 'a3', outcome: 'FAILED' })
        .changed,
    ).toBe(false);
  });
});
