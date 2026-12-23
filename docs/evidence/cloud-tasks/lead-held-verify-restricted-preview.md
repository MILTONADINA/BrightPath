# b86 cloud verification: no reader returns a restricted message's preview

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-restricted-preview-exports-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-restricted-preview-joined-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-restricted-preview-joined-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of a permission bypass. Judge the diff since `d335b82a04` against the restriction rules.
The fix belongs in the producer or the restriction step, not in each reader: say which it is. A fourth reader is the phone inbox
(`notification-inbox.helper.ts`, `toItem`, shows the stored text as it is; if that file is not on your head, judge whether the
stored text it would read is withheld). Each reader has its own line in `criteria`: the notification list, `POST /gdpr/me/data-export`, `POST /gdpr/data-export` by an
admin or principal, the phone inbox, and any other reader of the stored notification text (search for it yourself by reading, not by a test campaign).
A restricted message's text comes back from none of them; a failed lookup withholds; an unrestricted preview still shows. Run the
tests the builders wrote.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only what leaves the text readable, lets money be wrong, crosses
a tenant or school boundary, or bypasses sign-in or permissions), `follow_ups`, `not_done`. Your final message starts with the verdict line.
