# Final check of items on dev: J006 J051 J052, the grade chain (assessment list, review decision, first publication)

You are an independent, read-only checker. You wrote none of this code. Judge origin/dev at a9a6d453e8 (or the newest dev that contains it), detached, in your own container. You change no product file, test or check.

- J006: [needs_architecture] Replace the portal grade-list route mismatch
- J051: [disproved] Trace portal reachability for AcademicPublicationReviewsController_decide
- J052: [disproved] Trace portal reachability for AcademicPublicationPublicationController_publish

Earlier the only thing missing was the catalogue rows of GET /api/v1/assessments and the grades review queue; both are in backend/src/release-catalogue now. Walk the chain from an entered mark to the published grade.

For EACH item answer FINAL yes or no. Yes means all of these, each with file:line or a command and its last line:
1. A person who holds only the stored grant (or the recorded owner the specification names), with no role label, reaches it from the menu.
2. Nothing is typed or pasted as an identifier; every list and picker is filled by a product route, and you name who writes its rows.
3. The real HTTP route and guard chain admits that person and refuses: no grant, role label only, another school, another tenant, a support session, a missing step-up where asked. Name the test or write a probe of your own.
4. A write has one effect when repeated or raced; a refusal before the write leaves the request id usable; a two-person act refuses the same person.
5. Being absent from the release list does not count against the item.
If no: exactly what is missing, as the smallest repair. A HIGH (wrong person admitted, another school's data, money wrong, a write lost or doubled) is reported first. Never stop to ask; no hosted service, no .env file, no key; you may install what the tests need, a PostgreSQL server too.

Your branch `feature/cloud-verify-b0101-final-dev-3` holds ONE new file, docs/evidence/cloud-reports/b0101-verify-final-dev-3-report.json: verdict (ACCEPT when no HIGH), head, per item FINAL yes or no with evidence, findings, commands with last lines, not_checked.
