/**
 * Feature 62 D3 anchors (features/feature-62-institution-model.md, Test
 * Coverage Map): BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001.
 *
 * Exercises the server-side audience derivation and the dispatch-time
 * rechecks of OrganizationCommunicationCompositionsService (helper:
 * organization-communication-audience.helper.ts) and, for the queued
 * thank-you case, InstitutionModelMessagingService. Grants stay empty in
 * production (OWNER-GRANT-001); the test seam widens them inside jest only.
 * Written per the owner order of 2026-11-10; not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import * as IM from '../institution-model/institution-model.spec-fixture';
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

const AUTHOR = '90000000-0000-4000-8000-000000000001';
const DISPATCHER = '90000000-0000-4000-8000-000000000002';
const S1 = '90000000-0000-4000-8000-000000000011';
const S2 = '90000000-0000-4000-8000-000000000012';
const S3 = '90000000-0000-4000-8000-000000000013';
const S4 = '90000000-0000-4000-8000-000000000014';
const R1 = '90000000-0000-4000-8000-000000000021';
const R2 = '90000000-0000-4000-8000-000000000022';
const R_OTHER = '90000000-0000-4000-8000-000000000023';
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
  recipient: string,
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
  consent(prisma, 'c3', LEAF_A, S3, R_OTHER, false);
  consent(prisma, 'c4', LEAF_B, S4, R_OTHER);
  return {
    prisma,
    sandbox,
    service: new OrganizationCommunicationCompositionsService(
      prisma,
      sandbox as any,
    ),
  };
}

const compose = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: '90000000-0000-4000-8000-0000000000aa',
    purpose_id: 'term-news',
    channel: 'sms',
    content_version: 1,
    body: 'School reopens on Monday',
    ...extra,
  }) as any;
const dispatch = (intent = '90000000-0000-4000-8000-0000000000bb') => ({
  organization_id: LEAF_A,
  intent_id: intent,
  limit: 100,
});

// Top-level cases so each jest full name equals its anchor title exactly.
let restore: (() => void) | undefined;
beforeEach(() => {
  restore = overrideInstitutionAuthorityForTest({
    [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
    [OPS.COMMUNICATION_DISPATCH]: ['admin'],
  });
});
afterEach(() => restore?.());

it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-AC-001: The server derives the audience and rechecks authority before dispatch', async () => {
  const { prisma, sandbox, service } = setup();

  // A client recipient list is refused before any read.
  for (const extra of [
    { recipient_ids: [R_OTHER] },
    { recipients: [] },
    { audience: { all: true } },
  ]) {
    expect(await statusOf(service.compose(author, compose(extra)))).toEqual({
      status: 400,
      code: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED',
    });
  }
  expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  expect(prisma.communication_compositions.rows).toHaveLength(0);

  // The audience comes from current consent on this leaf only.
  const row = await service.compose(author, compose());
  expect(row.audience_count).toBe(2);
  const audience = prisma.communication_audience_snapshots.rows
    .map((r: any) => r.recipient_id)
    .sort();
  expect(audience).toEqual([R1, R2].sort());
  const consentReads =
    prisma.institution_message_consents.findMany.mock.calls.map(
      (call: any[]) => call[0].where,
    );
  for (const where of consentReads) {
    expect(where).toMatchObject({ tenant_id: TENANT, organization_id: LEAF_A });
  }

  // Compose and dispatch are distinct capabilities.
  expect(
    (await statusOf(service.dispatch(author, row.id, dispatch()))).status,
  ).toBe(403);

  // Authority is rechecked before provider effect: the author's assignment
  // was revoked after composing, so nothing is sent.
  prisma.staff_leaf_assignments.rows[0].revoked_at = new Date();
  expect(
    (await statusOf(service.dispatch(dispatcher, row.id, dispatch()))).status,
  ).toBe(403);
  expect(sandbox.send).not.toHaveBeenCalled();

  // With authority current again, each eligible recipient is sent once.
  prisma.staff_leaf_assignments.rows[0].revoked_at = null;
  const sent = await service.dispatch(
    dispatcher,
    row.id,
    dispatch('90000000-0000-4000-8000-0000000000cc'),
  );
  expect(sent).toMatchObject({ attempted: 2, sent_sandbox: 2, denied: 0 });
  expect(sandbox.send).toHaveBeenCalledTimes(2);
});

it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you', async () => {
  // Composition path: consent is rechecked per recipient at dispatch.
  const { prisma, sandbox, service } = setup();
  const row = await service.compose(author, compose());
  prisma.institution_message_consents.rows.find(
    (c: any) => c.id === 'c1',
  ).consent_granted = false;
  prisma.institution_message_consents.rows.find(
    (c: any) => c.id === 'c2',
  ).current_recipient_id = R_OTHER;
  const summary = await service.dispatch(dispatcher, row.id, dispatch());
  expect(summary).toMatchObject({ attempted: 2, sent_sandbox: 0, denied: 2 });
  expect(sandbox.send).not.toHaveBeenCalled();
  const reasons = prisma.communication_audience_snapshots.rows
    .map((r: any) => r.denial_reason)
    .sort();
  expect(reasons).toEqual(['consent_withdrawn', 'recipient_changed']);

  // Queued thank-you path (FR-012): withdrawn consent and a changed
  // recipient each deny the queued message and record the refusal.
  const consentOn = {
    organization_id: IM.SCHOOL,
    subject_id: IM.SUBJECT,
    purpose_id: 'thank-you',
    channel: 'sms',
    consent_granted: true,
    purpose_enabled: true,
    channel_enabled: true,
    current_recipient_id: IM.RECIPIENT,
  };
  const queue = (intent: string) => ({
    organization_id: IM.SCHOOL,
    intent_id: intent,
    subject_id: IM.SUBJECT,
    recipient_id: IM.RECIPIENT,
    purpose_id: 'thank-you',
    channel: 'sms',
    body_fields: [],
    necessity_approved: false,
    delivery_mode: 'provider' as const,
    claims_provider_confirmation: false,
  });

  const withdrawn = IM.buildInstitutionModel();
  await withdrawn.consent.setConsent(IM.schoolCtx, consentOn);
  const q1 = await withdrawn.messaging.queue(
    IM.schoolCtx,
    queue('90000000-0000-4000-8000-0000000000d1') as never,
  );
  await withdrawn.consent.setConsent(IM.schoolCtx, {
    ...consentOn,
    consent_granted: false,
  });
  await expect(
    withdrawn.messaging.dispatch(IM.schoolCtx, q1.id),
  ).rejects.toMatchObject({
    response: {
      code: 'INSTITUTION_MODEL.THANK_YOU.DISPATCH_DENIED',
      refusal: 'consent_withdrawn',
    },
  });
  expect(withdrawn.rowsOf('institution_thank_you_messages')[0]).toMatchObject({
    status: 'refused',
    refusal: 'consent_withdrawn',
    sandbox_receipt_ref: null,
  });

  const changed = IM.buildInstitutionModel();
  await changed.consent.setConsent(IM.schoolCtx, consentOn);
  const q2 = await changed.messaging.queue(
    IM.schoolCtx,
    queue('90000000-0000-4000-8000-0000000000d2') as never,
  );
  await changed.consent.setConsent(IM.schoolCtx, {
    ...consentOn,
    current_recipient_id: IM.OTHER_RECIPIENT,
  });
  await expect(
    changed.messaging.dispatch(IM.schoolCtx, q2.id),
  ).rejects.toMatchObject({
    response: { refusal: 'recipient_changed' },
  });
  expect(changed.rowsOf('institution_thank_you_messages')[0]).toMatchObject({
    sandbox_receipt_ref: null,
  });
});
