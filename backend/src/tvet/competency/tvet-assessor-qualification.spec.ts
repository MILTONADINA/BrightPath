import { loadTvetAssessorContext } from './tvet-competency-attempts.helper';
import { assertTvetAssessorAuthorized } from './tvet-competency-assessor';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import {
  approveAll,
  ASSESSOR_USER,
  AT,
  DRAFTER,
  grant,
  HOME,
  R,
  startRecordsDatabase,
  uuid,
  withdrawal,
} from './tvet-governed-records.spec-helper';
import {
  refusingProducerApprovers,
  type NamedProducerApprovers,
} from './tvet-producer-governance.helper';
import { reviewProducerRequest } from './tvet-producer-submission.helper';

jest.setTimeout(120000);

describe('J161 governed assessor qualifications (feature 91 FR-022, FR-023)', () => {
  const db = startRecordsDatabase();
  afterAll(() => db.close());
  beforeEach(() => db.reset());

  const rule = parseTvetCompetencyRule(
    R.ruleVersion,
    1,
    JSON.parse(JSON.stringify(tvetRuleFixture())),
  );
  const qualified = async (at = AT, unitKey = 'unit-1') => {
    const context = await loadTvetAssessorContext(
      db.prisma,
      HOME,
      R.staff,
      unitKey,
      at,
    );
    try {
      assertTvetAssessorAuthorized(rule, context, { unitKey, now: at });
      return true;
    } catch {
      return false;
    }
  };
  const grants = () =>
    db.rows('SELECT * FROM public.competency_assessor_qualifications');
  const review = (
    submissionId: string,
    ctx = HOME,
    approvers: NamedProducerApprovers = approveAll,
    reviewId = uuid(80),
  ) =>
    reviewProducerRequest(
      db.store,
      ctx,
      {
        intentId: reviewId,
        submissionId,
        decision: 'approve',
        reason: 'Checked',
        evidenceRef: 'review-evidence',
      },
      approvers,
    );

  it('AC2: a draft has no effect; publication appends exactly the requested values with the reviewer as grantor', async () => {
    await db.submit(
      grant(uuid(50), '2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z'),
    );
    expect(await grants()).toEqual([]);
    expect(await qualified()).toBe(false);

    await review(uuid(50));

    const [row, ...more] = await grants();
    expect(more).toEqual([]);
    expect(row).toMatchObject({
      id: uuid(50),
      tenant_id: HOME.tenantId,
      organization_id: HOME.organizationId,
      staff_id: R.staff,
      rule_version_id: R.ruleVersion,
      unit_key: 'unit-1',
      external: false,
      granted_by: HOME.actorId,
    });
    expect(new Date(row.valid_until as string).toISOString()).toBe(
      '2027-01-01T00:00:00.000Z',
    );
    expect(await qualified()).toBe(true);
    await review(uuid(50));
    expect(await grants()).toHaveLength(1);
  });

  it('AC2: the default port refuses publication with the invite-and-name code', async () => {
    await db.submit(grant());
    await expect(
      review(uuid(50), HOME, refusingProducerApprovers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    expect(await grants()).toEqual([]);
  });

  it('AC2: a one-person school drafts, and is refused on the publish step only, with the invite code', async () => {
    await db.submit(grant());
    await expect(
      review(uuid(50), db.as(DRAFTER), refusingProducerApprovers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
  });

  it('AC2: a named drafter still cannot publish their own request', async () => {
    await db.submit(grant());
    await expect(review(uuid(50), db.as(DRAFTER))).rejects.toMatchObject({
      response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
    });
    expect(await grants()).toEqual([]);
  });

  it('AC2: the assessor concerned can neither draft nor publish their own qualification', async () => {
    const own = grant();
    own.input.authorId = ASSESSOR_USER;
    await expect(db.submit(own)).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SUBJECT_REFUSED' },
    });
    await db.submit(grant());
    await expect(review(uuid(50), db.as(ASSESSOR_USER))).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SUBJECT_REFUSED' },
    });
    expect(await grants()).toEqual([]);
  });

  it('AC2: no target and no value is invented', async () => {
    const bare = grant();
    Object.assign(bare.input, { ruleVersionId: null, unitKey: null });
    await expect(db.submit(bare)).rejects.toMatchObject({
      response: { code: 'PRODUCER.SUBMISSION.INVALID' },
    });
    const unflagged = grant();
    Object.assign(unflagged.input, { external: undefined });
    await expect(db.submit(unflagged)).rejects.toMatchObject({
      response: { code: 'PRODUCER.SUBMISSION.INVALID' },
    });
    await db.publish(grant(), uuid(80));
    expect((await grants())[0].valid_until).toBeNull();
  });

  it('AC2: a withdrawal has no end, an unknown action is refused, and a unit-only grant stays unit-only', async () => {
    const ending = withdrawal();
    ending.input.effectiveUntil = new Date('2027-01-01T00:00:00Z');
    const unknown = grant();
    Object.assign(unknown.input, { action: 'revoke' });
    for (const bad of [ending, unknown])
      await expect(db.submit(bad)).rejects.toMatchObject({
        response: { code: 'PRODUCER.SUBMISSION.INVALID' },
      });
    const unitOnly = grant();
    Object.assign(unitOnly.input, { ruleVersionId: null });
    await db.publish(unitOnly, uuid(80));
    expect((await grants())[0].rule_version_id).toBeNull();
    expect(await qualified()).toBe(true);
    expect(await qualified(AT, 'unit-2')).toBe(false);
  });

  it('AC3: a rejected request and a future window never qualify; the newest grant has no precedence', async () => {
    await db.submit(grant());
    await reviewProducerRequest(
      db.store,
      HOME,
      {
        intentId: uuid(80),
        submissionId: uuid(50),
        decision: 'reject',
        reason: 'No certificate',
        evidenceRef: 'review-evidence',
      },
      approveAll,
    );
    expect(await qualified()).toBe(false);
    await db.publish(grant(uuid(51), '2026-07-01T00:00:00Z'), uuid(81));
    expect(await qualified()).toBe(false);
    await db.publish(grant(uuid(52), '2026-01-01T00:00:00Z'), uuid(82));
    expect(await qualified()).toBe(true);
  });

  it('AC3: a withdrawal applies from its own instant, and the grant row is not changed', async () => {
    await db.publish(grant(), uuid(80));
    const before = await grants();
    await db.publish(
      withdrawal(uuid(50), uuid(60), '2026-05-01T00:00:00Z'),
      uuid(81),
    );
    expect(await qualified(new Date('2026-04-01T00:00:00Z'))).toBe(true);
    expect(await qualified(AT)).toBe(false);
    expect(await grants()).toEqual(before);
    await expect(
      db.publish(withdrawal(uuid(50), uuid(61)), uuid(82)),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
  });

  it('AC3: the assessor concerned cannot draft or publish a withdrawal', async () => {
    await db.publish(grant(), uuid(80));
    const own = withdrawal();
    own.input.authorId = ASSESSOR_USER;
    await expect(db.submit(own)).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SUBJECT_REFUSED' },
    });
  });

  it('AC3: a grant recorded before this lifecycle keeps its meaning', async () => {
    await db.insert('competency_assessor_qualifications', {
      ...db.at(HOME),
      staff_id: R.staff,
      unit_key: 'unit-1',
      valid_from: '2025-01-01T00:00:00Z',
    });
    expect(await qualified()).toBe(true);
  });

  it.each([
    ['another tenant', { tenant_id: uuid(91) }],
    ['another school', { organization_id: uuid(92) }],
  ])(
    'AC4: staff, rule version, grant and withdrawal of %s are not used',
    async (_label, foreign) => {
      const move = (name: string) =>
        db.send(
          `UPDATE public.${name} SET ${Object.keys(foreign)[0]}='${Object.values(foreign)[0]}' WHERE true`,
        );
      await db.publish(grant(), uuid(80));
      // a foreign withdrawal of the home grant does not end it
      await db.insert('competency_assessor_qualification_withdrawals', {
        ...db.at(HOME),
        ...foreign,
        qualification_id: uuid(50),
        effective_from: '2026-02-01T00:00:00Z',
      });
      expect(await qualified()).toBe(true);
      await db.publish(withdrawal(uuid(50), uuid(61)), uuid(81));
      // a foreign grant does not qualify and cannot be withdrawn from here
      await db.send(
        'DELETE FROM public.competency_assessor_qualification_withdrawals',
      );
      await move('competency_assessor_qualifications');
      expect(await qualified()).toBe(false);
      await expect(
        db.submit(withdrawal(uuid(50), uuid(62))),
      ).rejects.toMatchObject({
        response: { code: 'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED' },
      });
      // a foreign rule version and foreign staff cannot be granted
      await db.submit(grant(uuid(53)));
      await move('competency_rule_versions');
      await expect(
        review(uuid(53), HOME, approveAll, uuid(83)),
      ).rejects.toMatchObject({
        response: { code: 'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED' },
      });
      await move('staff');
      await expect(db.submit(grant(uuid(54)))).rejects.toMatchObject({
        response: { code: 'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED' },
      });
    },
  );

  it('AC2: the assessor concerned cannot reject a request, and a route of the other family cannot decide it', async () => {
    await db.submit(grant());
    const decide = (actorId: string, family?: 'placement_records') =>
      reviewProducerRequest(
        db.store,
        db.as(actorId),
        {
          intentId: uuid(80),
          submissionId: uuid(50),
          decision: 'reject',
          reason: 'No',
          evidenceRef: 'review-evidence',
        },
        approveAll,
        family,
      );
    await expect(decide(ASSESSOR_USER)).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SUBJECT_REFUSED' },
    });
    await expect(decide(HOME.actorId, 'placement_records')).rejects.toThrow(
      'Not found',
    );
  });

  it('AC2: a rule version that is not approved cannot be named by a grant', async () => {
    await db.send(
      'UPDATE public.competency_rule_versions SET approved_at=NULL WHERE true',
    );
    await expect(db.publish(grant(), uuid(80))).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED' },
    });
    expect(await grants()).toEqual([]);
  });

  it('AC4: the grant of one staff member does not qualify another', async () => {
    await db.publish(grant(), uuid(80));
    await db.send(
      `UPDATE public.competency_assessor_qualifications SET staff_id='${uuid(98)}' WHERE true`,
    );
    expect(await qualified()).toBe(false);
  });

  it('AC4: a soft-deleted staff member cannot be granted', async () => {
    await db.send('UPDATE public.staff SET deleted_at=now() WHERE true');
    await expect(db.submit(grant())).rejects.toMatchObject({
      response: { code: 'COMPETENCY.QUALIFICATION.SOURCE_REQUIRED' },
    });
  });
});
