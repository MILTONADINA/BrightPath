#!/usr/bin/env python3
"""Build the deterministic, source-bound Blueprint reconciliation task catalogue.

The catalogue is deliberately an allocation of review work, not semantic
approval.  It makes the entire controlled Blueprint and its current requirement
register schedulable without turning a generated mapping into an accepted
release scope.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
import sys
import tempfile
from pathlib import Path

try:
    from scripts.masterpiece.blueprint_reconciliation import validate_manifest_data, _relative, _repository_file
except ModuleNotFoundError:
    from blueprint_reconciliation import validate_manifest_data, _relative, _repository_file


ROOT = Path(__file__).resolve().parents[2]
CATALOG_PATH = "docs/product/BLUEPRINT_RECONCILIATION_TASKS.json"
MANIFEST_PATH = "docs/architecture/BLUEPRINT_RECONCILIATION.json"
LEDGER_PATH = "docs/architecture/BLUEPRINT_RECONCILIATION.md"
REGISTER_PATH = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
PRODUCT_SPEC_PATH = "docs/product/PRODUCT_SPEC.md"
BLUEPRINT_PATH = "BLUEPRINT.md"
PACKAGE = "BLUEPRINT-RECONCILIATION"
KIND = "BRIGHTPATH_BLUEPRINT_RECONCILIATION_TASK_CATALOG"
CORE_PREREQUISITES = ("GRAPH-TOOL-PARITY",)
DOCUMENTATION_WRITE_PATHS = (
    "docs/architecture/BLUEPRINT_RECONCILIATION.json",
    "docs/architecture/BLUEPRINT_RECONCILIATION.md",
    "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv",
    "docs/product/PRODUCT_SPEC.md",
    CATALOG_PATH,
)
TRACE = {
    "outcome": {
        "path": LEDGER_PATH,
        "anchor": "Each accepted requirement must preserve:",
    },
    "acceptance": {
        "path": LEDGER_PATH,
        "anchor": "This ledger is complete only when every blueprint byte",
    },
    "decision": {
        "path": LEDGER_PATH,
        "anchor": "current design decisions",
    },
    "verification": {
        "path": LEDGER_PATH,
        "anchor": "scoped independent specification review",
    },
    "signal": {
        "path": LEDGER_PATH,
        "anchor": "production signal",
    },
    "recovery": {
        "path": LEDGER_PATH,
        "anchor": "production signal → recovery",
    },
}


def canonical_bytes(value) -> bytes:
    return json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False).encode("utf-8") + b"\n"


def sha256(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def read(root: Path, relative: str) -> bytes:
    # Prospective bound payloads bypass the validator's own filesystem reader.
    # Use that same containment check before supplying any retained source bytes.
    _relative(relative, "catalogue source")
    return _repository_file(root, relative, "catalogue source").read_bytes()


def strict_json(raw: bytes, label: str):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError(f"duplicate JSON key in {label}: {key}")
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=pairs)


def register_rows(raw: bytes) -> list[dict[str, str]]:
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8")))
    required = {"requirement_id", "acceptance_ids", "source_refs", "disposition"}
    if not required <= set(reader.fieldnames or ()):
        raise ValueError("requirement register lacks reconciliation columns")
    rows = list(reader)
    identifiers = [row.get("requirement_id", "") for row in rows]
    if not rows or any(not item for item in identifiers) or len(identifiers) != len(set(identifiers)):
        raise ValueError("requirement register identifiers are empty or duplicated")
    return rows


def primary_chapter(row: dict[str, str]) -> int:
    """Use the first explicit Blueprint reference; product-only controls stay in preamble."""
    matches = re.findall(r"BLUEPRINT\.md§(\d+)", row["source_refs"])
    return int(matches[0]) if matches else 0


def build_catalog(root: Path | str = ROOT, *, payloads=None) -> dict:
    root = Path(root).resolve()
    overrides = {} if payloads is None else dict(payloads)
    allowed = {MANIFEST_PATH, LEDGER_PATH,
               "docs/architecture/evidence/BLUEPRINT_REVIEW.json",
               "docs/architecture/evidence/BLUEPRINT_REVIEW.capture.json"}
    if set(overrides) - allowed or any(not isinstance(b, bytes) for b in overrides.values()):
        raise ValueError("prospective catalogue input escaped exact capture after-images")
    def source(relative):
        return overrides[relative] if relative in overrides else read(root, relative)
    blueprint = source(BLUEPRINT_PATH)
    ledger = source(LEDGER_PATH)
    manifest_raw = source(MANIFEST_PATH)
    register_raw = source(REGISTER_PATH)
    product_raw = source(PRODUCT_SPEC_PATH)
    manifest = strict_json(manifest_raw, MANIFEST_PATH)
    # This is structural validation only. It is intentionally legal while the
    # ledger is incomplete, and it proves the generator saw the exact corpus.
    if not overrides:
        validate_manifest_data(manifest, blueprint, mode="structure", root=root, ledger_payload=ledger)
    else:
        # Validate the complete prospective binding closure with the SAME validator.
        from scripts.masterpiece import blueprint_reconciliation as reconciliation
        bound = {}
        def bindings(value):
            if isinstance(value, dict):
                if "path" in value and "sha256" in value:
                    relative = reconciliation._relative(value["path"], "prospective binding")
                    bound[relative] = source(relative)
                for item in value.values():
                    bindings(item)
            elif isinstance(value, list):
                for item in value:
                    bindings(item)
        bindings(manifest)
        if manifest.get("independent_review") is not None:
            evidence_path = manifest["independent_review"]["evidence"]["path"]
            bindings(strict_json(bound[evidence_path], "prospective review evidence"))
        validate_manifest_data(manifest, blueprint, mode="structure", ledger_payload=ledger,
                               bound_file_payloads=bound)
    rows = register_rows(register_raw)

    span_segment = {
        span["id"]: segment["id"]
        for segment in manifest["segments"]
        for span in segment["spans"]
    }
    segment_position = {segment["id"]: index for index, segment in enumerate(manifest["segments"])}
    candidate_segment = {}
    for candidate in manifest["candidates"]:
        source_segments = {span_segment[span] for span in candidate["source_span_ids"]}
        candidate_segment[candidate["id"]] = min(source_segments, key=segment_position.__getitem__)

    requirements_by_chapter: dict[int, list[str]] = {}
    acceptance_by_requirement: dict[str, list[str]] = {}
    declared_chapters = {segment["chapter_index"] for segment in manifest["segments"]}
    for row in rows:
        requirement = row["requirement_id"]
        chapter = primary_chapter(row)
        if chapter not in declared_chapters:
            raise ValueError(f"requirement {requirement} references an undeclared Blueprint chapter: {chapter}")
        requirements_by_chapter.setdefault(chapter, []).append(requirement)
        acceptance_by_requirement[requirement] = [value for value in row["acceptance_ids"].split("|") if value]

    tasks = []
    requirement_task = {}
    for index, segment in enumerate(manifest["segments"], start=1):
        identifier = f"BP-RECON-{index:03d}"
        candidates = [
            candidate["id"]
            for candidate in manifest["candidates"]
            if candidate_segment[candidate["id"]] == segment["id"]
        ]
        requirements = requirements_by_chapter.get(segment["chapter_index"], [])
        for requirement in requirements:
            requirement_task[requirement] = identifier
        tasks.append(
            {
                "id": identifier,
                "title": f"Reconcile Blueprint chapter {segment['chapter_index']}: {segment['chapter_heading']}",
                "package": PACKAGE,
                "requires": list(CORE_PREREQUISITES),
                "authority": "engineering",
                "priority": 200 - index,
                "source": {
                    "segment_id": segment["id"],
                    "chapter_index": segment["chapter_index"],
                    "chapter_heading": segment["chapter_heading"],
                    "sha256": segment["sha256"],
                },
                "candidate_ids": candidates,
                "requirement_ids": requirements,
                "acceptance_ids": [],
                "write_paths": list(DOCUMENTATION_WRITE_PATHS),
                "trace": TRACE,
                "review_allocation": "Source-bound review allocation only; it is not a semantic disposition, product approval, or release profile.",
            }
        )

    if set(requirement_task) != {row["requirement_id"] for row in rows}:
        raise ValueError("not every requirement was allocated to a reconciliation task")
    acceptance_task = {}
    by_identifier = {task["id"]: task for task in tasks}
    for row in rows:
        task = by_identifier[requirement_task[row["requirement_id"]]]
        for acceptance in acceptance_by_requirement[row["requirement_id"]]:
            acceptance_task.setdefault(acceptance, task["id"])
    for acceptance, task_id in sorted(acceptance_task.items()):
        by_identifier[task_id]["acceptance_ids"].append(acceptance)

    return {
        "schema_version": 1,
        "kind": KIND,
        "source": {
            "blueprint": {"path": BLUEPRINT_PATH, "sha256": sha256(blueprint)},
            "manifest": {"path": MANIFEST_PATH, "sha256": sha256(manifest_raw), "manifest_id": manifest["manifest_id"]},
            "register": {"path": REGISTER_PATH, "sha256": sha256(register_raw)},
            "product_spec": {"path": PRODUCT_SPEC_PATH, "sha256": sha256(product_raw)},
        },
        "tasks": tasks,
    }


def catalogue_bytes(root: Path | str = ROOT, *, payloads=None) -> bytes:
    return canonical_bytes(build_catalog(root, payloads=payloads))


STALE_MESSAGE = "Blueprint reconciliation task catalogue is missing or stale; run --write"


def catalogue_is_stale(output: Path, expected: bytes) -> bool:
    """The single drift decision shared by --check and --selftest."""
    if not output.is_file() or output.is_symlink() or output.read_bytes() != expected:
        return True
    return False


def selftest() -> tuple[list[str], int]:
    """INV-VERIFY-001: drive --check's real decision over hostile fixture trees.

    Each case builds a synthetic, explicitly INCOMPLETE Blueprint corpus (the
    same shape as scripts/g62-blueprint-fixture.py, never authority), writes
    the generated catalogue, plants one defect, then asks the exact
    catalogue_bytes + catalogue_is_stale path that --check uses. Returns the
    misclassified case names and the number of hostile cases.
    """
    try:
        from scripts.masterpiece import blueprint_reconciliation as reconciliation
    except ModuleNotFoundError:
        import blueprint_reconciliation as reconciliation

    def prepare(root: Path) -> Path:
        blueprint = b"# Fixture blueprint\nA user can reconcile an import.\n"
        (root / reconciliation.CANONICAL_BLUEPRINT_PATH).write_bytes(blueprint)
        ledger = root / reconciliation.CANONICAL_LEDGER_PATH
        ledger.parent.mkdir(parents=True, exist_ok=True)
        ledger.write_bytes(reconciliation.incomplete_ledger_marker() + b"# Fixture ledger\n")
        manifest = reconciliation.build_incomplete_manifest(blueprint, ledger.read_bytes())
        (root / reconciliation.CANONICAL_MANIFEST_PATH).write_text(json.dumps(manifest))
        register = root / REGISTER_PATH
        register.parent.mkdir(parents=True, exist_ok=True)
        register.write_text("requirement_id,acceptance_ids,source_refs,disposition\n"
                            "FIXTURE-001,FIXTURE-AC-001,fixture,CANDIDATE\n")
        (root / PRODUCT_SPEC_PATH).write_text("PROPOSED: awaiting CTO review\n")
        output = root / CATALOG_PATH
        output.write_bytes(catalogue_bytes(root))
        return output

    def retitle(output: Path):
        value = json.loads(output.read_bytes())
        value["tasks"][0]["title"] += " (tampered)"
        output.write_bytes(canonical_bytes(value))

    def relink(output: Path):
        twin = output.with_name("twin.json")
        twin.write_bytes(output.read_bytes())
        output.unlink()
        output.symlink_to(twin.name)

    def as_directory(output: Path):
        output.unlink()
        output.mkdir()

    hostile = {
        "missing-catalogue": lambda out, root: out.unlink(),
        "empty-object-catalogue": lambda out, root: out.write_bytes(b"{}\n"),
        "tampered-task-title": lambda out, root: retitle(out),
        "non-canonical-formatting": lambda out, root: out.write_bytes(
            json.dumps(json.loads(out.read_bytes())).encode("utf-8") + b"\n"),
        "missing-trailing-newline": lambda out, root: out.write_bytes(out.read_bytes()[:-1]),
        "dropped-task": lambda out, root: out.write_bytes(canonical_bytes(
            {**json.loads(out.read_bytes()), "tasks": []})),
        "stale-after-register-change": lambda out, root: (root / REGISTER_PATH).write_bytes(
            (root / REGISTER_PATH).read_bytes() + b"FIXTURE-002,FIXTURE-AC-002,fixture,CANDIDATE\n"),
        "stale-after-product-spec-change": lambda out, root: (root / PRODUCT_SPEC_PATH).write_bytes(
            (root / PRODUCT_SPEC_PATH).read_bytes() + b"Drifted.\n"),
        "symlinked-current-bytes": lambda out, root: relink(out),
        "directory-in-place-of-catalogue": lambda out, root: as_directory(out),
    }
    failed = []
    cases = [("clean", None, False)] + [(name, plant, True) for name, plant in hostile.items()]
    for name, plant, should_reject in cases:
        try:
            with tempfile.TemporaryDirectory(prefix="blueprint-catalog-selftest-") as directory:
                root = Path(directory).resolve()
                output = prepare(root)
                if plant is not None:
                    plant(output, root)
                rejected = catalogue_is_stale(root / CATALOG_PATH, catalogue_bytes(root))
        except Exception as error:  # a crash is never a classification
            failed.append(f"{name} ({type(error).__name__}: {error})")
            continue
        if rejected != should_reject:
            failed.append(name)
    return failed, len(hostile)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true")
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--selftest", action="store_true",
                      help="prove --check rejects hostile fixture catalogues (INV-VERIFY-001)")
    args = parser.parse_args(sys.argv[1:] if argv is None else argv)
    if args.selftest:
        failed, hostile = selftest()
        for name in failed:
            print(f"blueprint-task-catalog: SELFTEST FAIL {name}", file=sys.stderr)
        if failed:
            return 1
        print(f"blueprint-task-catalog: SELFTEST PASS {hostile} hostile cases classified")
        return 0
    root = args.root.resolve()
    output = root / CATALOG_PATH
    expected = catalogue_bytes(root)
    if args.check:
        if catalogue_is_stale(output, expected):
            raise SystemExit(STALE_MESSAGE)
        print("Blueprint reconciliation task catalogue is current")
        return 0
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(expected)
    print(output)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
