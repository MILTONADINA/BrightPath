import { canonicalCommand } from './policy-command.helper';
import { policyValues, POLICY_FAMILIES } from './policy-values.helper';
import { policyTransitionPayload } from './policy-lifecycle.helper';
import {
  command,
  context,
  ids,
  row,
  setup,
  values,
} from './policy-test.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));
jest.mock('../../auth/role-grants/school-capability-holding.helper', () => ({
  holdsCapability: jest.fn().mockResolvedValue(true),
}));
jest.mock('../university-research-named-approver.helper', () => ({
  requireResearchApprover: jest.fn().mockResolvedValue('nomination'),
}));

beforeEach(() => jest.useFakeTimers().setSystemTime(new Date('2030-01-01')));
afterEach(() => jest.useRealTimers());

it.each(POLICY_FAMILIES)(
  '%s accepts only explicitly supplied policy values',
  (family) => {
    expect(policyValues(family, values[family])).toEqual({
      family,
      ...values[family],
    });
    for (const input of [null, [], {}, 'not-a-policy'])
      expect(() => policyValues(family, input)).toThrow();
  },
);

it('refuses empty, duplicated, unknown or invalid values instead of inventing policy defaults', () => {
  for (const labels of [
    [],
    ['same', 'same'],
    [''],
    [3],
    Array.from({ length: 101 }, () => 'x'),
  ])
    expect(() => policyValues('decision_vocabularies', { labels })).toThrow();
  for (const external_examiner_required of [null, 'false'])
    expect(() =>
      policyValues('examiner_rules', {
        external_examiner_required,
        viva_required: true,
      }),
    ).toThrow();
  for (const capacity of [-1, 1.5, 2147483648, null])
    expect(() =>
      policyValues('supervision_rules', {
        ...values.supervision_rules,
        capacity,
      }),
    ).toThrow();
  for (const input of [
    { ...values.capstone_rules, classification: 'unknown' },
    { ...values.capstone_rules, required_authorities: ['unknown'] },
    { ...values.capstone_rules, examiner_requirement: 'unknown' },
    { ...values.capstone_rules, duration_days: 0 },
  ])
    expect(() => policyValues('capstone_rules', input)).toThrow();
  expect(() =>
    policyValues('decision_vocabularies', { labels: ['x'.repeat(4001)] }),
  ).toThrow();
  expect(
    policyValues('capstone_rules', {
      ...values.capstone_rules,
      required_authorities: [],
    }),
  ).toMatchObject({ required_authorities: [] });
  expect(
    policyValues('capstone_rules', {
      classification: 'non_capstone',
      rationale: 'institution decision',
    }),
  ).toMatchObject({ classification: 'non_capstone' });
  expect(() =>
    Reflect.apply(policyValues, undefined, ['unknown', {}]),
  ).toThrow();
});

it('rejects malformed commands before any database call', () => {
  const c = command();
  const invalid = [
    { ...c, organizationId: '' },
    { ...c, programmeId: '' },
    { ...c, intentId: '' },
    { ...c, expectedHeadId: '' },
    { ...c, draftId: '' },
    { ...c, validFrom: new Date('invalid') },
    { ...c, validTo: new Date('invalid') },
    { ...c, validTo: c.validFrom },
    { ...c, evidence: [] },
    { ...c, evidence: [{ reference: '', provenance: 'committee' }] },
    { ...c, evidence: [{ reference: 'minutes', provenance: '' }] },
    { ...c, reason: '' },
    { ...c, draftId: ids.draft },
    { ...c, transition: 'publish' as const, draftId: null },
  ];
  for (const input of invalid) expect(() => canonicalCommand(input)).toThrow();
  for (const input of [
    { ...c, family: 'unknown' },
    { ...c, transition: 'unknown' },
    { ...c, validFrom: 'invalid' },
    { ...c, validTo: 'invalid' },
    { ...c, evidence: null },
  ])
    expect(() => Reflect.apply(canonicalCommand, undefined, [input])).toThrow();
  expect(canonicalCommand({ ...c, validTo: null })).toMatchObject({
    validTo: null,
  });
});

it('rejects stale draft lineage and effective time regression even with a matching publication head', () => {
  const head = row('decision_vocabularies', {
    id: ids.published,
    transition: 'publish',
  });
  const input = {
    ...command(),
    transition: 'publish' as const,
    draftId: ids.draft,
    expectedHeadId: ids.published,
  };
  expect(() =>
    policyTransitionPayload(ids.approver, input, head, row()),
  ).toThrow('An exact current draft is required');
  // A withdrawal never applies before the publication it ends.
  expect(() =>
    policyTransitionPayload(
      ids.approver,
      {
        ...input,
        transition: 'withdraw',
        draftId: null,
        validFrom: new Date('2030-01-01'),
      },
      head,
      null,
    ),
  ).toThrow('A new decision cannot apply retroactively');
  const draft = row('decision_vocabularies', {
    previous_id: ids.published,
    valid_to: null,
  });
  expect(
    policyTransitionPayload(
      ids.approver,
      { ...input, validTo: null },
      head,
      draft,
    ),
  ).toEqual({ family: 'decision_vocabularies', labels: ['institution-label'] });
  expect(() =>
    policyTransitionPayload(
      ids.approver,
      { ...input, transition: 'withdraw', draftId: null },
      { ...head, transition: 'withdraw' },
      null,
    ),
  ).toThrow();
});

it('appends against existing numeric versions and retains an explicit non-capstone decision without a fabricated rule', async () => {
  for (const family of [
    'examiner_rules',
    'supervision_rules',
    'capstone_rules',
  ] as const) {
    const { service, events, tx } = await setup();
    tx[family].findFirst.mockResolvedValue({ version: 7 });
    const input = {
      ...command(family),
      transition: 'publish' as const,
      draftId: ids.draft,
    };
    events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family))
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(family));
    events.create.mockResolvedValue(
      row(family, { id: ids.published, transition: 'publish' }),
    );
    await service.transition(context, input);
    expect(tx[family].create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 8 }),
    });
  }
  const { service, events, tx } = await setup();
  const input = {
    ...command('capstone_rules'),
    transition: 'publish' as const,
    draftId: ids.draft,
  };
  const draft = row('capstone_rules', {
    classification: 'non_capstone',
    rationale: 'institution classification',
  });
  events.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(draft)
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(draft);
  events.create.mockResolvedValue(
    row('capstone_rules', {
      id: ids.published,
      transition: 'publish',
      classification: draft.classification,
      rationale: draft.rationale,
    }),
  );
  expect(await service.transition(context, input)).toMatchObject({
    classification: 'non_capstone',
  });
  expect(tx.capstone_rules.create).not.toHaveBeenCalled();
});
