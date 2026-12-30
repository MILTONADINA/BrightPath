# T02 — Strix / local Qwen / staging B

Status: BLOCKED before preflight or scanning. This is a blocked-run record, not a scan result or release evidence.

## Blocking evidence

The VM discovery and firewall-inspection invocation recorded in `commands.json` was refused by the terminal tool:

> BrightPath worker rule: "system change" is forbidden. Find another way or report blocked.

The tool returned an error without shell output or an exit code. No claim is made that the VM command executed, that its individual subcommands succeeded, or that the guard identified a particular subcommand. The invocation included `sudo iptables -S LAB-EGRESS`, a rule-list inspection; no firewall mutation had yet been requested. The refusal was not bypassed.

The only completed shell command before this refusal inspected the checkout: `pwd; git status --short; git branch --show-current; git rev-parse HEAD`. Its exact output and exit code are in `commands.json`.

## Required evidence disposition

| Required item | Disposition |
| --- | --- |
| Host model-list preflight | Not run. |
| Staging B health preflight | Not run. |
| Admission/pin verification inside seclab | Not completed; discovery command refused. |
| Apply existing firewall with `TARGET_PORTS="19443 1234"` | Not attempted. |
| Firewall rule list | Not collected; the inspection command was refused. |
| Public-address default-deny probe | Not run. No isolation claim. |
| Allowed ports 19443 and 1234 from VM | Not probed. |
| Non-streamed model response and `usage` shape | Not collected. |
| Streamed model response and `usage` shape | Not collected. |
| Bounded Strix run log | No run was started; no run log exists. |
| Model compatibility diagnosis/configuration/shim | Not attempted. |
| Findings reproduction | Not performed; no Strix output was generated. |

## Triage table

| Reported issue | Severity | Endpoint | Reproduction evidence | Disposition |
| --- | --- | --- | --- | --- |
| No issue output available: scanner not started | Not assessed | Not assessed | None | No finding can be listed as reproduced or not reproduced. |

This record does not assert that staging B is secure or that Strix found zero issues.

## Proposed tracker row T02 text

BLOCKED — Strix/local Qwen on staging B was not started. The worker terminal refused the seclab discovery/firewall-inspection command: `BrightPath worker rule: "system change" is forbidden. Find another way or report blocked.` Firewall application/default-deny proof, host/VM preflights, streamed/non-streamed `usage` checks, the 1800-second scan and independent triage remain pending. Evidence: `docs/evidence/defense-scans-20261207/strix-qwen/`. No product finding or clean-scan claim.

## Unblocking requirement

An authorized execution path for the task's seclab firewall work is required. The task must resume from preflight and independently verify isolation before running Strix. This worker did not change the firewall, start/stop/reconfigure the model, start a scanner, or touch staging services.
