# Runbook: Revoke access to an export

Feature 52 (FR-013, FR-014, US-52.3). Applies only when an export or official
document purpose is enabled by a release profile. Release 1
(`FIRST_SCHOOL_PORTAL_V1`) has no exports, so this runbook is dormant there.

## Statement to give staff, before and after revocation

Once downloaded, this file cannot be recalled. Access can be removed so nobody new can download it.

Delivered, buffered, in-flight, viewed, printed, copied or shared bytes are
NOT recalled by revocation. Do not tell staff, the school or a recipient that
revocation removes a file already delivered to them.

## Steps

1. Confirm the export and the requester from the export detail (job id and
   purpose only; do not copy filenames, filters or recipient contact details
   into the ticket).
2. Revoke future access with `POST /exports/:id/revoke` (idempotent). The job
   moves to `REVOKED_FOR_FUTURE_ACCESS`. The response reports
   `recall_claimed: false`.
3. Expect these outcomes:
   - New retrieval and renewal are denied (`EXPORT.REVOKED`).
   - A proxy read stops at its next declared request, range or chunk boundary.
   - A direct capability already issued stays valid only until its accepted
     expiry. Revocation does not shorten it remotely.
4. Tell the school in writing that previously delivered bytes cannot be
   recalled, and that any copy already held must be handled under the school's
   own policy.
5. Record the revocation outcome in the incident or support record using
   reference ids only.

## Do not

- Do not mark an export or document as READY, issued or recalled by hand.
- Do not forward export files through support channels.
- Do not reissue a capability to a recipient whose confirmation was revoked.
