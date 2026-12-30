import { ForbiddenException } from '@nestjs/common';
import {
  assertRegistrationPreparationEnabled,
  deriveVerification,
  readinessProjection,
  requireChecklist,
  requirePreparer,
} from './university-registration-readiness.helper';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';

const scope = { tenantId: 't1', organizationId: 'o1', actorId: 'a1' } as never;
const now = new Date('2026-06-01T00:00:00Z');

describe('assertRegistrationPreparationEnabled', () => {
  it('answers the disabled response unless explicitly enabled', () => {
    expect(() => assertRegistrationPreparationEnabled(false)).toThrow(
      'This operation is not enabled',
    );
    expect(() => assertRegistrationPreparationEnabled(true)).not.toThrow();
  });
});

describe('requirePreparer', () => {
  it('returns the preparer kind, scoped to tenant, school, actor and learner', async () => {
    const authority = { preparerKind: jest.fn().mockResolvedValue('learner') };
    await expect(
      requirePreparer(authority as never, scope, 'stu1'),
    ).resolves.toBe('learner');
    expect(authority.preparerKind).toHaveBeenCalledWith(
      't1',
      'o1',
      'a1',
      'stu1',
    );
  });
  it('fails closed when nobody is authorised or the authority throws', async () => {
    for (const preparerKind of [
      jest.fn().mockResolvedValue(null),
      jest.fn().mockRejectedValue(new Error('down')),
    ]) {
      await expect(
        requirePreparer({ preparerKind } as never, scope, 'stu1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
  });
});

describe('requireChecklist', () => {
  it('returns an effective checklist', async () => {
    const checklist = { checklistVersionRef: 'v1', items: [{ key: 'a' }] };
    const authority = { checklist: jest.fn().mockResolvedValue(checklist) };
    await expect(
      requireChecklist(authority as never, 'reg', 'KE', 'route'),
    ).resolves.toBe(checklist);
    expect(authority.checklist).toHaveBeenCalledWith('reg', 'KE', 'route');
  });
  it('refuses a missing, empty or unavailable checklist', async () => {
    for (const checklist of [
      jest.fn().mockResolvedValue(null),
      jest.fn().mockResolvedValue({ items: [] }),
      jest.fn().mockRejectedValue(new Error('x')),
    ]) {
      await expect(
        requireChecklist({ checklist } as never, 'reg', 'KE', 'route'),
      ).rejects.toMatchObject({ code: expect.stringContaining('CHECKLIST') });
    }
  });
});

describe('deriveVerification', () => {
  const unverified = {
    state: 'unverified',
    sourceRef: null,
    verifiedAt: null,
    expiresAt: null,
  };
  it('never verifies an uploaded document (only institution records are consulted)', async () => {
    const verify = jest.fn();
    await expect(
      deriveVerification(
        { verify } as never,
        scope,
        'stu1',
        'upload',
        'ev1',
        now,
      ),
    ).resolves.toEqual(unverified);
    expect(verify).not.toHaveBeenCalled();
  });
  it('fails closed to unverified when verification throws', async () => {
    const verify = jest.fn().mockRejectedValue(new Error('down'));
    await expect(
      deriveVerification(
        { verify } as never,
        scope,
        'stu1',
        'institution_record',
        'ev1',
        now,
      ),
    ).resolves.toEqual(unverified);
  });
  it('a verified answer without source or time is downgraded, and an elapsed one is expired', async () => {
    const run = (v: unknown) =>
      deriveVerification(
        { verify: jest.fn().mockResolvedValue(v) } as never,
        scope,
        'stu1',
        'institution_record',
        'ev1',
        now,
      );
    await expect(
      run({
        state: 'verified',
        sourceRef: null,
        verifiedAt: now,
        expiresAt: null,
      }),
    ).resolves.toEqual(unverified);
    await expect(
      run({
        state: 'verified',
        sourceRef: 's',
        verifiedAt: null,
        expiresAt: null,
      }),
    ).resolves.toEqual(unverified);
    await expect(
      run({
        state: 'verified',
        sourceRef: 's',
        verifiedAt: now,
        expiresAt: new Date('2026-05-01'),
      }),
    ).resolves.toMatchObject({ state: 'expired', sourceRef: 's' });
    await expect(
      run({
        state: 'verified',
        sourceRef: 's',
        verifiedAt: now,
        expiresAt: now,
      }),
    ).resolves.toMatchObject({ state: 'expired' });
    const ok = {
      state: 'verified',
      sourceRef: 's',
      verifiedAt: now,
      expiresAt: new Date('2027-01-01'),
    };
    await expect(run(ok)).resolves.toBe(ok);
    const pending = {
      state: 'pending',
      sourceRef: null,
      verifiedAt: null,
      expiresAt: null,
    };
    await expect(run(pending)).resolves.toBe(pending);
  });
});

describe('readinessProjection', () => {
  const caseRow = {
    id: 'c1',
    version_no: 2,
    regulator_ref: 'reg',
    jurisdiction_code: 'KE',
    route_ref: 'r',
    checklist_version_ref: 'v1',
    state: 'open',
    stale_reason: null,
  } as never;
  const items = [
    {
      id: 'i2',
      item_key: 'b',
      item_label: 'B',
      requires_verified: false,
      sort_order: 2,
    },
    {
      id: 'i1',
      item_key: 'a',
      item_label: 'A',
      requires_verified: true,
      sort_order: 1,
    },
  ];
  const binding = (
    id: string,
    item: string,
    state: string,
    expires_at: Date | null = null,
    supersedes_id: string | null = null,
  ) => ({
    id,
    checklist_item_id: item,
    verification_state: state,
    expires_at,
    supersedes_id,
  });

  it('is ready only when every item is satisfied and the checklist is unchanged; never claims submission', () => {
    const out = readinessProjection(
      caseRow,
      items,
      [binding('b1', 'i1', 'verified'), binding('b2', 'i2', 'pending')],
      { checklistVersionRef: 'v1', items: [] } as never,
      now,
    );
    expect(out).toMatchObject({
      label: PREPARATION_ONLY_LABEL,
      preparation_ready: true,
      stale: false,
      stale_reason: null,
      submitted_to_regulator: false,
    });
    expect(out.items.map((i) => i.item_key)).toEqual(['a', 'b']);
  });

  it('pending evidence never satisfies a required verified item; missing, disputed and expired never satisfy optional ones', () => {
    const out = readinessProjection(
      caseRow,
      items,
      [binding('b1', 'i1', 'pending')],
      { checklistVersionRef: 'v1', items: [] } as never,
      now,
    );
    expect(out.items[0]).toMatchObject({ state: 'pending', satisfied: false });
    expect(out.items[1]).toMatchObject({
      state: 'missing',
      satisfied: false,
      binding_id: null,
    });
    expect(out.preparation_ready).toBe(false);
    const expired = readinessProjection(
      caseRow,
      items,
      [
        binding('b1', 'i1', 'verified', new Date('2026-01-01')),
        binding('b2', 'i2', 'disputed'),
      ],
      { checklistVersionRef: 'v1', items: [] } as never,
      now,
    );
    expect(expired.items[0].state).toBe('expired');
    expect(expired.items[1]).toMatchObject({
      state: 'disputed',
      satisfied: false,
    });
  });

  it('uses only the current binding per item (superseded ones are ignored; first current wins)', () => {
    const out = readinessProjection(
      caseRow,
      items,
      [
        binding('old', 'i1', 'verified'),
        binding('new', 'i1', 'pending', null, 'old'),
        binding('dup', 'i1', 'verified'),
      ],
      { checklistVersionRef: 'v1', items: [] } as never,
      now,
    );
    expect(out.items[0]).toMatchObject({ binding_id: 'new', state: 'pending' });
  });

  it('a changed or unknown checklist version makes the case stale and names the reason', () => {
    const changed = readinessProjection(
      caseRow,
      [],
      [],
      { checklistVersionRef: 'v2', items: [] } as never,
      now,
    );
    expect(changed).toMatchObject({
      stale: true,
      stale_reason: 'checklist_changed',
      current_checklist_version_ref: 'v2',
      preparation_ready: false,
    });
    const unknown = readinessProjection(caseRow, [], [], null, now);
    expect(unknown).toMatchObject({
      stale: true,
      current_checklist_version_ref: null,
    });
    const staleCase = readinessProjection(
      {
        ...(caseRow as object),
        state: 'stale',
        stale_reason: 'manual',
      } as never,
      [],
      [],
      { checklistVersionRef: 'v1', items: [] } as never,
      now,
    );
    expect(staleCase).toMatchObject({ stale: true, stale_reason: 'manual' });
  });
});
