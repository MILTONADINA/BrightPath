import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import {
  CreateDraftDto,
  AddRecipientsDto,
  RecipientType,
} from './communications.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

function flatten(errors: ValidationError[]): string[] {
  return errors.flatMap((x) => [
    ...Object.keys(x.constraints ?? {}).map(() => x.property),
    ...flatten(x.children ?? []),
  ]);
}
async function errs<T extends object>(
  cls: new () => T,
  payload: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, payload);
  return flatten(
    await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
  );
}

describe('CreateDraftDto', () => {
  it('accepts type + body (+optional subject)', async () => {
    expect(await errs(CreateDraftDto, { type: 'email', body: 'Hi' })).toEqual(
      [],
    );
    expect(
      await errs(CreateDraftDto, { type: 'sms', subject: 'S', body: 'Hi' }),
    ).toEqual([]);
  });
  it('requires type and body', async () => {
    expect(await errs(CreateDraftDto, {})).toEqual(
      expect.arrayContaining(['type', 'body']),
    );
  });
  it('rejects unknown fields', async () => {
    expect(
      (await errs(CreateDraftDto, { type: 'email', body: 'x', evil: 1 }))
        .length,
    ).toBeGreaterThan(0);
  });
});

describe('AddRecipientsDto', () => {
  it('accepts a valid recipient batch', async () => {
    expect(
      await errs(AddRecipientsDto, {
        communicationId: UUID,
        recipients: [
          { recipient_id: UUID, recipient_type: RecipientType.PARENT },
        ],
      }),
    ).toEqual([]);
  });
  it('requires a uuid communicationId', async () => {
    expect(
      await errs(AddRecipientsDto, { communicationId: 'x', recipients: [] }),
    ).toContain('communicationId');
  });
  it('validates each nested recipient (uuid id + known type)', async () => {
    const e = await errs(AddRecipientsDto, {
      communicationId: UUID,
      recipients: [{ recipient_id: 'nope', recipient_type: 'alien' }],
    });
    expect(e.length).toBeGreaterThan(0);
  });

  // R8-29: recipients fans into communication_recipients.createMany; the
  // documented bulk-op cap is 100 per request.
  it('accepts exactly 100 recipients (boundary)', async () => {
    const recipients = Array.from({ length: 100 }, () => ({
      recipient_id: UUID,
      recipient_type: RecipientType.PARENT,
    }));
    expect(
      await errs(AddRecipientsDto, { communicationId: UUID, recipients }),
    ).toEqual([]);
  });

  it('rejects more than 100 recipients (@ArrayMaxSize)', async () => {
    const recipients = Array.from({ length: 101 }, () => ({
      recipient_id: UUID,
      recipient_type: RecipientType.PARENT,
    }));
    expect(
      await errs(AddRecipientsDto, { communicationId: UUID, recipients }),
    ).toContain('recipients');
  });
});
