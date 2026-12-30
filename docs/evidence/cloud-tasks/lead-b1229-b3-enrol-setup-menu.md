# b1229 cloud finish: enrol-setup-menu

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md` (read its MENU ENTRIES section first); THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-enrol-setup-rest` (head 96f5316bb7); merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-enrol-setup-menu`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

J004 J009 J010. The screens /communication/audiences and /communication/quiet-hours are bound to `BP-COMMS-*` ids that `GET /me/capabilities` never emits, so nobody can open them. Find the named school grant that each route really admits (for example `communication.dispatch`) and bind the screen to that id in `navOperationBindings.ts` and `nav-bound-screens.ts`. A route admitted by no id in `school-capability.catalogue.ts`: add the id only if the route guard already reads that same stored school grant, otherwise report it with file:line.

SHORT job. Feature-file requirement row and acceptance criteria first, then the failing test, the code, the passing test: a person with the stored grant sees the entry and can open the screen; a person without it does not. Run only those tests, the portal binding and census tests that read the menu, and the portal type check. MUI; no role label admits; no new holder, role or route; no release list, profile, enabled-screens, gate, baseline, workflow, register or generated-file edit (a shrink-only list may lose your own line). A question: deny-by-default, mark PROVISIONAL, name it, do not wait. The repository is public.
Report `docs/evidence/cloud-reports/b1229-enrol-setup-menu-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`. Your final message is one line starting DONE or PARTIAL.
