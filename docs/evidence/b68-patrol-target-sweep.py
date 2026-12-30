"""Read-only sibling discovery against PR 867 Git objects, not the stale checkout."""
import io
import json
import re
import subprocess

TARGET = "2e45658698"


def git(*args, data=None):
    return subprocess.run(
        ["git", *args], input=data, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, check=True,
    ).stdout


def target_sources():
    entries = []
    tree = git("ls-tree", "-r", "--full-tree", TARGET, "backend/src")
    for entry in tree.decode().splitlines():
        meta, path = entry.split("\t", 1)
        if not path.endswith(".ts"):
            continue
        if re.search(r"\.spec[.-]|\.test\.|spec-harness|test-fixture|/fixtures/|/testing/", path):
            continue
        entries.append((path, meta.split()[2]))
    stream = io.BytesIO(git("cat-file", "--batch", data=(
        "\n".join(oid for _, oid in entries) + "\n"
    ).encode()))
    result = {}
    for path, oid in entries:
        header = stream.readline().decode().split()
        assert header[:2] == [oid, "blob"], path
        result[path] = stream.read(int(header[2])).decode()
        assert stream.read(1) == b"\n"
    assert stream.read() == b""
    return result


QUERIES = {
    "collection_writers": r"amount_paid:|amountPaid:",
    "headroom_siblings": r"minus\(.*amount_paid|total_amount - COALESCE|loadProviderObligation|validateReconcileAmount",
    "credential_writers": r"setPassword\(|claim_intent_id|async claim\(",
    "budget_dispatch": r"chargeOrdered\(|budgets\.charge\(|releaseCharges\(|LoginBudgetReleaseInterceptor",
    "bounded_audiences": r"take: (100|500|1000),|guardiansForStudents",
    "control_authority": r"controlAuthorityFrom\(|runtimeControlAuthority\(|OperatorSessionControlAuthority\(",
    "bounded_events": r"recordLockoutEvent\(|writeControlAudit\(|AUTH_BUDGET_ADDRESS_MEASUREMENT_ID",
}

if __name__ == "__main__":
    sources = target_sources()
    report = {"target": TARGET, "production_source_files": len(sources), "queries": []}
    for name, pattern in QUERIES.items():
        hits = [
            {"path": path, "line": number, "content": line.strip()}
            for path, text in sources.items()
            for number, line in enumerate(text.splitlines(), 1)
            if re.search(pattern, line)
        ]
        report["queries"].append({
            "name": name, "pattern": pattern, "total_hits": len(hits),
            "sample_limit": 10, "sample_hits": hits[:10],
            "samples_truncated": len(hits) > 10,
        })
    print(json.dumps(report, separators=(",", ":")))
