---
name: audit-loop
description: Run the canonical 9-step audit loop for one domain (code-quality | security | backend-db | portal | flutter | observability). Use when the user says "audit <domain>" or a phase of the pre-launch audit starts.
---
Input: a domain name + optional path scope.

Run the master loop, in order, with evidence at every step:
1. DISCOVER — dispatch `recon-cartographer` to inventory the domain's real
   surface (counts, paths). No work without measured scope.
2. ANALYZE — dispatch the domain's auditor agent (`<domain>-auditor`) with the
   inventory. It returns a findings table (id, severity, evidence command +
   output, root cause, proposed fix) in docs/audit/findings/<domain>.md.
3. TRIAGE — sort severity × blast-radius; map each finding to a register ID
   (SG-/ARCH-/AUD-/M- or new). Record in the findings file.
4. PLAN — guarded zones (backend/src/auth/**, payment handlers in
   supabase/functions/**, supabase/migrations/**, security-relevant
   schema.prisma) → present the diff and STOP for owner approval. Trivial
   in-scope fixes proceed.
5. FIX — smallest correct change, scoped to the finding's paths. Add a
   regression guard (semgrep/ESLint/dart rule or hook) for the issue-class.
6. VERIFY — re-run the EXACT step-2 check; it must hit the target (0 / PASS /
   threshold). Capture command + output in the findings file.
7. RE-VERIFY — dispatch `verification-gatekeeper` with the claim + retest
   command. Only its PASS counts.
8. DOCUMENT — update the register entry to CLOSED with evidence attached;
   patch affected docs via `docs-reconciler` if statuses changed.
9. GATE — if any finding remains open without a documented trigger, the domain
   is NOT done; loop back to 5.

Never close on intention. Never weaken a check to pass it.
