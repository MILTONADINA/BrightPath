# Owner decision: two checklist boxes for school subjects (register row 17)

Prepared 2026-12-23 by a cloud builder for Milton Adina (owner). Nothing here is
decided, signed or switched on.

**Not ready to sign yet.** One piece of evidence is missing: the test of the
subject screen on a bad network. Until it is named, the signing tool refuses to
show or accept this item (it still lets you say no).

## The one question

Do the "works when the network is bad" rule (`BP-GLOBAL-AC-005`) and the
"school dates and money are right" rule (`BP-GLOBAL-AC-006`) apply to school
subjects (`BP-ACADEMIC-SUBJECT-001`, profile row 17)?

| Rule | Today | If you say yes |
| --- | --- | --- |
| bad network (AC-005) | PENDING | APPLIES |
| school dates (AC-006) | PENDING | APPLIES |

Both independent reviews and their reconciliation recommend yes. You answered
yes in chat on 2026-11-29; this makes that answer a signed record. Until then
every subject operation is refused, so no school can have a subject.

## What "yes" does, and does not do

It switches nothing on for production and gives nobody any authority: in a
release-restricted runtime (production, hosted builds, or an unknown environment
marker) each subject operation still needs a signed release manifest.

It does open something in development and test runtimes. There the four subject
operations (create, supersede, archive, read) are admitted without a manifest
once the code holds your signed commit. That is rule ADM-1, PROVISIONAL (ledger
BM-057), which you have not confirmed yet. There a school administrator can
then create, supersede, archive and read in force the school's subjects (their
role grant holds these acts, LG-5, also PROVISIONAL).

## Engineering, before you are asked to sign

1. After the pull request of the degraded-network test of
   `SubjectVersionsPage.tsx` merges to `dev`, merge `origin/dev` into the branch.
2. `python3 docs/evidence/owner-cells-packet-20261223/complete-packet.py apps/portal/src/<path>.degraded.test.tsx <dev commit id>`
   (it refuses a commit that is not on `origin/dev`, and records the full id).
3. Commit the two files it changed, and have them reviewed.

If the requirement register changes on `dev` first, the tool says "not
signable"; run step 2 again. That re-reads only the register: if `cells.patch`
or `rebind.patch` no longer applies, the packet has to be rebuilt.

## Your steps, once engineering says it is ready

1. Get the branch and switch to your `feature/owner-signature-receipts-*`
   branch at that commit (the tool makes one for you if you are not on it).
2. Read what you would sign:
   `python3 scripts/sign-owner-receipt.py OWNER-CELLS-ROW17 show`
3. Decide, in your own Terminal, with your registered signing key:
   - Yes: `python3 scripts/sign-owner-receipt.py OWNER-CELLS-ROW17 ACCEPT --allowed-signers /absolute/path/to/allowed_signers`
     and type `ACCEPT OWNER CELLS ROW 17` when asked.
   - No: the same command with `REJECT`, typing `REJECT OWNER CELLS ROW 17`.
   Yes makes one signed local commit with three files: your receipt under
   `docs/product/receipts/`, the requirement register and the code table that
   mirrors it. No writes the receipt only. Nothing is pushed.
4. A person (you or an engineer, not an AI agent) then applies it, because this
   also writes generated files and one tool under `docs/product/release-profiles/`.
   The check of your signature must come from code you did not get from the branch
   you signed on. Take a fresh clone of `dev` from GitHub, never from a local path
   (a local copy can carry altered files or a moved `origin/dev`):

       git clone https://github.com/MILTONADINA/BrightPath.git bp-gate
       git -C bp-gate switch dev
       bash bp-gate/docs/evidence/owner-cells-packet-20261223/apply-after-owner-decision.sh \
           --allowed-signers /absolute/path/to/allowed_signers /absolute/path/to/signing-clone

   The allowed-signers file holds exactly one line, your key:
   `owner ssh-ed25519 AAAA...`. The step refuses unless that key has the
   fingerprint committed on `dev`, unless your signed commit is the last commit of
   the signing clone, and if that clone's history ever changed the gate code or the
   fingerprint. Its first line of success names the `dev` commit it trusted:
   **check that this commit is on `dev` on GitHub.** A clone's own `origin/dev`
   can be moved by anyone who can write to it, so only the fresh clone makes this
   check mean something. It then makes one local commit in the signing clone that
   brings the tests, pins and generated files in line, and runs their checks. The
   checks run code from the branch you signed, so read its commits before this step.

## What engineering still owes after that run

- `PROFILE-R2` (your draft receipt, not edited by the script) records the old
  bytes of the register and of files that derive from it; its section 5 pins
  need a re-bind before you can sign it.

## Files

- `OWNER-CELLS-ROW17.draft.md`: the text you sign, with the evidence list.
- `cells.patch`: the two register cells and the code table (your commit).
- `rebind.patch`: what follows from them (engineering's commit).
- `SPEC.md`, `report.json`: what was built and how it was checked.
