-- R39 (missing-unique-index variant — INERT existing index): enforce "one
-- membership per (club, student)". jss-club-membership.service.ts joinClub dedups
-- via a non-locking findFirst on (club_id, student_id, tenant_id) then create,
-- and the schema has @@unique([club_id, student_id, academic_year_id]) — but
-- joinClub NEVER sets academic_year_id (always NULL), and Postgres treats NULLs
-- as distinct in a standard unique index, so that constraint is INERT for the
-- (club, student) invariant. Two concurrent joins both pass the findFirst and
-- both insert a duplicate membership (which also double-counts against
-- student_clubs.max_members). club_memberships is hard-deleted on leave (no
-- deleted_at), so a plain unique on (club_id, student_id) is correct; the loser
-- of the race then hits P2002 (mapped to 409 by the global prisma-error filter).
--
-- NOTE (owner): if a (club_id, student_id) pair is already duplicated the build
-- fails; collapse duplicates first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_club_membership_student
  ON public.club_memberships (club_id, student_id);
