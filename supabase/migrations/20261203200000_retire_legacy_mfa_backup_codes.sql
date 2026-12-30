-- INV-SEC-100 (AUTH-001): retire every MFA backup code issued before keyed digests.
--
-- Legacy codes were 32-bit random values stored as bare, unsalted SHA-256, so a
-- copy of the table recovered all of them in one enumeration. New codes are
-- 80-bit values stored as `hmac1:<hex>` (HMAC-SHA-256 under a server-side key).
-- Any row without that prefix is a legacy code: mark it used so it can never
-- verify, and keep the row for audit. Users with only legacy codes are told at
-- their next step-up to generate new ones. No table is created and no policy
-- changes: public.mfa_backup_codes and public.backup_codes keep their existing
-- deny-all RLS posture.

BEGIN;

UPDATE public.mfa_backup_codes
   SET used_at = now()
 WHERE used_at IS NULL
   AND code_hash NOT LIKE 'hmac1:%';

UPDATE public.backup_codes
   SET is_used = true,
       used_at = COALESCE(used_at, now())
 WHERE COALESCE(is_used, false) = false
   AND code_hash NOT LIKE 'hmac1:%';

COMMIT;
