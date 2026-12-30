/**
 * FR-011 (BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001): a current authorized
 * author composes exact versioned content for one purpose; NestJS derives each
 * recipient from scope, relationship and consent; a client recipient list is
 * refused; compose and dispatch are distinct capabilities and authority is
 * rechecked before provider effect. Not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationCommunicationCompositionsService } from './organization-communication-compositions.service';
import {
  LEAF_A,
  LEAF_B,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const AUTHOR = '30000000-0000-4000-8000-000000000001';
const DISPATCHER = '30000000-0000-4000-8000-000000000002';
const S1 = '30000000-0000-4000-8000-000000000011';
const S2 = '30000000-0000-4000-8000-000000000022';
const R1 = '30000000-0000-4000-8000-000000000031';
const R2 = '30000000-0000-4000-8000-000000000032';
const R_OTHER = '30000000-0000-4000-8000-000000000033';
const author = { tenantId: TENANT, userId: AUTHOR, secondFactorVerified: true };
const dispatcher = {
  tenantId: TENANT,
  userId: DISPATCHER,
  secondFactorVerified: true,
};

function consent(
  prisma: any,
  id: string,
  organization_id: string,
  subject_id: string,
  recipient: string | null,
  granted = true,
) {
  prisma.institution_message_consents.rows.push({
    id,
    tenant_id: TENANT,
    organization_id,
    subject_id,
    purpose_id: 'term-news',
    channel: 'sms',
    consent_granted: granted,
    purpose_enabled: true,
    channel_enabled: true,
    current_recipient_id: recipient,
    updated_at: new Date('2026-01-01'),
  });
}

function setup() {
  const prisma = createAuthorityPrisma();
  const sandbox = {
    send: jest.fn((id: string) => ({ receiptRef: `sandbox:${id}` })),
  };
  grantRole(prisma, AUTHOR, LEAF_A, 'teacher');
  grantRole(prisma, DISPATCHER, LEAF_A, 'admin');
  assignment(prisma, {
    organization_id: LEAF_A,
    staff_user_id: AUTHOR,
    operation_id: OPS.COMMUNICATION_COMPOSE,
    effective_from: new Date('2026-01-01'),
  });
  assignment(prisma, {
    organization_id: LEAF_A,
    staff_user_id: DISPATCHER,
    operation_id: OPS.COMMUNICATION_DISPATCH,
    effective_from: new Date('2026-01-01'),
  });
  consent(prisma, 'c1', LEAF_A, S1, R1);
  consent(prisma, 'c2', LEAF_A, S2, R2);
  consent(
    prisma,
    'c3',
    LEAF_A,
    '30000000-0000-4000-8000-000000000023',
    R_OTHER,
    false,
  );
  consent(
    prisma,
    'c4',
    LEAF_B,
    '30000000-0000-4000-8000-000000000024',
    R_OTHER,
  );
  return {
    prisma,
    sandbox,
    service: new OrganizationCommunicationCompositionsService(
      prisma,
      sandbox as any,
    ),
  };
}

const compose = (extra: Record<string, unknown> = {}) => ({
  organization_id: LEAF_A,
  intent_id: '30000000-0000-4000-8000-0000000000aa',
  purpose_id: 'term-news',
  channel: 'sms',
  content_version: 1,
  body: 'School reopens on Monday',
  ...extra,
});
const dispatch = (intent = '30000000-0000-4000-8000-0000000000bb') => ({
  organization_id: LEAF_A,
  intent_id: intent,
  limit: 100,
});

describe('FR-011 communication composition and dispatch', () => {
  let restore: (() => void) | undefined;
  beforeEach(() => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
      [OPS.COMMUNICATION_DISPATCH]: ['admin'],
    });
  });
  afterEach(() => restore?.());

  it('refuses a client-supplied recipient list with 400 RECIPIENTS_NOT_ACCEPTED before any read', async () => {
    const { prisma, service } = setup();
    for (const extra of [
      { recipient_ids: [R_OTHER] },
      { recipients: [] },
      { audience: { all: true } },
    ]) {
      expect(
        await statusOf(service.compose(author, compose(extra) as any)),
      ).toEqual({ status: 400, code: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED' });
    }
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('derives the audience server-side from current leaf consent only', async () => {
    const { prisma, service } = setup();
    const row = await service.compose(author, compose());
    expect(row.audience_count).toBe(2);
    const audience = prisma.communication_audience_snapshots.rows
      .map((r: any) => r.recipient_id)
      .sort();
    expect(audience).toEqual([R1, R2]);
    expect(prisma.audit_logs.rows.map((r: any) => r.action)).toEqual([
      'communication.composed',
    ]);
  });

  it('denies an author without a current assignment and a dispatcher holding only compose', async () => {
    const { prisma, service } = setup();
    prisma.staff_leaf_assignments.rows[0].revoked_at = new Date();
    expect((await statusOf(service.compose(author, compose()))).status).toBe(
      403,
    );
    prisma.staff_leaf_assignments.rows[0].revoked_at = null;
    const row = await service.compose(author, compose());
    expect(
      (await statusOf(service.dispatch(author, row.id, dispatch()))).status,
    ).toBe(403);
  });

  it('rechecks each consent at dispatch: a withdrawn consent or changed recipient is never sent', async () => {
    const { prisma, sandbox, service } = setup();
    const row = await service.compose(author, compose());
    prisma.institution_message_consents.rows.find(
      (c: any) => c.id === 'c1',
    ).consent_granted = false;
    prisma.institution_message_consents.rows.find(
      (c: any) => c.id === 'c2',
    ).current_recipient_id = R_OTHER;
    const summary = await service.dispatch(dispatcher, row.id, dispatch());
    expect(summary).toMatchObject({
      attempted: 2,
      sent_sandbox: 0,
      denied: 2,
      remaining: 0,
    });
    expect(sandbox.send).not.toHaveBeenCalled();
    const reasons = prisma.communication_audience_snapshots.rows
      .map((r: any) => r.denial_reason)
      .sort();
    expect(reasons).toEqual(['consent_withdrawn', 'recipient_changed']);
  });

  it('rechecks the author before provider effect: a later revocation stops dispatch', async () => {
    const { prisma, sandbox, service } = setup();
    const row = await service.compose(author, compose());
    prisma.staff_leaf_assignments.rows[0].revoked_at = new Date();
    expect(
      (await statusOf(service.dispatch(dispatcher, row.id, dispatch()))).status,
    ).toBe(403);
    expect(sandbox.send).not.toHaveBeenCalled();
  });

  it('sends each eligible recipient once through the sandbox and replays by intent', async () => {
    const { sandbox, service } = setup();
    const row = await service.compose(author, compose());
    const first = await service.dispatch(dispatcher, row.id, dispatch());
    expect(first).toMatchObject({
      attempted: 2,
      sent_sandbox: 2,
      denied: 0,
      remaining: 0,
    });
    expect(await service.dispatch(dispatcher, row.id, dispatch())).toEqual(
      first,
    );
    expect(sandbox.send).toHaveBeenCalledTimes(2);
  });

  it('refuses to dispatch content that no longer matches its digest (409)', async () => {
    const { prisma, service } = setup();
    const row = await service.compose(author, compose());
    prisma.communication_compositions.rows[0].body = 'Altered';
    expect(
      await statusOf(service.dispatch(dispatcher, row.id, dispatch())),
    ).toEqual({
      status: 409,
      code: 'COMMUNICATION.COMPOSITION.CONTENT_ALTERED',
    });
  });

  it('answers 404 for a composition of another leaf', async () => {
    const { prisma, service } = setup();
    const row = await service.compose(author, compose());
    grantRole(prisma, DISPATCHER, LEAF_B, 'admin');
    assignment(prisma, {
      organization_id: LEAF_B,
      staff_user_id: DISPATCHER,
      operation_id: OPS.COMMUNICATION_DISPATCH,
      effective_from: new Date('2026-01-01'),
    });
    expect(
      (
        await statusOf(
          service.dispatch(dispatcher, row.id, {
            ...dispatch(),
            organization_id: LEAF_B,
          }),
        )
      ).status,
    ).toBe(404);
  });
});
