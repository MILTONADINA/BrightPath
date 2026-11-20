// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-012.
import { QueueThankYouDto } from './dto/institution-model.dto';
import {
  RECIPIENT,
  OTHER_RECIPIENT,
  SCHOOL,
  SUBJECT,
  buildInstitutionModel,
  schoolCtx,
} from './institution-model.spec-fixture';

const queue = (
  intent: string,
  o: Partial<QueueThankYouDto> = {},
): QueueThankYouDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  subject_id: SUBJECT,
  recipient_id: RECIPIENT,
  purpose_id: 'thank-you',
  channel: 'sms',
  body_fields: [],
  necessity_approved: false,
  delivery_mode: 'provider',
  claims_provider_confirmation: false,
  ...o,
});
const consent = {
  organization_id: SCHOOL,
  subject_id: SUBJECT,
  purpose_id: 'thank-you',
  channel: 'sms',
  consent_granted: true,
  purpose_enabled: true,
  channel_enabled: true,
  current_recipient_id: RECIPIENT,
};
const I = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('feature 62 row FR-012', () => {
  it('BP-BLUEPRINT-0501-COMMUNICATION-COMPOSE-001 FR-012: withdrawn consent, changed recipient, amount disclosure and a manual receipt posing as provider confirmation are each denied at dispatch', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, consent);

    const withdrawn = await model.messaging.queue(schoolCtx, queue(I(1)));
    const changed = await model.messaging.queue(schoolCtx, queue(I(2)));
    const amount = await model.messaging.queue(
      schoolCtx,
      queue(I(3), { body_fields: ['amount'] }),
    );
    const posing = await model.messaging.queue(
      schoolCtx,
      queue(I(4), {
        delivery_mode: 'manual_receipt',
        claims_provider_confirmation: true,
      }),
    );
    const sendsBefore = model
      .rowsOf('institution_thank_you_messages')
      .filter((m) => m.status === 'sent_sandbox').length;
    expect(sendsBefore).toBe(0);

    // Disclosure and impersonation are refused while consent is still valid.
    await expect(
      model.messaging.dispatch(schoolCtx, amount.id),
    ).rejects.toMatchObject({
      response: { refusal: 'disclosure_not_approved' },
    });
    await expect(
      model.messaging.dispatch(schoolCtx, posing.id),
    ).rejects.toMatchObject({
      response: { refusal: 'manual_receipt_not_provider_confirmation' },
    });

    // Consent withdrawn for the subject after queueing denies the remaining queued messages.
    await model.consent.setConsent(schoolCtx, {
      ...consent,
      consent_granted: false,
    });
    await expect(
      model.messaging.dispatch(schoolCtx, withdrawn.id),
    ).rejects.toMatchObject({ response: { refusal: 'consent_withdrawn' } });
    await model.consent.setConsent(schoolCtx, {
      ...consent,
      current_recipient_id: OTHER_RECIPIENT,
    });
    await expect(
      model.messaging.dispatch(schoolCtx, changed.id),
    ).rejects.toMatchObject({ response: { refusal: 'recipient_changed' } });

    const rows = model.rowsOf('institution_thank_you_messages');
    expect(rows.map((m) => m.status)).toEqual([
      'refused',
      'refused',
      'refused',
      'refused',
    ]);
    expect(rows.some((m) => m.sandbox_receipt_ref)).toBe(false);
  });
});
