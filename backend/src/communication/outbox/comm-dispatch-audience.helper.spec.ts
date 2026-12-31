import { Logger } from '@nestjs/common';
import { fakePrisma } from '../audiences/comm-lifecycle-fake.spec-helper';
import { resolveDispatchAudience } from './comm-dispatch-audience.helper';
import type { DispatchContext } from './comm-dispatch-context.helper';

/**
 * features/feature-09 "Audience and quiet-hours policy lifecycles": the dispatch
 * reads only the published audience version in force.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '11111111-1111-4111-8111-222222222222';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '22222222-2222-4222-8222-333333333333';
const V1 = '33333333-3333-4333-8333-000000000001';
const V2 = '33333333-3333-4333-8333-000000000002';
const NOW = new Date('2026-12-22T10:00:00Z');

type Row = Record<string, unknown>;

/** Applies every predicate the backend sends; a dropped predicate shows. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const op = want as Row;
      if ('in' in op) return (op.in as unknown[]).includes(row[key]);
      if ('gt' in op) return (row[key] as Date) > (op.gt as Date);
      if ('lte' in op) return (row[key] as Date) <= (op.lte as Date);
    }
    return row[key] === want;
  });
}

function table(rows: Row[]) {
  return {
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      return rows.find((row) => matches(row, where)) ?? null;
    }),
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)),
    ),
  };
}

type Definition = DispatchContext['audience'];

function definition(over: Partial<Definition> = {}): Definition {
  return {
    id: V1,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    sender_principal_id: 'sender',
    conversation_id: 'conversation',
    purpose: 'guardian_messaging',
    locale: 'en',
    created_at: NOW,
    draft_id: 'draft',
    series_id: 'series',
    version: 1,
    published_by: 'publisher',
    publish_reason: 'Checked',
    publish_intent_id: 'intent',
    supersedes_audience_id: null,
    ...over,
  };
}

function client(audiences: Row[], relationshipPurpose = 'guardian_messaging') {
  return {
    comm_dispatch_audiences: table(audiences),
    comm_dispatch_audience_members: table(
      [V1, V2].map((audience_id) => ({
        audience_id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        recipient_relationship_id: 'link',
      })),
    ),
    comm_recipient_relationships: table([
      {
        id: 'link',
        tenant_id: TENANT,
        purpose: relationshipPurpose,
        state: 'established',
        effective_from: new Date('2026-01-01T00:00:00Z'),
        effective_to: null,
        person_ref: 'guardian',
        learner_ref: 'learner',
      },
    ]),
    students: table([
      {
        id: 'learner',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ]),
    guardians: table([
      { id: 'guardian', tenant_id: TENANT, user_id: 'u', sms_opt_in: true },
    ]),
    conversation_participants: table([
      {
        id: 'p',
        tenant_id: TENANT,
        conversation_id: 'conversation',
        user_id: 'u',
        left_at: null,
      },
    ]),
    comm_user_blocks: table([]),
    comm_preferences: table([]),
    audit_logs: table([]),
  };
}

async function resolve(tx: ReturnType<typeof client>, audience: Definition) {
  return resolveDispatchAudience(
    await fakePrisma(tx),
    TENANT,
    SCHOOL,
    audience,
    NOW,
  );
}

const REFUSED = 'This operation is not permitted.';

describe('AC4 the dispatch reads only the published audience version in force', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());
  afterEach(() => jest.restoreAllMocks());

  it('materialises the recipients of a published version nothing supersedes', async () => {
    const audience = definition();
    await expect(resolve(client([audience]), audience)).resolves.toMatchObject({
      recipients: [{ principalId: 'u', relationshipId: 'link' }],
    });
  });

  it('refuses an audience row that was never published', async () => {
    const audience = definition({ published_by: null });
    const tx = client([audience]);
    await expect(resolve(tx, audience)).rejects.toThrow(REFUSED);
    expect(tx.comm_dispatch_audience_members.findMany).not.toHaveBeenCalled();
  });

  it('refuses a superseded version and serves its successor', async () => {
    const first = definition();
    const second = definition({ id: V2, supersedes_audience_id: V1 });
    await expect(resolve(client([first, second]), first)).rejects.toThrow(
      REFUSED,
    );
    await expect(
      resolve(client([first, second]), second),
    ).resolves.toMatchObject({ excluded: 0 });
  });

  it.each([
    ['another tenant', { tenant_id: OTHER_TENANT }],
    ['another school', { organization_id: OTHER_SCHOOL }],
  ])('a successor filed under %s does not supersede', async (_label, scope) => {
    const first = definition();
    const foreign = definition({
      id: V2,
      supersedes_audience_id: V1,
      ...scope,
    });
    await expect(
      resolve(client([first, foreign]), first),
    ).resolves.toMatchObject({ excluded: 0 });
  });

  it('gives an audience of one purpose no recipient from a relationship of another', async () => {
    const audience = definition({ purpose: 'payer_notices' });
    await expect(resolve(client([audience]), audience)).resolves.toMatchObject({
      recipients: [],
      excluded: 1,
    });
  });
});
