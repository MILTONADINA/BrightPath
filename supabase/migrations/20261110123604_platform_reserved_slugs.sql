-- feature-36 O-36-3 / FR-024 (BP-TENANT-SLUG-CLAIM-001).
--
-- Reserved tenant slugs. Closed catalogue class: PLATFORM_CATALOGUE (global
-- reference data, read-only to tenants). Owner: platform operations. Scope is
-- server-derived; the table deliberately carries no tenant_id. RLS is enabled
-- with no tenant grant (deny-by-default); the backend reads it as service_role.
--
-- Seeded with the words decided in O-36-3. Country and further system words
-- are not decided yet and are not seeded here (open question in feature-36).
BEGIN;

CREATE TABLE IF NOT EXISTS public.platform_reserved_slugs (
  slug            text PRIMARY KEY CHECK (
    char_length(slug) BETWEEN 2 AND 63 AND slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  catalogue_class text NOT NULL DEFAULT 'PLATFORM_CATALOGUE'
    CHECK (catalogue_class = 'PLATFORM_CATALOGUE'),
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_reserved_slugs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_reserved_slugs FROM anon, authenticated;

INSERT INTO public.platform_reserved_slugs (slug) VALUES
  ('platform'),
  ('auth'),
  ('api'),
  ('admin'),
  ('www'),
  ('mail'),
  ('app'),
  ('support'),
  ('status'),
  ('billing')
ON CONFLICT (slug) DO NOTHING;

COMMIT;
