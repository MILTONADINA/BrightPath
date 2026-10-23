import 'reflect-metadata';
import { DECORATORS } from '@nestjs/swagger';
import { InvitationCeremonyController } from '../onboarding/invitation-ceremony.controller';
import { ReleaseDiscoveryController } from '../release-authority/release-discovery.controller';
import { BffCeremonyController } from './bff-ceremony.controller';
import { BffWebSessionController } from './bff-web-session.controller';

/** INV-SEC-030 / ADR-005: refusals are part of the published contract. */
function published(
  controller: { prototype: object },
  method: string,
): string[] {
  const handler: unknown = Reflect.get(controller.prototype, method);
  const responses: unknown = Reflect.getMetadata(
    DECORATORS.API_RESPONSE,
    handler as object,
  );
  return Object.keys(responses ?? {}).sort();
}

describe('published refusal statuses', () => {
  it.each([
    ['login', ['200', '400', '401', '403', '429', '503']],
    ['current', ['200', '401', '403', '429', '503']],
    ['csrf', ['200', '401', '403', '429', '503']],
    ['refresh', ['200', '401', '403', '429', '503']],
    ['logout', ['204', '401', '403', '429', '503']],
  ])('web-session %s', (method, expected) => {
    expect(published(BffWebSessionController, method)).toEqual(expected);
  });

  it.each([
    ['requestRecovery', ['202', '400', '403', '429', '503']],
    ['completeRecovery', ['204', '400', '401', '403', '429', '503']],
    ['completeSetup', ['204', '400', '401', '403', '429', '503']],
    ['reauth', ['200', '400', '401', '403', '429', '503']],
    ['changePassword', ['200', '400', '401', '403', '429', '503']],
  ])('ceremony %s', (method, expected) => {
    expect(published(BffCeremonyController, method)).toEqual(expected);
  });

  it.each([
    ['preview', ['200', '400', '401', '403', '429', '503']],
    ['accept', ['204', '400', '401', '403', '409', '429', '503']],
  ])('invitation %s', (method, expected) => {
    expect(published(InvitationCeremonyController, method)).toEqual(expected);
  });

  it('release discovery', () => {
    expect(published(ReleaseDiscoveryController, 'discover')).toEqual([
      '200',
      '400',
      '401',
      '403',
      '429',
      '503',
    ]);
  });
});
