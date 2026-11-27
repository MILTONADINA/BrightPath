import { InvitationReissueController } from './invitation-reissue.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';

/**
 * Documented status codes for the 72-hour invitation endpoints. The DTO now
 * rejects any expires_in_hours other than 72 with 400, and re-issue (revoke plus a
 * new invitation, FR-009) can answer 400/404/409/429, so the published OpenAPI responses must say so.
 */
function documentedStatusCodes(handler: object): string[] {
  const responses = Reflect.getMetadata('swagger/apiResponse', handler) as
    Record<string, unknown> | undefined;
  return Object.keys(responses ?? {}).sort();
}

describe('invitation endpoints OpenAPI responses', () => {
  // O-21-2 (DECIDED 2026-10-09): legacy plaintext-token issue is server-denied
  // with the one disabled-operation 404 before any validation or read, so it
  // can never answer the 400 (72-hour window) or 409 (duplicate) it used to
  // document. Issue lives on POST /identity/invitations (feature 21).
  it('POST /onboarding/invitations documents the disabled 404 and no 400/409 it can never answer', () => {
    const classResponses = Reflect.getMetadata(
      'swagger/apiResponse',
      OnboardingInvitationsController,
    ) as Record<string, unknown> | undefined;
    expect(Object.keys(classResponses ?? {})).toContain('404');
    const codes = documentedStatusCodes(
      OnboardingInvitationsController.prototype.createInvitation,
    );
    expect(codes).not.toContain('400');
    expect(codes).not.toContain('409');
  });

  it('POST /onboarding/invitations refuses with RELEASE.OPERATION.DISABLED before any read', () => {
    let thrown: unknown;
    try {
      OnboardingInvitationsController.prototype.createInvitation.call({});
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('POST /invitations/:id/reissue documents 200, 400, 404, 409 and 429', () => {
    const codes = documentedStatusCodes(
      InvitationReissueController.prototype.reissue,
    );
    expect(codes).toEqual(
      expect.arrayContaining(['200', '400', '404', '409', '429']),
    );
  });
});
