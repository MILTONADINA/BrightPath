import { Logger } from '@nestjs/common';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  BYSTANDER,
  publication,
  schoolWorld,
  sessionOf,
} from './admissions-named-publication.spec-helper';
import { dependent, NOT_CONFIGURED } from './admissions-dependent.spec-helper';
import { command } from './admissions-policy-publication.spec-helper';
import { PublicationKind } from './admissions-policy-publication-input.helper';

// FR-022..FR-024 (J118, J119, J120): a school-named approver publishes values
// another person authored; every other caller is refused; a dependent operation
// refuses until a version exists and then reads exactly that version.

const KINDS: PublicationKind[] = [
  'EVIDENCE_CRITERIA',
  'OFFER_TERMS',
  'EXPIRY',
  'CAPACITY',
];
const AUTHOR = OTHER;
const APPROVER = PERSON;

beforeEach(() => {
  jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

/** Both are named for the family: AUTHOR records, APPROVER publishes. */
async function ready(kind: PublicationKind) {
  const w = await schoolWorld();
  const grantId = await w.name(APPROVER, kind);
  const authorGrantId = await w.name(AUTHOR, kind);
  const author = await w.as(AUTHOR);
  await author.authorship.record({ ...command(kind), intent_id: 'authored-1' });
  return { w, grantId, authorGrantId, dto: publication(kind, grantId) };
}

const refusal = (code: string) => ({ response: { code } });

describe.each(KINDS)('%s school-named publication', (kind) => {
  it('refuses the dependent operation with a stable code while nothing is published', async () => {
    const w = await schoolWorld();
    await expect(dependent(kind, w)).rejects.toMatchObject({
      code: NOT_CONFIGURED[kind],
    });
  });

  it('publishes through the container for the named approver and the dependent operation reads it', async () => {
    const { w, dto } = await ready(kind);
    const approver = await w.as(APPROVER);
    const row = await approver.publisher.publish(
      { tenantId: TENANT, userId: APPROVER },
      dto,
    );
    expect(row).toMatchObject({
      version: 1,
      signed_by: APPROVER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const read = await dependent(kind, w);
    if (kind === 'EVIDENCE_CRITERIA')
      expect(w.tables.admission_evidence_requests[0]).toMatchObject({
        policy_version_id: row.id,
      });
    if (kind === 'OFFER_TERMS')
      expect(w.tables.admission_offers[0]).toMatchObject({
        policy_version_id: row.id,
      });
    if (kind === 'EXPIRY') expect(read).toMatchObject({ transitioned: false });
    if (kind === 'CAPACITY')
      expect(read).toMatchObject({ capacity_version_id: row.id });
  });

  it('refuses the author, even when the author is named too', async () => {
    const { w, dto, authorGrantId: own } = await ready(kind);
    const author = await w.as(AUTHOR);
    await expect(
      author.publisher.publish(
        { tenantId: TENANT, userId: AUTHOR },
        { ...dto, grant_id: own },
      ),
    ).rejects.toMatchObject(refusal('APPROVER_OWN_WORK'));
    expect(w.published()).toBe(0);
  });

  it('refuses a person who is not named, including the administrator', async () => {
    const { w, dto } = await ready(kind);
    for (const userId of [ADMIN, BYSTANDER]) {
      const caller = await w.as(userId);
      await expect(
        caller.publisher.publish({ tenantId: TENANT, userId }, dto),
      ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED'));
    }
    expect(w.published()).toBe(0);
  });

  it('refuses recording and publication only, with a stable code, when nobody is named', async () => {
    const w = await schoolWorld();
    const approver = await w.as(APPROVER);
    await expect(
      approver.publisher.publish(
        { tenantId: TENANT, userId: APPROVER },
        publication(kind, '40000000-0000-4000-8000-000000000009'),
      ),
    ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED_YET'));
    // An author needs the school's name too: no role label stands in.
    const author = await w.as(AUTHOR);
    await expect(
      author.authorship.record({ ...command(kind), intent_id: 'authored-2' }),
    ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED_YET'));
    expect(w.tables.admission_publication_authorships).toHaveLength(0);
    expect(w.published()).toBe(0);
  });

  it('refuses a person named for a different family', async () => {
    const other = KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length];
    const w = await schoolWorld();
    const grantId = await w.name(APPROVER, other);
    const approver = await w.as(APPROVER);
    await expect(
      approver.publisher.publish(
        { tenantId: TENANT, userId: APPROVER },
        publication(kind, grantId),
      ),
    ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED_YET'));
    expect(w.published()).toBe(0);
  });

  it('refuses a sibling school and another tenant', async () => {
    const { w, dto } = await ready(kind);
    const approver = await w.as(APPROVER);
    await expect(
      approver.publisher.publish(
        { tenantId: TENANT, userId: APPROVER },
        { ...dto, organization_id: w.sibling },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    // Even freshly re-authenticated in that other tenant.
    w.proofs.push({
      tenant_id: FOREIGN,
      user_id: APPROVER,
      session_id: sessionOf(APPROVER),
      authenticated_at: new Date(),
      method: 'password',
    });
    const foreign = await w.as(APPROVER, { tenant_id: FOREIGN });
    await expect(
      foreign.publisher.publish({ tenantId: FOREIGN, userId: APPROVER }, dto),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(w.published()).toBe(0);
  });

  it('refuses a command actor that is not the authenticated person, and an impersonated session', async () => {
    const { w, dto } = await ready(kind);
    const admin = await w.as(ADMIN);
    await expect(
      admin.publisher.publish({ tenantId: TENANT, userId: APPROVER }, dto),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    const impersonated = await w.as(APPROVER, { actorSub: ADMIN });
    await expect(
      impersonated.publisher.publish(
        { tenantId: TENANT, userId: APPROVER },
        dto,
      ),
    ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED'));
    expect(w.published()).toBe(0);
  });

  it('refuses values with no recorded author, or values changed after they were recorded', async () => {
    const w = await schoolWorld();
    const grantId = await w.name(APPROVER, kind);
    const approver = await w.as(APPROVER);
    const actorIds = { tenantId: TENANT, userId: APPROVER };
    await expect(
      approver.publisher.publish(actorIds, publication(kind, grantId)),
    ).rejects.toMatchObject(refusal('APPROVER_WORK_AUTHOR_UNKNOWN'));
    await w.name(AUTHOR, kind);
    const author = await w.as(AUTHOR);
    await author.authorship.record({
      ...command(kind),
      intent_id: 'authored-3',
    });
    const dto = publication(kind, grantId);
    const changed =
      dto.kind === 'CAPACITY'
        ? { ...dto, capacity: 2 }
        : { ...dto, deadline_policy_ref: 'deadline-changed' };
    await expect(
      approver.publisher.publish(actorIds, changed),
    ).rejects.toMatchObject(refusal('APPROVER_WORK_AUTHOR_UNKNOWN'));
    expect(w.published()).toBe(0);
    expect(w.tables.admission_outbox).toHaveLength(1);
  });
});

describe('authorship record (FR-023)', () => {
  const values = { ...command('EXPIRY'), intent_id: 'authored-record-1' };

  it('records the authenticated author once, replays the same intent and refuses changed values', async () => {
    const w = await schoolWorld();
    await w.name(AUTHOR, 'EXPIRY');
    await w.name(APPROVER, 'EXPIRY');
    const author = await w.as(AUTHOR);
    const first = await author.authorship.record(values);
    expect(first).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'EXPIRY',
      authored_by: AUTHOR,
      deadline_policy_ref: 'deadline-1',
    });
    await expect(author.authorship.record(values)).resolves.toEqual(first);
    await expect(
      author.authorship.record({ ...values, deadline_policy_ref: 'changed' }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    const other = await w.as(APPROVER);
    await expect(other.authorship.record(values)).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(w.tables.admission_publication_authorships).toHaveLength(1);
    expect(w.tables.admission_outbox).toHaveLength(1);
    expect(w.audit.logAwait).toHaveBeenCalledTimes(1);
  });

  const none = {
    deadline_policy_ref: null,
    terms_version: null,
    allowed_evidence_purposes: [],
    programme_id: null,
    period_id: null,
    capacity: null,
  };
  it.each([
    [
      'EVIDENCE_CRITERIA',
      {
        deadline_policy_ref: 'deadline-1',
        allowed_evidence_purposes: ['eligibility'],
      },
    ],
    [
      'OFFER_TERMS',
      { deadline_policy_ref: 'deadline-1', terms_version: 'terms-1' },
    ],
    ['EXPIRY', { deadline_policy_ref: 'deadline-1' }],
    [
      'CAPACITY',
      {
        programme_id: '50000000-0000-4000-8000-000000000001',
        period_id: '60000000-0000-4000-8000-000000000001',
        capacity: 3,
      },
    ],
  ] as const)(
    'keeps the values of a %s record in typed columns and no JSON document',
    async (kind, held) => {
      const w = await schoolWorld();
      await w.name(AUTHOR, kind);
      const author = await w.as(AUTHOR);
      const dto = { ...command(kind), intent_id: 'authored-typed-1' };
      const first = await author.authorship.record(dto);
      expect(first).toMatchObject({ ...none, ...held });
      expect(first).not.toHaveProperty('content');
      await expect(author.authorship.record(dto)).resolves.toEqual(first);
      expect(w.tables.admission_publication_authorships).toHaveLength(1);
    },
  );

  it('refuses a non-member, a sibling school, another tenant and an impersonated session', async () => {
    const w = await schoolWorld();
    const attempts = [
      w.as('30000000-0000-4000-8000-000000000099'),
      w.as(AUTHOR, { tenant_id: FOREIGN }),
      w.as(AUTHOR, { actorSub: ADMIN }),
      w.as(AUTHOR, { impersonationSessionId: 'session-1' }),
    ];
    for (const attempt of attempts) {
      const caller = await attempt;
      await expect(caller.authorship.record(values)).rejects.toMatchObject({
        code: ErrorCode.RESOURCE_NOT_FOUND,
      });
    }
    const author = await w.as(AUTHOR);
    await expect(
      author.authorship.record({ ...values, organization_id: w.sibling }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(w.tables.admission_publication_authorships).toHaveLength(0);
  });

  it.each(['student', 'parent', 'not_a_role'])(
    'refuses a member whose only role at the school is %s',
    async (role) => {
      const w = await schoolWorld();
      for (const row of w.approvers.db.user_roles.rows)
        if (row.user_id === AUTHOR) row.role = role;
      const member = await w.as(AUTHOR);
      await expect(
        member.authorship.record({
          ...command('EXPIRY'),
          intent_id: 'authored-1',
        }),
      ).rejects.toMatchObject(refusal('APPROVER_NOT_NAMED_YET'));
      expect(w.tables.admission_publication_authorships).toHaveLength(0);
    },
  );

  it('refuses incomplete values', async () => {
    const w = await schoolWorld();
    const author = await w.as(AUTHOR);
    await expect(
      author.authorship.record({ ...values, deadline_policy_ref: ' ' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });
});
