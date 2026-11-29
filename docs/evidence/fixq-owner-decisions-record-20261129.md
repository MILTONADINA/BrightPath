# Owner decisions record: what preflight rows G0.2 and G1.5 still need, 2026-11-29

Tree: dev at eedea50da1. Documents only. Nothing here is a signature, receipt
or ADR edit. No row is marked MET by this record.

## What was recorded

[OWNER_DECISIONS_2026-11-19.md](../product/owner-decisions/OWNER_DECISIONS_2026-11-19.md)
holds three provenance entries, marked "DRAFT — NOT SIGNED":

- OWNER-2026-11-19-A: ship target is managed services.
- OWNER-2026-11-27-A: nothing hosted is provisioned before ship-ready.
- OWNER-2026-11-29-A: nothing is deferred; accepted recommendations follow the masterpiece workflow.

Dated cross-reference lines were added to OWNER_DECISIONS_2026-11-07.md (under
OWNER-2026-11-07-C) and to LB-28-HOSTING.md. Neither record was rewritten.

## Row texts (docs/architecture/PREFLIGHT_CHECKLIST.md)

G0.2, line 22 to 24: "The intended artifact set, environment, tenant/cohort and release profile are named; Vercel is the backend/web host and Supabase is the Auth/PostgreSQL/Storage provider boundary."

G1.5, line 44 to 45: "Contradictory/stale examples in agent, API, security, UX, native and operational documents are corrected or explicitly superseded."

## G0.2: what the row still needs

Now answered: the host question. The record names managed services, with
Vercel and hosted Supabase, as the destination. The sentence "Vercel is the
backend/web host" is consistent with it. The row no longer needs the host
decision.

Still needed:

1. The first half of the sentence: the intended artifact set, environment,
   tenant/cohort and release profile must be named for the run. The record
   does not do that.
2. The record is unsigned provenance. If the row requires an owner decision
   on file, the owner must sign it or accept this record by a receipt. A
   worker cannot do that.
3. LB-28 still says OPEN for plans and purchases. The row text does not
   depend on it, because provisioning stays deferred (OWNER-2026-11-27-A).
4. The row text names Vercel and Supabase only. It does not name the native
   store listings or "self-host stays a proving ground". Add them if the
   owner wants the row to match OWNER-2026-11-19-A exactly.

## G1.5: what the row still needs

The execution record (fixq-preflight-g1-20261129.md, line 13) held the row
at PARTIAL because "The Vercel statements in the checklist, AGENTS.md, CLAUDE.md depend on the OWNER host decision (G0.2 / LB-28), which no document gives."
Its open question (lines 41 to 45) offered options (a) Vercel stays,
(b) self-host, (c) both with a profile-named primary.

After this record:

1. The document now exists. The owner's words match option (a), with the
   addition that self-host stays a local proving ground and optional
   offering. Option (b) is not what the owner said.
2. So the Vercel statements in the checklist, AGENTS.md and CLAUDE.md need
   no rewrite for the host. At most, they may add a pointer to
   OWNER-2026-11-19-A as the source.
3. Two statements still disagree with the record and must be corrected or
   explicitly superseded by a signed or accepted change:
   - OWNER-2026-11-07-C and LB-28-A1 still say the host is an open question
     or suspended. They now carry a cross-reference line. Whether a line is
     enough to count as "explicitly superseded" is a reviewer call.
   - ADR-009 and LB-28-A1 describe the Oracle free target. They are
     candidate analysis only.
4. The CTO command from the execution record must be re-run after any text
   change: python3 docs/release/g1_5_stale_examples_check.py. This worker
   did not run it.
5. The rest of the G1.5 gap is unchanged by this record: it stays PARTIAL
   until that check passes on the final text and a reviewer accepts it.

## Not done here

- No row verdict was changed.
- No signature, receipt, ADR text or ADR status was touched.
- The pattern list of g1_5_stale_examples_check.py was not edited.
