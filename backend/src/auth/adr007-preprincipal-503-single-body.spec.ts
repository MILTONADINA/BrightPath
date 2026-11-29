import { ServiceUnavailableException } from '@nestjs/common';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { BffSubjectReference } from './bff-subject-reference.helper';

/**
 * Integration claim 6 (verification): every 503 a caller can see from the three
 * pre-principal paths is the one registered refusal, byte-identical, so a
 * caller cannot tell "authority unavailable" from "key missing" (ADR-007
 * section 7: a Bearer-only request to the three "is denied at stage two,
 * before the handler, with the registered 503 (AC-006)"; AC-006 is the
 * no-oracle rule for unadmitted operations).
 */
describe('the missing subject-reference key answers the registered 503', () => {
  it('refuses sign-in and refresh with a body byte-identical to releaseAuthorityUnavailable()', () => {
    let thrown: unknown;
    try {
      BffSubjectReference.fromEnv({}).assertConfigured();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const refusal = thrown as ServiceUnavailableException;
    const registered = releaseAuthorityUnavailable();
    expect(refusal.getStatus()).toBe(registered.getStatus());
    expect(JSON.stringify(refusal.getResponse())).toBe(
      JSON.stringify(registered.getResponse()),
    );
  });
});
