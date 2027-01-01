# Final check of items on dev: J033 J037 J038 J039 J040, the school acts of an owner (rename, move, staff transfer, create, archive)

You are an independent, read-only checker. You wrote none of this code. Judge origin/dev at a9a6d453e8 (or the newest dev that contains it), detached, in your own container. You change no product file, test or check.

- J033: [needs_owner] Provide approved authority for school.rename
- J037: [needs_owner] Provide approved authority for school.move
- J038: [needs_owner] Provide approved authority for staff.school.transfer
- J039: [needs_owner] Provide approved authority for school.create
- J040: [needs_owner] Provide approved authority for school.archive

Start at backend/src/release-catalogue/fragments/tenant-owner-lifecycle.entries.ts and apps/portal/src/pages/tenancy-lifecycle.

For EACH item answer FINAL yes or no. Yes means all of these, each with file:line or a command and its last line:
1. A person who holds only the stored grant (or the recorded owner the specification names), with no role label, reaches it from the menu.
2. Nothing is typed or pasted as an identifier; every list and picker is filled by a product route, and you name who writes its rows.
3. The real HTTP route and guard chain admits that person and refuses: no grant, role label only, another school, another tenant, a support session, a missing step-up where asked. Name the test or write a probe of your own.
4. A write has one effect when repeated or raced; a refusal before the write leaves the request id usable; a two-person act refuses the same person.
5. Being absent from the release list does not count against the item.
If no: exactly what is missing, as the smallest repair. A HIGH (wrong person admitted, another school's data, money wrong, a write lost or doubled) is reported first. Never stop to ask; no hosted service, no .env file, no key; you may install what the tests need, a PostgreSQL server too.

Your branch `feature/cloud-verify-b0101-final-dev-2` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-final-dev-2-report.json: verdict (ACCEPT when no HIGH), head, per item FINAL yes or no with evidence, findings, commands with last lines, not_checked.
