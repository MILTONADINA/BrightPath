/** CTO-MAIL-ADMISSION-001: optional compiled identities, NOT the signed-three
 * baseline and NOT owner acceptance. Every invocation still needs its own
 * installed, signed, ENABLED profile. Recovery/signup remain unmodelled. */
export const AMENDMENT3_SETUP = Object.freeze({
  catalogue_operation_id: 'auth.bff.setup_complete',
  execution_operation_id: 'backend:POST /api/v1/auth/web-session/setup/complete',
});
export const AMENDMENT3_MAIL = Object.freeze([
  Object.freeze({
    catalogue_operation_id: 'communication.system_email.account_setup',
    binding: 'child:systemEmailSetupBoundary',
    handler: 'systemEmailSetupBoundary',
  }),
  Object.freeze({
    catalogue_operation_id: 'communication.system_email.resend',
    binding: 'child:systemEmailTransportBoundary',
    handler: 'systemEmailTransportBoundary',
  }),
]);
