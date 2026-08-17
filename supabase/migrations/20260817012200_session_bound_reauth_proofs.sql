BEGIN;

CREATE TABLE public.session_reauth_proofs (
  tenant_id       uuid NOT NULL,
  user_id         uuid NOT NULL,
  session_id      text NOT NULL,
  authenticated_at timestamptz NOT NULL,
  method          text NOT NULL DEFAULT 'password',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT session_reauth_proofs_pkey
    PRIMARY KEY (tenant_id, user_id, session_id)
);

CREATE INDEX idx_session_reauth_proofs_authenticated_at
  ON public.session_reauth_proofs(authenticated_at);

ALTER TABLE public.session_reauth_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.session_reauth_proofs FROM anon, authenticated;

COMMIT;
