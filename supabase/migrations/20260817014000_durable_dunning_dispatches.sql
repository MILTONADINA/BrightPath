CREATE TABLE public.dunning_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  episode_at timestamptz NOT NULL,
  level text NOT NULL,
  status text NOT NULL DEFAULT 'dispatching'
    CHECK (status IN ('dispatching', 'sent', 'failed')),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dunning_dispatches_episode_recipient_level_key
    UNIQUE (tenant_id, recipient_id, episode_at, level)
);

CREATE INDEX idx_dunning_dispatches_retry
  ON public.dunning_dispatches (status, updated_at);

ALTER TABLE public.dunning_dispatches ENABLE ROW LEVEL SECURITY;

-- No client policy: only the backend service role owns lifecycle dispatches.
COMMENT ON TABLE public.dunning_dispatches IS
  'Backend-only durable reservations for idempotent subscription dunning';
