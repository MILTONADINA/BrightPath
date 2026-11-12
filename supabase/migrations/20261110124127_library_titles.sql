-- BP-LIBRARY-CATALOGUE-001 (US-23.1 / FR-011): a catalogue title is its own
-- bibliographic record, separate from the physical copies and digital licences
-- that may later reference it. Editing a title writes only this table.
--
-- Expand-only: one new tenant-scoped table with RLS on and direct access denied
-- to non-bypass roles, plus one nullable link from existing library_books rows.
-- No existing row is rewritten and no counter, loan or reservation is touched.
BEGIN;

CREATE TABLE public.library_titles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  author VARCHAR(255),
  isbn VARCHAR(20),
  publisher VARCHAR(255),
  publication_year INTEGER,
  edition VARCHAR(100),
  category VARCHAR(50) NOT NULL,
  subject VARCHAR(255),
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_library_titles_tenant_org ON public.library_titles (tenant_id, organization_id, category);

ALTER TABLE public.library_titles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_titles FROM anon, authenticated;

DROP POLICY IF EXISTS library_titles_deny_direct ON public.library_titles;
CREATE POLICY library_titles_deny_direct ON public.library_titles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- A copy row may point at the title it physically embodies. Nullable: existing
-- rows are not backfilled here (see open question in the US-23.1 commit).
ALTER TABLE public.library_books
  ADD COLUMN title_id UUID REFERENCES public.library_titles(id) ON DELETE NO ACTION;

CREATE INDEX idx_library_books_title ON public.library_books (title_id);

COMMIT;
