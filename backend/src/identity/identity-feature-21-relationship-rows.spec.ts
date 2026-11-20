import { randomUUID } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PICKUP_PATH_PROJECTION,
  narrowLearnersForPath,
} from './learner-relationship-path-narrowing.helper';
import {
  projectSponsorshipProof,
  resolvePayerObligationItems,
  SPONSORSHIP_PROOF_FIELDS,
} from './learner-relationship-payer-items.helper';
import {
  INCIDENT_CONTACT_MINIMUM_FIELDS,
  PURPOSE_PROJECTIONS,
  RELATIONSHIP_PURPOSES,
} from './learner-relationship.rules';
import {
  asGuardian,
  asPayer,
  ctx,
  DAY,
  establish,
  GUARDIAN,
  kept,
  L_A,
  L_B,
  L_X,
  ON,
  ORG1,
  ORG2,
  PAYER,
  reader,
  revoke,
  service,
  T,
  T_OTHER,
  USER,
  store,
  type Store,
} from './identity-relationship-store.spec-helper';

/**
 * Feature 21 row proofs for the learner relationship requirements, one title
 * per row. The real LearnerRelationshipsService and the real path-narrowing,
 * live-set and payer-item helpers run over an in-memory store whose
 * $transaction rolls back on failure; only the database is a double.
 */
const invoice = (id: string, learner: string, over = {}) => ({
  id,
  invoice_number: id,
  student_id: learner,
  organization_id: ORG1,
  tenant_id: T,
  currency: 'KES',
  total_amount: '100.00',
  amount_paid: '0.00',
  balance: '100.00',
  due_date: null,
  status: 'sent',
  deleted_at: null,
  ...over,
});

const withActiveLearners = (s: Store) =>
  s.data.students.forEach((l) =>
    Object.assign(l, { current_status: 'active', withdrawal_date: null }),
  );

const delegated = (s: Store, party: 'guardian' | 'principal', ids: string[]) =>
  resolvePayerObligationItems(
    reader(s),
    {
      tenantId: T,
      organizationIds: [ORG1],
      parties: [
        party === 'guardian'
          ? { party_type: 'guardian', party_id: GUARDIAN }
          : { party_type: 'principal', party_id: PAYER },
      ],
      invoiceIds: ids,
    },
    ON,
  );

describe('BP-AUDIT-WRITE-001 FR-004 audit fact committed atomically with the effect', () => {
  it('BP-AUDIT-WRITE-001 FR-004: every protected mutation commits exactly one audit fact with the effect and carries opaque identifiers only', async () => {
    const s = store();
    const rel = await establish(s, L_A, 'guardian', asGuardian, {
      proof_ref: 'proof:secret-evidence-77',
    });
    await service(s).transition(ctx(), rel.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: rel.version,
      evidence_ref: 'custody:private-case-42',
    } as never);
    expect(s.data.audit_logs.map((a) => a.action)).toEqual([
      'relationship.created',
      'relationship.disputed',
    ]);
    for (const fact of s.data.audit_logs) {
      expect(fact).toMatchObject({
        tenant_id: T,
        user_id: expect.any(String),
        resource_type: 'learner_relationship',
        resource_id: rel.id,
        school_id: ORG1,
        status: 'success',
      });
      expect(Object.keys(fact.changes as object).sort()).toEqual([
        'state',
        'version',
      ]);
    }
    const dump = JSON.stringify(s.data.audit_logs);
    expect(dump).not.toMatch(/secret-evidence|private-case|proof:|custody:/);
  });

  it('BP-AUDIT-WRITE-001 FR-004: a failed audit write leaves no effect, no version and no outbox row for establish or for a transition', async () => {
    const s = store();
    s.failAuditOn('relationship.created');
    await expect(establish(s, L_A, 'guardian', asGuardian)).rejects.toThrow(
      'audit write failed',
    );
    expect(s.data.learner_relationships).toHaveLength(0);
    expect(s.data.learner_relationship_versions).toHaveLength(0);
    expect(s.data.learner_relationship_outbox).toHaveLength(0);

    s.failAuditOn(null);
    const rel = await establish(s, L_A, 'guardian', asGuardian);
    s.failAuditOn('relationship.revoked');
    await expect(revoke(s, rel)).rejects.toThrow('audit write failed');
    expect(
      s.data.learner_relationships.find((r) => r.id === rel.id),
    ).toMatchObject({ state: 'active', version: 1 });
    expect(s.data.audit_logs.map((a) => a.action)).toEqual([
      'relationship.created',
    ]);
  });
});

describe('BP-CAND-0111 FR-012 a relationship change reaches every disclosure path', () => {
  it('BP-CAND-0111 FR-012: ending, disputing or expiring one purpose denies exactly that path at once and leaves every other path untouched', async () => {
    const s = store();
    const links: Record<string, { id: string; version: number }> = {};
    for (const purpose of [
      'guardian',
      'payer',
      'pickup',
      'emergency_contact',
    ]) {
      links[purpose] = await establish(s, L_A, purpose, asGuardian);
    }
    const paths = [
      ['guardian', 'learner_summary'],
      ['payer', 'delegated_obligations'],
      ['pickup', PICKUP_PATH_PROJECTION],
      ['emergency_contact', 'incident_contact_minimum'],
    ] as const;
    const allowed = async () =>
      Object.fromEntries(
        await Promise.all(
          paths.map(
            async ([purpose, projection]) =>
              [
                purpose,
                (await kept(s, USER, [L_A], projection)).length === 1,
              ] as const,
          ),
        ),
      );
    expect(await allowed()).toEqual({
      guardian: true,
      payer: true,
      pickup: true,
      emergency_contact: true,
    });
    await revoke(s, links.guardian);
    expect(await allowed()).toEqual({
      guardian: false,
      payer: true,
      pickup: true,
      emergency_contact: true,
    });
    await service(s).transition(ctx(), links.pickup.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: links.pickup.version,
    } as never);
    expect(await allowed()).toEqual({
      guardian: false,
      payer: true,
      pickup: false,
      emergency_contact: true,
    });
    // Every path also denies once its own interval ends (offline replay of a
    // stale grant is judged against the same live clock).
    const later = new Date(Date.now() + 365 * DAY);
    await service(s).transition(ctx(), links.payer.id, {
      intent_id: randomUUID(),
      transition: 'narrow',
      expected_version: links.payer.version,
      effective_to: new Date(Date.now() + DAY).toISOString(),
    } as never);
    expect(await kept(s, USER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'delegated_obligations', later)).toEqual(
      [],
    );
    expect(await kept(s, USER, [L_A], 'incident_contact_minimum')).toEqual([
      L_A,
    ]);
  });

  it('BP-CAND-0111 FR-012: the finance path denies the delegated item after the payer link ends and a forged item list cannot widen it', async () => {
    const s = store();
    withActiveLearners(s);
    s.data.invoices.push(invoice('inv-a', L_A), invoice('inv-b', L_B));
    const payer = await establish(s, L_A, 'payer', asPayer);
    const before = await delegated(s, 'principal', ['inv-a', 'inv-b']);
    expect(before?.items.map((i) => i.invoice_id)).toEqual(['inv-a']);
    await revoke(s, payer);
    const after = await delegated(s, 'principal', ['inv-a', 'inv-b']);
    expect(after?.items).toEqual([]);
    expect(after?.refusals).toEqual([
      { invoice_id: 'inv-a', reason: 'not_delegated' },
      { invoice_id: 'inv-b', reason: 'not_delegated' },
    ]);
  });
});

describe('BP-EMERGENCY-CONTACT-LINK-001 FR-017 purpose-bound emergency contact', () => {
  it('BP-EMERGENCY-CONTACT-LINK-001 FR-017: establish, narrow and revoke give only the minimum incident projection and each change is independent of pickup and payer', async () => {
    const s = store();
    const emergency = await establish(s, L_A, 'emergency_contact', asGuardian);
    await establish(s, L_A, 'pickup', asGuardian);
    await establish(s, L_A, 'payer', asGuardian);
    expect([...INCIDENT_CONTACT_MINIMUM_FIELDS]).toEqual([
      'learner_id',
      'relationship_id',
      'purpose',
    ]);
    expect(PURPOSE_PROJECTIONS.emergency_contact).toEqual([
      'incident_contact_minimum',
    ]);
    expect(await kept(s, USER, [L_A], 'incident_contact_minimum')).toEqual([
      L_A,
    ]);
    for (const other of ['learner_summary', 'sponsorship_proof'] as const) {
      expect(await kept(s, USER, [L_A], other)).toEqual([]);
    }

    const end = new Date(Date.now() + 2 * DAY);
    const narrowed = await service(s).transition(ctx(), emergency.id, {
      intent_id: randomUUID(),
      transition: 'narrow',
      expected_version: emergency.version,
      effective_to: end.toISOString(),
    } as never);
    expect(narrowed).toMatchObject({ state: 'narrowed', version: 2 });
    expect(
      await kept(
        s,
        USER,
        [L_A],
        'incident_contact_minimum',
        new Date(end.getTime() + 1),
      ),
    ).toEqual([]);

    await revoke(s, narrowed);
    expect(await kept(s, USER, [L_A], 'incident_contact_minimum')).toEqual([]);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'delegated_obligations')).toEqual([L_A]);
  });
});

describe('BP-GUARDIAN-LINK-001 FR-018 guardian relationship per learner', () => {
  it('BP-GUARDIAN-LINK-001 FR-018: establish, narrow and end one learner relationship gates that learner only and a dispute keeps the history', async () => {
    const s = store();
    const a = await establish(s, L_A, 'guardian', asGuardian);
    const b = await establish(s, L_B, 'guardian', asGuardian);
    expect(await kept(s, USER, [L_A, L_B, L_X], 'learner_summary')).toEqual([
      L_A,
      L_B,
    ]);
    const disputed = await service(s).transition(ctx(), b.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: b.version,
      evidence_ref: 'custody:case-9',
    } as never);
    expect(disputed).toMatchObject({ state: 'disputed' });
    expect(await kept(s, USER, [L_A, L_B], 'learner_summary')).toEqual([L_A]);
    await revoke(s, a);
    expect(await kept(s, USER, [L_A, L_B], 'learner_summary')).toEqual([]);
    expect(
      s.data.learner_relationship_versions
        .filter((v) => v.relationship_id === b.id)
        .map((v) => v.transition),
    ).toEqual(['establish', 'dispute']);
  });

  it('BP-GUARDIAN-LINK-001 FR-018: a payer who shares the guardian contact gains no guardian projection and a party of another tenant cannot be linked', async () => {
    const s = store();
    await establish(s, L_A, 'payer', asPayer);
    expect(await kept(s, PAYER, [L_A], 'learner_summary')).toEqual([]);
    s.data.guardians.push({
      id: 'g-foreign',
      tenant_id: T_OTHER,
      user_id: 'x',
    });
    await expect(
      establish(s, L_A, 'guardian', { type: 'guardian', id: 'g-foreign' }),
    ).rejects.toMatchObject({ code: ErrorCode.RELATIONSHIP_NOT_FOUND });
    expect(s.data.learner_relationships).toHaveLength(1);
  });
});

describe('BP-PAYER-LINK-001 FR-021 payer scope independent of guardian authority', () => {
  it('BP-PAYER-LINK-001 FR-021: the payer settles only delegated obligations and ending the link changes neither guardian authority nor settled history', async () => {
    const s = store();
    withActiveLearners(s);
    const guardian = await establish(s, L_A, 'guardian', asGuardian);
    const payer = await establish(s, L_A, 'payer', asPayer);
    s.data.invoices.push(
      invoice('inv-a', L_A, { amount_paid: '40.00', balance: '60.00' }),
      invoice('inv-b', L_B),
    );
    const view = await delegated(s, 'principal', ['inv-a', 'inv-b']);
    expect(view?.items.map((i) => i.invoice_id)).toEqual(['inv-a']);
    expect(view?.refusals).toEqual([
      { invoice_id: 'inv-b', reason: 'not_delegated' },
    ]);

    await revoke(s, payer);
    expect((await delegated(s, 'principal', ['inv-a']))?.items).toEqual([]);
    expect(
      s.data.learner_relationships.find((r) => r.id === guardian.id),
    ).toMatchObject({ state: 'active', version: 1 });
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
    // The settled amount on the invoice is history and stays as it was.
    expect(s.data.invoices[0]).toMatchObject({
      amount_paid: '40.00',
      balance: '60.00',
    });
  });
});

describe('BP-PICKUP-LINK-001 FR-022 pickup under its own authority', () => {
  it('BP-PICKUP-LINK-001 FR-022: guardian and payer roles never authorize pickup and a dispute, wrong learner, expired interval or revocation each deny it', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    await establish(s, L_A, 'payer', asGuardian);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);

    const pickup = await establish(s, L_A, 'pickup', asGuardian);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([L_A]);
    expect(await kept(s, USER, [L_B], PICKUP_PATH_PROJECTION)).toEqual([]);

    const end = new Date(Date.now() + DAY);
    const narrowed = await service(s).transition(ctx(), pickup.id, {
      intent_id: randomUUID(),
      transition: 'narrow',
      expected_version: pickup.version,
      effective_to: end.toISOString(),
    } as never);
    expect(
      await kept(
        s,
        USER,
        [L_A],
        PICKUP_PATH_PROJECTION,
        new Date(end.getTime() + 1),
      ),
    ).toEqual([]);

    const disputed = await service(s).transition(ctx(), narrowed.id, {
      intent_id: randomUUID(),
      transition: 'dispute',
      expected_version: narrowed.version,
    } as never);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    await revoke(s, disputed);
    expect(await kept(s, USER, [L_A], PICKUP_PATH_PROJECTION)).toEqual([]);
    // Financial and guardian access stayed as they were throughout.
    expect(await kept(s, USER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
  });
});

describe('BP-SPONSOR-LINK-001 FR-024 effective-dated sponsor purpose', () => {
  it('BP-SPONSOR-LINK-001 FR-024: a sponsorship proof exposes only proof fields and ending sponsorship leaves payer and guardian links intact', async () => {
    const s = store();
    const sponsor = await establish(s, L_A, 'sponsor', asPayer);
    await establish(s, L_A, 'payer', asPayer);
    await establish(s, L_A, 'guardian', asGuardian);
    const row = s.data.learner_relationships.find((r) => r.id === sponsor.id)!;
    const proof = projectSponsorshipProof(
      {
        ...(row as never),
        grades: [90],
        custody_restriction_ref: 'c',
      } as never,
      new Date(),
    );
    expect(Object.keys(proof ?? {}).sort()).toEqual(
      [...SPONSORSHIP_PROOF_FIELDS].sort(),
    );
    expect(JSON.stringify(proof)).not.toMatch(/grade|custody/);
    expect(await kept(s, PAYER, [L_A], 'learner_summary')).toEqual([]);

    const end = new Date(Date.now() + 3 * DAY);
    const narrowed = await service(s).transition(ctx(), sponsor.id, {
      intent_id: randomUUID(),
      transition: 'narrow',
      expected_version: sponsor.version,
      effective_to: end.toISOString(),
    } as never);
    expect(await kept(s, PAYER, [L_A], 'sponsorship_proof')).toEqual([L_A]);
    expect(
      await kept(
        s,
        PAYER,
        [L_A],
        'sponsorship_proof',
        new Date(end.getTime() + 1),
      ),
    ).toEqual([]);

    await revoke(s, narrowed);
    expect(await kept(s, PAYER, [L_A], 'sponsorship_proof')).toEqual([]);
    expect(await kept(s, PAYER, [L_A], 'delegated_obligations')).toEqual([L_A]);
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
    expect(
      s.data.learner_relationship_versions
        .filter((v) => v.relationship_id === sponsor.id)
        .map((v) => v.transition),
    ).toEqual(['establish', 'narrow', 'revoke']);
  });
});

describe('every purpose has its own projection (shared harness sanity)', () => {
  it('the closed purpose set maps to disjoint projections and the foreign-school scope stays narrow-only', async () => {
    const seen = new Set<string>();
    for (const purpose of RELATIONSHIP_PURPOSES) {
      for (const projection of PURPOSE_PROJECTIONS[purpose]) {
        expect(seen.has(projection)).toBe(false);
        seen.add(projection);
      }
    }
    const s = store();
    await establish(s, L_B, 'guardian', asGuardian);
    const narrowedScope = await narrowLearnersForPath(
      reader(s),
      T,
      [ORG1],
      USER,
      [L_B],
      'learner_summary',
      { env: ON },
    );
    expect(narrowedScope).toEqual([]);
    expect(ORG2).not.toBe(ORG1);
  });
});
