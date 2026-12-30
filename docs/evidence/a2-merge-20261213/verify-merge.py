#!/usr/bin/env python3
"""Read-only, source-bound checks for the bounded A2 signing-tool merge review.

Existing contracts: INV-VERIFY-050 and INV-VERIFY-172. This is review evidence,
not a new gate, owner signature, lifecycle decision or release authorization.
"""
import ast
import hashlib
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[3]
MERGE = "910eb3e9db76ab95d442c7722fe5d70a088d0707"
SCRIPT = "scripts/sign-owner-receipt.py"
TEST = "scripts/sign-owner-receipt.test.mjs"
REVIEWED = "11fa0651f6cfb812af9d7ef74b93886f9eb89b84"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def blob(ref, path):
    return git("show", ref + ":" + path)


def tree(ref):
    return ast.parse(blob(ref, SCRIPT))


def dump(node):
    if isinstance(node, list):
        return [dump(entry) for entry in node]
    return ast.dump(node, include_attributes=False)


def functions(module):
    return {node.name: node for node in module.body if isinstance(node, ast.FunctionDef)}


def items(module):
    return next(node.value for node in module.body if isinstance(node, ast.Assign)
                and any(isinstance(target, ast.Name) and target.id == "ITEMS" for target in node.targets))


def item_map(module):
    node = items(module)
    return {key.value: value for key, value in zip(node.keys, node.values)}


def pin_map(module):
    constants = {node.targets[0].id: node.value.value for node in module.body
                 if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name)
                 and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)}
    result = {}
    for name, item in item_map(module).items():
        pins = next(value for key, value in zip(item.keys, item.values) if key.value == "pins")
        result[name] = {constants[key.id]: value.value for key, value in zip(pins.keys, pins.values)}
    return result


parents = git("show", "-s", "--format=%P", MERGE).decode().strip().split()
assert parents == ["a8cbe8fb519e50d44a0a239b513eb61a4fadf9ff", "16ef9e6b79981b090fd8186023ccaa14e5723aa4"]
print("SOURCE: merge 910eb3e9db has first parent a8cbe8fb51 and second parent 16ef9e6b79")
for path in [SCRIPT, TEST]:
    assert git("diff", MERGE, "--", path) == b"", path
print("SOURCE: both reviewed signing files remain byte-identical to merge 910eb3e9db")

merged, first, second = tree(MERGE), tree(parents[0]), tree(parents[1])
mf, ff, sf = functions(merged), functions(first), functions(second)
for name in sf:
    if name not in {"sign", "target_branch", "preview"}:
        assert dump(mf[name]) == dump(sf[name]), name
assert dump(mf["target_branch"]) == dump(ff["target_branch"])
assert dump(mf["preview"].body[:-1]) == dump(sf["preview"].body[:-1])
assert dump(mf["preview"].body[-1]) == dump(ff["preview"].body[-1])
second_source = blob(parents[1], SCRIPT).decode()
assert second_source.count('git("switch", "-c", branch)') == 1
normalized = ast.parse(second_source.replace('git("switch", "-c", branch)', 'A4.select_branch(branch)'))
assert dump(mf["sign"]) == dump(functions(normalized)["sign"])
assert dump(items(merged)) == dump(items(second))
print("A2: every second-parent function is retained; sign differs only by SEC-103 branch selection")
print("A2: pre-staging prepare_changes recheck, full-path staging, rollback and post-commit checks are unchanged")

for path in ["scripts/sign-adr007-amendment-4.py", "scripts/owner-signing-fixture.mjs"]:
    assert blob(MERGE, path) == blob("8c98154aac", path) == blob(parents[0], path), path
print("SEC-103: branch helpers and all shared branch-case assertions are byte-identical to 8c98154aac")

merged_tests = blob(MERGE, TEST).decode()
names = lambda source: set(re.findall(r"^test\('([^']+)'", source, re.MULTILINE))
for parent in parents:
    assert names(blob(parent, TEST).decode()) <= names(merged_tests)
assert "receiptBranchCases(SCRIPT, ['A5', 'ACCEPT'], 'ACCEPT ADR-007 AMENDMENT 5', [A5]);" in merged_tests
print("TESTS: every directly named test from both parents and the SEC-103 shared branch cases are present")

pins = pin_map(merged)
assert pins == pin_map(second)
for name, parent_pins in pin_map(first).items():
    assert pins[name] == parent_pins, name
print("PINS: no existing first-parent pin or second-parent pin changed in the merge")
receipt = blob(parents[1], "docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md").decode()
assert "Reviewed source commit: " + REVIEWED in receipt
for path, expected in pins["ADR012-A2"].items():
    assert hashlib.sha256(blob(REVIEWED, path)).hexdigest() == expected, path
    assert "| `" + path + "` | `" + expected + "` |" in receipt, path
assert "const REVIEWED_A2 = '" + REVIEWED + "';" in merged_tests
print("PINS: all five A2 pins match the owner-receipt-bound unsigned source 11fa0651f6")
print("STATIC REVIEW: PASS; behavioral results and hunk-by-hunk assessment are recorded in REVIEW.md")
