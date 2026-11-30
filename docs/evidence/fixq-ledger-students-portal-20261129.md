# Students ledger fixes, portal half (2026-11-29)

Backend half: `docs/evidence/fixq-ledger-students-20261129.md` (students-8 makes `date_of_birth_change_reason` required on `PATCH /students/:id` when the date changes; `UpdateStudentDto` bounds it at 500 characters; refusal is `VALIDATION.FIELD_REQUIRED`).

## Callers that can change a learner's date of birth

- `StudentForm` (`apps/portal/src/components/students/StudentForm.tsx`): the only form that takes `defaultValues` and emits `UpdateStudentInput`. Fixed here. No production page mounts it today (callers are tests only); it is the edit form the task names, so the rule lives there for whoever mounts it.
- `StudentFormValidated` / `StudentPersonalInfoSection`: no production caller and the form's output is not an update request; not changed.
- `updateStudent` (`lib/api/students/core.ts`) is the single wire call (`PATCH /students/:id`); `UpdateStudentInput` gains optional `date_of_birth_change_reason`.
- `useUpdateStudent` (two hook copies) has no production caller.
- Create paths (`AddStudentDialog`, `StudentDialog`, `learner-onboard`, CSV/bulk import via `POST /students/bulk-import`, `student-import.ts`): create new learners, send no date-change; the backend record names these as creates. Not changed.
- Native: `grep` over `apps/flutter/lib` for `date_of_birth|dateOfBirth` returned `total_count: 0`; no Flutter screen changes a date of birth, nothing to list.

## Behaviour

- Date equals the loaded one: no reason field, key absent from the request body.
- Date differs: required reason textarea (`maxLength` 500, trimmed, whitespace refused); label/help/refusal text from `i18n/languages/en/pages.json` (`students.dob_reason.*`; English is the only active locale).
- Backend refusal on the reason (`VALIDATION.FIELD_REQUIRED` / `FIELD_INVALID` with no field list, or a field list naming the reason) is set on the field through `FormMessage`. A refusal naming another field is rethrown unchanged (not painted on the reason).
- Reading taken (clarification d): the backend envelope for the missing-reason refusal carries no field path, so the code alone is matched when no `fields` list is present.
- `StudentForm.tsx` was at 300 lines; schema moved to `student-form-schema.ts`, notes fields to `StudentFormNotesFields.tsx`; it is now 267.

## Wire change

None on the backend. Portal request body for `PATCH /students/:id` gains `date_of_birth_change_reason` only when the date changed.

## Open

`parental_consent_id` (required by the backend for a minor's new date under `verifiable_parental_consent`) is not collected by the form; a consent refusal (`STUDENT.MINOR.CONSENT_REQUIRED`) falls to the caller's generic error. Not named by this task.

## Tests

`apps/portal/src/tests/components/students/StudentForm.dob-change-reason.test.tsx` (5 tests, real form, fake `backendApi.patch`). Mutations, each failing a test: always send (2 fail), never send (1 fail), drop the required rule (1 fail).
