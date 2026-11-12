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
  it('POST /onboarding/invitations documents 400 for the fixed 72-hour window', () => {
    expect(
      documentedStatusCodes(
        OnboardingInvitationsController.prototype.createInvitation,
      ),
    ).toContain('400');
  });

  it('POST /onboarding/invitations documents 409 for a duplicate or conflicting invitation', () => {
    expect(
      documentedStatusCodes(
        OnboardingInvitationsController.prototype.createInvitation,
      ),
    ).toContain('409');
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
