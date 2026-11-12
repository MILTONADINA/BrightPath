/** Staff invitation lifecycle actions used by the active management surface. */

/*
 * Feature 96 FR-009: the same-row resend is removed. Re-send is revoke plus a
 * new invitation: use `reissueInvitation` / `revokeInvitation` from
 * `./invitation-revoke`.
 *
 * Feature 96 FR-007/FR-010/FR-011/FR-012: the legacy soft-cancel
 * (`POST /invitations/:id/cancel`) is retired on the backend; revoke with
 * `revokeInvitation` from `./invitation-revoke`, which sends `intent_id`,
 * `base_version` and `reason_class`.
 */
export {};
