-- Canonical, backend-owned WebAuthn ceremony state.
--
-- The former Edge implementation keyed registration challenges by
-- (user_id, type), so two browsers could overwrite one another.  Authentication
-- used a generic idempotency table and registration stored the whole attestation
-- object instead of the verified COSE public key.  NestJS now owns both
-- ceremonies; these rows provide one opaque, one-use handle per attempt and an
-- exact replay receipt that survives Vercel instance replacement.

BEGIN;

CREATE TABLE public.webauthn_user_handles (
  user_id      uuid        PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id    uuid        REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_handle  text        NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_webauthn_user_handles_tenant
  ON public.webauthn_user_handles (tenant_id);

-- Preserve the handle emitted by the legacy registration options for users
-- that already have credentials.  New users receive a random 32-byte handle.
INSERT INTO public.webauthn_user_handles (user_id, tenant_id, user_handle)
SELECT DISTINCT
  credential.user_id,
  credential.tenant_id,
  rtrim(translate(encode(convert_to(credential.user_id::text, 'UTF8'), 'base64'), '+/', '-_'), '=')
FROM public.webauthn_credentials credential
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE public.webauthn_credentials
  ADD COLUMN user_handle text,
  ADD COLUMN public_key_format text NOT NULL DEFAULT 'legacy_attestation',
  ADD COLUMN device_type text,
  ADD COLUMN backed_up boolean,
  ADD COLUMN aaguid uuid;

UPDATE public.webauthn_credentials credential
SET user_handle = handle.user_handle
FROM public.webauthn_user_handles handle
WHERE handle.user_id = credential.user_id
  AND credential.user_handle IS NULL;

ALTER TABLE public.webauthn_credentials
  ALTER COLUMN user_handle SET NOT NULL,
  ADD CONSTRAINT webauthn_credentials_user_handle_fkey
    FOREIGN KEY (user_handle) REFERENCES public.webauthn_user_handles(user_handle)
    ON DELETE CASCADE,
  ADD CONSTRAINT webauthn_credentials_public_key_format_check
    CHECK (public_key_format IN ('legacy_attestation', 'cose_v1')),
  ADD CONSTRAINT webauthn_credentials_device_type_check
    CHECK (device_type IS NULL OR device_type IN ('singleDevice', 'multiDevice'));

CREATE INDEX idx_webauthn_credentials_user_handle
  ON public.webauthn_credentials (user_handle);

CREATE TABLE public.webauthn_ceremonies (
  id                        uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                      text        NOT NULL,
  user_id                   uuid        REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id                 uuid        REFERENCES public.tenants(id) ON DELETE CASCADE,
  challenge                 text        NOT NULL,
  user_handle               text,
  credential_name           text,
  identifier_hash           text,
  network_hash              text        NOT NULL,
  state                     text        NOT NULL DEFAULT 'pending',
  operation_digest          text,
  credential_id             text,
  exchange_token_ciphertext text,
  exchange_owner            uuid,
  exchange_lease_until      timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  expires_at                timestamptz NOT NULL,
  completed_at              timestamptz,
  CONSTRAINT webauthn_ceremonies_kind_check
    CHECK (kind IN ('registration', 'authentication')),
  CONSTRAINT webauthn_ceremonies_state_check
    CHECK (state IN ('pending', 'assertion_verified', 'exchange_issuing', 'complete')),
  CONSTRAINT webauthn_ceremonies_registration_owner_check
    CHECK (kind <> 'registration' OR user_id IS NOT NULL),
  CONSTRAINT webauthn_ceremonies_user_handle_fkey
    FOREIGN KEY (user_handle) REFERENCES public.webauthn_user_handles(user_handle)
    ON DELETE CASCADE
);

CREATE INDEX idx_webauthn_ceremonies_expiry
  ON public.webauthn_ceremonies (expires_at);
CREATE INDEX idx_webauthn_ceremonies_user
  ON public.webauthn_ceremonies (user_id, kind, created_at DESC);
CREATE INDEX idx_profiles_email_normalized_passkey
  ON public.profiles (lower(email))
  WHERE email IS NOT NULL;

ALTER TABLE public.webauthn_user_handles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webauthn_ceremonies ENABLE ROW LEVEL SECURITY;

-- These are server-side authentication records.  The backend service role
-- bypasses RLS; browser roles receive no table privileges or policies.
REVOKE ALL ON public.webauthn_user_handles FROM anon, authenticated;
REVOKE ALL ON public.webauthn_ceremonies FROM anon, authenticated;

COMMIT;
