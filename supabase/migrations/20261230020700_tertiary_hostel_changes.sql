-- Feature 06 FR-019 (J088): an approved hostel changes only when a second
-- person decides a proposal; authors of a draft are rows that can be asked.
--
-- Expand-only: two new tables, one new column with a default, one unique key.
-- Typed columns only. RLS deny-all for client roles; the backend
-- (service_role) is the only reader and writer and predicates tenant and
-- school. Restore path: a new migration that removes the two tables and the
-- column; export hostel_changes first, it is the record of who decided what.
BEGIN;

ALTER TABLE public.university_hostels
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 0;
ALTER TABLE public.hostel_allocations
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS university_hostels_tenant_school_id_key
  ON public.university_hostels (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.hostel_authors (
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  hostel_id uuid NOT NULL,
  author_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (hostel_id, author_id),
  CONSTRAINT hostel_authors_school_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT hostel_authors_hostel_fkey
    FOREIGN KEY (tenant_id, organization_id, hostel_id)
    REFERENCES public.university_hostels (tenant_id, organization_id, id)
    ON DELETE CASCADE
);

-- Drafts recorded before this table: their drafter is already an author.
INSERT INTO public.hostel_authors (tenant_id, organization_id, hostel_id, author_id)
SELECT tenant_id, organization_id, id, drafted_by
FROM public.university_hostels
WHERE drafted_by IS NOT NULL AND approved_by IS NULL
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.hostel_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  hostel_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN
    ('amend', 'retire', 'reopen', 'room_add', 'room_close', 'room_reopen')),
  -- The one hostel fact the proposal changes.
  fact text NOT NULL,
  hostel_name varchar(255),
  hostel_type varchar(50),
  location varchar(255),
  mess_attached boolean,
  room_id uuid,
  room_number varchar(50),
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  floor integer,
  block varchar(100),
  room_type varchar(50),
  base_version integer NOT NULL,
  proposed_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  decision text CHECK (decision IN ('approved', 'rejected')),
  decided_by uuid,
  decided_at timestamptz,
  CONSTRAINT hostel_changes_school_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT hostel_changes_hostel_fkey
    FOREIGN KEY (tenant_id, organization_id, hostel_id)
    REFERENCES public.university_hostels (tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT hostel_changes_decision_whole CHECK (
    (decision IS NULL) = (decided_by IS NULL)
    AND (decision IS NULL) = (decided_at IS NULL)
  ),
  CONSTRAINT hostel_changes_two_people
    CHECK (decided_by IS NULL OR decided_by <> proposed_by)
);

CREATE UNIQUE INDEX IF NOT EXISTS hostel_changes_open_fact_key
  ON public.hostel_changes (tenant_id, hostel_id, fact) WHERE decision IS NULL;
CREATE INDEX IF NOT EXISTS hostel_changes_school_open_idx
  ON public.hostel_changes (tenant_id, organization_id, created_at)
  WHERE decision IS NULL;

-- Append-only: the one permitted update records the decision, once.
CREATE OR REPLACE FUNCTION public.hostel_changes_decide_once()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  -- A row may still leave with its tenant: that delete arrives from inside the
  -- foreign-key trigger (depth > 1). Any direct delete is refused.
  IF TG_OP = 'DELETE' THEN
    IF pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
  ELSIF OLD.decision IS NULL
     AND NEW.decision IS NOT NULL
     AND (to_jsonb(NEW) - ARRAY['decision', 'decided_by', 'decided_at'])
       = (to_jsonb(OLD) - ARRAY['decision', 'decided_by', 'decided_at']) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a hostel change is decided once and never edited';
END $$;

REVOKE ALL ON FUNCTION public.hostel_changes_decide_once()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS hostel_changes_decide_once ON public.hostel_changes;
CREATE TRIGGER hostel_changes_decide_once
  BEFORE UPDATE OR DELETE ON public.hostel_changes
  FOR EACH ROW EXECUTE FUNCTION public.hostel_changes_decide_once();

CREATE OR REPLACE FUNCTION public.hostel_authors_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'hostel authors are never changed or removed';
END $$;

REVOKE ALL ON FUNCTION public.hostel_authors_append_only()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS hostel_authors_append_only ON public.hostel_authors;
CREATE TRIGGER hostel_authors_append_only
  BEFORE UPDATE OR DELETE ON public.hostel_authors
  FOR EACH ROW EXECUTE FUNCTION public.hostel_authors_append_only();

-- Nobody who authored a draft hostel approves it, whatever the caller checked.
CREATE OR REPLACE FUNCTION public.university_hostels_refuse_author_approval()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.approved_by IS NOT NULL
     AND NEW.approved_by IS DISTINCT FROM OLD.approved_by
     AND EXISTS (
       SELECT 1 FROM public.hostel_authors AS a
       WHERE a.tenant_id = NEW.tenant_id
         AND a.hostel_id = NEW.id
         AND a.author_id = NEW.approved_by
     ) THEN
    RAISE EXCEPTION 'an author cannot approve the hostel';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.university_hostels_refuse_author_approval()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS university_hostels_refuse_author_approval
  ON public.university_hostels;
CREATE TRIGGER university_hostels_refuse_author_approval
  BEFORE UPDATE ON public.university_hostels
  FOR EACH ROW EXECUTE FUNCTION public.university_hostels_refuse_author_approval();

ALTER TABLE public.hostel_authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_changes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS hostel_authors_deny_direct ON public.hostel_authors;
CREATE POLICY hostel_authors_deny_direct ON public.hostel_authors
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS hostel_changes_deny_direct ON public.hostel_changes;
CREATE POLICY hostel_changes_deny_direct ON public.hostel_changes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.hostel_authors, public.hostel_changes FROM anon, authenticated;

COMMIT;

-- FR-019: every allocation has days. A semester allocation written before this
-- takes its semester's own.
UPDATE public.hostel_allocations AS a
SET stay_starts_on = s.start_date, stay_ends_on = s.end_date
FROM public.semesters AS s
WHERE s.id = a.semester_id AND s.tenant_id = a.tenant_id
  AND a.stay_starts_on IS NULL AND a.stay_ends_on IS NULL;
