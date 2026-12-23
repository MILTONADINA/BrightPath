-- PRACTICE STACK ONLY. The sign-up safeguard policy that
-- docker-compose.signup-practice.yml names (INV-AUTHZ-561). The limits are
-- synthetic practice values: they are no production policy and admit nothing
-- outside a practice stack. A published version is never changed; a new limit
-- is a new version here and in the overlay.
INSERT INTO public.signup_safeguard_policies (version, data)
VALUES (
  'practice-signup-safeguard-v1',
  '{
    "version": "practice-signup-safeguard-v1",
    "windowSeconds": 3600,
    "limits": { "address": 100, "mailbox": 3, "device": 100, "global": 100 },
    "unconfirmedSeconds": 3600,
    "confirmedWithoutSchoolSeconds": 3600,
    "continuationSeconds": 600,
    "trialSmsAllowance": 0
  }'::jsonb
)
ON CONFLICT (version) DO NOTHING;
