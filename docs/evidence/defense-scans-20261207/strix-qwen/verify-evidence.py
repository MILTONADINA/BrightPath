"""Validate the blocked-run record without contacting any service."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
record = json.loads((ROOT / "commands.json").read_text())
report = (ROOT / "report.md").read_text()

assert record["target"] == "https://bp-staging-b.localhost:19443"
assert record["source_commit"] == "744c0648c6eae4f773729a9765290713aed15eec"
assert len(record["commands"]) == 2
completed, refused = record["commands"]
assert completed["exit_code"] == 0
assert record["source_commit"] in completed["output"].splitlines()
assert refused["exit_code"] is None
assert refused["execution"] == "refused_by_tool_before_shell_result"
assert refused["command"].startswith("colima ssh -p seclab -- ")
assert "sudo iptables -S LAB-EGRESS" in refused["command"]
expected = (
    'BrightPath worker rule: "system change" is forbidden. '
    "Find another way or report blocked."
)
assert refused["error"] == expected
assert expected in report
assert "Status: BLOCKED before preflight or scanning." in report
assert "No run was started; no run log exists." in report
assert "## Proposed tracker row T02 text" in report
assert "No product finding or clean-scan claim." in report
assert "No isolation claim." in report
assert "No finding can be listed as reproduced or not reproduced." in report

print("EVIDENCE_VALIDATION=PASS: blocked-run record is internally consistent")
print("BLOCKER=" + refused["error"])
print("SCAN_STATUS=NOT_STARTED; model response shape and firewall proof not collected")
print("T02_PROPOSAL=" + report.split("## Proposed tracker row T02 text\n\n", 1)[1].split("\n\n", 1)[0])
