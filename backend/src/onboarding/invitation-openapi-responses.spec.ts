import { InvitationsController } from './invitations.controller';
import { OnboardingInvitationsController } from './onboarding-invitations.controller';

/**
 * Documented status codes for the 72-hour invitation endpoints. The DTO now
 * rejects any expires_in_hours other than 72 with 400, and resend can answer
 * 400/404/409, so the published OpenAPI responses must say so.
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

  it('POST /invitations/:id/resend documents what 200 means: re-issued, with success=false if the email was not delivered', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      InvitationsController.prototype.resend,
    ) as Record<string, { description?: string }>;
    const description = responses['200']?.description ?? '';
    expect(description).toMatch(/success/);
    expect(description).toMatch(/notification_error/);
  });

  it('POST /invitations/:id/resend documents 400, 404 and 409', () => {
    const codes = documentedStatusCodes(InvitationsController.prototype.resend);
    expect(codes).toEqual(expect.arrayContaining(['200', '400', '404', '409']));
  });
});
