import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import { recordHandover } from './boarding-handover.helper';
import { BoardingHandoverController } from './boarding-handover.controller';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { createRecipientAuthorization } from './boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: recipient authority, dispute and handover publish what their helpers return. */
const STUDENT = shapeUuid('student_id');
const ACTOR = shapeUuid('actor');
const AUTHORIZATION = shapeUuid('recipient-authorization');
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingHandoverController, handler, body),
  );
}

async function authorizationScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    student_id: STUDENT,
    recipient_name: 'Grace Achieng',
    recipient_relationship: 'aunt',
    intent_id: shapeUuid('authorization-intent'),
  };
  const authorize = () =>
    createRecipientAuthorization(
      fake.client,
      SHAPE_TENANT,
      ACTOR,
      input,
      SCOPE,
    );
  fake.queue('boarding_recipient_authorizations.findFirst', null);
  const first = await authorize();
  fake.queue(
    'boarding_recipient_authorizations.findFirst',
    () => fake.created.boarding_recipient_authorizations[0],
  );
  const replay = await authorize();
  expect(fake.created.boarding_recipient_authorizations).toHaveLength(1);
  return mismatches('createRecipientAuthorization', [first, replay]);
}

async function disputeScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    reason: 'Recipient identity contested by the guardian',
    intent_id: shapeUuid('dispute-intent'),
  };
  const dispute = () =>
    disputeRecipientAuthorization(
      fake.client,
      AUTHORIZATION,
      SHAPE_TENANT,
      ACTOR,
      input,
      SCOPE,
    );
  fake.queue('boarding_handover_disputes.findFirst', null);
  fake.queue(
    'boarding_recipient_authorizations.findFirst',
    schemaRow('boarding_recipient_authorizations', mode, { status: 'active' }),
  );
  const first = await dispute();
  fake.queue(
    'boarding_handover_disputes.findFirst',
    () => fake.created.boarding_handover_disputes[0],
  );
  const replay = await dispute();
  expect(fake.created.boarding_handover_disputes).toHaveLength(1);
  return mismatches('disputeRecipientAuthorization', [first, replay]);
}

async function handoverScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const fingerprint = await computeLeaveCustodyFingerprint(
    fake.client,
    SHAPE_TENANT,
    STUDENT,
    SCOPE,
  );
  const leave = schemaRow('exeat_requests', mode, {
    student_id: STUDENT,
    custody_fingerprint: fingerprint,
  });
  const input = {
    leave_id: shapeUuid('leave'),
    recipient_authorization_id: AUTHORIZATION,
    handed_over_at: '2026-01-12T08:00:00.000Z',
    evidence_ref: 'gate-log-17',
    intent_id: shapeUuid('handover-intent'),
  };
  const handOver = () =>
    recordHandover(
      fake.client,
      input.leave_id,
      SHAPE_TENANT,
      ACTOR,
      input,
      SCOPE,
    );
  fake.queue('exeat_requests.findFirst', leave);
  fake.queue('boarding_handovers.findFirst', null, null);
  fake.queue(
    'boarding_recipient_authorizations.findFirst',
    schemaRow('boarding_recipient_authorizations', mode, {
      id: AUTHORIZATION,
      status: 'active',
      recipient_user_id: null,
    }),
  );
  const first = await handOver();
  fake.queue('exeat_requests.findFirst', leave);
  fake.queue(
    'boarding_handovers.findFirst',
    () => fake.created.boarding_handovers[0],
  );
  const replay = await handOver();
  expect(fake.created.boarding_handovers).toHaveLength(1);
  return mismatches('recordHandover', [first, replay]);
}

describe('INV-CONTRACT-023 boarding handover responses match their published DTOs', () => {
  it('createRecipientAuthorization: first grant and replay', async () => {
    expect(await forEachRowMode(authorizationScenario)).toEqual([]);
  });

  it('disputeRecipientAuthorization: the opened dispute case and replay', async () => {
    expect(await forEachRowMode(disputeScenario)).toEqual([]);
  });

  it('recordHandover: first handover and replay', async () => {
    expect(await forEachRowMode(handoverScenario)).toEqual([]);
  });
});
