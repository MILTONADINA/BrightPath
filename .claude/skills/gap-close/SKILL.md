---
name: gap-close
description: Surgically remediate one registered gap by ID (e.g. SG-2, ARCH-1, AUD-2:StaffImport). Use when the user says "close gap <ID>". Scopes edits to that gap's files; guarded zones end in a diff review.
---
Input: a gap ID from docs/STACK_GAPS.md or docs/TECH_DEBT.md.

1. Read the gap's register entry; extract its exact file paths and its stated
   verification criteria. If the entry lacks either, FIRST fix the register
   entry (add paths + a concrete verification command), then proceed.
2. Restrict all edits to those paths. If any path is a guarded zone
   (backend/src/auth/**, payment handlers, supabase/migrations/**,
   security-relevant schema.prisma): present the proposed diff and STOP for
   owner approval before applying.
3. Apply the smallest correct fix. Add a regression guard for the issue-class
   (semgrep rule under .claude/semgrep/, ESLint rule, dart rule, or hook).
4. Run the gap's verification command. Capture command + raw output.
5. Invoke /verify for the affected domain. Only on the gatekeeper's PASS,
   update the register entry to CLOSED with the evidence attached and the
   "Last updated" header refreshed.
6. If it cannot be closed now, set DEFERRED with an explicit trigger condition
   + justification — never silently drop it.

Never close on intention. Never inflate a score.
