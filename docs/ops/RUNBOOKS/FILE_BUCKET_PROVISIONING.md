# File intake bucket provisioning (INV-STORAGE-010)

Status: OWNER ACTION, not performed. Repository evidence is `FIXED_NOT_LIVE`.
File operations stay disabled (`FILE_OPERATIONS_ENABLED = false`,
OWNER-FILE-001) until this runbook and the enabling profile are both complete.

## Why

Supabase signed upload URLs (`createSignedUploadUrl`) have a provider-fixed
lifetime of about 2 h that the backend cannot shorten. The 600 s reservation
window therefore does NOT bound what a capability holder can write. The
backend now:

- discloses the provider's real capability expiry (`capability.expires_at`,
  legacy `expiresIn`) instead of the reservation expiry;
- refuses at confirm any object whose provider creation time is unknown or
  outside the reservation window;
- has the files cleanup run move a RESERVED object to EXPIRED once every
  reservation for it expired more than
  `ABANDONED_RESERVATION_GRACE_SECONDS` ago (provider lifetime + 10 min), after
  which the same cleanup purges its quarantine bytes.

Between issue and confirm, only the provider bucket limits constrain an upload:
the per-purpose size and type policy is applied at confirm. The buckets must
therefore enforce a ceiling themselves.

## Required bucket configuration

Apply through the supported Storage API or the dashboard (never by writing
`storage.buckets` directly, INV-STORAGE-003). `supabase/config.toml` is
generated and is not the place for it.

| Bucket            | public | file_size_limit | allowed_mime_types |
|-------------------|--------|-----------------|--------------------|
| `file-quarantine` | false  | 52428800 (50 MiB, `FILE_MAX_EXPECTED_BYTES`) | union of `ALLOWED_MIME_TYPES` in `backend/src/files/dto/upload-url.dto.ts` |
| `file-staging`    | false  | 52428800 (50 MiB) | same union |

The union at the time of writing is: `application/pdf`, `image/jpeg`,
`image/png`, `image/webp`, `image/gif`, `application/msword`,
`application/vnd.openxmlformats-officedocument.wordprocessingml.document`,
`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`,
`application/vnd.openxmlformats-officedocument.presentationml.presentation`.
Never add a type in `DENIED_MIME_TYPES`. Re-derive the union from source when
the policy changes; this table is not authoritative over the code.

A bucket cannot enforce a per-purpose limit; the per-purpose size and type
checks remain at reserve and confirm.

## Verification receipts (owner)

1. Bucket read-back showing `public = false`, the limit and the type list for
   both buckets.
2. A signed upload of a disallowed type and of a 50 MiB + 1 byte object to each
   bucket is refused by the provider.
3. With files enabled in a non-production profile: a RESERVED object whose
   reservation expired more than the grace period ago reaches EXPIRED and then
   PURGED through the cleanup cron.

## Residual exposure to disclose

Until each receipt exists, a holder of an issued capability may write up to the
bucket ceiling to its server-chosen path for about 2 h, including after the
reservation expires; such bytes are never confirmed and are retired by cleanup.
The FR-003 issuance route (`/files` reservations, `file-staging`) still reports
only the reservation expiry; adding the capability expiry there is a public
contract change that is pending.
