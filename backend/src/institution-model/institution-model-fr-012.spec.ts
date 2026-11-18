// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-012 (BP-BLUEPRINT-0710-FRESH023-AC-002).
import { ConflictException, NotFoundException } from '@nestjs/common';
import { QueueThankYouDto } from './dto/institution-model.dto';
import {
  OTHER_RECIPIENT,
  RECIPIENT,
  SCHOOL,
  SUBJECT,
  buildInstitutionModel,
  req,
  schoolCtx,
} from './institution-model.spec-fixture';

const PURPOSE = 'thank-you';
const CHANNEL = 'sms';

const queue = (
  intent: string,
  overrides: Partial<QueueThankYouDto> = {},
): QueueThankYouDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  subject_id: SUBJECT,
  recipient_id: RECIPIENT,
  purpose_id: PURPOSE,
  channel: CHANNEL,
  body_fields: [],
  necessity_approved: false,
  delivery_mode: 'provider',
  claims_provider_confirmation: false,
  ...overrides,
});

const consentOn = {
  organization_id: SCHOOL,
  subject_id: SUBJECT,
  purpose_id: PURPOSE,
  channel: CHANNEL,
  consent_granted: true,
  purpose_enabled: true,
  channel_enabled: true,
  current_recipient_id: RECIPIENT,
};

const INTENT_1 = '83000000-0000-4000-8000-000000000001';
const INTENT_2 = '83000000-0000-4000-8000-000000000002';
const INTENT_3 = '83000000-0000-4000-8000-000000000003';
const INTENT_4 = '83000000-0000-4000-8000-000000000004';
const INTENT_5 = '83000000-0000-4000-8000-000000000005';

describe('FR-012 thank-you dispatch recheck', () => {
  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a queued thank-you with consent still granted is sent to the sandbox', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    expect(queued.status).toBe('queued');

    const sent = await model.messaging.dispatch(schoolCtx, queued.id);
    expect(sent).toMatchObject({ status: 'sent_sandbox' });
    expect(sent?.sandbox_receipt_ref).toMatch(/^sandbox:/);
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: consent withdrawn after queueing denies the dispatch and records the refusal', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    await model.consent.setConsent(schoolCtx, {
      ...consentOn,
      consent_granted: false,
    });

    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toMatchObject({
      response: {
        code: 'INSTITUTION_MODEL.THANK_YOU.DISPATCH_DENIED',
        refusal: 'consent_withdrawn',
      },
    });
    const stored = model.rowsOf('institution_thank_you_messages')[0];
    expect(stored).toMatchObject({
      status: 'refused',
      refusal: 'consent_withdrawn',
    });
    expect(
      model.calls.some(
        (c) =>
          c.model === 'audit_logs' &&
          c.where?.action === 'institution_model.thank_you.refused',
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a changed recipient denies a queued thank-you', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    await model.consent.setConsent(schoolCtx, {
      ...consentOn,
      current_recipient_id: OTHER_RECIPIENT,
    });

    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toMatchObject({
      response: { refusal: 'recipient_changed' },
    });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a subject with no consent record is denied, never assumed consented', async () => {
    const model = buildInstitutionModel();
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toMatchObject({
      response: { refusal: 'consent_withdrawn' },
    });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a message that discloses the amount needs separately approved necessity', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messaging.queue(
      schoolCtx,
      queue(INTENT_2, { body_fields: ['amount'] }),
    );
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toMatchObject({
      response: { refusal: 'disclosure_not_approved' },
    });

    const approved = await model.messaging.queue(
      schoolCtx,
      queue(INTENT_3, { body_fields: ['amount'], necessity_approved: true }),
    );
    await expect(
      model.messaging.dispatch(schoolCtx, approved.id),
    ).resolves.toMatchObject({
      status: 'sent_sandbox',
    });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a manual receipt never impersonates provider confirmation', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const impersonating = await model.messaging.queue(
      schoolCtx,
      queue(INTENT_4, {
        delivery_mode: 'manual_receipt',
        claims_provider_confirmation: true,
      }),
    );
    await expect(
      model.messaging.dispatch(schoolCtx, impersonating.id),
    ).rejects.toMatchObject({
      response: { refusal: 'manual_receipt_not_provider_confirmation' },
    });

    const honest = await model.messaging.queue(
      schoolCtx,
      queue(INTENT_5, { delivery_mode: 'manual_receipt' }),
    );
    await expect(
      model.messaging.dispatch(schoolCtx, honest.id),
    ).resolves.toMatchObject({
      status: 'recorded_manual',
      sandbox_receipt_ref: null,
    });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a refused message stays refused on retry and a retried intent is not a second message', async () => {
    const model = buildInstitutionModel();
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toMatchObject({
      response: { refusal: 'consent_withdrawn' },
    });
    const again = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    expect(again.id).toBe(queued.id);
    expect(model.rowsOf('institution_thank_you_messages')).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: a message of another school is not found, not dispatched', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messaging.queue(schoolCtx, queue(INTENT_1));
    const otherSchool = {
      ...schoolCtx,
      organizationId: '33333333-3333-4333-8333-333333333333',
    };
    await expect(
      model.messaging.dispatch(otherSchool, queued.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(model.rowsOf('institution_thank_you_messages')[0]).toMatchObject({
      status: 'queued',
    });
  });

  it('BP-BLUEPRINT-0710-FRESH023-AC-002: the dispatch route is reachable through the controller', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consentOn);
    const queued = await model.messagingController.queue(req, queue(INTENT_1));
    await expect(
      model.messagingController.dispatch(req, queued.id, {
        organization_id: SCHOOL,
      }),
    ).resolves.toMatchObject({ status: 'sent_sandbox' });
  });
});
