# BrightPath workflow design notes — 2026-11-29

Status: design input, not an approved specification, decision or implementation
receipt. Current feature specs, BLUEPRINT reconciliation and ADR-005 govern.
These behaviour statements do not activate operations or resolve school policy.

## Attendance correction

A correction preserves the earlier mark and records actor, time, previous value
and new value. Whether an administrator must approve is an unresolved BrightPath
product-policy question; this note creates no approval requirement.

## Message audience and context

Resolve an audience at send time to the people the sender is authorized to see
in the selected context. Keep one fixed conversation context chosen at creation.
Recheck reply rights for every reply. Whether someone who loses a relationship
retains history access is an unresolved privacy decision; do not infer a right
from this note. No history-access policy is approved here.

## Sign-in during sign-out cleanup

A new sign-in must not be undone by an older sign-out. Late cleanup touches only
the state of the session that started it. Session validity must distinguish old
sessions from the later sign-in; a time or counter is a design option, not a new
contract. ADR-005 remains the session-design authority.

## State-changing POST status

A POST transitioning an existing record answers 200 with its new state or a
small result; a POST creating a record answers 201. Treat this as a neutral
design statement, not an independently justified requirement: this note supplies
no BrightPath-specific rationale. The approved API contract controls each
operation.
