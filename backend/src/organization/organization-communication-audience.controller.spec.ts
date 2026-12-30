/**
 * Feature 62 D4 anchors (features/feature-62-institution-model.md, Test
 * Coverage Map): BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 through the
 * routes POST /organization/communication-compositions, GET
 * /organization/communication-compositions/:id/audience and POST
 * /organization/communication-compositions/:id/dispatches, plus the queued
 * thank-you routes of the institution-model messaging controller.
 * Written per the owner order of 2026-11-10; not yet run.
 */
import {
  overrideInstitutionAuthorityForTest,
  provenRequest,
} from './organization-authority.spec-fixture';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import * as IM from '../institution-model/institution-model.spec-fixture';
import {
  InstitutionModelCompositionCreateDto,
  InstitutionModelDispatchDto,
} from './dto/organization-authority.dto';
import { OrganizationCommunicationCompositionsController } from './organization-communication-compositions.controller';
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

const AUTHOR = '91000000-0000-4000-8000-000000000001';
const DISPATCHER = '91000000-0000-4000-8000-000000000002';
const R1 = '91000000-0000-4000-8000-000000000021';
const R2 = '91000000-0000-4000-8000-000000000022';
const R_OTHER = '91000000-0000-4000-8000-000000000023';
const authorReq = provenRequest(AUTHOR) as any;
const dispatcherReq = provenRequest(DISPATCHER) as any;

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
  const consent = (
    id: string,
    leaf: string,
    subject: string,
    recipient: string,
    granted = true,
  ) =>
    prisma.institution_message_consents.rows.push({
      id,
      tenant_id: TENANT,
      organization_id: leaf,
      subject_id: subject,
      purpose_id: 'term-news',
      channel: 'sms',
      consent_granted: granted,
      purpose_enabled: true,
      channel_enabled: true,
      current_recipient_id: recipient,
      updated_at: new Date('2026-01-01'),
    });
  consent('c1', LEAF_A, '91000000-0000-4000-8000-000000000011', R1);
  consent('c2', LEAF_A, '91000000-0000-4000-8000-000000000012', R2);
  consent('c3', LEAF_A, '91000000-0000-4000-8000-000000000013', R_OTHER, false);
  consent('c4', LEAF_B, '91000000-0000-4000-8000-000000000014', R_OTHER);
  const controller = new OrganizationCommunicationCompositionsController(
    new OrganizationCommunicationCompositionsService(prisma, sandbox as any),
  );
  return { prisma, sandbox, controller };
}

const composeBody = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: '91000000-0000-4000-8000-0000000000aa',
    purpose_id: 'term-news',
    channel: 'sms',
    content_version: 1,
    body: 'School reopens on Monday',
    ...extra,
  }) as any;
const dispatchBody = (intent = '91000000-0000-4000-8000-0000000000bb') => ({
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
  const { prisma, sandbox, controller } = setup();

  // The DTO admits the recipient fields only so the service can refuse them
  // with a named 400; any value is refused before a read.
  expect(
    await statusOf(
      controller.compose(authorReq, composeBody({ recipient_ids: [R_OTHER] })),
    ),
  ).toEqual({ status: 400, code: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED' });
  expect(prisma.communication_compositions.rows).toHaveLength(0);

  const row = await controller.compose(authorReq, composeBody());
  expect(row.audience_count).toBe(2);
  const page = await controller.audience(authorReq, row.id, {
    organization_id: LEAF_A,
    limit: 100,
  } as any);
  expect(page.data.map((m: any) => m.recipient_id).sort()).toEqual(
    [R1, R2].sort(),
  );
  expect(page.meta.total).toBe(2);

  // The author holds compose only; the dispatch route refuses it.
  expect(
    (await statusOf(controller.dispatch(authorReq, row.id, dispatchBody())))
      .status,
  ).toBe(403);

  // Author authority is rechecked before the provider effect.
  prisma.staff_leaf_assignments.rows[0].revoked_at = new Date();
  expect(
    (await statusOf(controller.dispatch(dispatcherReq, row.id, dispatchBody())))
      .status,
  ).toBe(403);
  expect(sandbox.send).not.toHaveBeenCalled();
  prisma.staff_leaf_assignments.rows[0].revoked_at = null;

  const summary = await controller.dispatch(
    dispatcherReq,
    row.id,
    dispatchBody('91000000-0000-4000-8000-0000000000cc'),
  );
  expect(summary).toMatchObject({ attempted: 2, sent_sandbox: 2, denied: 0 });

  // DTO bounds: a page above 100 and a non-UUID leaf fail validation.
  const tooMany = await validate(
    plainToInstance(InstitutionModelDispatchDto, {
      ...dispatchBody(),
      limit: 101,
    }),
  );
  expect(tooMany.map((e) => e.property)).toContain('limit');
  const groupLabel = await validate(
    plainToInstance(
      InstitutionModelCompositionCreateDto,
      composeBody({ organization_id: 'group' }),
    ),
  );
  expect(groupLabel.map((e) => e.property)).toContain('organization_id');
});

it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 BP-BLUEPRINT-0710-FRESH023-AC-002: A withdrawn consent or changed recipient denies a queued thank-you', async () => {
  const { prisma, sandbox, controller } = setup();
  const row = await controller.compose(authorReq, composeBody());
  prisma.institution_message_consents.rows.find(
    (c: any) => c.id === 'c1',
  ).consent_granted = false;
  prisma.institution_message_consents.rows.find(
    (c: any) => c.id === 'c2',
  ).current_recipient_id = R_OTHER;
  await expect(
    controller.dispatch(dispatcherReq, row.id, dispatchBody()),
  ).resolves.toMatchObject({
    attempted: 2,
    sent_sandbox: 0,
    denied: 2,
  });
  expect(sandbox.send).not.toHaveBeenCalled();
  const page = await controller.audience(authorReq, row.id, {
    organization_id: LEAF_A,
    limit: 100,
  } as any);
  expect(page.data.map((m: any) => m.denial_reason).sort()).toEqual([
    'consent_withdrawn',
    'recipient_changed',
  ]);

  // Queued thank-you through the messaging routes.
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
  const queue = (intent: string) =>
    ({
      organization_id: IM.SCHOOL,
      intent_id: intent,
      subject_id: IM.SUBJECT,
      recipient_id: IM.RECIPIENT,
      purpose_id: 'thank-you',
      channel: 'sms',
      body_fields: [],
      necessity_approved: false,
      delivery_mode: 'provider',
      claims_provider_confirmation: false,
    }) as any;

  const withdrawn = IM.buildInstitutionModel();
  await withdrawn.messagingController.setConsent(
    IM.req as any,
    consentOn as any,
  );
  const q1 = await withdrawn.messagingController.queue(
    IM.req as any,
    queue('91000000-0000-4000-8000-0000000000d1'),
  );
  await withdrawn.messagingController.setConsent(
    IM.req as any,
    { ...consentOn, consent_granted: false } as any,
  );
  await expect(
    withdrawn.messagingController.dispatch(IM.req as any, q1.id, {
      organization_id: IM.SCHOOL,
    }),
  ).rejects.toMatchObject({ response: { refusal: 'consent_withdrawn' } });

  const changed = IM.buildInstitutionModel();
  await changed.messagingController.setConsent(IM.req as any, consentOn as any);
  const q2 = await changed.messagingController.queue(
    IM.req as any,
    queue('91000000-0000-4000-8000-0000000000d2'),
  );
  await changed.messagingController.setConsent(
    IM.req as any,
    { ...consentOn, current_recipient_id: IM.OTHER_RECIPIENT } as any,
  );
  await expect(
    changed.messagingController.dispatch(IM.req as any, q2.id, {
      organization_id: IM.SCHOOL,
    }),
  ).rejects.toMatchObject({ response: { refusal: 'recipient_changed' } });
  for (const model of [withdrawn, changed]) {
    expect(model.rowsOf('institution_thank_you_messages')[0]).toMatchObject({
      status: 'refused',
      sandbox_receipt_ref: null,
    });
  }
});
