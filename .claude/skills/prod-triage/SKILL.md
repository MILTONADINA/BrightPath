---
name: prod-triage
description: Use when triaging BrightPath production incidents from authorized telemetry.
---

# BrightPath production-triage adapter

This assessment is read-only. Use the current observability/privacy contract
and incident runbook for the affected service. Use applicable clauses in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to classify leads and
`docs/audit/VERIFICATION.md` for reproduction evidence. Remediation and closure
follow `docs/architecture/MASTERPIECE_WORKFLOW.md`.

Use only currently authorized telemetry providers, projects, environments, and
queries. Verify project/environment identity and observation window instead of
copying IDs, provider names, top-N limits, or release times from this skill.
Minimize and redact personal data, tokens, request bodies, and tenant content;
retain links or provider event identifiers only where access control permits.

Correlate user-journey outcomes, errors, latency, traffic, saturation, deploys,
feature flags, configuration, and known incidents where applicable. Record
query identity, time range/timezone, filters, release/artifact identity,
sample/aggregation limitations, and missing signals. Absence of events is not
health unless instrumentation coverage and expected traffic are independently
proved.

Telemetry produces finding leads, not causal proof. A cross-provider
correlation can raise priority but cannot by itself identify the defect or
close a requirement. Complete triage with prioritized leads, missing evidence,
and the next reproduction or owner action. Leads handed to remediation need a
code/runtime reproduction, violated clause or `NEW-CLAUSE`, production signal,
and recovery path. If telemetry access or identity is unavailable, report
`INDETERMINATE`; never guess production health or change production from this
skill.
