-- BP-LIBRARY-CATALOGUE-001 (US-23.1 / FR-011): deterministic backfill of the
-- separate bibliographic title entity. Every existing library_books row that has
-- no title yet gets exactly one library_titles row in the same tenant and school,
-- copying its bibliographic fields, and its title_id points at that row.
--
-- The title id is derived from the book id (md5 of a fixed prefix, cast to uuid),
-- so re-running this migration on the same data creates the same rows and nothing
-- twice. A book that already has a title_id is not touched. No counter, copy,
-- loan or reservation row is rewritten.
BEGIN;

INSERT INTO public.library_titles (
  id, tenant_id, organization_id, title, author, isbn, publisher,
  publication_year, edition, category, subject, language, is_active
)
SELECT
  md5('library_titles:' || b.id::text)::uuid,
  b.tenant_id,
  b.organization_id,
  b.title,
  b.author,
  b.isbn,
  b.publisher,
  b.publication_year,
  b.edition,
  b.category,
  b.subject,
  COALESCE(b.language, 'en'),
  COALESCE(b.is_active, true)
FROM public.library_books b
WHERE b.title_id IS NULL
ON CONFLICT (id) DO NOTHING;

UPDATE public.library_books b
SET title_id = md5('library_titles:' || b.id::text)::uuid
WHERE b.title_id IS NULL;

COMMIT;
