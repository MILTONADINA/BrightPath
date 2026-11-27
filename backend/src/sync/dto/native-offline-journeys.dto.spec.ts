import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  NativeOfflineJourneysIntentScopeQueryDto,
  NativeOfflineJourneysRegisterIntentDto,
  NativeOfflineJourneysRegistryQueryDto,
} from './native-offline-journeys.dto';

const valid = {
  intent_id: '44444444-4444-4444-8444-444444444444',
  catalogue_operation_id: 'attendance.commit',
  organization_id: '22222222-2222-4222-8222-222222222222',
  request_digest: 'a'.repeat(64),
};

async function errorsOf<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

describe('feature 25 DTOs (FR-009 US-25.4, FR-001)', () => {
  it('FR-009: a well-formed intent registration validates', async () => {
    expect(
      await errorsOf(NativeOfflineJourneysRegisterIntentDto, valid),
    ).toEqual([]);
  });

  it('FR-009: malformed identity, digest, operation and unknown fields are refused', async () => {
    const props = await errorsOf(NativeOfflineJourneysRegisterIntentDto, {
      intent_id: 'not-a-uuid',
      catalogue_operation_id: 'DROP TABLE',
      organization_id: valid.organization_id,
      request_digest: 'xyz',
      tenant_id: 'injected',
    });
    expect(props.sort()).toEqual(
      [
        'catalogue_operation_id',
        'intent_id',
        'request_digest',
        'tenant_id',
      ].sort(),
    );
  });

  it('FR-007: the status read requires the leaf school', async () => {
    expect(
      await errorsOf(NativeOfflineJourneysIntentScopeQueryDto, {}),
    ).toEqual(['organization_id']);
  });

  it('FR-001: the registry page is bounded at 100', async () => {
    expect(
      await errorsOf(NativeOfflineJourneysRegistryQueryDto, { limit: '101' }),
    ).toEqual(['limit']);
    expect(
      await errorsOf(NativeOfflineJourneysRegistryQueryDto, { limit: '100' }),
    ).toEqual([]);
  });
});
